// The match itself: players, ball, physics, AI, goals and the clock.
// Everything is plain numbers, stepped at a fixed 1/60 s, so a seeded run
// replays the same match.
import { BALL, DIFFICULTY, GOAL, MATCH_SECONDS, PITCH, PLAYER, STEP } from './config.js';
import { clamp, dist, makeRng } from './random.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICKOFF = 4;

const CENTRE = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
const MOUTH_TOP = CENTRE.y - GOAL.mouth / 2;
const MOUTH_BOTTOM = CENTRE.y + GOAL.mouth / 2;

// Home spots, relative to the pitch, for each role. Blue attacks right,
// red attacks left; red's spots are the mirror of blue's.
const SPOTS = {
  gk: [0.05, 0.5],
  df: [0.28, 0.22],
  mf: [0.38, 0.72],
  fw: [0.47, 0.5],
};
const ROLES = ['gk', 'df', 'mf', 'fw'];

function spotFor(team, role) {
  const [fx, fy] = SPOTS[role];
  const x = team === 'blue' ? fx : 1 - fx;
  return { x: PITCH.x + PITCH.w * x, y: PITCH.y + PITCH.h * fy };
}

function makePlayer(team, role, index) {
  const home = spotFor(team, role);
  return {
    team, role, index,
    x: home.x, y: home.y, vx: 0, vy: 0,
    hx: home.x, hy: home.y,
    face: team === 'blue' ? 0 : Math.PI, // radians, toward the goal attacked
    speed: role === 'gk' ? PLAYER.speed * 1.12 : PLAYER.speed,
    stealAt: -9, tackleAt: -9, lungeAt: -9, lungeX: 0, lungeY: 0,
    holdAt: 0, // goalkeeper holding the ball before distributing
  };
}

export function createWorld(seed = 1, difficulty = 'normal') {
  const world = {
    rng: makeRng(seed),
    seed,
    difficulty,
    diff: DIFFICULTY[difficulty] ?? DIFFICULTY.normal,
    clock: MATCH_SECONDS,
    score: { blue: 0, red: 0 },
    phase: 'play', // play | celebrate | over
    phaseAt: 0, // seconds spent in this phase
    time: 0, // total match seconds played
    lastGoal: null, // 'blue' | 'red' | null
    goalScorer: null,
    players: [],
    ball: { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, owner: null, passTo: null, lastKicker: null, kickAt: -9 },
    controlled: null, // the blue outfielder the human drives
    charge: 0, // shot power charging, 0..1
    confetti: [], // {x,y,vx,vy,color,life}
    events: 0,
  };
  for (const team of ['blue', 'red']) {
    ROLES.forEach((role, i) => world.players.push(makePlayer(team, role, i)));
  }
  resetKickoff(world, 'blue');
  return world;
}

export function resetKickoff(world, kickingTeam) {
  for (const p of world.players) {
    p.x = p.hx; p.y = p.hy; p.vx = 0; p.vy = 0;
    p.face = p.team === 'blue' ? 0 : Math.PI;
    p.stealAt = -9; p.tackleAt = -9; p.lungeAt = -9; p.holdAt = 0;
  }
  // The kicking team's forward takes the ball at the centre spot.
  const kicker = world.players.find((p) => p.team === kickingTeam && p.role === 'fw');
  kicker.x = CENTRE.x - (kickingTeam === 'blue' ? 16 : -16);
  kicker.y = CENTRE.y;
  world.ball.x = CENTRE.x;
  world.ball.y = CENTRE.y;
  world.ball.vx = 0; world.ball.vy = 0;
  world.ball.owner = kicker;
  world.ball.passTo = null;
  world.phase = 'play';
  world.phaseAt = 0;
  world.charge = 0;
  world.controlled = nearestOutfielder(world, 'blue');
  world.events |= EVENT_KICKOFF;
}

function goalX(team) {
  // The x of the goal `team` attacks.
  return team === 'blue' ? PITCH.x + PITCH.w : PITCH.x;
}

function ownGoalX(team) {
  return team === 'blue' ? PITCH.x : PITCH.x + PITCH.w;
}

