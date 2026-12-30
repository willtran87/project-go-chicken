import { courses as platinum } from './platinum.js';
import farm from './farm.js';
import forest from './forest.js';
import kitchen from './kitchen.js';
import stadium from './stadium.js';
import yard from './yard.js';

import { silver } from './silver.js';
import { feather } from './feather.js';

export const CUPS = [
  { id: 'egg', name: 'Golden Egg', tracks: [farm, kitchen, forest, stadium] },
  { id: 'silver', name: 'Silver Egg', tracks: silver },
  { id: 'feather', name: 'Golden Feather', tracks: feather },
  { id: 'platinum', name: 'Platinum', tracks: platinum },
];
export const TRACKS = CUPS.flatMap((c) => c.tracks);
export const ALL = [...TRACKS, yard];
