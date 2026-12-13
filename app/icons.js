/* The app's own line icons (24×24). An icon value is either "i:name" (drawn here) or an emoji the person typed. */
(function (root) {
  'use strict';
  const P = {
    food: '<path d="M3 11h18a9 9 0 0 1-18 0zM8 21h8M9 4c-1 1.5 1 2.5 0 4M13 3c-1 1.5 1 2.5 0 4M17 4c-1 1.5 1 2.5 0 4"/>',
    coffee: '<path d="M4 9h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"/>',
    cart: '<path d="M3 4h2l2.5 11h10l2-8H6.5"/><circle cx="9" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>',
    people: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 5.5a3 3 0 0 1 0 5.500M17.500 14a6 6 0 0 1 3.500 6"/>',
    car: '<path d="M5 11l2-5h10l2 5M4 11h16v6H4zM6 17v2M18 17v2M7.5 14h.01M16.5 14h.01"/>',
    bus: '<path d="M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v12H5zM5 11h14M8 17v3M16 17v3M8.500 14h.01M15.500 14h.01"/>',
    bike: '<circle cx="6" cy="17" r="3.500"/><circle cx="18" cy="17" r="3.500"/><path d="M6 17l4-8h5l3 8M10 9l3 8H6M14 6h3"/>',
    fuel: '<path d="M5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16M3 21h13M5 10h9M14 8h3l2 3v6a1.500 1.500 0 0 1-3 0v-3h-2"/>',
    plane: '<path d="M10.500 3.500a1.500 1.500 0 0 1 3 0V9l7 4v2l-7-2v5l2 1.500V21l-3.500-1-3.500 1v-1.500l2-1.500v-5l-7 2v-2l7-4z"/>',
    home: '<path d="M3 11l9-7 9 7M5 9.500V20h14V9.500M10 20v-6h4v6"/>',
    bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
    water: '<path d="M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z"/>',
    wifi: '<path d="M2.500 9a14 14 0 0 1 19 0M5.500 12.500a9.500 9.500 0 0 1 13 0M8.500 16a5 5 0 0 1 7 0M12 19.500h.01"/>',
    phone: '<rect x="7" y="2.500" width="10" height="19" rx="2.500"/><path d="M11 18.500h2"/>',
    laptop: '<rect x="5" y="5" width="14" height="10" rx="1.500"/><path d="M2.500 19h19"/>',
    shirt: '<path d="M9 4L4 6.500 2.500 11l3.500 1v8h12v-8l3.500-1L20 6.500 15 4a3 3 0 0 1-6 0z"/>',
    health: '<path d="M12 20S3.500 15 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2c0 6-8.500 11-8.500 11z"/><path d="M7 12h3l1.500-2.500 2 5L15 12h2"/>',
    dumbbell: '<path d="M6.500 7v10M17.500 7v10M3.500 9.500v5M20.500 9.500v5M6.500 12h11"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2zM4 20a2 2 0 0 0 2 1h13v-3M8 7h7"/>',
    cap: '<path d="M2.500 9L12 4.500 21.500 9 12 13.500zM6.500 11v5c3 3 8 3 11 0v-5M21.500 9v6"/>',
    gift: '<path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7C10 3 6 3.500 7 6c.5 1 3 1 5 1zM12 7c2-4 6-3.500 5-1-.500 1-3 1-5 1z"/>',
    tag: '<path d="M3.500 12V4.500A1 1 0 0 1 4.500 3.500H12l8.500 8.500-8.500 8.500zM8 8h.01"/>',
    card: '<rect x="3" y="5.500" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
    piggy: '<path d="M5 12a7 6 0 0 1 9-5.500L18 5v3.500a6 6 0 0 1 1.500 2.500H21v4h-2a7 6 0 0 1-2 2.500V20h-3v-1.500h-4V20H7v-3a6 6 0 0 1-2-5zM15.500 11h.01M3 10c0 1.500 1 2 2 2"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    wallet: '<path d="M4 7a2 2 0 0 1 2-2h11v3M4 7v11a2 2 0 0 0 2 2h14V8H6a2 2 0 0 1-2-1zM16 14h.01"/>',
    briefcase: '<rect x="3" y="7.500" width="18" height="12.500" rx="2"/><path d="M9 7.500V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2.500M3 13h18"/>',
    cash: '<rect x="2.500" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.800"/><path d="M6 12h.01M18 12h.01"/>',
    award: '<circle cx="12" cy="9" r="5.500"/><path d="M8.500 13.500L7 21l5-2.500L17 21l-1.500-7.500"/>',
    sparkle: '<path d="M12 3l2 6.500L20.500 12 14 14.500 12 21l-2-6.500L3.500 12 10 9.500z"/>',
    paw: '<circle cx="6" cy="10" r="1.800"/><circle cx="10" cy="5.500" r="1.800"/><circle cx="15" cy="5.500" r="1.800"/><circle cx="18.500" cy="10" r="1.800"/><path d="M12 11c-3 0-6 4.500-5 7s3 1 5 1 4 1.500 5-1-2-7-5-7z"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="17.500" cy="16" r="2.500"/>',
    game: '<path d="M7 8h10a5 5 0 0 1 4.500 7c-.500 2-2.500 3-4 1.500L15 14H9l-2.500 2.500c-1.500 1.500-3.500.5-4-1.500A5 5 0 0 1 7 8zM7 10.500v3M5.500 12h3M16 11h.01M18 13h.01"/>',
    baby: '<circle cx="12" cy="12" r="8.500"/><path d="M9 10.500h.01M15 10.500h.01M9 15c1.500 1.500 4.500 1.500 6 0M12 3.500c2 0 2 3 0 3"/>',
    tools: '<path d="M14.500 6.500a4 4 0 0 0 5 5L11 20a2.100 2.100 0 0 1-3-3l8.500-8.500M14.500 6.500A4 4 0 0 1 19 4l-2.500 2.500 1 1L20 5a4 4 0 0 1-.500 6.500"/>',
    ring: '<circle cx="12" cy="15" r="6"/><path d="M9.500 9.500L8 5.500 10 3h4l2 2.500-1.500 4"/>',
    shield: '<path d="M12 3l8 3v5.500c0 5-3.500 8-8 9.500-4.500-1.500-8-4.500-8-9.500V6z"/>',
    palm: '<path d="M12 9c1 3 1 8-1 12M12 9C9 6 5 6.500 3.500 10c3-1.500 6-1 8.500-1zM12 9c3-3 7-2.500 8.500 1-3-1.500-6-1-8.500-1zM12 9c-1-3 1-6 4-6-1.500 2-2 4-4 6zM6 21h12"/>',
    jar: '<path d="M8 3h8v3H8zM7 8a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2zM7 12h10"/>',
    star: '<path d="M12 3.500l2.600 5.300 5.900.900-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.900z"/>',
    // app controls
    list: '<path d="M8.500 6h12M8.500 12h12M8.500 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    coin: '<circle cx="12" cy="12" r="8.500"/><path d="M14.500 9.500c-.500-1-4.500-1.500-4.500 1s4.500 1.500 4.500 4-4 2-5 .500M12 7v10"/>',
    lock: '<rect x="5" y="10.500" width="14" height="10" rx="2"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3M12 14.500v2"/>',
    clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
    bot: '<rect x="4.500" y="8" width="15" height="11" rx="3"/><path d="M12 8V4.500M9 13h.01M15 13h.01M9.500 16h5M2.500 12v3M21.500 12v3"/>',
    chest: '<path d="M4 10a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v9H4zM4 12h16M10.500 12v3h3v-3"/>',
    film: '<rect x="3.500" y="5" width="17" height="14" rx="2"/><path d="M10 9.500l5 2.500-5 2.500z"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.500c0 3 1.500 4.500 3.800 4.500M16 6h3.500c0 3-1.500 4.500-3.800 4.500M12 13v4M8 20h8M10 17h4"/>',
    bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500a2 2 0 0 0 4 0"/>',
    inbox: '<path d="M4 13l2.500-8h11l2.500 8v6H4zM4 13h5l1 2.500h4l1-2.500h5"/>',
    disk: '<path d="M5 4h11l4 4v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 4v5h7V4M8 20v-6h8v6"/>',
    folder: '<path d="M3.500 6.500a1.500 1.500 0 0 1 1.500-1.500h4.500l2 2.500H19a1.500 1.500 0 0 1 1.500 1.500v8.500A1.500 1.500 0 0 1 19 19H5a1.500 1.500 0 0 1-1.500-1.500z"/>',
    upload: '<path d="M12 15V4M7.500 8L12 3.500 16.500 8M4.500 15v4.500h15V15"/>',
    download: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M4.500 19.500h15"/>',
    share: '<circle cx="18" cy="5.500" r="2.500"/><circle cx="6" cy="12" r="2.500"/><circle cx="18" cy="18.500" r="2.500"/><path d="M8.200 10.800l7.600-4.100M8.200 13.200l7.600 4.100"/>',
    table: '<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><path d="M3.500 9.500h17M3.500 14.500h17M9.500 9.500v10"/>',
    file: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
    trash: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/>',
    recycle: '<path d="M7.500 8.500L10 4.500a2.300 2.300 0 0 1 4 0l1.500 2.500M19 12l1.500 3a2.300 2.300 0 0 1-2 3.500H14M8 18.500H5.500a2.300 2.300 0 0 1-2-3.500L5 12M13 7h3V4M16 16l-2.500 2.500L16 21M2.500 12.500L5 12l.7 2.700"/>',
    check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    play: '<path d="M8 5l11 7-11 7z"/>',
    pause: '<path d="M9 5v14M15 5v14"/>',
    alert: '<path d="M12 4l9 16H3zM12 10v4M12 17.200h.01"/>',
    search: '<circle cx="11" cy="11" r="6.500"/><path d="M20 20l-4.200-4.200"/>',
    flag: '<path d="M6 21V4M6 4h12l-2.500 4L18 12H6"/>',
  };
  // What the person can choose from.
  const PICK = {
    expense: ['food', 'coffee', 'cart', 'people', 'car', 'bus', 'bike', 'fuel', 'plane', 'home', 'bolt', 'water', 'wifi', 'phone', 'shirt', 'health', 'dumbbell', 'book', 'gift', 'card', 'piggy', 'trend', 'paw', 'baby', 'music', 'game', 'tools', 'shield', 'sparkle', 'tag'],
    income: ['wallet', 'briefcase', 'cash', 'award', 'gift', 'trend', 'home', 'piggy', 'coin', 'laptop', 'sparkle', 'tag'],
    jar: ['jar', 'phone', 'bike', 'car', 'plane', 'home', 'cap', 'ring', 'shield', 'palm', 'laptop', 'gift', 'health', 'baby', 'star'],
  };
  // The built-in categories, and the emoji they used to carry.
  const DEFAULTS = {
    food: ['food', '🍜'], social: ['people', '👬'], transport: ['car', '🚖'], household: ['home', '🪑'], apparel: ['shirt', '🧥'], health: ['health', '🧘'],
    edu: ['book', '📙'], gift: ['gift', '🎁'], other: ['tag', ''], emi: ['card', ''], savings: ['piggy', '🪙'], appu: ['sparkle', '😶‍🌫️'], invest: ['trend', '📈'], bills: ['phone', '📱'],
    allowance: ['wallet', '🤑'], salary: ['briefcase', '💰'], petty: ['cash', '💵'], bonus: ['award', '🥇'], iother: ['tag', ''],
  };
  const OLD_JARS = { '🫙': 'jar', '📱': 'phone', '🏍️': 'bike', '✈️': 'plane', '🏠': 'home', '🎓': 'cap', '💍': 'ring', '🛡️': 'shield', '🌴': 'palm', '💻': 'laptop' };

  const bare = (s) => String(s || '').replace(/️/g, '');
  const upgradeCategory = (c) => { const d = DEFAULTS[c.id]; return d && d[1] && bare(c.icon).startsWith(bare(d[1]).slice(0, 2)) ? 'i:' + d[0] : c.icon; };
  const upgradeJar = (icon) => { const hit = Object.keys(OLD_JARS).find((k) => bare(k) === bare(icon)); return hit ? 'i:' + OLD_JARS[hit] : icon; };
  const isName = (v) => typeof v === 'string' && v.startsWith('i:') && Object.prototype.hasOwnProperty.call(P, v.slice(2));
  // Full colour where there is a colour drawing; the small controls (close, tick, play, pause) stay one colour.
  const COLOR = typeof module !== 'undefined' && module.exports ? require('./icons-color.js') : root.ColorIcons;
  const svg = (name, cls) => {
    const colour = COLOR[name], extra = (colour ? ' co' : '') + (cls ? ' ' + cls : '');
    return `<svg class="ic${extra}" viewBox="0 0 ${colour ? '32 32' : '24 24'}" aria-hidden="true">${colour || P[name] || COLOR.tag}</svg>`;
  };
  const escape = (s) => String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  // HTML for a stored value: a drawn icon, the person's emoji, or the fallback icon.
  const of = (value, fallback) => (isName(value) ? svg(value.slice(2)) : value ? `<span class="emo">${escape(value)}</span>` : svg(fallback || 'tag'));
  // For places that can only hold plain text (chart labels, drop-downs): the emoji if there is one, else nothing.
  const text = (value) => (value && !String(value).startsWith('i:') ? value + ' ' : '');

  const api = { svg, of, text, isName, PICK, DEFAULTS, upgradeCategory, upgradeJar, names: Object.keys(P) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Icons = api;
})(typeof window !== 'undefined' ? window : globalThis);
