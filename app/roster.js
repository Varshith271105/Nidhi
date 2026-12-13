/* The collectible bots, in the order they are unlocked. Lucy is yours from the start; every other bot costs coins.
   Each has its own 3D model (models/<id>.glb, built by lucy/make-bots.mjs). Original chibi heroes in the spirit of the classic
   archetypes, with their own names. Plain data, so it is shared by the game, the screens and the tests. */
(function (root) {
  'use strict';
  const ROSTER = [
    { id: 'lucy', name: 'Lucy', role: 'Your first friend', color: '#6ee7ff' },
    { id: 'ironclad', name: 'Ironclad', role: 'The armoured genius', color: '#f2b705' },
    { id: 'sentinel', name: 'Star Sentinel', role: 'The shield soldier', color: '#5b8cff' },
    { id: 'thunder', name: 'Thunder Warden', role: 'The storm lord', color: '#e0b030' },
    { id: 'jade', name: 'Jade Giant', role: 'The green giant', color: '#5da83a' },
    { id: 'prowler', name: 'Night Prowler', role: 'The panther guardian', color: '#b8bccd' },
    { id: 'webranger', name: 'Web Ranger', role: 'The wall-crawler', color: '#ff4a58' },
    { id: 'mystic', name: 'Mystic Sage', role: 'The sorcerer', color: '#b06bff' },
    { id: 'tinytitan', name: 'Tiny Titan', role: 'The pocket powerhouse', color: '#ff5a5a' },
    { id: 'scarlet', name: 'Scarlet Spy', role: 'The red-haired agent', color: '#ff3b3b' },
    { id: 'archer', name: 'Hooded Archer', role: 'The sharpshooter', color: '#c79bff' },
    { id: 'witch', name: 'Crimson Witch', role: 'The chaos weaver', color: '#ff4fd8' },
    { id: 'synth', name: 'Synth', role: 'The living android', color: '#fff0a0' },
    { id: 'trickster', name: 'Verdant Trickster', role: 'The silver tongue', color: '#2aff7a' },
    { id: 'steelguard', name: 'Steel Guard', role: 'The iron veteran', color: '#6ab8ff' },
    { id: 'starcaptain', name: 'Star Captain', role: 'The cosmic flyer', color: '#ffd34d' },
    { id: 'violettitan', name: 'Violet Titan', role: 'The mad conqueror', color: '#8a52c8' },
  ];
  const api = { ROSTER };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Roster = api;
})(typeof window !== 'undefined' ? window : globalThis);
