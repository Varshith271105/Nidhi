/* The collectible bots, in the order they are unlocked. Lucy is yours from the start; every other bot costs coins.
   Each is an original little hero drawn in code, so there are no model files. The first seventeen are drawn one by one
   (web3d/heroes.js); the rest are put together from their row here (web3d/legends.js), rank by rank, each rank grander. The ids are what saved data stores, so they never change; names and looks may.
   Plain data, shared by the game, the screens and the tests. */
(function (root) {
  'use strict';
  const bot = (id, name, role, color) => ({ id, name, role, color });
  const RANKS = ['First friends', 'Shadow Clan', 'Iron Order', 'War Chiefs', 'Royal Court', 'Mythic Sovereigns'];
  // one row: id, name, role, glow colour, armour, cloth, headgear, right hand, left hand
  const rank = (tier, rows) => rows.map(([id, name, role, color, main, cloth, head, right, left]) => ({ id, name, role, color, look: { tier, main, cloth, head, right, left } }));
  const ROSTER = [
    bot('lucy', 'Lucy', 'Your first friend', '#35e0ff'),
    bot('ironclad', 'Rivet', 'Keeps savings bolted down', '#ffb43a'),
    bot('sentinel', 'Beacon', 'Lights the way to your goals', '#6ad0ff'),
    bot('thunder', 'Zappy', 'Full of spark', '#ffe45c'),
    bot('jade', 'Sprout', 'Grows with every deposit', '#7dff8a'),
    bot('prowler', 'Midnight', 'Watches on calm nights', '#a995ff'),
    bot('webranger', 'Dash', 'Quick to note it down', '#ff6b7a'),
    bot('mystic', 'Orbit', 'Thinks in the long run', '#c37bff'),
    bot('tinytitan', 'Pebble', 'Small change adds up', '#ff8f6b'),
    bot('scarlet', 'Ember', 'Warm and watchful', '#ff5a4d'),
    bot('archer', 'Aim', 'Always on target', '#8fe36a'),
    bot('witch', 'Nova', 'Bright ideas', '#ff5ce1'),
    bot('synth', 'Pixel', 'Counts every paisa', '#7df3ff'),
    bot('trickster', 'Clover', 'A bit of luck', '#3dff8a'),
    bot('steelguard', 'Anchor', 'Steady through anything', '#8fb8ff'),
    bot('starcaptain', 'Comet', 'Aims high', '#ffd34d'),
    bot('violettitan', 'Regal', 'The treasure keeper', '#d9a8ff'),
    ...rank(1, [
      ['kage', 'Kage', 'Moves before the bill does', '#ff4d5e', '#1b1d2b', '#b3122e', 'hood', 'katana', ''],
      ['shuri', 'Shuri', 'Small cuts, big savings', '#4dffd9', '#123b3a', '#0e8f7e', 'band', 'shuriken', ''],
      ['kasa', 'Kasa', 'Walks past every sale', '#ffc8a0', '#4a3a30', '#7a1c22', 'strawhat', 'dual', ''],
    ]),
    ...rank(2, [
      ['sirbram', 'Sir Bram', 'First shield of the Iron Order', '#8fc4ff', '#7d8aa3', '#1f4fbf', 'helm', 'sword', 'kite'],
      ['bulwark', 'Bulwark', 'Nothing gets past', '#ffc861', '#4f5a70', '#c07a14', 'horns', 'axe', 'tower'],
      ['grimward', 'Grimward', 'Buries bad habits', '#8dffb0', '#2c2a38', '#3a1a4a', 'skull', 'greatsword', ''],
    ]),
    ...rank(3, [
      ['ragnar', 'Ragnar', 'Raids only his own goals', '#ff7a3a', '#6b3b22', '#8f1b16', 'viking', 'axe', 'round'],
      ['kenji', 'Kenji', 'Blade of the red dawn', '#ff5a4a', '#9e1b22', '#1d1d2c', 'kabuto', 'katana', ''],
      ['temur', 'Temur', 'Rides far, spends little', '#6fffe6', '#1f5a5a', '#8a4a12', 'wild', 'bow', ''],
      ['fenrik', 'Fenrik', 'Hunts needless fees', '#b0d0ff', '#5a6478', '#2a3450', 'wolf', 'daggers', ''],
      ['bamboo', 'Bamboo', 'Huge and patient', '#8dff7a', '#2f6f3f', '#14141c', 'panda', 'staff', ''],
    ]),
    ...rank(4, [
      ['kingaldric', 'King Aldric', 'Rules a tidy purse', '#8fc0ff', '#2346a8', '#a11224', 'crown', 'sword', 'round'],
      ['queenisolde', 'Queen Isolde', 'Keeps the royal ledger', '#f0a0ff', '#7a1f8f', '#3a1560', 'queen', 'sceptre', ''],
      ['emirzafar', 'Emir Zafar', 'The generous saver', '#8affc8', '#0f6b4a', '#c29014', 'turban', 'sword', 'kite'],
      ['queennefra', 'Queen Nefra', 'Sun gold and sharp', '#ffe27a', '#1f7a8f', '#b8860b', 'pharaoh', 'spear', ''],
    ]),
    ...rank(5, [
      ['phoenixempress', 'Phoenix Empress', 'Rises after every big spend', '#ffb42a', '#d8401a', '#8f0f2a', 'phoenix', 'sceptre', ''],
      ['abyssqueen', 'Abyss Queen', 'Deep reserves', '#3affd0', '#0f3a4a', '#2a0f4a', 'jelly', 'trident', ''],
      ['vyrdragonlord', 'Vyr Dragonlord', 'Sits on a mountain of gold', '#ff5a2a', '#8f1418', '#2a0a10', 'dragon', 'hammer', 'tower'],
      ['nidhiprime', 'Nidhi Prime', 'Sovereign of the whole treasure', '#7df3ff', '#f2b81e', '#4a14a0', 'imperial', 'sceptre', 'kite'],
    ]),
  ];
  const api = { ROSTER, RANKS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Roster = api;
})(typeof window !== 'undefined' ? window : globalThis);