function nearestOutfielder(world, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== team || p.role === 'gk') continue;
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function nearestTeammate(world, from, exclude) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== from.team || p === from || p === exclude) continue;
    const d = dist(p.x, p.y, from.x, from.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function movePlayer(world, p, tx, ty, dt, speedScale = 1) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const want = p.speed * speedScale;
  const ax = (dx / d) * PLAYER.accel;
  const ay = (dy / d) * PLAYER.accel;
  p.vx += ax * dt;
  p.vy += ay * dt;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > want) { p.vx = (p.vx / sp) * want; p.vy = (p.vy / sp) * want; }
  if (sp > 12) p.face = Math.atan2(p.vy, p.vx);
}

function stepPlayer(world, p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  // Players stay inside the pitch (goalkeepers may step a little behind
  // their line to collect the ball).
  const margin = p.role === 'gk' ? GOAL.depth : 0;
  p.x = clamp(p.x, PITCH.x - margin, PITCH.x + PITCH.w + margin);
  p.y = clamp(p.y, PITCH.y, PITCH.y + PITCH.h);
  // Gentle friction when nobody is driving them.
  p.vx *= Math.max(0, 1 - 6 * dt);
  p.vy *= Math.max(0, 1 - 6 * dt);
}

function shootBall(world, shooter, power) {
  const gx = goalX(shooter.team);
  const dGoal = dist(shooter.x, shooter.y, gx, CENTRE.y);
  // Aim inside the mouth, but error grows with distance — long shots miss
  // more often, and one shot in eight flies wide of the post entirely.
  const wide = world.rng() < 0.18;
  const spread = GOAL.mouth * (wide ? 1.15 : 0.55 + dGoal / 900);
  const aimY = CENTRE.y + (world.rng() - 0.5) * spread;
  const dx = gx - shooter.x;
  const dy = aimY - shooter.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 500 + power * 260;
  world.ball.vx = (dx / d) * speed;
  world.ball.vy = (dy / d) * speed;
  world.ball.owner = null;
  world.ball.passTo = null;
  world.ball.lastKicker = shooter;
  world.ball.kickAt = world.time;
  // The keeper reads the shot but commits to one guess: a fixed error for
  // this shot, so some shots still beat him.
  world.ball.gkError = (world.rng() - 0.5) * 110;
  shooter.stealAt = world.time;
  return true;
}

function passBall(world, passer) {
  const mate = nearestTeammate(world, passer);
  if (!mate) return false;
  const dx = mate.x - passer.x;
  const dy = mate.y - passer.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = clamp(d * 2.6, 300, 520);
  world.ball.vx = (dx / d) * speed;
  world.ball.vy = (dy / d) * speed;
  world.ball.owner = null;
  world.ball.passTo = mate;
  world.ball.lastKicker = passer;
  world.ball.kickAt = world.time;
  world.ball.gkError = 0;
  return true;
}

/** The shared brain for a team: where each of its players wants to be.
 * `skip` is the human-driven player, which the brain leaves alone. */
