// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, with
// the autopilot driving the blue side the way a player would, so the frame
// is what a real match looks like and the same seed always gives the same
// frame.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './config.js';
import { autopilotInput, createWorld, stepWorld } from './world.js';

const START_SECONDS = 1.5;
const PLAY_SECONDS = 24;
const GOAL_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 60;

/**
 * Set `world` to the named scene (start, play, goal or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    for (let t = 0; t < PLAY_SECONDS; t += SAMPLE) {
      stepWorld(world, autopilotInput(world), SAMPLE);
      if (world.phase === 'over') break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    // Play until someone scores, then freeze mid-celebration.
    for (let t = 0; t < GOAL_LIMIT_SECONDS; t += SAMPLE) {
      stepWorld(world, autopilotInput(world), SAMPLE);
      if (world.phase === 'celebrate') {
        // Let the banner pop and the confetti spread a little.
        for (let i = 0; i < 18; i += 1) stepWorld(world, null, SAMPLE);
        return { screen: SCREEN_PLAY };
      }
      if (world.phase === 'over') break;
    }
    // No goal in the window (very unlikely): settle for a play frame.
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    for (let t = 0; t < END_LIMIT_SECONDS; t += SAMPLE) {
      stepWorld(world, autopilotInput(world), SAMPLE);
      if (world.phase === 'over') break;
    }
    return { screen: SCREEN_OVER };
  }
  for (let t = 0; t < START_SECONDS; t += SAMPLE) {
    stepWorld(world, autopilotInput(world), SAMPLE);
  }
  return { screen: SCREEN_TITLE };
}

export function createShotWorld(name, seed) {
  const world = createWorld(seed, 'normal');
  const staged = stageShot(name, world);
  return { world, screen: staged.screen };
}
