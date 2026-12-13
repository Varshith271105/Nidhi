// What the app sees of the 3D code: window.Nidhi3D.
import { create, botStill } from './bot.js';
import { createRoad } from './road.js';
import { jarStill, jarLive } from './jar.js';

let road = null;
window.Nidhi3D = {
  create,
  botStill,
  jarStill,
  jarLive,
  /** The one journey road, made on first use. Throws when the phone cannot draw 3D. */
  road() { return road || (road = createRoad()); },
  detachRoad() { if (road) road.detach(); },
};