function teamBrain(world, team, dt, skip = null) {
  const ball = world.ball;
  const attackX = goalX(team);
  const defendX = ownGoalX(team);
  const carrier = ball.owner;
  const hasBall = carrier && carrier.team === team;
  const diff = world.diff;
  for (const p of world.players) {
    if (p.team !== team) continue;
    if (p === skip) continue;
    if (p.role === 'gk') {
      // Hold the line, track the ball; rush out when a loose ball rolls in.
      const tx = defendX + (team === 'blue' ? 26 : -26);
      let ty = clamp(ball.y, MOUTH_TOP - 30, MOUTH_BOTTOM + 30);
      let speed = 1;
      const incoming = !carrier && Math.hypot(ball.vx, ball.vy) > 250
        && ((team === 'blue' && ball.vx < 0) || (team === 'red' && ball.vx > 0));
      if (incoming && Math.abs(ball.vx) > 1) {
        // A shot is coming: get to where the ball will cross the line.
        const tHit = (defendX - ball.x) / ball.vx;
        if (tHit > 0 && tHit < 1.2) {
          // The keeper reads the shot but guesses: the error was fixed when
          // the shot was taken, so he commits to one wrong spot.
          const guess = ball.y + ball.vy * tHit + (ball.gkError ?? 0);
          ty = clamp(guess, MOUTH_TOP - 40, MOUTH_BOTTOM + 40);
          speed = 1.25 * diff.gk;
          movePlayer(world, p, tx, ty, dt, speed);
        } else {
          movePlayer(world, p, tx, ty, dt, 0.95 * diff.gk);
        }
      } else if (!carrier && dist(p.x, p.y, ball.x, ball.y) < 280 && Math.abs(ball.x - defendX) < 320) {
        ty = ball.y;
        speed = 1.35 * diff.gk;
        movePlayer(world, p, ball.x, ball.y, dt, speed);
      } else {
        movePlayer(world, p, tx, ty, dt, 0.95 * diff.gk);
      }
      continue;
    }
    if (hasBall && carrier === p) {
      // Dribble at goal; shoot when close, pass when crowded.
      const dGoal = dist(p.x, p.y, attackX, CENTRE.y);
      const near = nearestOpponent(world, p);
      if (dGoal < 280 || (dGoal < 380 && world.rng() < dt * diff.shoot * 3)) {
        shootBall(world, p, 0.35 + world.rng() * 0.5);
      } else if (near < 40 && world.rng() < dt * 2.2) {
        passBall(world, p);
      } else {
        const tx = attackX + (team === 'blue' ? -40 : 40);
        const ty = CENTRE.y + (p.y > CENTRE.y ? -46 : 46) * (p.role === 'fw' ? 0.4 : 1);
        movePlayer(world, p, (tx + p.x) / 2 + (team === 'blue' ? 60 : -60), ty, dt, 1);
      }
      continue;
    }
    if (hasBall) {
      // Support: push up into space ahead of the carrier.
      const ahead = carrier.x + (team === 'blue' ? 130 : -130) * (p.role === 'fw' ? 1 : 0.4);
      movePlayer(world, p, clamp(ahead, PITCH.x + 40, PITCH.x + PITCH.w - 40),
        clamp(carrier.y + (p.hy - CENTRE.y) * 0.9, PITCH.y + 30, PITCH.y + PITCH.h - 30), dt, 0.9);
      continue;
    }
    // No one has it: the nearest outfielder hunts the ball, the rest hold
    // a shifted formation between the ball and their own goal.
    const hunter = nearestOutfielder(world, team);
    if (hunter === p) {
      const lead = 0.18;
      movePlayer(world, p, ball.x + ball.vx * lead, ball.y + ball.vy * lead, dt, 0.92 * diff.ai);
    } else {
      const shift = (ball.x - CENTRE.x) * 0.35;
      const tx = clamp(p.hx + shift, PITCH.x + 30, PITCH.x + PITCH.w - 30);
      const ty = clamp(p.hy + (ball.y - CENTRE.y) * 0.3, PITCH.y + 30, PITCH.y + PITCH.h - 30);
      movePlayer(world, p, tx, ty, dt, 0.85);
    }
  }
}

function nearestOpponent(world, p) {
  let best = Infinity;
  for (const q of world.players) {
    if (q.team === p.team) continue;
    best = Math.min(best, dist(p.x, p.y, q.x, q.y));
  }
  return best;
}

function trySteal(world, defender, owner) {
  if (world.time - defender.stealAt < 0.9) return;
  if (dist(defender.x, defender.y, owner.x, owner.y) > 24) return;
  defender.stealAt = world.time;
  // A standing tackle wins the ball about a quarter of the time; a lunge is surer.
  const lunging = world.time - defender.lungeAt < 0.25;
  if (world.rng() < (lunging ? 0.7 : 0.25)) {
    world.ball.owner = defender;
    world.ball.passTo = null;
    world.ball.vx = defender.vx * 0.4;
    world.ball.vy = defender.vy * 0.4;
  }
}

function goalScored(world, team) {
  world.score[team] += 1;
  world.lastGoal = team;
  world.phase = 'celebrate';
  world.phaseAt = 0;
  world.ball.owner = null;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.events |= EVENT_GOAL;
  // Confetti over the scoring end.
  const gx = team === 'blue' ? PITCH.x + PITCH.w - 60 : PITCH.x + 60;
  const colours = ['#ffd23f', '#2f7fe0', '#e0453a', '#ffffff', '#37b24d'];
  for (let i = 0; i < 130; i += 1) {
    world.confetti.push({
      x: gx + (world.rng() - 0.5) * 220,
      y: CENTRE.y + (world.rng() - 0.5) * 160,
      vx: (world.rng() - 0.5) * 260,
      vy: -80 - world.rng() * 260,
      color: colours[Math.floor(world.rng() * colours.length)],
      life: 1.6 + world.rng() * 0.9,
    });
  }
}

