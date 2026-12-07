// Golden Boot Derby: the game loop, screens and input wiring.
// ?shot=start|play|goal|end&seed=N renders one staged scene (used for the
// screenshots); without it, this is the playable match.
import { SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE, STEP, VIEW } from './config.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { sound } from './sound.js';
import { createShotWorld } from './shots.js';
import { EVENT_GOAL, EVENT_OVER, createWorld, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const status = document.getElementById('status');
function announce(text) {
  if (status) status.textContent = text;
}

if (shotName) {
  // Screenshot mode: stage the scene, draw one frame, and say so.
  const { world, screen } = createShotWorld(shotName, seed);
  render(ctx, world, screen, 0.8);
  announce(`Golden Boot Derby, ${shotName} scene. Blues ${world.score.blue}, Reds ${world.score.red}.`);
  window.__shotDone = true;
} else {
  const input = createInput();
  let world = createWorld(1, 'normal');
  let screen = SCREEN_TITLE;
  let last = performance.now();
  let acc = 0;
  let time = 0;

  function startMatch() {
    sound.unlock();
    sound.click();
    world = createWorld((Math.random() * 1e9) | 0, world.difficulty);
    screen = SCREEN_PLAY;
    sound.whistle(1);
    announce(`Kick off! Blues versus Reds, two minutes, ${world.diff.name} difficulty.`);
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;

    if (input.wasPressed('mute')) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      const pickEasy = input.wasPressed('easy');
      const pickNormal = input.wasPressed('normal');
      const pickHard = input.wasPressed('hard');
      if (pickEasy || pickNormal || pickHard) {
        world.difficulty = pickEasy ? 'easy' : pickNormal ? 'normal' : 'hard';
        sound.click();
      }
      if (input.wasPressed('start')) startMatch();
    } else if (screen === SCREEN_PLAY) {
      if (input.wasPressed('pause')) {
        screen = SCREEN_PAUSE;
        sound.click();
        announce('Paused.');
      } else if (input.wasPressed('restart')) {
        startMatch();
      } else {
        const move = input.move();
        const human = {
          mx: move.x,
          my: move.y,
          sprint: move.sprint,
          shoot: input.wasPressed('shoot'),
          shootHeld: input.held('shoot'),
          pass: input.wasPressed('pass'),
          lunge: false,
        };
        acc += dt;
        while (acc >= STEP) {
          const events = stepWorld(world, human, STEP);
          if (events & EVENT_GOAL) {
            const scorer = world.lastGoal === 'blue' ? 'Blues' : 'Reds';
            if (world.lastGoal === 'blue') sound.cheer();
            else sound.groan();
            announce(`Goal! ${scorer} score. Blues ${world.score.blue}, Reds ${world.score.red}.`);
          }
          if (events & EVENT_OVER) {
            screen = SCREEN_OVER;
            sound.whistle(3);
            const { blue, red } = world.score;
            announce(blue > red ? `Full time! Blues win ${blue} to ${red}.` : blue < red ? `Full time! Reds win ${red} to ${blue}.` : `Full time! A ${blue} all draw.`);
          }
          human.shoot = false;
          human.pass = false;
          acc -= STEP;
        }
      }
    } else if (screen === SCREEN_PAUSE) {
      if (input.wasPressed('pause')) {
        screen = SCREEN_PLAY;
        sound.click();
        announce('Resumed.');
      } else if (input.wasPressed('restart')) {
        startMatch();
      }
    } else if (screen === SCREEN_OVER) {
      if (input.wasPressed('restart') || input.wasPressed('start')) startMatch();
    }
    input.endFrame();
    render(ctx, world, screen, time);
    requestAnimationFrame(frame);
  }
  announce('Golden Boot Derby. Press Enter to kick off.');
  requestAnimationFrame(frame);
}
