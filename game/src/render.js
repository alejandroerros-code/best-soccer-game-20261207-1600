// Everything the eye sees: the stadium, the pitch, the players, the ball,
// the scoreboard and the title / pause / full-time screens. All art is
// drawn in code; there are no image assets.
import { GOAL, PITCH, SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE, TEAMS, VIEW } from './config.js';
import { makeRng } from './random.js';

const CENTRE = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
const MOUTH_TOP = CENTRE.y - GOAL.mouth / 2;
const MOUTH_BOTTOM = CENTRE.y + GOAL.mouth / 2;
const NUMBERS = { gk: 1, df: 4, mf: 8, fw: 9 };

// The crowd: seeded dots in the stands, each with a phase for the wave.
const crowdRng = makeRng(20261207);
const CROWD = [];
{
  const colours = ['#f8f9fa', '#ffd23f', '#e0453a', '#2f7fe0', '#37b24d', '#ff922b', '#9775fa', '#f783ac'];
  const rows = [
    { x0: 20, y0: 26, x1: VIEW.width - 20, y1: 96, step: 17 },
    { x0: 20, y0: 656, x1: VIEW.width - 20, y1: 706, step: 17 },
    { x0: 14, y0: 130, x1: 74, y1: 600, step: 15 },
    { x0: VIEW.width - 74, y0: 130, x1: VIEW.width - 14, y1: 600, step: 15 },
  ];
  for (const r of rows) {
    for (let y = r.y0 + 8; y < r.y1; y += 16) {
      for (let x = r.x0 + 8; x < r.x1; x += r.step) {
        if (crowdRng() < 0.18) continue;
        CROWD.push({
          x: x + (crowdRng() - 0.5) * 8,
          y: y + (crowdRng() - 0.5) * 6,
          color: colours[Math.floor(crowdRng() * colours.length)],
          phase: crowdRng() * Math.PI * 2,
          size: 3 + crowdRng() * 2.5,
        });
      }
    }
  }
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, time, celebrating) {
  ctx.fillStyle = '#1d2b45';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Floodlight glow in the corners.
  const glow = ctx.createRadialGradient(60, 20, 10, 60, 20, 260);
  glow.addColorStop(0, 'rgba(255,244,200,0.20)');
  glow.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 320, 200);
  const glow2 = ctx.createRadialGradient(VIEW.width - 60, 20, 10, VIEW.width - 60, 20, 260);
  glow2.addColorStop(0, 'rgba(255,244,200,0.20)');
  glow2.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(VIEW.width - 320, 0, 320, 200);
  // Advertising boards around the pitch.
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(PITCH.x - 14, PITCH.y - 14, PITCH.w + 28, 14);
  ctx.fillRect(PITCH.x - 14, PITCH.y + PITCH.h, PITCH.w + 28, 14);
  ctx.fillStyle = '#e9ecef';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MAKE.FUN  •  GOLDEN BOOT DERBY  •  $100 BOUNTY', CENTRE.x, PITCH.y - 7);
  ctx.fillText('PLAY THE BEAUTIFUL GAME', CENTRE.x, PITCH.y + PITCH.h + 7);
  // The crowd, bouncing on a goal.
  for (const fan of CROWD) {
    const wave = celebrating ? Math.sin(time * 9 + fan.phase) * 5 : Math.sin(time * 1.6 + fan.phase) * 1.2;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y + wave, fan.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 14;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8a3e';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(CENTRE.x, PITCH.y);
  ctx.lineTo(CENTRE.x, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), CENTRE.y - 130, 150, 260);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), CENTRE.y - 78, 62, 156);
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    ctx.beginPath();
    ctx.arc(x0, PITCH.y, 16, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0, PITCH.y + PITCH.h, 16, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
  // Goals: white posts and a net.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, gx + dir * GOAL.depth), MOUTH_TOP, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx + dir * (GOAL.depth * i) / 4, MOUTH_TOP);
      ctx.lineTo(gx + dir * (GOAL.depth * i) / 4, MOUTH_BOTTOM);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx, MOUTH_TOP + (GOAL.mouth * i) / 6);
      ctx.lineTo(gx + dir * GOAL.depth, MOUTH_TOP + (GOAL.mouth * i) / 6);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, MOUTH_TOP);
    ctx.lineTo(gx, MOUTH_BOTTOM);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx, MOUTH_TOP);
    ctx.lineTo(gx + dir * GOAL.depth, MOUTH_TOP);
    ctx.moveTo(gx, MOUTH_BOTTOM);
    ctx.lineTo(gx + dir * GOAL.depth, MOUTH_BOTTOM);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, isControlled, time) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 10, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Control ring for the human's player.
  if (isControlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 30);
    ctx.lineTo(p.x - 6, p.y - 40);
    ctx.lineTo(p.x + 6, p.y - 40);
    ctx.closePath();
    ctx.fill();
  }
  // Body: shirt, shorts, head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.face) * 4, p.y + Math.sin(p.face) * 4 - 4, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(NUMBERS[p.role]), p.x, p.y + 1);
  if (p.role === 'gk') {
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.fillText('GK', p.x, p.y - 22);
  }
}

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 5, 7, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#343a40';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#343a40';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, world, screen) {
  // Scoreboard.
  const bw = 460;
  const bx = CENTRE.x - bw / 2;
  ctx.fillStyle = 'rgba(11,21,38,0.92)';
  roundRect(ctx, bx, 8, bw, 46, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS.blue.shirt;
  ctx.fillRect(bx + 14, 20, 22, 22);
  ctx.fillStyle = TEAMS.red.shirt;
  ctx.fillRect(bx + bw - 36, 20, 22, 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${TEAMS.blue.short}  ${world.score.blue} — ${world.score.red}  ${TEAMS.red.short}`, CENTRE.x, 31);
  // Clock in the bar's right half, clear of the score.
  ctx.fillStyle = world.clock <= 10 && screen === SCREEN_PLAY ? '#ff6b6b' : '#ffd23f';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(fmtClock(world.clock), bx + bw - 52, 31);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#adb5bd';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(world.diff.name.toUpperCase(), bx + 46, 31);
  // Shot-power meter while charging.
  if (world.charge > 0) {
    const mw = 180;
    const mx = CENTRE.x - mw / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, mx - 4, 62, mw + 8, 16, 8);
    ctx.fill();
    ctx.fillStyle = world.charge > 0.75 ? '#ff6b6b' : '#ffd23f';
    roundRect(ctx, mx, 65, mw * world.charge, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHOT POWER', CENTRE.x, 60);
  }
}

function drawHints(ctx) {
  ctx.fillStyle = 'rgba(11,21,38,0.75)';
  ctx.fillRect(0, VIEW.height - 26, VIEW.width, 26);
  ctx.fillStyle = '#dee2e6';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD / Arrows — move    •    SPACE — shoot (hold to charge) / tackle    •    X — pass    •    SHIFT — sprint    •    P — pause    •    R — restart    •    M — mute', CENTRE.x, VIEW.height - 13);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(11,21,38,0.92)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(8,14,26,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 300, 130, 680, 440);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('GOLDEN BOOT', 640, 205);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('DERBY', 640, 265);
  ctx.fillStyle = '#adb5bd';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Four-a-side arcade soccer  •  two minutes  •  most goals wins', 640, 305);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('Difficulty — press 1, 2 or 3', 640, 350);
  for (const [i, key] of ['easy', 'normal', 'hard'].entries()) {
    const x = 490 + i * 150;
    const active = world.difficulty === key;
    ctx.fillStyle = active ? '#ffd23f' : 'rgba(255,255,255,0.14)';
    roundRect(ctx, x, 368, 130, 40, 9);
    ctx.fill();
    ctx.fillStyle = active ? '#111111' : '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`${i + 1} · ${key[0].toUpperCase()}${key.slice(1)}`, x + 65, 389);
  }
  ctx.fillStyle = '#dee2e6';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('You are the Blues. Control the ringed player nearest the ball.', 640, 440);
  ctx.fillText('SPACE shoots (hold to charge) or tackles  •  X passes  •  SHIFT sprints', 640, 466);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press ENTER to kick off', 640, 520);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,14,26,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 440, 260, 400, 180);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.fillText('PAUSED', 640, 320);
  ctx.fillStyle = '#adb5bd';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('P or Esc to resume  •  R to restart', 640, 360);
  ctx.fillText('M to mute the sound', 640, 388);
}

function drawOver(ctx, world) {
  ctx.fillStyle = 'rgba(8,14,26,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 340, 150, 600, 380);
  ctx.textAlign = 'center';
  const { blue, red } = world.score;
  const result = blue > red ? 'BLUES WIN!' : blue < red ? 'REDS WIN!' : 'IT’S A DRAW!';
  ctx.fillStyle = blue >= red ? '#2f7fe0' : '#e0453a';
  if (blue === red) ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText(result, 640, 225);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText(`${blue} — ${red}`, 640, 315);
  ctx.fillStyle = '#adb5bd';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Full time at Golden Boot Derby', 640, 355);
  ctx.fillText('Blues vs Reds  •  two minutes, no extra time', 640, 383);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R to play again', 640, 460);
}

export function render(ctx, world, screen, time) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  const celebrating = world.phase === 'celebrate';
  drawStands(ctx, time, celebrating);
  drawPitch(ctx);
  // Players: draw the ball carrier last so the ball sits on top.
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    drawPlayer(ctx, p, screen === SCREEN_PLAY && p === world.controlled, time);
  }
  drawBall(ctx, world.ball);
  // Confetti over a goal celebration.
  for (const c of world.confetti) {
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x, c.y, 6, 9);
  }
  ctx.globalAlpha = 1;
  // Goal banner.
  if (celebrating) {
    const pop = Math.min(1, world.phaseAt * 4);
    ctx.save();
    ctx.translate(CENTRE.x, 300);
    ctx.scale(pop, pop);
    ctx.fillStyle = 'rgba(11,21,38,0.9)';
    roundRect(ctx, -230, -52, 460, 104, 16);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('GOAL!', 0, 4);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    const scorer = world.lastGoal === 'blue' ? TEAMS.blue.name : TEAMS.red.name;
    ctx.fillText(`${scorer} score — ${world.score.blue} : ${world.score.red}`, 0, 36);
    ctx.restore();
  }
  drawHud(ctx, world, screen);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (screen === SCREEN_PAUSE) drawPause(ctx);
  if (screen === SCREEN_OVER) drawOver(ctx, world);
  if (screen === SCREEN_PLAY) drawHints(ctx);
}