function stepBall(world, dt) {
  const ball = world.ball;
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.face) * 20;
    ball.y = o.y + Math.sin(o.face) * 20;
    ball.vx = o.vx;
    ball.vy = o.vy;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.max(0, 1 - BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  // Goal mouths: crossing the line inside the mouth is a goal.
  if (ball.x - BALL.radius <= PITCH.x) {
    if (ball.y > MOUTH_TOP && ball.y < MOUTH_BOTTOM) { goalScored(world, 'red'); return; }
    ball.x = PITCH.x + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x + BALL.radius >= PITCH.x + PITCH.w) {
    if (ball.y > MOUTH_TOP && ball.y < MOUTH_BOTTOM) { goalScored(world, 'blue'); return; }
    ball.x = PITCH.x + PITCH.w - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y - BALL.radius <= PITCH.y) {
    ball.y = PITCH.y + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + BALL.radius >= PITCH.y + PITCH.h) {
    ball.y = PITCH.y + PITCH.h - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  // Pickups: a loose ball is trapped by the first player who reaches it.
  // The player who just kicked it cannot trap it straight back.
  for (const p of world.players) {
    if (p === ball.lastKicker && world.time - (ball.kickAt ?? -9) < 0.6) continue;
    if (dist(p.x, p.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 3) {
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      const intended = ball.passTo === p;
      const gkCatch = p.role === 'gk' && ballSpeed < 780;
      if (ballSpeed < 430 || intended || gkCatch) {
        ball.owner = p;
        ball.passTo = null;
        ball.vx = 0;
        ball.vy = 0;
        if (p.role === 'gk') p.holdAt = world.time;
        break;
      }
      // A hard shot bounces off the player instead of being trapped.
      ball.vx = -ball.vx * 0.35;
      ball.vy = -ball.vy * 0.35 + (world.rng() - 0.5) * 120;
      p.vx += ball.vx * 0.1;
      break;
    }
  }
}

/**
 * One fixed step. `human` is the human input for the blue side
 * ({mx, my, sprint, shoot, shootHeld, pass, lunge}) or null for autopilot.
 * Returns the event bitmask for this step.
 */
export function stepWorld(world, human, dt = STEP) {
  world.events = 0;
  world.time += dt;
  if (world.phase === 'celebrate') {
    world.phaseAt += dt;
    for (const c of world.confetti) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 420 * dt;
      c.life -= dt;
    }
    world.confetti = world.confetti.filter((c) => c.life > 0);
    if (world.phaseAt > 2.4) {
      // The team that conceded kicks off.
      resetKickoff(world, world.lastGoal === 'blue' ? 'red' : 'blue');
    }
    for (const p of world.players) stepPlayer(world, p, dt);
    return world.events;
  }
  if (world.phase === 'over') return world.events;

  world.phaseAt += dt;
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.phase = 'over';
    world.phaseAt = 0;
    world.events |= EVENT_OVER;
    return world.events;
  }

  const ball = world.ball;
  // Keep the human on the blue outfielder nearest the ball, switching
  // when another blue player is clearly closer.
  const best = nearestOutfielder(world, 'blue');
  if (best && best !== world.controlled) {
    const dBest = dist(best.x, best.y, ball.x, ball.y);
    const dCur = world.controlled ? dist(world.controlled.x, world.controlled.y, ball.x, ball.y) : Infinity;
    if (dBest < dCur - 40 || !world.controlled) world.controlled = best;
  }

  // Human control of the blue side.
  if (human && world.controlled) {
    const c = world.controlled;
    const hasBall = ball.owner === c;
    if (human.shootHeld && hasBall) {
      world.charge = Math.min(1, world.charge + dt / 0.7);
    }
    if (human.shoot && hasBall) {
      shootBall(world, c, world.charge);
      world.charge = 0;
    } else if (human.shoot && !hasBall && world.time - c.lungeAt > 0.9) {
      // Tackle lunge toward the ball.
      c.lungeAt = world.time;
      const d = Math.max(1, dist(c.x, c.y, ball.x, ball.y));
      c.lungeX = (ball.x - c.x) / d;
      c.lungeY = (ball.y - c.y) / d;
    }
    if (human.pass && hasBall) passBall(world, c);
    const lunging = world.time - c.lungeAt < 0.22;
    const mx = human.mx || 0;
    const my = human.my || 0;
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      const speed = (human.sprint ? PLAYER.sprint : PLAYER.speed) * (hasBall ? PLAYER.carry : 1) * (lunging ? 1.5 : 1);
      c.vx += (mx / len) * PLAYER.accel * dt;
      c.vy += (my / len) * PLAYER.accel * dt;
      const sp = Math.hypot(c.vx, c.vy);
      if (sp > speed) { c.vx = (c.vx / sp) * speed; c.vy = (c.vy / sp) * speed; }
      if (sp > 12) c.face = Math.atan2(c.vy, c.vx);
    } else if (lunging) {
      c.vx += c.lungeX * PLAYER.accel * 1.4 * dt;
      c.vy += c.lungeY * PLAYER.accel * 1.4 * dt;
      const sp = Math.hypot(c.vx, c.vy);
      if (sp > PLAYER.sprint * 1.4) { c.vx = (c.vx / sp) * PLAYER.sprint * 1.4; c.vy = (c.vy / sp) * PLAYER.sprint * 1.4; }
    }
    if (world.time - c.tackleAt > 0.3 && ball.owner && ball.owner.team === 'red') {
      // The controlled player tackles when close to a red carrier.
      if (dist(c.x, c.y, ball.owner.x, ball.owner.y) < 26) {
        c.tackleAt = world.time;
        trySteal(world, c, ball.owner);
      }
    }
  }

  // AI runs the red side fully and the blue side except the human-driven
  // player, which the human input above already steered.
  teamBrain(world, 'red', dt);
  teamBrain(world, 'blue', dt, human ? world.controlled : null);
  for (const p of world.players) {
    stepPlayer(world, p, dt);
  }

  // Goalkeeper distribution: after a short hold, play it out.
  for (const p of world.players) {
    if (p.role === 'gk' && ball.owner === p && world.time - p.holdAt > 0.7) {
      passBall(world, p);
    }
  }

  // Defenders steal from a carrier they crowd.
  if (ball.owner) {
    for (const p of world.players) {
      if (p.team === ball.owner.team) continue;
      if (p === world.controlled) continue; // handled by the human tackle
      trySteal(world, p, ball.owner);
      if (!ball.owner) break;
    }
  }

  stepBall(world, dt);
  return world.events;
}

