// Golden Boot Derby: a 4-v-4 arcade soccer match in a desktop browser.
// Canvas, plain static files, no libraries, no network. You control the blue
// player nearest the ball against a red AI side; each side has a goalkeeper.
// Two-minute matches, kick-offs, goal celebrations, full-time whistle.
export const VIEW = { width: 1280, height: 720 };

// The pitch, inside the stands. Goals sit on the left (blue defends) and
// right (red defends) touchlines.
export const PITCH = { x: 96, y: 118, w: 1088, h: 512 };
export const GOAL = { mouth: 150, depth: 26 };
export const MATCH_SECONDS = 120;
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 13,
  speed: 190, // px/s on the ball-free run
  sprint: 262,
  carry: 0.95, // ball carrier runs a little slower
  accel: 2400,
};

export const BALL = { radius: 7, friction: 1.15, maxSpeed: 900 };

export const TEAMS = {
  blue: { name: 'BLUES', short: 'BLU', shirt: '#2f7fe0', trim: '#ffffff', dark: '#1c4f9e' },
  red: { name: 'REDS', short: 'RED', shirt: '#e0453a', trim: '#ffffff', dark: '#9e2b22' },
};

// Screens the renderer can draw over the world.
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

export const DIFFICULTY = {
  easy: { label: 'Easy', ai: 0.82, gk: 0.85, shoot: 0.7, name: 'Easy' },
  normal: { label: 'Normal', ai: 1.0, gk: 1.0, shoot: 1.1, name: 'Normal' },
  hard: { label: 'Hard', ai: 1.16, gk: 1.12, shoot: 1.6, name: 'Hard' },
};
