// Tunable constants for GLOWWORM: the board size, the five mazes, the shape
// of the light, and the palette. Everything visual reads from here.

export const FIELD = { width: 1280, height: 720 };

// size is the grid; braid opens dead ends so the maze is a loop network.
export const LEVELS = [
  { size: 12, braid: 0.0, name: 'The Hatch' },
  { size: 16, braid: 0.04, name: 'The Burrow' },
  { size: 20, braid: 0.08, name: 'The Gloom' },
  { size: 24, braid: 0.12, name: 'The Deep' },
  { size: 28, braid: 0.16, name: 'The Root' },
];

export const LIGHT = { radius: 2, corridor: 4 };

// A ghost light pickup reveals the whole maze for this many seconds.
export const GHOST_LIGHT = { seconds: 4.0 };

export const MOVE = { secondsPerCell: 0.11 };

export const KEY_TO_DIR = { U: 0, R: 1, D: 2, L: 3 };

export const PALETTE = {
  bg: '#070a16',
  fog: '#0a0f22',
  corridorSeen: '#101a30',
  corridorLit: '#182742',
  wallFog: '#0d1526',
  wallSeen: '#1d3a52',
  wallLit: '#3ee6ff',
  worm: '#ffd166',
  wormGlow: 'rgba(255, 209, 102, 0.35)',
  beacon: '#ffcf4d',
  pickup: '#b18cff',
  text: '#e8f0ff',
  muted: '#7f93b8',
  panel: 'rgba(10, 15, 34, 0.88)',
  gold: '#ffcf4d',
  cyan: '#3ee6ff',
};

export const FONT = 'system-ui, "Segoe UI", sans-serif';
export const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace';