// The autopilot that plays the blue side in the screenshot scenes: it
// drives the controlled player with the same instincts as the red brain,
// steering toward the ball and shooting when in range.
export function autopilotInput(world) {
  const c = world.controlled;
  if (!c) return { mx: 0, my: 0, sprint: false, shoot: false, shootHeld: false, pass: false, lunge: false };
  const ball = world.ball;
  const hasBall = ball.owner === c;
  if (hasBall) {
    const dGoal = dist(c.x, c.y, goalX('blue'), CENTRE.y);
    if (dGoal < 300) return { mx: 0, my: 0, sprint: false, shoot: true, shootHeld: false, pass: false, lunge: false };
    const tx = goalX('blue') - 60;
    const ty = CENTRE.y + (c.y > CENTRE.y ? -40 : 40);
    return steer(c, tx, ty, true);
  }
  const lead = 0.15;
  return steer(c, ball.x + ball.vx * lead, ball.y + ball.vy * lead, false);
}

function steer(c, tx, ty, sprint) {
  const dx = tx - c.x;
  const dy = ty - c.y;
  const d = Math.hypot(dx, dy);
  if (d < 12) return { mx: 0, my: 0, sprint: false, shoot: false, shootHeld: false, pass: false, lunge: false };
  return { mx: dx / d, my: dy / d, sprint, shoot: false, shootHeld: false, pass: false, lunge: false };
}
