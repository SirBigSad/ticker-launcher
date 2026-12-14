/* Ticker Launcher, Orbit style: the home screen.
   window.Native is the phone (android/java/MainActivity.java); window.T is how the phone calls back. */
(function () {
  'use strict';

  const C = window.Core;
  const GL = window.Glyphs;
  const BUILD = '__BUILD__';
  const N = window.Native || null;
  const STORE = 'ticker.v1';
  const $ = (id) => document.getElementById(id);

  // ---- talking to the phone ----------------------------------------------------------
  function call(name) {
    const args = Array.prototype.slice.call(arguments, 1);
    try { return N && typeof N[name] === 'function' ? N[name].apply(N, args) : null; } catch (e) { return null; }
  }
  function ask(name, fallback) {
    const raw = call.apply(null, [name].concat(Array.prototype.slice.call(arguments, 2)));
    if (raw == null || raw === '') return fallback;
    try { return JSON.parse(raw); } catch (e) { return fallback; }
  }

  // ---- small helpers -----------------------------------------------------------------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const svg = (d, size, sw) => '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  const fill = (d, size) => '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + d + '"/></svg>';
  const I = {
    search: 'M11 4a7 7 0 1 1 0 14a7 7 0 1 1 0-14z M20 20l-4-4',
    close: 'M6 6l12 12 M18 6L6 18',
    add: 'M12 5v14 M5 12h14',
    minus: 'M6 12h12',
    up: 'M12 19V5 M6 11l6-6 6 6',
    down: 'M12 5v14 M6 13l6 6 6-6',
    chevdown: 'M6 9l6 6 6-6',
    hand: 'M9 11V5a2 2 0 0 1 4 0v5 M13 10V8a2 2 0 0 1 4 0v4 M17 11a2 2 0 0 1 4 0v3a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.5L5 14a2 2 0 0 1 3.4-2l.6 1',
    folder: 'M3 7h6l2 2h10v10H3z',
    phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
    web: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18',
    person: 'M12 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8z M4 21a8 8 0 0 1 16 0',
    check: 'M5 12l5 5 9-10',
    send: 'M4 12l16-8-6 16-3-7z',
    trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13',
    copy: 'M9 9h11v11H9z M5 15H4V4h11v1',
    gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z M12 2v3 M12 19v3 M4.9 4.9l2.1 2.1 M17 17l2.1 2.1 M2 12h3 M19 12h3 M4.9 19.1L7 17 M17 7l2.1-2.1',
    equals: 'M5 9h14 M5 15h14',
    swap: 'M7 7h12l-3-3 M17 17H5l3 3',
    music: 'M9 18V6l11-2v12 M9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0z M20 16a3 3 0 1 1-6 0a3 3 0 1 1 6 0z',
    cloud: 'M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z',
    next: 'M5 5l10 7-10 7z M17 5h2v14h-2z',
    play: 'M8 5v14l11-7z',
    pause: 'M6 5h4v14H6z M14 5h4v14h-4z',
    bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z M10 21h4',
    dock: 'M3 16h18v4H3z M8 4h8v8H8z',
    groups: 'M4 5h7v7H4z M13 5h7v7h-7z M4 14h7v6H4z M13 14h7v6h-7z',
    info: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 11v6 M12 7.5v.5',
    pin: 'M9 4h6l-1 5 4 3v2H6v-2l4-3z M12 14v7',
    unpin: 'M9 4h6l-1 5 4 3v2H6v-2l4-3z M12 14v7 M4 4l16 16',
    star: 'M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z',
    open: 'M14 4h6v6 M20 4l-9 9 M18 14v6H4V6h6',
    pencil: 'M4 20h4L19 9l-4-4L4 16z M13 7l4 4',
    out: 'M15 12H3 M9 6l-6 6 6 6 M21 4v16',
    timer: 'M12 8v5l3 2 M9 2h6 M12 5a8 8 0 1 0 0 16a8 8 0 1 0 0-16z',
    alarm: 'M12 8v5l3 2 M12 5a8 8 0 1 0 0 16a8 8 0 1 0 0-16z M5 3L2 6 M19 3l3 3',
    msg: 'M4 5h16v11H9l-5 4z',
    eyeoff: 'M3 12s3.5-6 9-6c1.6 0 3 .5 4.2 1.2 M21 12s-3.5 6-9 6c-1.6 0-3-.5-4.2-1.2 M4 4l16 16',
    eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
    leaf: 'M5 19c0-8 6-14 15-14 0 9-6 15-14 15 M5 19l7-7',
    finger: 'M7 11a5 5 0 0 1 10 0v2 M12 11v4c0 2-.6 4-2 5.5 M9.5 13.5c0 2.5-.7 4.5-2 6 M14.5 13c0 3-.5 5.5-1.5 7.5 M4.5 9a8 8 0 0 1 15 0 M17 16.5c-.2 1.3-.6 2.5-1 3.5',
    pkg: 'M3 7.5l9-4.5 9 4.5v9l-9 4.5-9-4.5z M3 7.5l9 4.5 9-4.5 M12 12v9 M7.5 5.2l9 4.6',
    nav: 'M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z M12 7a2 2 0 1 0 0 4a2 2 0 1 0 0-4z',
    mail: 'M3 6h18v12H3z M3 7l9 6 9-6',
    squiggle: 'M3 15c2-6 5-6 6 0s4 6 6 0 4-6 6 0',
    dust: 'M4 18h16 M6 14l2-2 M11 13l1-3 M16 14l2-2 M8 9l1-2 M14 9l2-2',
    bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
    share: 'M12 15V3 M7 8l5-5 5 5 M5 12v8h14v-8',
    chart: 'M4 20V10 M10 20V4 M16 20v-7 M21 20H3',
    crop: 'M4 9V5h4 M16 5h4v4 M20 15v4h-4 M8 19H4v-4',
    keyw: 'M14 7a4 4 0 1 1 0 8a4 4 0 1 1 0-8z M10.5 13.5L3 21 M6 18l2.5 2.5',
    palette: 'M12 3a9 9 0 1 0 0 18c1.2 0 2-1 2-2s-.6-1.6-.6-2.4c0-1 .8-1.6 1.8-1.6H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z M7.5 11.5h.01 M10 7.5h.01 M14.5 7.5h.01 M17 11h.01'
  };
  const iconUrl = (a) => '/icon/' + encodeURIComponent(a.p) + '/' + encodeURIComponent(a.c || 'app') + '.png';
  const fmtTime = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  let toastTimer = null;
  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
  }

  // ---- saved settings ----------------------------------------------------------------
  let state;
  try { state = C.load(localStorage.getItem(STORE)); } catch (e) { state = C.defaults(); }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* storage unavailable */ } }
  function buzz(kind) { if (state.haptics !== 'off') call('buzz', kind, state.haptics); }

  // ---- what the phone tells us -------------------------------------------------------
  let apps = [];      // the apps you see: everything but hidden ones
  let allApps = [];   // every app, hidden ones included
  let byKey = {};
  let byPkg = {};
  let status = {};
  let usage = {};
  let notifs = {};
  let media = {};
  let mediaAt = 0;
  let mediaPending = null;   // what we just asked the player to do, until it catches up
  let mediaHidden = null;    // { key, paused } after the card is swiped away
  let leftAt = 0;            // when we last opened an app, for the coming-back animation

  function loadApps() {
    const list = ask('apps', []);
    allApps = Array.isArray(list) ? list.filter(C.isApp).map((a) => ({
      p: a.p, c: a.c, o: String(a.l || a.p), l: String(a.l || a.p), cat: typeof a.cat === 'number' ? a.cat : -1, sys: a.sys === true
    })) : [];
    byKey = {};
    byPkg = {};
    allApps.forEach((a) => {
      byKey[C.key(a)] = a;
      if (!byPkg[a.p]) byPkg[a.p] = a;
    });
    if (allApps.length) {
      C.seed(state, allApps, ask('defaults', {}));
      C.prune(state, allApps);
      save();
    }
    syncApps();
  }
  // Your own names, A to Z order, and hidden apps taken out of the list you see.
  function syncApps() {
    allApps.forEach((a) => { a.l = state.names[a.p] || a.o; });
    allApps = C.sortApps(allApps);
    const hid = {};
    state.hidden.forEach((p) => { hid[p] = true; });
    apps = allApps.filter((a) => !hid[a.p]);
  }
  const isHidden = (p) => state.hidden.indexOf(p) >= 0;
  // Ticker's own record of which hour you open each app, for the For now group.
  const HOURS = 'ticker.hours';
  function launchLog() {
    try { return JSON.parse(localStorage.getItem(HOURS) || '{}') || {}; } catch (e) { return {}; }
  }
  function logLaunch(p) {
    try { localStorage.setItem(HOURS, JSON.stringify(C.logHour(launchLog(), p, new Date().getHours()))); } catch (e) { /* storage full */ }
    opensCache = readOpens();
    opensCache[p] = Date.now();
    try { localStorage.setItem(LASTOPEN, JSON.stringify(opensCache)); } catch (e) { /* storage full */ }
  }
  const nowApps = () => C.forNow(hourly, launchLog(), new Date().getHours(), apps, 10);
  const mediaKeyOf = (m) => (m && m.title ? m.pkg + '|' + m.title : '');
  function loadMedia() {
    const m = status.notif ? ask('media', {}) || {} : {};
    const p = mediaPending;
    if (p && Date.now() < p.until && mediaKeyOf(m) === p.key && !!m.playing !== p.playing) return; // the player hasn't caught up yet
    mediaPending = null;
    media = m;
    mediaAt = Date.now();
  }
  let hourly = {};
  let idle = {};        // days since each app was last opened, from Android
  let opensCache = {};  // when Ticker last opened each app
  let ages = {};        // the oldest waiting notification of each app
  const LASTOPEN = 'ticker.lastopen';
  function readOpens() {
    try { return JSON.parse(localStorage.getItem(LASTOPEN) || '{}') || {}; } catch (e) { return {}; }
  }
  let inboxNow = [];    // every waiting notification, for the moons and for the pet's summary
  function loadAges() {
    ages = {};
    const d = status.notif ? ask('inbox', []) : [];
    inboxNow = Array.isArray(d) ? d : [];
    if (!state.moons) return;
    inboxNow.forEach((g) => {
      if (!g || !g.p || !Array.isArray(g.items)) return;
      g.items.forEach((n) => { const t = Number(n && n.t) || 0; if (t && (!ages[g.p] || t < ages[g.p])) ages[g.p] = t; });
    });
  }
  function idleDays(p) {
    if (!state.dust || p === C.SELF || !Object.prototype.hasOwnProperty.call(idle, p)) return 0;
    let d = Number(idle[p]) || 0;
    const lo = Number(opensCache[p]) || 0;
    if (lo) d = Math.min(d, Math.floor((Date.now() - lo) / 86400000));
    return d;
  }
  let weatherNow = {};
  function loadLive() {
    status = ask('status', {}) || {};
    usage = status.usage ? ask('usage', {}) || {} : {};
    hourly = status.usage ? ask('hourly', {}) || {} : {};
    idle = status.usage && state.dust ? ask('idle', {}) || {} : {};
    opensCache = readOpens();
    loadAges();
    memo = state.memory && status.photos ? ask('memory', {}) || {} : {};
    weekData = status.usage && state.wrapped ? ask('week', {}) || {} : {};
    weatherNow = status.location ? ask('weather', {}) || {} : {};
    notifs = status.notif ? ask('notifs', {}) || {} : {};
    loadMedia();
  }
  const label = (x) => (byKey[C.key(x)] || byPkg[x.p] || { l: x.l || x.p }).l;
  const countOf = (p) => Math.max(0, Number(notifs[p]) | 0);

  // ---- what is on screen -------------------------------------------------------------
  const ui = {
    group: state.group, folder: null, offset: 0, editing: false,
    drawer: null, inbox: null, search: false, query: '', sheet: null, petals: null, preview: 0, pause: null, privOpen: false, cmds: [], wrap: null
  };
  let inboxData = [];
  let inboxPending = false;
  const catFor = (a) => C.catOf(byPkg[a.p] || a, state.cats);
  const typingReply = () => !!(document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('rin'));
  function tidyFavs() { state.favs = C.load(JSON.stringify({ favs: state.favs })).favs; }

  // ---- app icons: Glow Pro (one drawing per app, in the month's colors) or the apps' own --
  const unified = () => state.icons !== 'original';
  function glyphSvg(key, cls) {
    const g = GL.G[key];
    return '<svg class="' + (cls || 'gl') + '" viewBox="0 0 24 24" aria-hidden="true">' + (g[1] ? '<path class="gf" d="' + g[1] + '"/>' : '') + '<path d="' + g[0] + '"/></svg>';
  }
  // Apps on the list get their drawing. Others show their own one-color icon if they have one,
  // then a drawing guessed from the name or kind of app, then their first letter.
  function glyphFor(a, l) {
    const own = state.glyph[a.p];
    if (own && GL.G[own]) return own;
    return GL.find(byPkg[a.p] ? byPkg[a.p].o : l, a.p);
  }
  const monoUrl = (a) => '/mono/' + encodeURIComponent(a.p) + '/' + encodeURIComponent(a.c || 'app') + '.png?c=' + monoColor;
  function uicon(a, l) {
    const key = glyphFor(a, l);
    let inner;
    if (key) inner = glyphSvg(key);
    else {
      const g = GL.guess(l, catFor(a));
      inner = '<span class="fb">' + (g ? glyphSvg(g) : '<b class="glt">' + esc((l || '?').charAt(0).toUpperCase()) + '</b>') + '</span>' +
        '<img class="mono" src="' + esc(monoUrl(a)) + '" alt="" draggable="false" loading="lazy" onerror="this.parentNode.classList.add(\'nomono\');this.remove()">';
    }
    return '<span class="bub uic" aria-hidden="true"><span class="rim"></span>' + inner + '</span>';
  }
  function bub(a, l) {
    const h = unified() && state.glyph[a.p] !== 'own' ? uicon(a, l)
      : '<span class="bub" aria-hidden="true">' + esc((l || '?').charAt(0).toUpperCase()) +
        '<img src="' + esc(iconUrl(a)) + '" alt="" draggable="false" loading="lazy" onerror="this.remove()"></span>';
    const lv = C.dustLevel(idleDays(a.p));
    if (!lv) return h;
    // Dust settles on apps you haven't opened in a month; cobwebs after three.
    return h.replace('class="bub', 'class="bub dust' + lv).replace(/<\/span>$/, '<span class="dustl"></span>' + (lv === 3 ? COBWEB : '') + '</span>');
  }
  const COBWEB = '<svg class="web" viewBox="0 0 40 40" aria-hidden="true"><path d="M1 1L38 9 M1 1L30 22 M1 1L20 32 M1 1L8 38 M13 4C14 10 12 12 6 13 M22 6C24 14 20 20 11 22 M30 8C33 18 27 28 15 30 M36 9C38 22 30 33 18 36"/></svg>';
  function folderBub(f) {
    const kids = f.apps.slice(0, 4);
    if (unified()) {
      return '<span class="bub uic" aria-hidden="true"><span class="rim"></span><span class="fgrid">' +
        kids.map((k) => {
          const l = label(k);
          const key = glyphFor(k, l) || GL.guess(l, catFor(k));
          return key ? glyphSvg(key, 'gl mini') : '<b class="ml">' + esc((l || '?').charAt(0).toUpperCase()) + '</b>';
        }).join('') + (kids.length < 4 ? new Array(4 - kids.length + 1).join('<i></i>') : '') + '</span></span>';
    }
    return '<span class="bub" aria-hidden="true"><span class="fgrid">' +
      kids.map((k) => '<img src="' + esc(iconUrl(k)) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">').join('') +
      (kids.length < 4 ? new Array(4 - kids.length + 1).join('<i></i>') : '') + '</span></span>';
  }
  // Glow Pro icons are lit from the search button: the side facing it is brighter and has a rim of light.
  function lightVars(x, y) {
    const dx = geo.cx - x;
    const dy = geo.cy - y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    return '--lx:' + Math.round(50 + ux * 38) + '%;--ly:' + Math.round(50 + uy * 38) + '%;--rd:' + Math.round(Math.atan2(ux, -uy) * 180 / Math.PI) + 'deg';
  }

  // ---- monthly colors -----------------------------------------------------------------
  let themeShown = '';
  let monoColor = 'FFFFFF';
  function applyTheme() {
    const hol = !ui.preview && state.living.holidays ? C.holiday(new Date(), state.living.bday) : null;
    const t = ui.preview ? C.THEMES[ui.preview - 1] : C.dressTheme(C.themeFor(state), hol);
    const key = t.key + (hol ? hol.key : '') + (state.theme.pattern ? 'p' : '') + window.innerWidth;
    renderLiving(hol);
    const root = document.documentElement.style;
    [['--bg', t.bg], ['--disc', t.disc], ['--ring', t.ring], ['--dash', t.dash], ['--chip', t.chip], ['--chipb', t.chipb], ['--dock', t.dock],
      ['--muted', t.muted], ['--soft', t.soft], ['--acc', t.acc], ['--acctext', t.acctext], ['--on', t.on], ['--glow', t.glow]]
      .forEach((v) => root.setProperty(v[0], v[1]));
    root.setProperty('--ulight', C.mixHex(t.dock, t.acc, 0.34));
    root.setProperty('--udark', C.mixHex(t.bg, t.dock, 0.3));
    root.setProperty('--uedge', C.rgba(t.chipb, 0.6));
    root.setProperty('--glow2', C.rgba(t.acc, 0.55));
    const mc = t.acctext.replace('#', '').toUpperCase();
    if (mc !== monoColor) {
      monoColor = mc;
      if (unified() && themeShown) renderAll();
    }
    $('tlabel').textContent = t.holiday ? t.holiday + ' · ' + t.month : t.month + ' · ' + t.name;
    if (key === themeShown) return;
    themeShown = key;
    $('pattern').innerHTML = state.theme.pattern ? C.pattern(t, window.innerWidth).map((p) =>
      '<svg width="' + p.size + '" height="' + p.size + '" viewBox="0 0 24 24" style="left:' + p.x + 'px;top:' + p.y + 'px;opacity:' + p.op + ';transform:rotate(' + p.rot + 'deg)">' + p.inner + '</svg>').join('') : '';
  }

  // ---- the pocket pet ---------------------------------------------------------------------
  // An original little glowing creature that sits on top of the wheel. Its face shows how your day is going.
  const KEPT = 'ticker.kept';
  const PETDAY = 'ticker.petday';
  function keptToday() {
    let o = null;
    try { o = JSON.parse(localStorage.getItem(KEPT) || 'null'); } catch (e) { o = null; }
    return o && o.day === new Date().toDateString() ? Number(o.n) | 0 : 0;
  }
  function addKept() {
    try { localStorage.setItem(KEPT, JSON.stringify({ day: new Date().toDateString(), n: keptToday() + 1 })); } catch (e) { /* fine */ }
  }
  function screenToday() {
    if (!status.usage) return { mins: -1, scroll: 0 };
    let mins = 0;
    let scroll = 0;
    Object.keys(usage || {}).forEach((p) => {
      const m = Number(usage[p]) || 0;
      if (p === C.SELF || m <= 0) return;
      mins += m;
      const a = byPkg[p];
      // Social, games and video count as scrolling; music doesn't.
      const k = a ? catFor(a) : '';
      if (k === 'social' || k === 'games' || (k === 'media' && a.cat !== 1)) scroll += m;
    });
    return { mins: Math.round(mins), scroll: Math.round(scroll) };
  }
  function petInfo() {
    const st = screenToday();
    const o = { hour: new Date().getHours(), mins: st.mins, scroll: st.scroll, goal: state.pet.goal, kept: keptToday() };
    o.mood = C.petMood(o);
    o.stage = C.petStage(state.pet.xp);
    return o;
  }
  // Once a day: was yesterday under the goal? Good days help it grow.
  function petTick() {
    if (!state.pet.on || !status.usage) return;
    const today = new Date().toDateString();
    let rec = null;
    try { rec = JSON.parse(localStorage.getItem(PETDAY) || 'null'); } catch (e) { rec = null; }
    const good = C.petJudge(rec, today, state.pet.goal);
    if (good !== null) {
      const before = C.petStage(state.pet.xp);
      if (good) { state.pet.xp += 1; state.pet.streak += 1; } else state.pet.streak = 0;
      save();
      const after = C.petStage(state.pet.xp);
      if (after > before) setTimeout(() => petSay(state.pet.name + ' grew into a ' + C.PET_STAGES[after] + '!', true), 900);
      else if (good) setTimeout(() => petSay('Yesterday was a good day. ' + state.pet.streak + ' in a row!', true), 900);
    }
    try { localStorage.setItem(PETDAY, JSON.stringify({ day: today, mins: screenToday().mins })); } catch (e) { /* fine */ }
  }
  function petHat() {
    const now = new Date();
    if (state.living.holidays && C.holiday(now, state.living.bday) && C.holiday(now, state.living.bday).key === 'bday') return 'party';
    if (now.getMonth() === 11) return 'santa';
    return '';
  }
  // The drawing: body, eyes and mouth by mood, extras by stage, a hat for the season.
  function petSvg(mood, stage, size, hat) {
    const dark = '#141019';
    const body = '<path class="pbody" d="M40 19C56 19 66 31 66 47C66 61 55 69 40 69C25 69 14 61 14 47C14 31 24 19 40 19Z"/>' +
      '<ellipse cx="40" cy="55" rx="15" ry="10" fill="#FFFFFF" opacity=".13"/>' +
      '<ellipse cx="31" cy="70" rx="7" ry="3.4" class="pfoot"/><ellipse cx="49" cy="70" rx="7" ry="3.4" class="pfoot"/>';
    let eyes;
    if (mood === 'happy' || mood === 'proud') eyes = '<path d="M25 44Q30.5 37 36 44 M44 44Q49.5 37 55 44" stroke="' + dark + '" stroke-width="2.8" fill="none" stroke-linecap="round"/>';
    else if (mood === 'sleepy') eyes = '<path d="M25 43Q30.5 47.5 36 43 M44 43Q49.5 47.5 55 43" stroke="' + dark + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    else {
      const ry = mood === 'tired' ? 3.6 : 6.4;
      eyes = '<g class="peyes"><ellipse cx="30.5" cy="43" rx="5.4" ry="' + ry + '" fill="#FFFFFF"/><ellipse cx="49.5" cy="43" rx="5.4" ry="' + ry + '" fill="#FFFFFF"/>' +
        '<circle cx="31.5" cy="44" r="' + (mood === 'tired' ? 2.4 : 3.1) + '" fill="' + dark + '"/><circle cx="50.5" cy="44" r="' + (mood === 'tired' ? 2.4 : 3.1) + '" fill="' + dark + '"/>' +
        '<circle cx="33" cy="42" r="1.1" fill="#FFFFFF"/><circle cx="52" cy="42" r="1.1" fill="#FFFFFF"/></g>' +
        (mood === 'tired' ? '<path d="M24.5 39.5H36.5 M43.5 39.5H55.5" stroke="' + dark + '" stroke-width="2.2" stroke-linecap="round"/>' : '') +
        (mood === 'grumpy' ? '<path d="M24 34.5L36 38.5 M56 34.5L44 38.5" stroke="' + dark + '" stroke-width="2.6" stroke-linecap="round"/>' : '');
    }
    const mouth = {
      happy: '<path d="M34 52Q40 61 46 52Z" fill="' + dark + '"/><path d="M37 55.6Q40 58.4 43 55.6" fill="#FF7A9A"/>',
      proud: '<path d="M34.5 53Q40 59 45.5 53" stroke="' + dark + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>',
      ok: '<path d="M35.5 54Q40 58 44.5 54" stroke="' + dark + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
      tired: '<path d="M36 56H44" stroke="' + dark + '" stroke-width="2.4" stroke-linecap="round"/>',
      grumpy: '<path d="M35 58Q40 52.5 45 58" stroke="' + dark + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
      sleepy: '<ellipse cx="40" cy="56" rx="3" ry="3.8" fill="' + dark + '"/>'
    }[mood] || '';
    const cheeks = mood === 'happy' || mood === 'proud' || mood === 'ok' ? '<ellipse cx="23.5" cy="52" rx="4.2" ry="2.6" fill="#FF7A9A" opacity=".55"/><ellipse cx="56.5" cy="52" rx="4.2" ry="2.6" fill="#FF7A9A" opacity=".55"/>' : '';
    let extra = '';
    if (!hat) {
      if (stage === 0) extra += '<path d="M40 20Q40 12 43.5 8" class="pline"/><path d="M43.5 8Q53 4.5 51 13Q45.5 14 43.5 8Z" class="pleaf"/>';
      else extra += '<path d="M33 22Q30 12 25 9 M47 22Q50 12 55 9" class="pline"/><circle cx="25" cy="9" r="3.4" class="ptip"/><circle cx="55" cy="9" r="3.4" class="ptip"/>';
    }
    if (stage >= 2) extra += '<path d="M15.5 41Q5 35 7 49Q11 47.5 15 47Z M64.5 41Q75 35 73 49Q69 47.5 65 47Z" class="pfin"/>';
    if (stage >= 3) extra += '<path d="M40 2l1.6 3.4 3.4 1.6-3.4 1.6L40 12l-1.6-3.4L35 7l3.4-1.6z M16 14l1 2 2 1-2 1-1 2-1-2-2-1 2-1z M64 14l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" class="ptip"/>';
    let hatSvg = '';
    if (hat === 'santa') hatSvg = '<path d="M22 27Q30 8 50 12Q60 14 63 26Z" fill="#E5384A"/><path d="M50 12Q62 9 66 17" stroke="#E5384A" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="67" cy="18" r="4.2" fill="#FFFFFF"/><path d="M19 28Q42 20 66 27" stroke="#FFFFFF" stroke-width="6" fill="none" stroke-linecap="round"/>';
    if (hat === 'party') hatSvg = '<path d="M30 24L40 2L50 24Z" fill="#6E9BFF"/><path d="M33.5 17L46.5 17 M36.6 10L43.4 10" stroke="#FFD34D" stroke-width="2.4"/><circle cx="40" cy="2.5" r="3" fill="#FFD34D"/>';
    return '<svg class="psvg" width="' + size + '" height="' + size + '" viewBox="0 0 80 80" aria-hidden="true">' + extra + body + cheeks + eyes + mouth + hatSvg + '</svg>';
  }
  let petTaps = 0;
  let petSayTimer = 0;
  function renderPet() {
    const el = $('pet');
    if (!state.pet.on || ui.editing) { el.hidden = true; return; }
    const info = petInfo();
    const w = window.innerWidth;
    // It stands on the wheel, and steps down a little if a card on the shelf reaches that far.
    const cards = ['media', 'shot', 'clip', 'wrapc'].reduce((m, id) => { const r = $(id).getBoundingClientRect(); return r.height ? Math.max(m, r.bottom) : m; }, 0);
    const top = Math.max(300, geo.cy - geo.r3 - 84, Math.min(cards + 8, geo.cy - geo.r3 - 60));
    el.style.left = Math.min(w - 84, geo.cx - 34) + 'px';
    el.style.top = top + 'px';
    el.hidden = false;
    el.className = 'pip m-' + info.mood + (media.playing ? ' groove' : '') + (info.mood !== 'sleepy' && untold().length ? ' has' : '');
    el.setAttribute('aria-label', state.pet.name + ', your pet. Feeling ' + info.mood);
    const key = info.mood + info.stage + petHat();
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.innerHTML = petSvg(info.mood, info.stage, 70, petHat()) + (info.mood === 'sleepy' ? '<span class="zz"><i>z</i><i>z</i><i>z</i></span>' : '');
    }
  }
  function petSay(text, big) {
    const b = $('petsay');
    const el = $('pet');
    if (el.hidden) return;
    b.textContent = text;
    b.classList.toggle('big', !!big);
    const r = el.getBoundingClientRect();
    b.style.right = Math.max(12, window.innerWidth - r.right + 6) + 'px';
    b.style.bottom = (window.innerHeight - r.top + 4) + 'px';
    b.hidden = false;
    b.classList.remove('in');
    void b.offsetWidth;
    b.classList.add('in');
    clearTimeout(petSayTimer);
    petSayTimer = setTimeout(() => { b.hidden = true; }, big ? 5200 : 3800);
  }
  // What Pip hasn't told you about yet: notifications that came in since its last summary.
  const TOLD = 'ticker.pettold';
  function toldKeys() {
    try { const a = JSON.parse(localStorage.getItem(TOLD) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function untold() {
    const told = {};
    toldKeys().forEach((k) => { told[k] = true; });
    return inboxNow.filter((g) => g && g.p && g.p !== C.SELF && g.p !== 'com.android.systemui' && !isHidden(g.p) && Array.isArray(g.items))
      .map((g) => ({ p: g.p, l: g.l, items: g.items.filter((n) => n && n.k && !told[n.k]) })).filter((g) => g.items.length);
  }
  function tapPet() {
    const info = petInfo();
    const news = info.mood === 'sleepy' ? { text: '', keys: [] } : C.digest(untold());
    if (news.text) {
      const all = [];
      inboxNow.forEach((g) => (g && Array.isArray(g.items) ? g.items : []).forEach((n) => { if (n && n.k) all.push(n.k); }));
      try { localStorage.setItem(TOLD, JSON.stringify(all.slice(-400))); } catch (e) { /* fine */ }
      petSay(news.text, true);
      $('pet').classList.remove('has');
    } else {
      const lines = C.petLines(info.mood, info);
      petSay(lines[petTaps % lines.length]);
      petTaps++;
    }
    const el = $('pet');
    el.classList.remove('boing');
    void el.offsetWidth;
    el.classList.add('boing');
    buzz('tick');
  }

  // ---- the wheel pulses to music ------------------------------------------------------------
  let pulseOn = false;
  function syncPulse() {
    const want = !!(N && state.pulse && status.mic && media.playing && !document.hidden && !ui.drawer && !ui.inbox && !ui.search);
    if (want === pulseOn) return;
    pulseOn = want;
    call('pulse', want);
    if (!want) document.documentElement.style.setProperty('--beat', '0');
  }

  // ---- on this day: a photo from this date in an earlier year ---------------------------------
  let memo = {};
  function renderMemory() {
    const el = $('memory');
    const id = state.memory && memo && memo.id ? String(memo.id) : '';
    if (el.dataset.id === id) return;
    el.dataset.id = id;
    el.innerHTML = id ? '<img src="/memory/' + encodeURIComponent(id) + '.jpg" alt="" onload="this.classList.add(\'on\')" onerror="this.remove()">' : '';
  }

  // ---- draw to open ---------------------------------------------------------------------
  // A saved shape as a small picture, with a dot where you start drawing it.
  function inkSvg(pts, size, cls) {
    if (!pts) return '';
    const d = 'M' + pts.map((q) => q[0] + ' ' + q[1]).join(' L');
    return '<svg class="' + (cls || 'inks') + '" width="' + size + '" height="' + size + '" viewBox="-62 -62 124 124" aria-hidden="true"><path d="' + d + '"/>' +
      '<circle cx="' + pts[0][0] + '" cy="' + pts[0][1] + '" r="7"/></svg>';
  }
  const shapeOf = (p) => state.draw.find((x) => x.p === p);
  const drawPath = (pts) => (pts.length ? 'M' + pts.map((q) => Math.round(q[0]) + ' ' + Math.round(q[1])).join(' L') : '');
  function inkStart() {
    const ink = $('ink');
    ink.classList.remove('ok', 'miss', 'fade');
    ink.hidden = false;
  }
  function inkDraw(pts) { $('inkp').setAttribute('d', drawPath(pts)); }
  function inkEnd(cls) {
    const ink = $('ink');
    ink.classList.add(cls);
    setTimeout(() => ink.classList.add('fade'), cls === 'ok' ? 260 : 420);
    setTimeout(() => { ink.hidden = true; ink.classList.remove('ok', 'miss', 'fade'); $('inkp').setAttribute('d', ''); $('inklab').innerHTML = ''; }, 900);
  }
  function padDone(path) {
    const sh = ui.sheet;
    if (!sh || sh.type !== 'ink') return;
    sh.note = '';
    if (C.inkLength(path) < 80) { sh.note = 'Draw a bigger shape, in one stroke.'; renderSheet(); return; }
    const p0 = path[0];
    const p1 = path[path.length - 1];
    if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / C.inkLength(path) > 0.9 && Math.abs(p1[1] - p0[1]) > Math.abs(p1[0] - p0[0]) * 1.3) {
      sh.note = 'A straight line up or down is a swipe on the home screen. Try a curve or a corner.';
      renderSheet();
      return;
    }
    sh.draft = C.inkShape(path);
    buzz('tick');
    renderSheet();
  }
  let inkHinted = false;
  function runInk(path) {
    const m = C.inkMatch(path, state.draw.filter((x) => byPkg[x.p] && !isHidden(x.p)));
    if (!m) {
      inkEnd('miss');
      buzz('tick');
      toast(inkHinted ? 'No app has that shape' : 'No app has that shape. Hold an app › Edit › Draw to open');
      inkHinted = true;
      return;
    }
    const a = byPkg[m.p];
    let cx = 0;
    let cy = 0;
    path.forEach((q) => { cx += q[0]; cy += q[1]; });
    cx = Math.round(cx / path.length);
    cy = Math.round(cy / path.length);
    $('inklab').innerHTML = '<span class="inklab" style="left:' + cx + 'px;top:' + cy + 'px">' + bub(a, a.l) + '<b>' + esc(a.l) + '</b></span>';
    inkEnd('ok');
    buzz('click');
    setTimeout(() => launch(a, null), 240);
  }

  // ---- clipboard magic: copy something and the home screen offers the next step ---------------
  const CLIPSEEN = 'ticker.clipseen';
  const CLIP_FOR = 15 * 60000;
  let clipCard = null;
  function checkClip() {
    if (!N || !state.clip) return;
    const st = Number(call('clipStamp')) || 0;
    let seen = 0;
    try { seen = Number(localStorage.getItem(CLIPSEEN)) || 0; } catch (e) { seen = 0; }
    if (!st || st <= seen) return;
    try { localStorage.setItem(CLIPSEEN, String(st)); } catch (e) { /* fine */ }
    if (Date.now() - st > CLIP_FOR) return;
    const k = C.clipKind(call('clipText') || '');
    if (!k) return;
    clipCard = Object.assign({ at: st }, k);
    renderShelf('clip');
    buzz('tick');
  }
  // The shelf under the music card shows one card at a time: a new screenshot, then the clipboard, then your week.
  function renderShelf(fresh) {
    renderShot(fresh === 'shot');
    const shotOn = !!$('shot').firstChild;
    if (shotOn) $('clip').innerHTML = ''; else renderClip(fresh === 'clip');
    renderWrapCard(shotOn || !!$('clip').firstChild);
    renderPet();
  }

  // ---- screenshot shelf: a new screenshot waits on the home screen ----------------------------
  const SHOTSEEN = 'ticker.shotseen';   // screenshots older than this were dismissed
  const SHOTDONE = 'ticker.shotdone';   // ones you already shared, edited or deleted
  const SHOT_FOR = 30 * 60000;
  let shotList = [];    // newest first: { id, at }
  let shotSel = {};     // the ones picked for Share and Delete
  let shotPending = [];
  const shotDone = () => { try { const a = JSON.parse(localStorage.getItem(SHOTDONE) || '[]'); return Array.isArray(a) ? a.map(String) : []; } catch (e) { return []; } };
  function markShots(ids) {
    try { localStorage.setItem(SHOTDONE, JSON.stringify(shotDone().concat(ids).slice(-60))); } catch (e) { /* fine */ }
    shotList = shotList.filter((x) => ids.indexOf(x.id) < 0);
    tidyShotSel();
  }
  function tidyShotSel() {
    const keep = {};
    shotList.forEach((x) => { if (shotSel[x.id]) keep[x.id] = true; });
    if (shotList.length && !Object.keys(keep).length) keep[shotList[0].id] = true;
    shotSel = keep;
  }
  const pickedShots = () => shotList.filter((x) => shotSel[x.id]).map((x) => x.id);
  function checkShot(again) {
    if (!N || !state.shots || !status.photos) { shotList = []; return; }
    // A screenshot can take a moment to be saved: look once more shortly.
    if (!again) setTimeout(() => checkShot(true), 1800);
    let base = 0;
    try { base = Number(localStorage.getItem(SHOTSEEN)) || 0; } catch (e) { base = 0; }
    const since = Math.max(base, Date.now() - SHOT_FOR);
    const got = ask('shots', [], String(since));
    const done = shotDone();
    const list = (Array.isArray(got) ? got : []).filter((x) => x && x.id && Number(x.t) > since && done.indexOf(String(x.id)) < 0)
      .map((x) => ({ id: String(x.id), at: Number(x.t) })).slice(0, 8);
    const had = shotList.map((x) => x.id);
    if (list.map((x) => x.id).join() === had.join()) return;
    const fresh = list.length > 0 && had.indexOf(list[0].id) < 0;
    shotList = list;
    if (fresh) shotSel = {};     // a new one: it becomes the picked one
    tidyShotSel();
    renderShelf(fresh ? 'shot' : '');
    if (fresh) buzz('tick');
  }
  function renderShot(fresh) {
    const el = $('shot');
    shotList = state.shots && !ui.editing ? shotList.filter((x) => Date.now() - x.at <= SHOT_FOR) : [];
    if (!shotList.length) { el.innerHTML = ''; return; }
    tidyShotSel();
    const n = shotList.length;
    const picked = pickedShots().length;
    const keepScroll = el.querySelector('.sstrip') ? el.querySelector('.sstrip').scrollLeft : 0;
    const go = (w, inner, cls, lab, off) => '<button type="button" class="cgo ' + (cls || '') + '" data-act="shot-go" data-w="' + w + '"' + (lab ? ' aria-label="' + lab + '"' : '') + (off ? ' disabled' : '') + '>' + inner + '</button>';
    const thumb = (x, multi) => '<button type="button" class="sthumb' + (multi && shotSel[x.id] ? ' on' : '') + '" data-act="' + (multi ? 'shot-pick' : 'shot-go') + '" data-w="view" data-id="' + x.id + '"' +
      (multi ? ' aria-pressed="' + !!shotSel[x.id] + '"' : '') + ' aria-label="Screenshot, ' + esc(C.ago(x.at, Date.now())) + ' ago"><img src="/memory/' + encodeURIComponent(x.id) + '.jpg" alt="" onerror="this.remove()">' +
      (multi ? '<i>' + svg(I.check, 10, 3.4) + '</i>' : '') + '</button>';
    const first = shotList[0];
    el.innerHTML = '<div class="ccard shotc' + (fresh ? ' drop' : '') + '" role="group" aria-label="' + (n === 1 ? 'New screenshot' : n + ' new screenshots') + '">' +
      (n === 1 ? thumb(first, false) + '<span class="ctx"><small>SCREENSHOT</small><b>' + (Date.now() - first.at < 90000 ? 'Just now' : esc(C.ago(first.at, Date.now())) + ' ago') + '</b></span>'
        : '<span class="sstrip" role="group" aria-label="' + n + ' screenshots. Tap to pick">' + shotList.map((x) => thumb(x, true)).join('') + '</span>') +
      go('share', picked > 1 ? 'Share ' + picked : 'Share', 'solid') + go('edit', 'Edit', '', '', picked !== 1) +
      go('delete', svg(I.trash, 16, 2) + (picked > 1 ? '<b>' + picked + '</b>' : ''), 'ico', picked > 1 ? 'Delete ' + picked : 'Delete') +
      '<button type="button" class="cx" data-act="shot-x" aria-label="Clear the shelf">' + svg(I.close, 14, 2.4) + '</button></div>';
    const strip = el.querySelector('.sstrip');
    if (strip) strip.scrollLeft = fresh ? 0 : keepScroll;
  }
  function runShot(w, id) {
    if (w === 'view') { if (id) { leftAt = Date.now(); call('shotDo', 'view', id); } return; }
    const ids = pickedShots();
    if (!ids.length) return;
    if (w === 'delete') { shotPending = ids; call('shotDo', 'delete', ids.join(',')); return; }
    leftAt = Date.now();
    call('shotDo', w, w === 'edit' ? ids[0] : ids.join(','));
    markShots(w === 'edit' ? [ids[0]] : ids);
    renderShelf();
  }
  function pickShot(id) {
    const picked = pickedShots();
    if (shotSel[id]) {
      if (picked.length === 1) { runShot('view', id); return; }   // the only one picked: tap opens it
      delete shotSel[id];
    } else shotSel[id] = true;
    buzz('tick');
    renderShelf();
  }

  // ---- your week, wrapped ---------------------------------------------------------------------
  const WRAPSEEN = 'ticker.wrapseen';
  let weekData = {};
  function renderWrapCard(blocked) {
    const el = $('wrapc');
    const now = new Date();
    const st = state.wrapped && now.getDay() === 0 && !blocked && !ui.editing ? C.weekStats(weekData, state.pet.goal) : null;
    let seen = '';
    try { seen = localStorage.getItem(WRAPSEEN) || ''; } catch (e) { seen = ''; }
    if (!st || seen === now.toDateString()) { el.innerHTML = ''; return; }
    el.innerHTML = '<div class="ccard" role="group" aria-label="Your week"><span class="cico">' + svg(I.chart, 20, 2) + '</span>' +
      '<span class="ctx"><small>YOUR WEEK</small><b>Your week is ready</b><span>' + esc(C.fmtMins(st.avg) + ' a day' + (st.picks ? ' · ' + st.picksAvg + ' pickups a day' : '')) + '</span></span>' +
      '<button type="button" class="cgo solid" data-act="wrap-open">See it</button>' +
      '<button type="button" class="cx" data-act="wrap-x" aria-label="Dismiss">' + svg(I.close, 14, 2.4) + '</button></div>';
  }
  function wrapSeen() {
    try { localStorage.setItem(WRAPSEEN, new Date().toDateString()); } catch (e) { /* fine */ }
  }
  const dayName = (t, how) => new Date(t).toLocaleDateString('en-US', { weekday: how || 'long' });
  function wrapPages(st) {
    const bars = (key, fmt, mark) => {
      const max = Math.max.apply(null, st.days.map((d) => d[key]).concat([1]));
      return '<div class="wbars">' + st.days.map((d) => '<span class="wbar' + (mark && d.t === mark.t ? ' hi' : '') + '"><small>' + (d[key] ? esc(fmt(d[key])) : '') + '</small>' +
        '<i style="height:' + Math.max(3, Math.round(d[key] / max * 100)) + '%"></i><b>' + esc(dayName(d.t, 'narrow')) + '</b></span>').join('') + '</div>';
    };
    const short = (m) => (m >= 60 ? (Math.round(m / 6) / 10) + 'h' : m + 'm');
    const pages = [];
    pages.push('<small class="wk">YOUR WEEK</small><b class="wbig">' + esc(C.fmtMins(st.total)) + '</b><span class="wsub">on your phone in the last 7 days.<br>About <em>' + esc(C.fmtMins(st.avg)) + '</em> a day.</span>' + bars('mins', short));
    const apps = st.apps.map((x) => ({ a: byPkg[x.p], mins: x.mins })).filter((x) => x.a && !isHidden(x.a.p));
    if (apps.length) {
      const top = apps[0].mins;
      pages.push('<small class="wk">TOP APPS</small><b class="wmid">' + esc(apps[0].a.l) + '</b><span class="wsub">got the most of your time.</span><div class="wapps">' +
        apps.map((x, i) => '<div class="wapp">' + bub(x.a, x.a.l) + '<span class="stack"><span>' + (i + 1) + '. ' + esc(x.a.l) + '</span><span class="wline"><i style="width:' + Math.max(4, Math.round(x.mins / top * 100)) + '%"></i></span></span><em>' + esc(C.fmtMins(x.mins)) + '</em></div>').join('') + '</div>');
    }
    if (st.picks) {
      pages.push('<small class="wk">PICKUPS</small><b class="wbig">' + st.picks.toLocaleString('en-US') + '</b><span class="wsub">times you unlocked your phone.<br>About <em>' + st.picksAvg + '</em> a day.</span>' + bars('picks', String));
    }
    pages.push('<small class="wk">BEST DAY</small><b class="wbig">' + esc(dayName(st.best.t)) + '</b><span class="wsub">Only <em>' + esc(C.fmtMins(st.best.mins)) + '</em> on the phone.' +
      (st.worst.t !== st.best.t ? '<br>Longest: ' + esc(dayName(st.worst.t)) + ', ' + esc(C.fmtMins(st.worst.mins)) + '.' : '') + '</span>' + bars('mins', short, st.best));
    const share = st.good / st.counted;
    const mood = share >= 0.7 ? 'happy' : share >= 0.4 ? 'ok' : 'tired';
    const goalText = state.pet.goal % 60 ? C.fmtMins(state.pet.goal) : (state.pet.goal / 60) + 'h';
    pages.push('<small class="wk">' + esc(state.pet.name.toUpperCase()) + '’S WEEK</small><div class="wpet">' + petSvg(mood, C.petStage(state.pet.xp), 150, '') + '</div>' +
      '<b class="wmid">' + st.good + ' of ' + st.counted + (st.counted === 1 ? ' day' : ' days') + '</b><span class="wsub">under your ' + esc(goalText) + ' goal.<br>' +
      (mood === 'happy' ? esc(state.pet.name) + ' is glowing. Great week!' : mood === 'ok' ? esc(state.pet.name) + ' says: not bad. Next week, one more.' : esc(state.pet.name) + ' is worn out. Lighter week ahead?') + '</span>');
    return pages;
  }
  function openWrapped() {
    const st = C.weekStats(weekData, state.pet.goal);
    if (!st) { toast(status.usage ? 'Still adding up your week. Try again in a moment' : 'Turn on App usage in settings first'); return; }
    wrapSeen();
    ui.wrap = { i: 0, pages: wrapPages(st) };
    closeSheet();
    $('wrapped').hidden = false;
    renderWrapped();
    renderShelf();
    buzz('click');
  }
  function renderWrapped() {
    const w = ui.wrap;
    if (!w) return;
    $('wrapped').innerHTML = '<div class="wprog">' + w.pages.map((_, k) => '<i class="' + (k < w.i ? 'done' : k === w.i ? 'on' : '') + '"></i>').join('') + '</div>' +
      '<button type="button" class="wclose" data-act="wrap-close" aria-label="Close">' + svg(I.close, 20, 2.4) + '</button>' +
      '<div class="wpage" key="' + w.i + '">' + w.pages[w.i] + '</div>' +
      '<button type="button" class="wnav prev" data-act="wrap-prev" aria-label="Back"></button><button type="button" class="wnav next" data-act="wrap-next" aria-label="Next"></button>' +
      '<span class="whint">' + (w.i === w.pages.length - 1 ? 'Tap to finish' : 'Tap to continue') + '</span>';
  }
  function closeWrapped() {
    if (!ui.wrap) return;
    ui.wrap = null;
    $('wrapped').hidden = true;
    $('wrapped').innerHTML = '';
  }
  function stepWrapped(d) {
    const w = ui.wrap;
    if (!w) return;
    const n = w.i + d;
    if (n < 0) return;
    if (n >= w.pages.length) { closeWrapped(); return; }
    w.i = n;
    buzz('tick');
    renderWrapped();
  }

  // ---- power surge: charging shows on the wheel -----------------------------------------------
  function renderPower() {
    const el = $('power');
    const lv = Number(status.battery);
    const known = lv >= 0 && lv <= 100;
    $('home').classList.toggle('lowbat', !!(state.surge && known && !status.charging && lv <= 15));
    if (!state.surge || !known || !status.charging || ui.editing) { el.innerHTML = ''; el.dataset.k = ''; return; }
    const W = window.innerWidth;
    const H = window.innerHeight;
    const k = lv + '|' + W + '|' + H;
    if (el.dataset.k === k) return;
    el.dataset.k = k;
    const R = geo.r3 + 22;
    const a0 = 184;
    const a1 = 252;
    const at = (deg, r) => { const t = deg * Math.PI / 180; return [Math.round((geo.cx + r * Math.cos(t)) * 10) / 10, Math.round((geo.cy + r * Math.sin(t)) * 10) / 10]; };
    const arc = (to) => { const p = at(a0, R); const q = at(to, R); return 'M' + p[0] + ' ' + p[1] + ' A' + R + ' ' + R + ' 0 0 1 ' + q[0] + ' ' + q[1]; };
    const end = a0 + (a1 - a0) * Math.max(0.03, lv / 100);
    const lp = at(Math.min(end, a1 - 4), R + 22);
    el.innerHTML = '<svg width="' + W + '" height="' + H + '"><path class="ptrack" d="' + arc(a1) + '"/><path class="pfill" d="' + arc(end) + '"/><path class="pflow" d="' + arc(end) + '"/></svg>' +
      '<span class="plab" style="left:' + lp[0] + 'px;top:' + lp[1] + 'px">' + fill(I.bolt, 12) + lv + '%</span>';
  }
  function surge() {
    if (!state.surge || document.hidden || ui.editing) return;
    const fx = $('surgefx');
    const W = window.innerWidth;
    const H = window.innerHeight;
    let h = '';
    for (let i = 0; i < 18; i++) {
      const x0 = W / 2 + (((i * 37) % 60) - 30);
      h += '<i style="left:' + x0 + 'px;top:' + (H + 8) + 'px;--dx:' + Math.round(geo.cx - x0) + 'px;--dy:' + Math.round(geo.cy - H - 8) + 'px;--bend:' + ((i % 5) - 2) * 26 + 'px;animation-delay:' + (i * 0.055).toFixed(2) + 's"></i>';
    }
    fx.innerHTML = h;
    fx.hidden = false;
    $('home').classList.remove('charged');
    void $('home').offsetWidth;
    $('home').classList.add('charged');
    buzz('click');
    setTimeout(() => { fx.hidden = true; fx.innerHTML = ''; $('home').classList.remove('charged'); }, 2400);
  }

  // ---- secret words -----------------------------------------------------------------------------
  function wordWhat(x) {
    if (x.do === 'confetti') return 'Throw confetti';
    if (x.do === 'lock') return 'Lock the phone';
    if (x.do === 'torch') return 'Flashlight on or off';
    const names = x.apps.map((a) => (byKey[C.key(a)] || byPkg[a.p] || {}).l).filter(Boolean);
    return names.length ? 'Open ' + names.join(', ') : 'Open apps (not installed now)';
  }
  function runWord(x) {
    closeSearch();
    if (x.do === 'confetti') { confetti(); buzz('click'); return; }
    if (x.do === 'lock') {
      if (status.lock) { buzz('click'); call('lockScreen'); } else toast('Turn on Double-tap to lock in settings first');
      return;
    }
    if (x.do === 'torch') { const on = call('torch'); buzz('click'); toast(on ? 'Flashlight on' : 'Flashlight off'); return; }
    const list = x.apps.map((a) => byKey[C.key(a)] || byPkg[a.p]).filter(Boolean);
    if (!list.length) { toast('Those apps aren’t installed anymore'); return; }
    if (list.length === 1) { launch(list[0], null); return; }
    list.forEach((a) => logLaunch(a.p));
    leftAt = Date.now();
    if (call('launchMany', JSON.stringify(list.map((a) => [a.p, a.c]))) === false) toast('Couldn’t open those apps');
  }

  function renderClip(fresh) {
    const el = $('clip');
    if (!clipCard || !state.clip || ui.editing || Date.now() - clipCard.at > CLIP_FOR) { clipCard = null; el.innerHTML = ''; return; }
    const c = clipCard;
    const short = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
    let icon = I.open;
    let title = '';
    let sub = '';
    let btns = '';
    const go = (w, text, solid) => '<button type="button" class="cgo' + (solid ? ' solid' : '') + '" data-act="clip-go" data-w="' + w + '">' + text + '</button>';
    if (c.kind === 'track') { icon = I.pkg; title = 'Track your ' + c.carrier + ' package'; sub = c.id; btns = go('open', 'Track', true); }
    else if (c.kind === 'link') { icon = I.open; title = 'Open the link you copied'; sub = c.host; btns = go('open', 'Open', true); }
    else if (c.kind === 'email') { icon = I.mail; title = 'Write to ' + c.to; sub = 'New email'; btns = go('open', 'Email', true); }
    else if (c.kind === 'phone') { icon = I.phone; title = 'Call or text ' + c.num; sub = 'Number you copied'; btns = go('text', 'Text') + go('call', 'Call', true); }
    else if (c.kind === 'place') { icon = I.nav; title = 'Directions'; sub = c.q; btns = go('open', 'Go', true); }
    el.innerHTML = '<div class="ccard' + (fresh ? ' drop' : '') + '" role="group" aria-label="From your clipboard"><span class="cico">' + svg(icon, 20, 2) + '</span>' +
      '<span class="ctx"><small>FROM YOUR CLIPBOARD</small><b>' + esc(short(title, 38)) + '</b><span>' + esc(short(sub, 40)) + '</span></span>' + btns +
      '<button type="button" class="cx" data-act="clip-x" aria-label="Dismiss">' + svg(I.close, 14, 2.4) + '</button></div>';
  }
  function runClip(w) {
    const c = clipCard;
    if (!c) return;
    leftAt = Date.now();
    if (w === 'call') call('dial', c.num);
    else if (w === 'text') call('sms', c.num, '');
    else if (c.kind === 'email') call('openUri', 'mailto:' + c.to);
    else if (c.kind === 'place') call('openUri', 'geo:0,0?q=' + encodeURIComponent(c.q));
    else call('openUri', c.url);
    clipCard = null;
    renderShelf();
  }

  // ---- living themes: rain and snow, the evening glow, holiday confetti ---------------------
  let skyShown = '';
  function renderLiving(hol) {
    const L = state.living;
    const kind = L.weather && !ui.preview ? C.sky(weatherNow.code) : '';
    if (kind !== skyShown) {
      skyShown = kind;
      const n = kind === 'snow' ? 34 : kind ? 46 : 0;
      let h = '';
      for (let i = 0; i < n; i++) {
        const x = (i * 37 + (i % 7) * 11) % 100;
        const dl = ((i * 0.618) % 1) * (kind === 'snow' ? 9 : 1.6);
        const du = kind === 'snow' ? 7 + (i % 5) * 1.3 : 0.7 + (i % 4) * 0.18;
        const sz = kind === 'snow' ? 2 + (i % 3) : 1;
        h += '<i style="left:' + x + '%;animation-delay:-' + dl.toFixed(2) + 's;animation-duration:' + du.toFixed(2) + 's;--s:' + sz + 'px;--d:' + ((i % 5) - 2) * 6 + 'px"></i>';
      }
      $('sky').className = 'sky ' + kind;
      $('sky').innerHTML = h;
    }
    const dk = L.evening && !ui.preview ? C.dusk(Date.now(), weatherNow.rise, weatherNow.set) : 0;
    $('dusk').style.opacity = String(dk);
    if (hol && hol.confetti && !ui.preview) {
      const today = new Date().toDateString();
      let seen = '';
      try { seen = localStorage.getItem('ticker.confetti') || ''; } catch (e) { seen = ''; }
      if (seen !== today && !document.hidden) {
        try { localStorage.setItem('ticker.confetti', today); } catch (e) { /* fine */ }
        confetti();
      }
    }
  }
  function confetti() {
    const box = $('confetti');
    const cols = ['var(--acc)', 'var(--acctext)', '#FFFFFF', 'var(--soft)'];
    let h = '';
    for (let i = 0; i < 48; i++) {
      h += '<i style="left:' + ((i * 53) % 100) + '%;background:' + cols[i % 4] + ';animation-delay:' + ((i % 12) * 0.07).toFixed(2) + 's;--r:' + ((i * 47) % 360) + 'deg;--x:' + (((i * 29) % 80) - 40) + 'px"></i>';
    }
    box.innerHTML = h;
    box.hidden = false;
    setTimeout(() => { box.hidden = true; box.innerHTML = ''; }, 4200);
  }

  // ---- depth: the pattern and the clock drift a little as you tilt the phone ----------------
  const tilt = { x: 0, y: 0, tx: 0, ty: 0, bb: null, bg: null, raf: 0 };
  function onTilt(e) {
    if (!state.depth || document.hidden || e.beta == null || e.gamma == null) return;
    if (tilt.bb === null) { tilt.bb = e.beta; tilt.bg = e.gamma; }
    // The resting angle follows slowly, so only a change in tilt moves things.
    tilt.bb += (e.beta - tilt.bb) * 0.02;
    tilt.bg += (e.gamma - tilt.bg) * 0.02;
    tilt.tx = Math.max(-1, Math.min(1, (e.gamma - tilt.bg) / 18));
    tilt.ty = Math.max(-1, Math.min(1, (e.beta - tilt.bb) / 18));
    if (!tilt.raf) tilt.raf = requestAnimationFrame(stepTilt);
  }
  function stepTilt() {
    tilt.raf = 0;
    tilt.x += (tilt.tx - tilt.x) * 0.16;
    tilt.y += (tilt.ty - tilt.y) * 0.16;
    const root = document.documentElement.style;
    root.setProperty('--tx', tilt.x.toFixed(3));
    root.setProperty('--ty', tilt.y.toFixed(3));
    if (Math.abs(tilt.tx - tilt.x) > 0.003 || Math.abs(tilt.ty - tilt.y) > 0.003) tilt.raf = requestAnimationFrame(stepTilt);
  }
  function resetTilt() {
    tilt.x = tilt.y = tilt.tx = tilt.ty = 0;
    tilt.bb = tilt.bg = null;
    document.documentElement.style.setProperty('--tx', '0');
    document.documentElement.style.setProperty('--ty', '0');
  }
  window.addEventListener('deviceorientation', onTilt);

  // ---- the top: clock, music, tips ----------------------------------------------------
  let lastMinute = '';
  function renderClock() {
    const now = new Date();
    const c = C.clock(now);
    lastMinute = c.time + c.ampm;
    const total = C.sumCounts(notifs, C.SELF).total;
    let line;
    if (!status.notif) line = '<button type="button" class="newline" data-act="s-notif">' + svg(I.bell, 16, 2.2) + 'Turn on notifications</button>';
    else if (total) line = '<button type="button" class="newline" data-act="inbox">' + svg(I.down, 16, 2.4) + total + ' new, swipe down</button>';
    else line = '<button type="button" class="newline" data-act="inbox" style="color:var(--muted)">' + svg(I.check, 16, 2.4) + 'All caught up</button>';
    const mt = state.memory && memo && memo.id ? '<button type="button" class="memtag" data-act="memopen">' + svg('M4 8h3l2-2.5h6L17 8h3v11H4z M12 10.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7z', 14, 2) +
      (memo.years === 1 ? 'A year ago today' : memo.years + ' years ago today') + '</button>' : '';
    $('clock').innerHTML = '<div class="time"><b>' + esc(c.time) + '</b><span>' + c.ampm + '</span></div>' +
      '<div class="date">' + esc(now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })) + '</div>' + (mt ? '<div class="nrow">' + line + mt + '</div>' : line);
  }
  function renderTips() {
    const show = state.tips && !ui.editing && window.innerHeight >= 700;
    $('tips').innerHTML = show ? [
      [I.up, 'Swipe up for all apps'], [I.hand, 'Hold an app for actions'], [I.folder, 'Tap a folder to open it on the ring']
    ].map((t) => '<div class="tip">' + svg(t[0], 18, 2.2) + '<span>' + t[1] + '</span></div>').join('') +
      '<button type="button" class="tipok" data-act="tipsok">Got it</button>' : '';
  }

  let mediaKey = '';
  function mediaPos() {
    const m = media;
    let pos = Number(m.pos) || 0;
    if (m.playing) pos += ((Number(m.now) || 0) - (Number(m.at) || 0) + (Date.now() - mediaAt)) * (Number(m.speed) || 1);
    return Math.max(0, m.dur > 0 ? Math.min(pos, m.dur) : pos);
  }
  function tickMedia() {
    const bar = $('mbar');
    if (!bar || !(media.dur > 0)) return;
    bar.style.width = Math.min(100, (mediaPos() / media.dur) * 100) + '%';
  }
  function renderMedia() {
    setTimeout(() => { syncPulse(); const pe = $('pet'); if (pe && !pe.hidden) pe.classList.toggle('groove', !!media.playing); }, 0);
    const m = media;
    const el = $('media');
    const key = mediaKeyOf(m);
    if (mediaHidden && (key !== mediaHidden.key || (mediaHidden.paused && m.playing))) mediaHidden = null;
    if (ui.editing || !key || mediaHidden) { el.innerHTML = ''; mediaKey = ''; return; }
    const card = el.querySelector('.mcard');
    if (card && key === mediaKey && card.dataset.art === String(m.art || '')) {
      const btn = card.querySelector('.mbtn.play');
      const c = m.playing ? 'pause' : 'play';
      if (btn.dataset.c !== c) {
        btn.dataset.c = c;
        btn.setAttribute('aria-label', m.playing ? 'Pause' : 'Play');
        btn.innerHTML = fill(m.playing ? I.pause : I.play, 16);
      }
      tickMedia();
      return;
    }
    const fresh = key !== mediaKey;
    mediaKey = key;
    const appName = (byPkg[m.pkg] || {}).l || 'Music';
    el.innerHTML = '<div class="mcard' + (fresh ? ' drop' : '') + '" data-art="' + esc(m.art || '') + '">' +
      '<button type="button" class="mopen" data-act="mopen" aria-label="' + esc('Open ' + appName) + '">' +
        '<span class="mart" aria-hidden="true">' + svg(I.music, 20) + (m.art ? '<img src="/art.png?v=' + esc(m.art) + '" alt="" onerror="this.remove()">' : '') + '</span>' +
        '<span class="mtx"><span class="mtt">' + esc(m.title) + '</span><span class="mar">' + esc([m.artist, appName].filter(Boolean).join(' · ')) + '</span>' +
          (m.dur > 0 ? '<span class="mtrack"><i id="mbar"></i></span>' : '') + '</span>' +
      '</button>' +
      '<button type="button" class="mbtn play" data-act="mcmd" data-c="' + (m.playing ? 'pause' : 'play') + '" aria-label="' + (m.playing ? 'Pause' : 'Play') + '">' + fill(m.playing ? I.pause : I.play, 16) + '</button>' +
      '<button type="button" class="mbtn" data-act="mcmd" data-c="next" aria-label="Next">' + fill(I.next, 18) + '</button>' +
    '</div>';
    tickMedia();
  }
  // Swiped away: hidden until the next track, or until it plays again if it was paused.
  function hideMedia(el, dir) {
    el.style.transition = 'transform .2s ease-in, opacity .2s ease-in';
    el.style.transform = 'translateX(' + (dir * 115) + '%)';
    el.style.opacity = '0';
    const wasPaused = !media.playing;
    setTimeout(() => {
      mediaHidden = { key: mediaKey, paused: wasPaused };
      renderMedia();
      toast(wasPaused ? 'Hidden until music plays again' : 'Hidden until the next song');
    }, 200);
  }

  // ---- the wheel ----------------------------------------------------------------------
  let geo = C.wheel(window.innerWidth, window.innerHeight);
  let ringList = [];   // what the group ring shows right now
  function ringItems() {
    if (ui.folder) {
      const f = state.favs.find((x) => C.isFolder(x) && x.id === ui.folder);
      if (!f) { ui.folder = null; return ringItems(); }
      return f.apps.map((a, j) => ({ kind: 'fapp', a: a, fid: f.id, j: j }));
    }
    if (ui.editing || ui.group === 'pinned') {
      return state.favs.map((f, i) => (C.isFolder(f) ? { kind: 'folder', f: f, i: i } : { kind: 'pin', a: f, i: i }));
    }
    if (ui.group === 'now') return nowApps().map((a) => ({ kind: 'app', a: a }));
    return C.groupApps(apps, state.cats, ui.group, usage).map((a) => ({ kind: 'app', a: a }));
  }
  function edgeChips() {
    const at = (deg) => C.polar(geo, geo.r3, deg);
    if (ui.folder) {
      const f = state.favs.find((x) => C.isFolder(x) && x.id === ui.folder);
      const b = at(199);
      const n = at(232);
      return '<button type="button" class="chip" data-act="fback" style="left:' + b.x + 'px;top:' + b.y + 'px">‹ Back</button>' +
        '<button type="button" class="chip on" data-act="fsheet" style="left:' + n.x + 'px;top:' + n.y + 'px">' + esc((f ? f.name : 'Folder')) + '</button>';
    }
    if (ui.editing) {
      const p = at(199);
      const a = at(232);
      return '<span class="chip on" style="left:' + p.x + 'px;top:' + p.y + 'px">Pinned</span>' +
        '<button type="button" class="chip add" data-act="edge" style="left:' + a.x + 'px;top:' + a.y + 'px">+ Edge groups</button>';
    }
    const counts = C.catCounts(apps, state.cats);
    counts.now = nowApps().length;
    const groups = C.edgeGroups(state, counts);
    if (groups.indexOf(ui.group) < 0) ui.group = 'pinned';
    return groups.map((g, k) => {
      const p = at(C.RING.edge[k]);
      const on = g === ui.group;
      return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-act="grp" data-g="' + g + '" aria-pressed="' + on + '" style="left:' + p.x + 'px;top:' + p.y + 'px">' +
        (g === 'pinned' ? 'Pinned' : g === 'now' ? 'For now' : C.CAT_TAG[g]) + '</button>';
    }).join('');
  }
  // New notifications orbit their app as little moons, faster the longer the oldest has waited.
  function moonsFor(n, oldest) {
    if (!n) return '';
    if (!state.moons) return '<span class="badge">' + n + '</span>';
    const k = Math.min(n, 5);
    let h = '<span class="moons" style="--os:' + C.orbitSecs(oldest ? Date.now() - oldest : 0) + 's" aria-hidden="true">';
    for (let i = 0; i < k; i++) h += '<i style="--a:' + Math.round(i * 360 / k) + 'deg"></i>';
    return h + '</span>' + (n > 5 ? '<span class="mplus">+' + (n - 5) + '</span>' : '');
  }
  function itemHtml(it, idx) {
    const rm = ui.editing && (it.kind === 'pin' || it.kind === 'folder')
      ? '<span class="badge rm" data-act="rmring" data-i="' + it.i + '" role="button" aria-label="Take off the wheel">' + svg(I.minus, 12, 3) + '</span>' : '';
    if (it.kind === 'folder') {
      const f = it.f;
      const n = f.apps.reduce((t, k) => t + countOf(k.p), 0);
      return '<button type="button" class="app" data-act="ring" data-n="' + idx + '" aria-label="' + esc(f.name + ' folder, ' + f.apps.length + ' apps' + (n ? ', ' + n + ' new' : '')) + '">' +
        '<span style="position:relative">' + folderBub(f) + (rm || moonsFor(n, f.apps.reduce((o, k) => (ages[k.p] && (!o || ages[k.p] < o) ? ages[k.p] : o), 0))) + '</span><span class="lab">' + esc(f.name) + '</span></button>';
    }
    const l = label(it.a);
    const n = countOf(it.a.p);
    return '<button type="button" class="app" data-act="ring" data-n="' + idx + '" aria-label="' + esc(l + (n ? ', ' + n + ' new' : '')) + '">' +
      '<span style="position:relative">' + bub(it.a, l) + (rm || moonsFor(n, ages[it.a.p])) + '</span><span class="lab">' + esc(l) + '</span></button>';
  }
  function renderWheel(anim) {
    geo = C.wheel(window.innerWidth, window.innerHeight);
    ringList = ringItems();
    ui.offset = Math.max(0, Math.min(C.maxOffset(ringList.length), Math.round(ui.offset)));
    const W = window.innerWidth;
    const H = window.innerHeight;
    let h = '<svg class="rings" width="' + W + '" height="' + H + '" aria-hidden="true">' +
      '<circle cx="' + geo.cx + '" cy="' + geo.cy + '" r="' + (geo.r3 - 34) + '" fill="var(--disc)"/>' +
      '<circle cx="' + geo.cx + '" cy="' + geo.cy + '" r="' + geo.r1 + '" fill="none" stroke="var(--ring)"/>' +
      '<circle cx="' + geo.cx + '" cy="' + geo.cy + '" r="' + geo.r2 + '" fill="none" stroke="' + (ui.folder || ui.editing ? 'var(--acc)' : 'var(--ring)') + '"' + (ui.folder || ui.editing ? ' stroke-width="2" stroke-dasharray="3 6" opacity=".8"' : '') + '/>' +
      '<circle cx="' + geo.cx + '" cy="' + geo.cy + '" r="' + geo.r3 + '" fill="none" stroke="var(--dash)" stroke-dasharray="2 7"/></svg>';
    h += edgeChips();
    h += '<div id="ring" class="' + (anim ? 'ring-in' : '') + '" style="position:absolute;inset:0;pointer-events:none;transform-origin:' + geo.cx + 'px ' + geo.cy + 'px">';
    if (!ringList.length) {
      const p = C.polar(geo, geo.r2, C.RING.first);
      h += '<button type="button" class="app" data-act="edit" style="left:' + (p.x - 42) + 'px;top:' + (p.y - 28) + 'px;pointer-events:auto">' +
        '<span class="bub" style="border:1px dashed var(--acc);background:none;color:var(--acctext);box-shadow:none" aria-hidden="true">' + svg(I.add, 22, 2.4) + '</span>' +
        '<span class="lab">' + (ui.group === 'pinned' ? 'Pin apps' : 'Nothing here') + '</span></button>';
    }
    h += ringList.map(itemHtml).join('') + '</div>';
    state.dock.forEach((d, i) => {
      const p = C.polar(geo, geo.r1, C.RING.dock[i]);
      const pos = 'left:' + (p.x - 25) + 'px;top:' + (p.y - 25) + 'px';
      if (!d) {
        h += '<button type="button" class="dock empty" data-act="dockapp" data-i="' + i + '" aria-label="Choose a dock app" style="' + pos + '">' + svg(I.add, 18, 2.2) + '</button>';
      } else {
        const l = label(d);
        h += '<button type="button" class="dock' + (unified() ? ' u' : '') + '" data-act="dockapp" data-i="' + i + '" aria-label="' + esc(l) + '" style="' + pos + (unified() ? ';' + lightVars(p.x, p.y) : '') + '">' +
          (unified() ? uicon(d, l) : esc(l.charAt(0).toUpperCase()) + '<img src="' + esc(iconUrl(d)) + '" alt="" onerror="this.remove()">') +
          (ui.editing ? '<span class="badge rm" data-act="rmdock" data-i="' + i + '" role="button" aria-label="Take out of the dock" style="top:-6px;left:-8px">' + svg(I.minus, 12, 3) + '</span>' : '') + '</button>';
      }
    });
    const hub = 'left:' + (geo.cx - 40) + 'px;top:' + (geo.cy - 40) + 'px';
    h += ui.editing
      ? '<div id="trash" class="hub trash" style="' + hub + '" aria-hidden="true">' + svg(I.trash, 26, 2.2) + '</div>'
      : '<button type="button" class="hub" data-act="search" style="' + hub + '" aria-label="Search apps, math and settings">' + svg(I.search, 28, 2.4) + '</button>';
    $('wheel').innerHTML = h;
    placeRing();
  }
  // Puts each ring item at its angle for the current spin; items past the arc fade out.
  function placeRing() {
    const els = document.querySelectorAll('#ring .app[data-n]');
    els.forEach((el) => {
      const i = Number(el.dataset.n);
      const deg = C.slotAngle(i, ui.offset);
      const fade = C.slotFade(deg);
      const p = C.polar(geo, geo.r2, deg);
      el.style.left = (p.x - 42) + 'px';
      el.style.top = (p.y - 28) + 'px';
      if (unified()) lightVars(p.x, p.y).split(';').forEach((kv) => { const i = kv.indexOf(':'); el.style.setProperty(kv.slice(0, i), kv.slice(i + 1)); });
      el.style.opacity = String(fade);
      el.style.visibility = fade > 0.02 ? 'visible' : 'hidden';
      el.style.pointerEvents = fade > 0.6 ? 'auto' : 'none';
    });
  }
  function setGroup(g) {
    if (g === ui.group && !ui.folder) return;
    ui.group = g;
    ui.folder = null;
    ui.offset = 0;
    state.group = g;
    save();
    buzz('tick');
    renderWheel(true);
  }
  function openFolder(id) {
    ui.folder = id;
    ui.offset = 0;
    buzz('tick');
    renderWheel(true);
  }
  function closeFolder() {
    if (!ui.folder) return;
    ui.folder = null;
    ui.offset = 0;
    renderWheel(true);
  }
  // Spin the ring to a whole slot, smoothly.
  let spinAnim = 0;
  function settleRing(target) {
    cancelAnimationFrame(spinAnim);
    const from = ui.offset;
    const to = Math.max(0, Math.min(C.maxOffset(ringList.length), Math.round(target)));
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 220);
      const e = 1 - Math.pow(1 - k, 3);
      ui.offset = from + (to - from) * e;
      placeRing();
      if (k < 1) spinAnim = requestAnimationFrame(step);
    };
    spinAnim = requestAnimationFrame(step);
  }

  // ---- edit the wheel ------------------------------------------------------------------
  function renderEditbar() {
    const bar = $('editbar');
    if (!ui.editing) { bar.hidden = true; bar.innerHTML = ''; return; }
    const pinned = {};
    state.favs.forEach((f) => { if (!C.isFolder(f)) pinned[C.key(f)] = true; else f.apps.forEach((k) => { pinned[C.key(k)] = true; }); });
    const pool = apps.filter((a) => !pinned[C.key(a)] && a.p !== C.SELF)
      .sort((a, b) => (usage[b.p] || 0) - (usage[a.p] || 0) || a.l.localeCompare(b.l, undefined, { sensitivity: 'base' })).slice(0, 24);
    bar.hidden = false;
    bar.innerHTML = '<div class="edrow"><h1>Edit the wheel</h1><button type="button" class="done" data-act="done">Done</button></div>' +
      '<p class="edhelp">Drag an app onto the ring. Drag one off the wheel to take it out. Drop an app on another to make a folder.</p>' +
      '<span class="ovl">ADD FROM ALL APPS</span>' +
      '<div class="tray">' + pool.map((a) => '<button type="button" class="tapp" data-act="tadd" data-k="' + esc(C.key(a)) + '" data-drag="tray">' + bub(a, a.l) + '<span class="lab">' + esc(a.l) + '</span></button>').join('') +
        '<button type="button" class="tapp more" data-act="tmore"><span class="bub" aria-hidden="true">' + svg(I.add, 22, 2.4) + '</span><span class="lab">All apps</span></button></div>';
  }
  function setEditing(on) {
    ui.editing = on;
    ui.folder = null;
    ui.offset = 0;
    closePetals();
    closeSheet();
    renderAll();
  }
  function pinApp(a, at) {
    const key = C.key(a);
    if (state.favs.some((f) => !C.isFolder(f) && C.key(f) === key)) return false;
    const item = { p: a.p, c: a.c, g: C.guessGroup(label(a)) };
    if (at == null || at >= state.favs.length) state.favs.push(item); else state.favs.splice(at, 0, item);
    save();
    return true;
  }
  function unpinAt(i) {
    const f = state.favs[i];
    if (!f) return;
    if (C.isFolder(f)) {
      state.favs.splice.apply(state.favs, [i, 1].concat(f.apps.map((k) => ({ p: k.p, c: k.c, g: f.g }))));
      tidyFavs();
      toast(f.apps.length ? 'Folder removed, its apps stay pinned' : 'Folder removed');
    } else state.favs.splice(i, 1);
    save();
  }
  function newFolder(at, list) {
    const f = { id: 'f' + Date.now().toString(36), name: 'Folder', g: 'projects', apps: list, cover: false };
    state.favs.splice(at, 0, f);
    tidyFavs();
    save();
    return state.favs.findIndex((x) => x.id === f.id);
  }

  // ---- opening and closing things ----------------------------------------------------
  function showOverlay(id) {
    const d = $(id);
    d.classList.remove('leaving');
    d.hidden = false;
    setTimeout(syncPulse, 0);
  }
  function hideOverlay(id) {
    const d = $(id);
    setTimeout(syncPulse, 0);
    if (d.hidden) return;
    if (document.activeElement && d.contains(document.activeElement)) document.activeElement.blur();
    d.classList.add('leaving');
    setTimeout(() => { d.hidden = true; d.classList.remove('leaving'); }, 160);
  }
  function openSheet(s) {
    ui.sheet = s;
    renderSheet();
    $('sheet').classList.remove('leaving');
    $('scrim').hidden = false;
    $('sheet').hidden = false;
    if (s.type === 'rename') setTimeout(() => { const f = $('fname'); if (f) { f.focus(); f.select(); } }, 220);
    if (s.type === 'aname') setTimeout(() => { const f = $('aname'); if (f) { f.focus(); f.select(); } }, 220);
    $('sheet').scrollTop = 0;
  }
  function closeSheet() {
    if (!ui.sheet) return;
    const wasColors = ui.sheet.type === 'colors';
    ui.sheet = null;
    $('scrim').hidden = true;
    const sh = $('sheet');
    sh.classList.add('leaving');
    setTimeout(() => { if (!ui.sheet) sh.hidden = true; sh.classList.remove('leaving'); }, 160);
    if (wasColors && ui.preview) { ui.preview = 0; applyTheme(); }
  }
  function goHome() {
    closeWrapped();
    closePetals();
    closeSheet();
    closeSearch();
    closeInbox();
    closeDrawer();
    ui.folder = null;
    ui.offset = 0;
    if (ui.editing) ui.editing = false;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    renderAll();
  }
  function goBack() {
    if (ui.wrap) closeWrapped();
    else if (ui.pause) closePause(true);
    else if (ui.petals) closePetals();
    else if (ui.sheet) closeSheet();
    else if (ui.search) closeSearch();
    else if (ui.inbox) closeInbox();
    else if (ui.drawer) closeDrawer();
    else if (ui.folder) closeFolder();
    else if (ui.editing) setEditing(false);
  }
  // Where on screen something was tapped, in phone pixels, so the app can grow out of it.
  function rectOf(el) {
    const d = window.devicePixelRatio || 1;
    const t = el && el.querySelector ? (el.querySelector('.bub, .mart, img') || el) : null;
    if (!t || !t.getBoundingClientRect) return [0, 0, 0, 0];
    const r = t.getBoundingClientRect();
    return [Math.round(r.left * d), Math.round(r.top * d), Math.round(r.width * d), Math.round(r.height * d)];
  }
  function launch(a, el) {
    if (!a) return;
    if (state.pause.apps.indexOf(a.p) >= 0) { showPause(a, el); return; }
    logLaunch(a.p);
    const r = rectOf(el);
    leftAt = Date.now();
    if (call('launchFrom', a.p, a.c || 'app', r[0], r[1], r[2], r[3]) === null && call('launch', a.p, a.c) === false) toast('Could not open ' + label(a));
  }
  function refresh() {
    call('setLock', !!state.lock.on);
    loadLive();
    renderAll();
    if (ui.inbox) { loadInbox(); renderInbox(); }
    autoBackup();
    petTick();
  }
  function renderAll() {
    applyTheme();
    renderClock();
    renderMedia();
    renderShelf();
    renderTips();
    renderMemory();
    renderEditbar();
    renderWheel(false);
    renderPet();
    renderPower();
    syncPulse();
    if (ui.drawer) renderDrawer();
    if (ui.search) renderResults();
    renderSheet();
  }

  // ---- all apps ------------------------------------------------------------------------
  function openDrawer(mode, extra) {
    ui.drawer = Object.assign({ mode: mode || 'browse', g: 'all' }, extra || {});
    $('dq').value = '';
    ui.dq = '';
    showOverlay('drawer');
    $('dlist').scrollTop = 0;
    renderDrawer();
  }
  function closeDrawer() {
    if (!ui.drawer) return;
    ui.drawer = null;
    ui.privOpen = false;
    hideOverlay('drawer');
  }
  function dialGroups() {
    const counts = C.catCounts(apps, state.cats);
    const list = [['all', 'All', apps.length]].concat(C.CATS.filter((c) => counts[c]).map((c) => [c, C.CAT_TAG[c], counts[c]]));
    if (state.hidden.length && ui.drawer && ui.drawer.mode === 'browse') list.push(['private', 'Private', ui.privOpen ? state.hidden.length : '•']);
    return list;
  }
  function renderDrawer() {
    const d = ui.drawer;
    if (!d) return;
    const m = d.mode;
    const folder = m === 'folder' ? state.favs.find((f) => C.isFolder(f) && f.id === d.fid) : null;
    const title = m === 'pin' ? 'Pin to the wheel' : m === 'folder' ? 'Add to ' + (folder ? folder.name : 'folder') : m === 'dock' ? 'Choose a dock app' : 'All apps';
    $('dhead').innerHTML = '<h2>' + esc(title) + '</h2>' + (m === 'browse' ? '<span class="count">' + apps.length + '</span>' : '');
    const groups = dialGroups();
    if (!groups.some((g) => g[0] === d.g)) d.g = 'all';
    const q = (ui.dq || '').trim();
    const have = {};
    if (m === 'pin') state.favs.forEach((f) => { if (!C.isFolder(f)) have[C.key(f)] = true; });
    if (m === 'folder' && folder) folder.apps.forEach((f) => { have[C.key(f)] = true; });
    const row = (a) => {
      const k = C.key(a);
      const n = countOf(a.p);
      let right = n && m === 'browse' ? '<span class="cnt">' + n + '</span>' : '';
      if (m === 'pin' || m === 'folder') right = have[k] ? '<span class="added">Added</span>' : '<span class="added soft">Add</span>';
      return '<button type="button" class="drow" data-act="' + (m === 'browse' ? 'dopen' : 'dpick') + '" data-k="' + esc(k) + '"' + (m === 'browse' ? ' data-hold="drow"' : '') + '>' +
        bub(a, a.l) + '<span class="nm">' + esc(a.l) + '</span>' + right + '</button>';
    };
    let h = '';
    if (q) {
      const found = C.search(apps, q, 300);
      h = found.length ? found.map(row).join('') : '<div class="dempty">No apps match “' + esc(q) + '”.</div>';
    } else if (d.g === 'private') {
      if (!ui.privOpen) {
        h = '<div class="plock"><span class="pfi" aria-hidden="true">' + svg(I.finger, 40, 1.8) + '</span><b>Private</b>' +
          '<span>Your hidden apps. Unlock with your fingerprint or PIN.</span>' +
          '<button type="button" class="bb solid" data-act="punlock">Unlock</button></div>';
      } else {
        const list = allApps.filter((a) => isHidden(a.p));
        h = '<div class="dsec"><b>Private</b><span>' + list.length + ' hidden</span></div>' + list.map((a) =>
          '<div class="prow"><button type="button" class="drow" data-act="dopen" data-k="' + esc(C.key(a)) + '">' + bub(a, a.l) + '<span class="nm">' + esc(a.l) + '</span></button>' +
          '<button type="button" class="pun" data-act="unhide" data-p="' + esc(a.p) + '">Unhide</button></div>').join('') +
          '<div class="snote">Hidden apps stay out of All apps, search and the wheel. They lock again when you leave All apps.</div>';
      }
    } else if (d.g === 'all') {
      let sec = null;
      apps.forEach((a) => {
        const s = C.sectionOf(a.l);
        if (s !== sec) { sec = s; h += '<div class="dsec"><b>' + s + '</b></div>'; }
        h += row(a);
      });
      if (!apps.length) h = '<div class="dempty">No apps found.</div>';
    } else {
      const list = apps.filter((a) => C.catOf(a, state.cats) === d.g);
      h = '<div class="dsec"><b>' + esc(C.CAT_TAG[d.g]) + '</b><span>' + list.length + ' apps</span></div>' + list.map(row).join('');
    }
    const dl = $('dlist');
    const keep = dl.scrollTop;
    dl.innerHTML = h;
    dl.scrollTop = keep;
    renderDial(groups);
  }
  // The dial: a big ring off the right edge; group names sit on its band, the picked one at the pointer.
  const DIAL = { cx: 330, rOut: 300, rIn: 236, rMid: 268, gap: 48 };
  function renderDial(groups) {
    const dial = $('dial');
    const H = dial.clientHeight || 500;
    const W = dial.clientWidth || 120;
    const cy = Math.round(H * 0.42);
    const key = groups.map((g) => g[0] + ':' + g[2]).join(',') + '|' + H + '|' + W;
    if (dial.dataset.key !== key) {
      dial.dataset.key = key;
      dial.innerHTML = '<svg width="' + W + '" height="' + H + '" aria-hidden="true">' +
        '<circle cx="' + DIAL.cx + '" cy="' + cy + '" r="' + DIAL.rOut + '" fill="var(--chip)" stroke="var(--chipb)"/>' +
        '<circle cx="' + DIAL.cx + '" cy="' + cy + '" r="' + DIAL.rIn + '" fill="var(--bg)" stroke="var(--chipb)"/></svg>' +
        '<span class="ptr" style="left:' + (DIAL.cx - DIAL.rOut - 12) + 'px;top:' + cy + 'px"></span>' +
        groups.map((g) => '<button type="button" class="dlab" data-act="dialg" data-g="' + g[0] + '">' + esc(g[1]) + '<small>' + g[2] + '</small></button>').join('');
    }
    const s = Math.max(0, groups.findIndex((g) => g[0] === ui.drawer.g));
    dial.querySelectorAll('.dlab').forEach((b, i) => {
      const k = i - s;
      const dy = k * DIAL.gap;
      const shown = Math.abs(k) <= 2;
      const x = DIAL.cx - Math.sqrt(Math.max(0, DIAL.rMid * DIAL.rMid - dy * dy));
      b.style.left = Math.round(x - 40) + 'px';
      b.style.top = (cy + Math.max(-3, Math.min(3, k)) * DIAL.gap) + 'px';
      b.style.opacity = shown ? String(k === 0 ? 1 : 0.85 - Math.abs(k) * 0.15) : '0';
      b.style.pointerEvents = shown ? 'auto' : 'none';
      b.classList.toggle('on', k === 0);
      b.setAttribute('aria-pressed', String(k === 0));
      b.tabIndex = shown ? 0 : -1;
    });
  }
  function pickInDrawer(a) {
    const d = ui.drawer;
    if (d.mode === 'dock') {
      state.dock[d.slot] = { p: a.p, c: a.c };
      save(); buzz('click'); toast(a.l + ' is in the dock'); closeDrawer(); renderWheel(false);
    } else if (d.mode === 'pin') {
      const at = state.favs.findIndex((f) => !C.isFolder(f) && C.key(f) === C.key(a));
      if (at >= 0) { state.favs.splice(at, 1); save(); toast('Taken off the wheel'); } else { pinApp(a); buzz('tick'); toast('Pinned ' + a.l); }
      renderDrawer(); renderWheel(false); renderEditbar();
    } else if (d.mode === 'folder') {
      const f = state.favs.find((x) => C.isFolder(x) && x.id === d.fid);
      if (!f) return;
      const k = C.key(a);
      const at = f.apps.findIndex((x) => C.key(x) === k);
      if (at >= 0) f.apps.splice(at, 1); else f.apps.push({ p: a.p, c: a.c });
      save(); buzz('tick'); renderDrawer(); renderWheel(false);
    }
  }

  // ---- search ----------------------------------------------------------------------------
  function openSearch() {
    ui.search = true;
    ui.query = '';
    $('q').value = '';
    showOverlay('search');
    renderResults();
    setTimeout(() => $('q').focus(), 60);
  }
  function closeSearch() {
    if (!ui.search) return;
    ui.search = false;
    hideOverlay('search');
  }
  function remember(q) { state.recent = C.addRecent(state.recent, q); save(); }
  // People with a phone number whose name starts the text; what's left is the message.
  function whoFrom(rest) {
    const t = rest.trim();
    if (/^[+(]?\d[\d\s().-]{2,}$/.test(t)) return { people: [{ n: t, num: t, t: 'Number' }], body: '' };
    const words = t.split(' ');
    for (let k = Math.min(3, words.length); k >= 1; k--) {
      const found = ask('phones', [], words.slice(0, k).join(' '));
      if (Array.isArray(found) && found.length) return { people: found.filter((x) => x && x.num).slice(0, 3), body: words.slice(k).join(' ') };
    }
    return null;
  }
  // What a typed command turns into: rows with something to do. Empty when it isn't a command.
  function commandRows(q) {
    const word = C.findWord(state.words, q);
    if (word) return [{ run: 'word', word: word, icon: I.keyw, title: wordWhat(word), sub: 'Secret word' }];
    const c = C.command(q, new Date());
    if (!c) return [];
    if (c.kind === 'timer') return [{ run: 'timer', secs: c.secs, icon: I.timer, title: 'Set a timer for ' + c.text, sub: 'Runs in your Clock app', done: 'Timer set for ' + c.text }];
    if (c.kind === 'alarm') return [{ run: 'alarm', h: c.h, m: c.m, icon: I.alarm, title: 'Set an alarm for ' + c.text, sub: 'Saved in your Clock app', done: 'Alarm set for ' + c.text }];
    const who = whoFrom(c.rest);
    if (!who) {
      return status.contacts ? [] : [{ run: 'askc', icon: I.person, title: 'Let Ticker find people', sub: 'To ' + c.kind + ' someone by name, allow contacts' }];
    }
    return who.people.map((x) => c.kind === 'call'
      ? { run: 'call', num: x.num, icon: I.phone, title: 'Call ' + x.n, sub: x.t + ' · ' + x.num }
      : { run: 'text', num: x.num, body: who.body, icon: I.msg, title: 'Text ' + x.n, sub: who.body ? '“' + who.body + '”' : x.t + ' · ' + x.num });
  }
  function runCommand(r) {
    if (!r) return;
    if (r.run === 'word') { runWord(r.word); return; }
    remember(ui.query);
    if (r.run === 'askc') { call('askContacts'); return; }
    let ok = true;
    if (r.run === 'timer') ok = call('setTimer', r.secs, '') !== false;
    else if (r.run === 'alarm') ok = call('setAlarm', r.h, r.m, '') !== false;
    else if (r.run === 'call') { leftAt = Date.now(); call('dial', r.num); }
    else if (r.run === 'text') { leftAt = Date.now(); call('sms', r.num, r.body || ''); }
    if (!ok) { toast('No clock app could take that'); return; }
    if (r.done) { toast(r.done); buzz('click'); }
    closeSearch();
  }
  // Notifications whose sender or words match what you typed (hidden apps left out).
  function noteHits(q) {
    if (!status.notif || q.length < 2) return [];
    const low = q.toLowerCase();
    const d = ask('inbox', []);
    const out = [];
    (Array.isArray(d) ? d : []).forEach((g) => {
      if (!g || !g.p || !Array.isArray(g.items) || isHidden(g.p)) return;
      const app = String(g.l || '');
      g.items.forEach((n) => {
        if (out.length >= 3 || !n || !n.k) return;
        const hay = (String(n.who || '') + ' ' + String(n.text || '') + ' ' + app).toLowerCase();
        if (hay.indexOf(low) >= 0) out.push({ k: n.k, p: g.p, app: label({ p: g.p, l: app }), who: n.who || app, text: n.text || '', t: n.t });
      });
    });
    return out;
  }
  function renderResults() {
    const q = ui.query.trim();
    $('qclear').hidden = !q;
    $('srecent').innerHTML = state.recent.length && !q ? '<span class="ovl">RECENT</span><div class="row">' +
      state.recent.map((r) => '<button type="button" class="rec" data-act="rec" data-q="' + esc(r) + '">' + esc(r) + '</button>').join('') + '</div>' : '';
    ui.cmds = [];
    if (!q) { $('sres').innerHTML = ''; return; }
    let h = '';
    ui.cmds = commandRows(q);
    if (ui.cmds.length) {
      h += '<div class="card cmds">' + ui.cmds.map((r, i) => '<button type="button" class="srow2 cmd" data-act="res-cmd" data-i="' + i + '"><span class="ci">' + svg(r.icon, 18) + '</span>' +
        '<span class="st"><span>' + esc(r.title) + '</span><small>' + esc(r.sub) + '</small></span>' + (i === 0 ? '<span class="go">' + svg(I.up, 16, 2.4) + '</span>' : '') + '</button>').join('') + '</div>';
    }
    const math = C.calc(q);
    const conv = math ? null : C.convert(q);
    if (math || conv) {
      h += '<div class="answer"><span class="st"><small>' + esc(math ? math.expr + ' =' : conv.from + ' =') + '</small><b>' + esc(math ? math.text : conv.to) + '</b>' +
        (conv && conv.also ? '<small>' + esc(conv.also) + '</small>' : '') + '</span>' +
        '<button type="button" class="copy" data-act="res-copy" data-v="' + esc(math ? math.copy : conv.copy) + '">' + svg(I.copy, 16, 2.2) + 'Copy</button></div>';
    }
    const found = C.search(apps, q, 8);
    if (found.length) {
      h += '<div class="card"><div class="sapps">' + found.map((a) => '<button type="button" class="sapp" data-act="res-app" data-k="' + esc(C.key(a)) + '" data-hold="sapp">' +
        bub(a, a.l) + '<span class="lab">' + esc(a.l) + '</span></button>').join('') + '</div></div>';
    }
    const sets = C.settingsSearch(q, math || conv ? 1 : 3);
    if (sets.length) {
      h += '<div class="card">' + sets.map((st) => '<button type="button" class="srow2" data-act="res-set" data-k="' + esc(st.k) + '"><span class="ci">' + svg(I.gear, 18) + '</span>' +
        '<span class="st"><span>' + esc(st.n) + '</span><small>' + (st.k === 'ticker' ? 'In Ticker' : 'Android settings') + '</small></span></button>').join('') + '</div>';
    }
    const notes = noteHits(q);
    if (notes.length) {
      const now = Date.now();
      h += '<div class="card">' + notes.map((n) => '<button type="button" class="srow2" data-act="res-note" data-k="' + esc(n.k) + '"><span class="ci">' + svg(I.bell, 18) + '</span>' +
        '<span class="st"><span>' + esc(n.who) + '</span><small>' + esc(n.app + (n.text ? ' · ' + n.text : '')) + '</small></span><small class="ago">' + esc(C.ago(n.t, now)) + '</small></button>').join('') + '</div>';
    }
    if (status.contacts && q.length >= 2 && !ui.cmds.length) {
      const people = ask('contacts', [], q);
      if (Array.isArray(people) && people.length) {
        h += '<div class="card">' + people.slice(0, 4).map((p) => '<button type="button" class="srow2" data-act="res-contact" data-id="' + esc(p.id) + '" data-key="' + esc(p.k) + '">' +
          '<span class="ci">' + svg(I.person, 18) + '</span><span class="st"><span>' + esc(p.n) + '</span><small>Contact</small></span></button>').join('') + '</div>';
      }
    }
    h += '<div class="card"><button type="button" class="srow2" data-act="res-web"><span class="ci">' + svg(I.web, 18) + '</span><span class="st"><span>Search the web for “' + esc(q) + '”</span></span></button></div>';
    $('sres').innerHTML = h;
    const box = $('sres');
    box.scrollTop = box.scrollHeight;
  }

  // ---- your names, hidden apps and the Private group ----------------------------------------
  function setName(a, text) {
    const full = byPkg[a.p] || a;
    const n = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!n || n === full.o) delete state.names[a.p]; else state.names[a.p] = n;
    save(); syncApps(); buzz('click');
    renderAll();
  }
  function setHidden(p, hide) {
    const a = byPkg[p];
    const i = state.hidden.indexOf(p);
    if (hide && i < 0) {
      state.hidden.push(p);
      // A hidden app leaves the wheel, the dock and folders, so nothing points at it.
      state.favs = state.favs.map((f) => (C.isFolder(f) ? Object.assign({}, f, { apps: f.apps.filter((x) => x.p !== p) }) : f))
        .filter((f) => (C.isFolder(f) ? f.apps.length > 0 : f.p !== p));
      state.dock = state.dock.map((d) => (d && d.p === p ? null : d));
      tidyFavs();
      toast((a ? a.l : 'App') + ' is hidden. Find it in All apps › Private');
    } else if (!hide && i >= 0) {
      state.hidden.splice(i, 1);
      toast((a ? a.l : 'App') + ' is back in All apps');
    }
    save(); syncApps(); buzz('click');
    renderAll();
  }
  function askPrivate() {
    if (ui.privOpen) return;
    if (!N) { ui.privOpen = true; renderDrawer(); return; }
    call('authenticate');
  }
  function privateResult(how) {
    if (!ui.drawer) return;
    if (how === 'ok' || how === 'none') {
      ui.privOpen = true;
      ui.drawer.g = 'private';
      buzz('click');
      if (how === 'none') toast('Set a screen lock in Android to protect Private');
    } else {
      toast('Private stays locked');
    }
    renderDrawer();
  }

  // ---- mindful pause --------------------------------------------------------------------
  const OPENS = 'ticker.opens';
  function opensToday() {
    const today = new Date().toDateString();
    let o = null;
    try { o = JSON.parse(localStorage.getItem(OPENS) || 'null'); } catch (e) { o = null; }
    return o && o.day === today && o.n && typeof o.n === 'object' ? o : { day: today, n: {} };
  }
  function countOpen(p) {
    const o = opensToday();
    o.n[p] = (Number(o.n[p]) | 0) + 1;
    try { localStorage.setItem(OPENS, JSON.stringify(o)); } catch (e) { /* storage full */ }
  }
  function togglePause(p) {
    const i = state.pause.apps.indexOf(p);
    if (i >= 0) state.pause.apps.splice(i, 1);
    else if (state.pause.apps.length < 100) state.pause.apps.push(p);
    save(); buzz('tick');
  }
  let pauseTimer = 0;
  function showPause(a, el) {
    const n = Number(opensToday().n[a.p]) | 0;
    const secs = state.pause.secs;
    ui.pause = { a: a, r: rectOf(el), until: Date.now() + secs * 1000 };
    const times = n === 0 ? 'First time today' : n === 1 ? 'You’ve opened it once today' : 'You’ve opened it ' + n + ' times today';
    $('pause').innerHTML = '<div class="pbox"><div class="breath" aria-hidden="true"><i></i><i></i>' + bub(a, a.l) + '</div>' +
      '<b class="pq" id="pword">Breathe in</b><span class="pn">' + esc(times) + '</span>' +
      '<div class="pbtns"><button type="button" class="bb solid" data-act="pause-no">Not now</button>' +
      '<button type="button" class="bb" data-act="pause-go" id="pgo" disabled>Open ' + esc(a.l) + ' in ' + secs + '</button></div></div>';
    $('pause').style.setProperty('--pt', (secs <= 3 ? 3 : 4) + 's');
    $('pause').hidden = false;
    buzz('tick');
    clearInterval(pauseTimer);
    pauseTimer = setInterval(tickPause, 250);
  }
  function tickPause() {
    const pz = ui.pause;
    if (!pz) { clearInterval(pauseTimer); return; }
    const left = Math.ceil((pz.until - Date.now()) / 1000);
    const go = $('pgo');
    const word = $('pword');
    const cycle = parseFloat(getComputedStyle($('pause')).getPropertyValue('--pt')) || 4;
    if (word) word.textContent = Math.floor((Date.now() - (pz.until - state.pause.secs * 1000)) / (cycle * 1000)) % 2 ? 'Breathe out' : 'Breathe in';
    if (!go) return;
    if (left > 0) go.textContent = 'Open ' + pz.a.l + ' in ' + left;
    else if (go.disabled) { go.disabled = false; go.textContent = 'Open ' + pz.a.l; buzz('tick'); }
  }
  function closePause(chose) {
    if (!ui.pause) return;
    ui.pause = null;
    clearInterval(pauseTimer);
    $('pause').hidden = true;
    $('pause').innerHTML = '';
    if (chose) { buzz('click'); addKept(); toast('Nice. Put the phone down for a bit'); renderPet(); }
  }
  function openPaused() {
    const pz = ui.pause;
    if (!pz) return;
    closePause(false);
    countOpen(pz.a.p);
    logLaunch(pz.a.p);
    leftAt = Date.now();
    const r = pz.r;
    if (call('launchFrom', pz.a.p, pz.a.c || 'app', r[0], r[1], r[2], r[3]) === null && call('launch', pz.a.p, pz.a.c) === false) toast('Could not open ' + label(pz.a));
  }

  // ---- inbox ------------------------------------------------------------------------------
  function loadInbox() {
    const d = ask('inbox', []);
    inboxData = Array.isArray(d) ? d.filter((g) => g && g.p && Array.isArray(g.items) && g.items.length) : [];
  }
  function openInbox(app) {
    if (!status.notif) { call('shade'); return; }
    ui.inbox = { app: app || null, confirm: 0, open: {} };
    loadInbox();
    showOverlay('inbox');
    $('ilist').scrollTop = 0;
    buzz('tick');
    renderInbox();
  }
  function closeInbox() {
    if (!ui.inbox) return;
    ui.inbox = null;
    hideOverlay('inbox');
  }
  function noteHtml(n, now) {
    return '<div class="nt"><div class="ntbg" aria-hidden="true">' + svg(I.trash, 16, 2) + 'Clear</div>' +
      '<button type="button" class="ntfg" data-act="nopen" data-k="' + esc(n.k) + '"' + (n.clear ? ' data-swipe="1"' : '') + '>' +
        '<span class="ntx"><span class="who">' + esc(n.who) + '</span>' + (n.text ? '<span class="txt">' + esc(n.text) + '</span>' : '') + '</span>' +
        '<span class="ntt">' + C.ago(n.t, now) + '</span></button></div>';
  }
  function renderInbox() {
    if (!ui.inbox) return;
    if (typingReply()) { inboxPending = true; return; }
    inboxPending = false;
    const now = Date.now();
    if (ui.inbox.app && !inboxData.some((g) => g.p === ui.inbox.app)) ui.inbox.app = null;
    const total = inboxData.reduce((n, g) => n + g.items.length, 0);
    const clearable = inboxData.reduce((n, g) => n + g.items.filter((x) => x.clear).length, 0);
    const confirming = Date.now() - ui.inbox.confirm < 3000;
    $('ihead').innerHTML = '<h2>Inbox</h2>' + (total ? '<span class="count hot">' + total + ' new</span>' : '') + '<span class="grow"></span>' +
      (clearable ? '<button type="button" class="pill' + (confirming ? ' warn' : '') + '" data-act="iclearall">' + (confirming ? 'Tap again to clear ' + clearable : 'Clear all') + '</button>' : '');
    const nameOf = (g) => (byPkg[g.p] ? byPkg[g.p].l : g.l || g.p);
    $('ibubs').innerHTML = inboxData.length ? '<button type="button" class="ibub' + (ui.inbox.app ? '' : ' on') + '" data-act="ifilter" data-p="" aria-pressed="' + !ui.inbox.app + '">' +
      '<span class="bub" aria-hidden="true">All</span><span class="lab">' + total + ' new</span></button>' +
      inboxData.map((g) => {
        const on = ui.inbox.app === g.p;
        const a = byPkg[g.p] || { p: g.p, c: 'app', l: g.l };
        return '<button type="button" class="ibub' + (on ? ' on' : '') + '" data-act="ifilter" data-p="' + esc(g.p) + '" aria-pressed="' + on + '">' +
          '<span style="position:relative">' + bub(a, nameOf(g)) + '<span class="badge">' + g.items.length + '</span></span><span class="lab">' + esc(nameOf(g)) + '</span></button>';
      }).join('') : '';
    const groups = ui.inbox.app ? inboxData.filter((g) => g.p === ui.inbox.app) : inboxData;
    const il = $('ilist');
    const keep = il.scrollTop;
    if (!groups.length) {
      il.innerHTML = '<div class="caught"><span class="cico">' + svg(I.check, 30, 2.4) + '</span><b>All caught up</b><span>New notifications show up here.</span></div>';
      $('ireply').innerHTML = '';
      return;
    }
    let h = '';
    groups.forEach((g) => {
      const all = !!ui.inbox.app || ui.inbox.open[g.p];
      const shown = all ? g.items : g.items.slice(0, 2);
      h += '<div class="isec"><div class="ishead"><b>' + esc(nameOf(g)) + '</b>' +
        (g.items.some((x) => x.clear) ? '<button type="button" data-act="iclear" data-p="' + esc(g.p) + '">Clear</button>' : '') +
        '<button type="button" data-act="iapp" data-p="' + esc(g.p) + '">Open app</button></div>' +
        shown.map((n) => noteHtml(n, now)).join('') +
        (g.items.length > shown.length ? '<button type="button" class="more" data-act="imore" data-p="' + esc(g.p) + '">' + (g.items.length - shown.length) + ' more from ' + esc(nameOf(g)) + '</button>' : '') +
        '</div>';
    });
    h += '<div class="ihint">' + svg('M20 12H4 M10 6l-6 6 6 6', 14, 2.2) + 'Swipe a card left to clear it</div>';
    il.innerHTML = h;
    il.scrollTop = keep;
    let r = null;
    groups.some((g) => { r = g.items.find((n) => n.reply) || null; return !!r; });
    $('ireply').innerHTML = r ? '<div class="qrs">' + state.replies.map((t) => '<button type="button" class="qr" data-act="qreply" data-k="' + esc(r.k) + '" data-t="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div>' +
      '<form class="reply" data-k="' + esc(r.k) + '"><input class="rin" type="text" enterkeyhint="send" autocomplete="off" placeholder="' + esc('Reply to ' + r.who) + '" aria-label="' + esc('Reply to ' + r.who) + '">' +
      '<button type="submit" class="send" aria-label="Send">' + svg(I.send, 16, 2.2) + '</button></form>' : '';
  }
  function afterNotifChange() {
    notifs = status.notif ? ask('notifs', {}) || {} : {};
    renderClock();
    renderWheel(false);
    if (ui.drawer) renderDrawer();
    if (ui.inbox) { loadInbox(); renderInbox(); }
  }
  function dismissNote(el) {
    const key = el.dataset.k;
    el.style.transition = 'transform .18s ease-in, opacity .18s ease-in';
    el.style.transform = 'translateX(-110%)';
    el.style.opacity = '0';
    setTimeout(() => {
      call('dismiss', key);
      inboxData = inboxData.map((g) => Object.assign({}, g, { items: g.items.filter((n) => n.k !== key) })).filter((g) => g.items.length);
      renderInbox();
      setTimeout(afterNotifChange, 250);
    }, 180);
  }
  function sendReply(key, text) {
    if (call('reply', key, text) === true) { buzz('click'); toast('Sent'); return true; }
    toast('Couldn’t send from here. Open the app to reply.');
    return false;
  }

  // ---- hold for actions: petals around your thumb ----------------------------------------
  function petalSet(t) {
    const P = (id, text, icon, cls) => ({ id: id, text: text, icon: icon, cls: cls || '' });
    if (t.kind === 'folder') {
      const f = state.favs[t.i];
      return [P('fopen', 'Open', I.folder), P('frename', 'Rename', I.pencil), P('fadd', 'Add apps', I.add),
        P('fcover', f.cover ? 'Tap: folder' : 'Tap: main', I.star), P('fremove', 'Ungroup', I.out, 'danger')];
    }
    const a = t.a;
    const n = countOf(a.p);
    const list = [];
    if (n) list.push(P('notifs', n + ' new', I.bell));
    if (t.kind === 'dock') {
      list.push(P('dockchange', 'Change', I.swap), P('dockremove', 'Remove', I.minus), P('info', 'Edit', I.pencil));
      return list;
    }
    if (t.kind === 'fapp') {
      if (t.j > 0) list.push(P('main', 'Main app', I.star));
      list.push(P('out', 'Take out', I.out), P('dock', 'Dock', I.dock), P('info', 'Edit', I.pencil));
      return list;
    }
    const pinned = state.favs.some((f) => !C.isFolder(f) && C.key(f) === C.key(a));
    list.push(P('pin', pinned ? 'Unpin' : 'Pin', pinned ? I.unpin : I.pin), P('dock', 'Dock', I.dock));
    if (pinned) list.push(P('folder', 'Folder', I.folder));
    list.push(P('group', 'Group', I.groups), P('info', 'Edit', I.pencil));
    return list.slice(0, 6);
  }
  function openPetals(t, el) {
    const r = el.getBoundingClientRect();
    const bubEl = el.querySelector('.bub') || el;
    const br = bubEl.getBoundingClientRect();
    const x = br.left + br.width / 2;
    const y = br.top + br.height / 2;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const set = petalSet(t);
    const toward = Math.atan2(H * 0.45 - y, W / 2 - x) * 180 / Math.PI;
    const step = 27;
    const radius = 142 * geo.s;
    const pts = set.map((p, k) => {
      const deg = toward + (k - (set.length - 1) / 2) * step;
      const tt = deg * Math.PI / 180;
      return Object.assign({}, p, {
        x: Math.max(38, Math.min(W - 38, x + radius * Math.cos(tt))),
        y: Math.max(38, Math.min(H - 38, y + radius * Math.sin(tt)))
      });
    });
    ui.petals = { t: t, x: x, y: y, pts: pts, hot: -1, sticky: false };
    // The card: what this is and what's new, on whichever half the thumb isn't.
    let card = '';
    if (t.kind === 'folder') {
      const f = state.favs[t.i];
      card = '<div class="phead">' + folderBub(f) + '<div><div class="pname">' + esc(f.name) + '</div><div class="psub">Folder · ' + f.apps.length + ' apps</div></div></div>';
    } else {
      const a = t.a;
      const l = label(a);
      const n = countOf(a.p);
      const notes = n && status.notif ? (ask('notifList', [], a.p) || []).slice(0, 2) : [];
      card = '<div class="phead">' + bub(a, l) + '<div><div class="pname">' + esc(l) + '</div><div class="psub">' + esc(C.CAT_TAG[catFor(a)]) + (n ? ' · <b>' + n + ' new</b>' : '') + '</div></div></div>' +
        notes.map((x) => '<div class="pnote"><span><b>' + esc(x.who) + '</b>' + (x.text ? '<em>' + esc(x.text) + '</em>' : '') + '</span><small>' + C.ago(x.t, Date.now()) + '</small></div>').join('');
    }
    const top = y > H * 0.5;
    const held = t.kind === 'folder' ? folderBub(state.favs[t.i]) : bub(t.a, label(t.a));
    $('petals').innerHTML = '<div class="phint" style="' + (top ? 'top:44px' : 'bottom:40px') + '">' + svg(I.hand, 18, 2) + 'Slide to an action, then let go.</div>' +
      '<div class="pcard" style="' + (top ? 'top:78px' : 'bottom:74px') + '">' + card + '</div>' +
      '<svg class="pline" width="' + W + '" height="' + H + '" aria-hidden="true"><path id="pline" d="" stroke="var(--acc)" stroke-width="2" stroke-dasharray="4 5" stroke-linecap="round" fill="none"/></svg>' +
      '<div class="pheld" style="left:' + x + 'px;top:' + y + 'px">' + held + '</div>' +
      pts.map((p, k) => '<button type="button" class="pet ' + p.cls + '" data-act="petal" data-n="' + k + '" style="left:' + p.x + 'px;top:' + p.y + 'px;animation-delay:' + (k * 25) + 'ms">' +
        svg(p.icon, 20, 2) + esc(p.text) + '</button>').join('');
    $('petals').hidden = false;
    buzz('click');
  }
  function hotPetal(px, py) {
    const pe = ui.petals;
    if (!pe) return;
    let best = -1;
    let bd = 52;
    pe.pts.forEach((p, k) => { const d = Math.hypot(px - p.x, py - p.y); if (d < bd) { bd = d; best = k; } });
    if (best === pe.hot) return;
    pe.hot = best;
    document.querySelectorAll('#petals .pet').forEach((b, k) => b.classList.toggle('hot', k === best));
    const line = $('pline');
    if (line) line.setAttribute('d', best >= 0 ? 'M' + pe.x + ' ' + pe.y + 'L' + pe.pts[best].x + ' ' + pe.pts[best].y : '');
    if (best >= 0) buzz('tick');
  }
  function closePetals() {
    if (!ui.petals) return;
    ui.petals = null;
    $('petals').hidden = true;
    $('petals').innerHTML = '';
  }
  function runPetal(k) {
    const pe = ui.petals;
    if (!pe || !pe.pts[k]) return;
    const id = pe.pts[k].id;
    const t = pe.t;
    closePetals();
    const a = t.a;
    switch (id) {
      case 'notifs': openInbox(a.p); break;
      case 'pin': {
        const at = state.favs.findIndex((f) => !C.isFolder(f) && C.key(f) === C.key(a));
        if (at >= 0) { state.favs.splice(at, 1); toast('Taken off the wheel'); } else { pinApp(a); toast('Pinned ' + label(a)); }
        save(); renderWheel(false); if (ui.drawer) renderDrawer();
        break;
      }
      case 'dock': openSheet({ type: 'dock', app: a }); break;
      case 'folder': openSheet({ type: 'tofolder', app: a }); break;
      case 'group': openSheet({ type: 'cat', app: a }); break;
      case 'info': openSheet({ type: 'info', app: a }); break;
      case 'dockchange': openDrawer('dock', { slot: t.slot }); break;
      case 'dockremove': state.dock[t.slot] = null; save(); renderWheel(false); break;
      case 'main': {
        const f = state.favs.find((x) => C.isFolder(x) && x.id === t.fid);
        if (f) { const m = f.apps.splice(t.j, 1)[0]; f.apps.unshift(m); save(); toast(label(m) + ' is the main app'); renderWheel(false); }
        break;
      }
      case 'out': {
        const fi = state.favs.findIndex((x) => C.isFolder(x) && x.id === t.fid);
        if (fi >= 0) {
          const f = state.favs[fi];
          const m = f.apps.splice(t.j, 1)[0];
          state.favs.splice(fi + 1, 0, { p: m.p, c: m.c, g: f.g });
          tidyFavs(); save(); toast(label(m) + ' is back on the wheel');
          if (!f.apps.length) ui.folder = null;
          renderWheel(false);
        }
        break;
      }
      case 'fopen': openFolder(state.favs[t.i].id); break;
      case 'frename': openSheet({ type: 'rename', i: t.i }); break;
      case 'fadd': openDrawer('folder', { fid: state.favs[t.i].id }); break;
      case 'fcover': {
        const f = state.favs[t.i];
        f.cover = !f.cover; save();
        toast(f.cover && f.apps.length ? 'Tap opens ' + label(f.apps[0]) + '. Hold for the folder.' : 'Tap opens the folder');
        break;
      }
      case 'fremove': unpinAt(t.i); renderWheel(false); break;
    }
  }
  // What a pressed element on screen refers to, for hold and drag.
  function targetOf(el) {
    if (el.classList.contains('app') && el.dataset.n != null) {
      const it = ringList[Number(el.dataset.n)];
      if (!it) return null;
      if (it.kind === 'folder') return { kind: 'folder', i: it.i };
      if (it.kind === 'fapp') return { kind: 'fapp', a: it.a, fid: it.fid, j: it.j };
      return { kind: it.kind === 'pin' ? 'pin' : 'app', a: it.a, i: it.i };
    }
    if (el.classList.contains('dock') && el.dataset.i != null) {
      const d = state.dock[Number(el.dataset.i)];
      return d ? { kind: 'dock', a: d, slot: Number(el.dataset.i) } : null;
    }
    if (el.dataset.k && byKey[el.dataset.k]) return { kind: 'app', a: byKey[el.dataset.k] };
    return null;
  }

  // ---- edit: dragging apps onto the wheel ------------------------------------------------
  let drag = null;   // { a, from: 'tray'|'ring'|'dock', i, slot, x, y }
  function startDrag(t, from, x, y) {
    const a = t.a || null;
    drag = { a: a, f: t.kind === 'folder' ? state.favs[t.i] : null, from: from, i: t.i, slot: t.slot, x: x, y: y };
    const g = $('ghost');
    g.innerHTML = drag.f ? folderBub(drag.f) : bub(a, label(a));
    g.hidden = false;
    moveDrag(x, y);
    buzz('click');
  }
  function dropTarget(x, y) {
    const dHub = Math.hypot(x - geo.cx, y - geo.cy);
    if (dHub < 52) return { kind: 'trash' };
    for (let i = 0; i < 4; i++) {
      const p = C.polar(geo, geo.r1, C.RING.dock[i]);
      if (Math.hypot(x - p.x, y - p.y) < 34) return { kind: 'dock', slot: i };
    }
    if (Math.abs(dHub - geo.r2) < 52) {
      for (let n = 0; n < ringList.length; n++) {
        const p = C.polar(geo, geo.r2, C.slotAngle(n, ui.offset));
        if (C.slotFade(C.slotAngle(n, ui.offset)) > 0.6 && Math.hypot(x - p.x, y - p.y) < 22) return { kind: 'onto', n: n };
      }
      return { kind: 'ring', at: C.slotAt(geo, x, y, ui.offset, ringList.length) };
    }
    return { kind: 'off' };
  }
  function moveDrag(x, y) {
    if (!drag) return;
    drag.x = x; drag.y = y;
    const g = $('ghost');
    g.style.left = x + 'px';
    g.style.top = y + 'px';
    const t = dropTarget(x, y);
    const trash = $('trash');
    if (trash) trash.classList.toggle('hot', t.kind === 'trash');
    let slot = $('dslot');
    if (t.kind === 'ring' || t.kind === 'dock') {
      const p = t.kind === 'ring' ? C.polar(geo, geo.r2, C.slotAngle(t.at - 0.5, ui.offset)) : C.polar(geo, geo.r1, C.RING.dock[t.slot]);
      if (!slot) {
        slot = document.createElement('div');
        slot.id = 'dslot';
        slot.className = 'slot';
        $('wheel').appendChild(slot);
      }
      slot.style.left = (p.x - 28) + 'px';
      slot.style.top = (p.y - 28) + 'px';
    } else if (slot) slot.remove();
  }
  function endDrag() {
    if (!drag) return;
    const d = drag;
    drag = null;
    $('ghost').hidden = true;
    const slot = $('dslot');
    if (slot) slot.remove();
    const t = dropTarget(d.x, d.y);
    const fromRing = d.from === 'ring';
    const item = fromRing ? state.favs[d.i] : null;
    if (t.kind === 'trash' || (t.kind === 'off' && (fromRing || d.from === 'dock'))) {
      if (fromRing) { unpinAt(d.i); toast('Taken off the wheel'); }
      else if (d.from === 'dock') { state.dock[d.slot] = null; save(); toast('Taken out of the dock'); }
    } else if (t.kind === 'dock' && d.a) {
      state.dock[t.slot] = { p: d.a.p, c: d.a.c };
      if (d.from === 'dock' && d.slot !== t.slot) state.dock[d.slot] = null;
      save(); toast(label(d.a) + ' is in the dock');
    } else if (t.kind === 'onto' && d.a) {
      const target = ringList[t.n];
      if (target && target.kind === 'folder') {
        const f = target.f;
        if (!f.apps.some((x) => C.key(x) === C.key(d.a))) f.apps.push({ p: d.a.p, c: d.a.c });
        if (fromRing) state.favs.splice(d.i, 1);
        tidyFavs(); save(); toast('Added to ' + f.name);
      } else if (target && target.kind === 'pin' && !(fromRing && target.i === d.i)) {
        const other = state.favs[target.i];
        const list = [{ p: other.p, c: other.c }, { p: d.a.p, c: d.a.c }];
        const removeAt = fromRing ? d.i : -1;
        const keepAt = target.i;
        state.favs[keepAt] = { id: 'f' + Date.now().toString(36), name: 'Folder', g: other.g || 'projects', apps: list, cover: false };
        if (removeAt >= 0) state.favs.splice(removeAt, 1);
        tidyFavs(); save();
        const fi = state.favs.findIndex((x) => C.isFolder(x) && x.apps.length === 2 && C.key(x.apps[1]) === C.key(d.a));
        renderWheel(false);
        buzz('click');
        if (fi >= 0) openSheet({ type: 'rename', i: fi });
        return;
      }
    } else if (t.kind === 'ring') {
      if (fromRing) {
        let at = t.at;
        state.favs.splice(d.i, 1);
        if (at > d.i) at -= 1;
        state.favs.splice(at, 0, item);
        save();
      } else if (d.a) {
        if (!pinApp(d.a, t.at)) toast(label(d.a) + ' is already on the wheel');
        else toast('Pinned ' + label(d.a));
        if (d.from === 'dock') { /* a dock app copied onto the ring keeps its dock spot */ }
      }
    }
    buzz('tick');
    renderWheel(false);
    renderEditbar();
  }

  // ---- sheets -------------------------------------------------------------------------------
  function privSummary() {
    const names = state.lock.priv.map((p) => byPkg[p] && byPkg[p].l).filter(Boolean);
    if (!names.length) return 'None. Choose apps whose messages stay hidden';
    return names.slice(0, 2).join(', ') + (names.length > 2 ? ' and ' + (names.length - 2) + ' more' : '');
  }
  function renderSheet() {
    const s = ui.sheet;
    if (!s) return;
    let h = '<div class="grab"></div>';
    const srow = (act, text, cls, sub, attrs) =>
      '<button type="button" class="srow ' + (cls || '') + '" data-act="' + act + '"' + (attrs || '') + '><span>' + text + '</span>' + (sub || '') + '</button>';
    const sw = (act, text, on, sub) =>
      '<button type="button" class="srow" role="switch" aria-checked="' + on + '" data-act="' + act + '"><span class="stack"><span>' + text + '</span>' +
      (sub ? '<span class="ssub">' + sub + '</span>' : '') + '</span><span class="tog' + (on ? ' on' : '') + '"><i></i></span></button>';
    const ok = '<span class="sub ok">' + svg(I.check, 18, 2.4) + '</span>';
    if (s.type === 'dock') {
      h += '<h3 class="stitle">Put ' + esc(label(s.app)) + ' in the dock</h3>' +
        state.dock.map((d, i) => srow('s-dockslot', d ? 'Replace ' + esc(label(d)) : 'Empty spot ' + (i + 1), '',
          d ? '<span class="sub">' + bub(d, label(d)) + '</span>' : '', ' data-slot="' + i + '"')).join('');
    } else if (s.type === 'tofolder') {
      h += '<h3 class="stitle">Put ' + esc(label(s.app)) + ' in a folder</h3>';
      state.favs.forEach((f, i) => { if (C.isFolder(f)) h += srow('s-tofolder', 'Move to ' + esc(f.name), '', '<span class="sub">' + svg(I.folder, 18) + '</span>', ' data-f="' + i + '"'); });
      h += srow('s-newfolder', 'New folder with this app', '', '<span class="sub">' + svg(I.add, 18, 2) + '</span>');
    } else if (s.type === 'cat') {
      const a = s.app;
      const own = state.cats[a.p];
      const auto = C.autoCat(byPkg[a.p] || a);
      h += '<h3 class="stitle">Group for ' + esc(label(a)) + '</h3>' +
        srow('s-cat', '<span class="stack"><span>Automatic</span><span class="ssub">' + esc(C.CAT_NAME[auto]) + '</span></span>', '', own ? '' : ok, ' data-c=""') +
        C.CATS.map((c) => srow('s-cat', esc(C.CAT_NAME[c]), '', own === c ? ok : '', ' data-c="' + c + '"')).join('');
    } else if (s.type === 'info') {
      const a = s.app;
      const full = byPkg[a.p] || a;
      const hid = isHidden(a.p);
      const own = state.glyph[a.p];
      const iconSub = own === 'own' ? 'The app’s own icon' : own && GL.G[own] ? 'Your pick' : 'Automatic';
      const idleD = idleDays(a.p);
      const shape = shapeOf(a.p);
      h += '<div class="shead">' + bub(a, label(a)) + '<span class="stack"><h3>' + esc(label(a)) + '</h3>' +
        (state.names[a.p] ? '<span class="ssub">' + esc(full.o) + '</span>' : '') +
        (idleD >= 30 ? '<span class="ssub">Not opened in ' + idleD + ' days</span>' : '') + '</span></div>' +
        srow('s-open', 'Open') +
        srow('s-aname', '<span class="stack"><span>Rename</span><span class="ssub">' + (state.names[a.p] ? 'Your name · was ' + esc(full.o) : 'Give it a name you like') + '</span></span>', '', '<span class="sub">' + svg(I.pencil, 18) + '</span>') +
        srow('s-aicon', '<span class="stack"><span>Change icon</span><span class="ssub">' + iconSub + (unified() ? '' : ' · shows with Glow Pro icons') + '</span></span>', '', '<span class="sub">' + svg(I.palette, 18) + '</span>') +
        srow('s-ink', '<span class="stack"><span>Draw to open</span><span class="ssub">' + (shape ? 'Draw this on the home screen' : 'Give it a shape to draw on the home screen') + '</span></span>', '',
          '<span class="sub">' + (shape ? inkSvg(shape.pts, 30) : svg(I.squiggle, 18)) + '</span>') +
        sw('s-apause', 'Mindful pause', state.pause.apps.indexOf(a.p) >= 0, 'A few breaths before it opens') +
        srow('s-ahide', '<span class="stack"><span>' + (hid ? 'Unhide' : 'Hide app') + '</span><span class="ssub">' + (hid ? 'Back in All apps and search' : 'Moves it to Private, behind your fingerprint') + '</span></span>', '', '<span class="sub">' + svg(hid ? I.eye : I.eyeoff, 18) + '</span>') +
        srow('s-info', 'App info') + srow('s-uninstall', 'Uninstall', 'danger');
    } else if (s.type === 'words') {
      h += '<h3 class="stitle">Secret words</h3><div class="ssub" style="padding:0 2px 12px">Type one in search and press Enter. Only you know them.</div>' +
        state.words.map((x, i) => srow('s-wordedit', '<span class="stack"><span class="wordw">' + esc(x.w) + '</span><span class="ssub">' + esc(wordWhat(x)) + '</span></span>', '', '<span class="sub">' + svg(I.pencil, 16) + '</span>', ' data-i="' + i + '"')).join('') +
        srow('s-wordnew', 'Add a word', '', '<span class="sub">' + svg(I.add, 18, 2) + '</span>');
    } else if (s.type === 'word') {
      const picked = s.apps.map((a) => byKey[C.key(a)] || byPkg[a.p]).filter(Boolean);
      const has = {};
      picked.forEach((a) => { has[C.key(a)] = true; });
      const row = (a) => '<button type="button" class="srow" role="switch" aria-checked="' + !!has[C.key(a)] + '" data-act="s-wordapp" data-k="' + esc(C.key(a)) + '">' +
        '<span class="pvrow">' + bub(a, a.l) + '<span>' + esc(a.l) + '</span></span><span class="tog' + (has[C.key(a)] ? ' on' : '') + '"><i></i></span></button>';
      h += '<h3 class="stitle">' + (s.i >= 0 ? 'Edit word' : 'New secret word') + '</h3>' +
        '<input id="wword" class="gq" type="text" maxlength="20" placeholder="Your word, like gm" value="' + esc(s.w) + '" autocomplete="off" autocapitalize="none" aria-label="Secret word">' +
        (s.note ? '<div class="snote warn">' + esc(s.note) + '</div>' : '') +
        '<div class="srow static"><span>It will</span><span class="seg" role="group" aria-label="What it does">' +
          [['apps', 'Open apps'], ['confetti', 'Confetti'], ['lock', 'Lock'], ['torch', 'Light']].map((o) => '<button type="button" data-act="s-worddo" data-v="' + o[0] + '" aria-pressed="' + (s.do === o[0]) + '">' + o[1] + '</button>').join('') + '</span></div>' +
        '<div class="bbtns" style="margin:12px 0 4px">' + (s.i >= 0 ? '<button type="button" class="bb" data-act="s-worddel">Delete</button>' : '<button type="button" class="bb" data-act="s-words">Back</button>') +
          '<button type="button" class="bb solid" data-act="s-wordsave">Save</button></div>' +
        (s.do === 'apps' ? (picked.length ? '<div class="slabel">OPENS (THE LAST ONE ENDS UP IN FRONT)</div>' + picked.map(row).join('') : '') +
          '<div class="slabel">PICK UP TO 4 APPS</div>' + apps.filter((a) => !has[C.key(a)]).map(row).join('') : '');
    } else if (s.type === 'pet') {
      const P = state.pet;
      const info = petInfo();
      const st = C.petStage(P.xp);
      const next = C.PET_NEXT[st];
      const prev = [0, 3, 10, 25][st];
      const pct = next ? Math.round((P.xp - prev) / (next - prev) * 100) : 100;
      h += '<div class="petcard">' + petSvg(info.mood, st, 116, petHat()) + '<span class="stack"><b>' + esc(P.name) + '</b>' +
        '<span class="ssub">' + C.PET_STAGES[st] + ' · ' + P.xp + (P.xp === 1 ? ' good day' : ' good days') + (P.streak > 1 ? ' · ' + P.streak + ' in a row' : '') + '</span>' +
        '<span class="pbar"><i style="width:' + pct + '%"></i></span><span class="ssub">' + (next ? (next - P.xp) + ' more to ' + C.PET_STAGES[st + 1] : 'Fully grown') + '</span></span></div>' +
        sw('s-peton', 'Show ' + esc(P.name) + ' on the home screen', P.on) +
        '<form class="rename petname"><input id="petname" type="text" maxlength="16" value="' + esc(P.name) + '" aria-label="Pet name" autocomplete="off"><button type="submit" class="bb solid">Rename</button></form>' +
        '<div class="srow static"><span class="stack"><span>Daily goal</span><span class="ssub">Screen time to stay under</span></span><span class="seg" role="group" aria-label="Daily goal">' +
          [120, 180, 240, 300].map((g) => '<button type="button" data-act="s-petgoal" data-v="' + g + '" aria-pressed="' + (P.goal === g) + '">' + (g / 60) + 'h</button>').join('') + '</span></div>' +
        (!status.usage ? srow('s-usage', '<span class="stack"><span>Turn on App usage</span><span class="ssub">So ' + esc(P.name) + ' can see your screen time</span></span>', '', '<span class="sub go">Turn on</span>') : '') +
        '<div class="snote" style="margin-top:12px">Happy on light days, tired past your goal, grumpy after an hour of social, video or games, proud when you tap <b>Not now</b> on a mindful pause, ' +
        'and asleep after 11 PM. Every day under your goal is a good day: 3 make a Wisp, 10 a Glow, 25 a Star. It dances when music plays. Tap it to talk.</div>';
    } else if (s.type === 'ink') {
      const a = s.app;
      const have = shapeOf(a.p);
      const show = s.draft || (have && have.pts);
      h += '<h3 class="stitle">Draw to open ' + esc(label(a)) + '</h3>' +
        '<div class="ssub" style="padding:0 2px 12px">' + (s.draft ? 'Like it? Save it, or draw again.' : have ? 'This is its shape. Draw a new one to change it.' : 'Draw a shape in one stroke, the way you’ll draw it on the home screen. A letter, a zigzag, a loop.') + '</div>' +
        '<div class="inkpad" id="inkpad">' + (show ? inkSvg(show, 190, 'inkshow') : '') +
          '<svg class="padsvg" aria-hidden="true"><path id="padd" d=""/></svg>' + (show ? '' : '<span class="phint">' + svg(I.squiggle, 22) + 'Draw here</span>') + '</div>' +
        (s.note ? '<div class="snote warn">' + esc(s.note) + '</div>' : '') +
        '<div class="bbtns">' + (have && !s.draft ? '<button type="button" class="bb" data-act="s-inkdel">Remove shape</button>' : '<button type="button" class="bb" data-act="s-inkback">Back</button>') +
          '<button type="button" class="bb solid" data-act="s-inksave"' + (s.draft ? '' : ' disabled') + '>Save</button></div>';
    } else if (s.type === 'inks') {
      const list = state.draw.filter((x) => byPkg[x.p]);
      h += '<h3 class="stitle">Draw to open</h3><div class="ssub" style="padding:0 2px 12px">Draw a shape on an empty part of the home screen to open its app. ' +
        'Hold an app › Edit › Draw to open to give it one. Straight swipes up and down still open All apps and the Inbox.</div>' +
        (list.length ? list.map((x) => { const a = byPkg[x.p]; return srow('s-inkapp', '<span class="pvrow">' + bub(a, a.l) + '<span>' + esc(a.l) + '</span></span>', '', '<span class="sub">' + inkSvg(x.pts, 30) + '</span>', ' data-p="' + esc(x.p) + '"'); }).join('')
          : '<div class="dempty">No shapes yet.</div>');
    } else if (s.type === 'dusty') {
      const seen = {};
      const list = allApps.filter((a) => !seen[a.p] && (seen[a.p] = true) && idleDays(a.p) >= 30).sort((x, y) => idleDays(y.p) - idleDays(x.p));
      h += '<h3 class="stitle">Dusty apps</h3><div class="ssub" style="padding:0 2px 12px">Apps you haven’t opened in a month gather dust. After three months, cobwebs. Open one and the dust is gone.</div>' +
        sw('s-dusttog', 'Show dust', state.dust) +
        (!status.usage ? srow('s-usage', '<span class="stack"><span>Turn on App usage</span><span class="ssub">Android tells Ticker when you last opened each app</span></span>', '', '<span class="sub go">Turn on</span>') : '') +
        (state.dust && status.usage ? (list.length ? '<div class="slabel">' + list.length + ' GATHERING DUST</div>' + list.map((a) => '<div class="prow dusty"><span class="pvrow">' + bub(a, a.l) +
          '<span class="stack"><span>' + esc(a.l) + '</span><span class="ssub">' + (idleDays(a.p) >= 365 ? 'Not opened in a year or more' : idleDays(a.p) + ' days') + '</span></span></span>' +
          '<button type="button" class="pun" data-act="s-dhide" data-p="' + esc(a.p) + '">Hide</button>' +
          (a.sys ? '' : '<button type="button" class="pun warn" data-act="s-dun" data-p="' + esc(a.p) + '">Uninstall</button>') + '</div>').join('')
          : '<div class="dempty">No dust. You use everything you have.</div>') : '');
    } else if (s.type === 'aname') {
      const a = s.app;
      const full = byPkg[a.p] || a;
      h += '<h3 class="stitle">Name for ' + esc(full.o) + '</h3><form class="rename aname"><input id="aname" type="text" maxlength="40" value="' + esc(label(a)) + '" aria-label="App name" autocomplete="off">' +
        '<button type="submit" class="bb solid">Save</button></form>' +
        (state.names[a.p] ? srow('s-anamereset', 'Use “' + esc(full.o) + '” again') : '');
    } else if (s.type === 'aicon') {
      const a = s.app;
      const cur = state.glyph[a.p] || '';
      const keys = Object.keys(GL.G);
      const tile = (k, inner, text, on) => '<button type="button" class="gtile' + (on ? ' on' : '') + '" data-act="s-glyph" data-g="' + k + '" aria-pressed="' + on + '" aria-label="' + esc(text) + '">' + inner + '<small>' + esc(text) + '</small></button>';
      const autoKey = GL.find((byPkg[a.p] || a).o || label(a), a.p) || GL.guess(label(a), catFor(a));
      h += '<h3 class="stitle">Icon for ' + esc(label(a)) + '</h3>' +
        '<input id="gq" class="gq" type="search" placeholder="Search drawings" autocomplete="off" aria-label="Search drawings">' +
        '<div class="gridg">' + (tile('', '<span class="bub uic"><span class="rim"></span>' + (autoKey ? glyphSvg(autoKey) : '<b class="glt">' + esc(label(a).charAt(0).toUpperCase()) + '</b>') + '</span>', 'Automatic', !cur) +
          tile('own', '<span class="bub">' + esc(label(a).charAt(0).toUpperCase()) + '<img src="' + esc(iconUrl(a)) + '" alt="" loading="lazy" onerror="this.remove()"></span>', 'Its own', cur === 'own')) +
        keys.map((k) => tile(k, '<span class="bub uic"><span class="rim"></span>' + glyphSvg(k) + '</span>', k, cur === k)).join('') +
        '</div><div class="dempty" id="gnone" hidden>No drawings match.</div>';
    } else if (s.type === 'pause') {
      const seen = {};
      const all = allApps.filter((a) => !seen[a.p] && (seen[a.p] = true));
      const picked = all.filter((a) => state.pause.apps.indexOf(a.p) >= 0);
      const rest = all.filter((a) => state.pause.apps.indexOf(a.p) < 0);
      const soc = rest.filter((a) => ['social', 'games', 'media'].indexOf(catFor(a)) >= 0);
      const row = (a) => {
        const on = state.pause.apps.indexOf(a.p) >= 0;
        return '<button type="button" class="srow" role="switch" aria-checked="' + on + '" data-act="s-pauseapp" data-p="' + esc(a.p) + '">' +
          '<span class="pvrow">' + bub(a, a.l) + '<span>' + esc(a.l) + '</span></span><span class="tog' + (on ? ' on' : '') + '"><i></i></span></button>';
      };
      h += '<h3 class="stitle">Mindful pause</h3><div class="ssub" style="padding:0 2px 12px">Before these apps open, Ticker shows a slow breath and how many times you’ve opened them today. You can still open them, or put the phone down.</div>' +
        '<div class="srow static"><span>Pause for</span><span class="seg" role="group" aria-label="Pause for">' +
          [3, 5, 10].map((n) => '<button type="button" data-act="s-pausesecs" data-v="' + n + '" aria-pressed="' + (state.pause.secs === n) + '">' + n + 's</button>').join('') + '</span></div>' +
        (soc.length ? srow('s-pausesoc', '<span class="stack"><span>Add social, video and games</span><span class="ssub">' + esc(soc.slice(0, 3).map((a) => a.l).join(', ') + (soc.length > 3 ? ' and ' + (soc.length - 3) + ' more' : '')) + '</span></span>', '', '<span class="sub">' + svg(I.add, 18, 2) + '</span>') : '') +
        (picked.length ? '<div class="slabel">PAUSED</div>' + picked.map(row).join('') : '') +
        '<div class="slabel">ALL APPS</div>' + rest.map(row).join('');
    } else if (s.type === 'rename') {
      const f = state.favs[s.i];
      if (!f) { ui.sheet = null; return; }
      h += '<h3 class="stitle">Folder name</h3><form class="rename"><input id="fname" type="text" maxlength="30" value="' + esc(f.name) + '" aria-label="Folder name" autocomplete="off">' +
        '<button type="submit" class="bb solid">Save</button></form>';
    } else if (s.type === 'edge') {
      const counts = C.catCounts(apps, state.cats);
      const picked = state.edge.filter((g) => g !== 'pinned');
      const nowN = nowApps().length;
      h += '<h3 class="stitle">Groups on the edge</h3><div class="ssub" style="padding:0 2px 10px">Pinned is always first. Pick up to 3 more.</div>' +
        srow('s-edgeg', '<span class="stack"><span>For now</span><span class="ssub">' + (nowN ? 'Apps you usually open around this time · ' + nowN + ' now' : status.usage ? 'Learns which apps you open at each time of day' : 'Learns as you open apps. Turn on App usage to start sooner') + '</span></span>', '', picked.indexOf('now') >= 0 ? ok : '', ' data-g="now"') +
        C.CATS.filter((c) => counts[c]).map((c) => srow('s-edgeg', esc(C.CAT_NAME[c]) + ' <span class="ssub">· ' + counts[c] + '</span>', '', picked.indexOf(c) >= 0 ? ok : '', ' data-g="' + c + '"')).join('');
    } else if (s.type === 'lockscreen') {
      const L = state.lock;
      const need = ask('lockSetup', {}) || {};
      const seg = (act, label, opts, cur) => '<span class="seg" role="group" aria-label="' + label + '">' +
        opts.map((o) => '<button type="button" data-act="' + act + '" data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + o[1] + '</button>').join('') + '</span>';
      const setup = (act, text, sub, done) => srow(act, '<span class="stack"><span>' + text + '</span><span class="ssub">' + sub + '</span></span>', '', done ? '<span class="sub ok">Allowed</span>' : '<span class="sub go">Set</span>');
      h += '<h3 class="stitle">Lock screen</h3>' +
        sw('s-lkon', 'Ticker lock screen', L.on, 'Shows over Samsung’s lock. Your fingerprint and PIN still unlock.') +
        '<div class="srow static"><span>Clock</span>' + seg('s-lkclock', 'Clock', [['big', 'Big'], ['stacked', 'Stacked']], L.clock) + '</div>' +
        '<div class="srow static col"><span class="stack"><span>Notifications</span><span class="ssub">What shows before you unlock</span></span>' +
          seg('s-lknotif', 'Notifications', [['all', 'Everything'], ['names', 'App names only'], ['off', 'Hide']], L.notif) + '</div>' +
        srow('s-lkprivs', '<span class="stack"><span>Private apps</span><span class="ssub">' + privSummary() + '</span></span>', '', '<span class="sub">' + svg('M6.5 10.5h11v9.5h-11z M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5', 18) + '</span>') +
        sw('s-lkreplies', 'Quick replies while locked', L.replies, 'Answer messages without unlocking') +
        sw('s-lkmusic', 'Music card', L.music) +
        '<div class="slabel">ONE-TIME SETUP</div>' +
        setup('s-lkoverlay', 'Show over the lock screen', 'Turn on “Display over other apps” for Ticker', need.overlay) +
        setup('s-lkawake', 'Keep Ticker awake', 'So the battery saver doesn’t stop it', need.awake) +
        srow('s-lktry', '<span class="stack"><span>Try it now</span><span class="ssub">Swipe up to come back</span></span>', '', '<span class="sub">' + svg(I.up, 18, 2.2) + '</span>') +
        (L.on && need.last ? '<div class="srow static col"><span class="stack"><span>Last time</span><span class="ssub">' + esc(need.last) +
          (need.lastAt ? ' · ' + esc(C.ago(need.lastAt, Date.now())) + ' ago' : '') + '</span></span></div>' : '');
    } else if (s.type === 'lockpriv') {
      const P = state.lock.priv;
      const seen = {};
      const all = apps.filter((a) => !seen[a.p] && (seen[a.p] = true)).sort((a, b) => a.l.localeCompare(b.l));
      const money = all.filter((a) => catFor(a) === 'money' && P.indexOf(a.p) < 0);
      const row = (a) => {
        const on = P.indexOf(a.p) >= 0;
        return '<button type="button" class="srow" role="switch" aria-checked="' + on + '" data-act="s-lkpriv" data-p="' + esc(a.p) + '">' +
          '<span class="pvrow">' + bub(a, a.l) + '<span>' + esc(a.l) + '</span></span><span class="tog' + (on ? ' on' : '') + '"><i></i></span></button>';
      };
      h += '<h3 class="stitle">Private apps</h3>' +
        '<p class="snote">On the lock screen these only show the app’s name and how many are waiting. You see what they say after you unlock.</p>' +
        (money.length ? srow('s-lkmoney', '<span class="stack"><span>Add your money apps</span><span class="ssub">' + esc(money.slice(0, 3).map((a) => a.l).join(', ')) + (money.length > 3 ? ' and ' + (money.length - 3) + ' more' : '') + '</span></span>', '', '<span class="sub go">Add ' + money.length + '</span>') : '') +
        (P.length ? '<div class="slabel">PRIVATE</div>' + all.filter((a) => P.indexOf(a.p) >= 0).map(row).join('') : '') +
        '<div class="slabel">ALL APPS</div>' + all.filter((a) => P.indexOf(a.p) < 0).map(row).join('');
    } else if (s.type === 'colors') {
      const cur = C.themeFor(state);
      h += '<h3 class="stitle">Colors</h3>' +
        sw('s-tauto', 'Change with the month', state.theme.auto, state.theme.auto ? 'Switches on the 1st. Now: ' + cur.month + ', ' + cur.name : 'Keeping ' + cur.month + ', ' + cur.name + ' all year') +
        sw('s-tpat', 'Seasonal pattern', state.theme.pattern, 'Faint shapes behind the clock') +
        '<div class="slabel">LIVING THEME</div>' +
        sw('s-lvhol', 'Holidays and your birthday', state.living.holidays, 'Holiday shapes, and confetti on the big days') +
        (state.living.holidays ? '<label class="srow static"><span class="stack"><span>Your birthday</span><span class="ssub">' + (state.living.bday ? 'Confetti and a hello that day' : 'Optional') + '</span></span>' +
          '<input id="bday" class="bday" type="date" value="' + (state.living.bday ? '2000-' + state.living.bday : '') + '" aria-label="Your birthday"></label>' : '') +
        sw('s-lvsky', 'Rain and snow', state.living.weather, status.location ? 'Falls behind the clock when it is outside' : 'Needs location for the weather') +
        sw('s-lveve', 'Evening glow', state.living.evening, 'Warmer and dimmer after sunset') +
        sw('s-depth', 'Depth effect', state.depth, 'The pattern and clock drift a little as you tilt the phone') +
        '<div class="slabel">' + (state.theme.auto ? 'TAP A MONTH TO PREVIEW IT' : 'TAP A MONTH TO KEEP IT') + '</div><div class="months">' +
        C.THEMES.map((t, k) => {
          const on = ui.preview ? ui.preview === k + 1 : cur.key === t.key;
          return '<button type="button" class="mtile" data-act="s-month" data-m="' + (k + 1) + '" aria-pressed="' + on + '" style="background:' + t.bg + ';border-color:' + (on ? t.acc : t.chipb) + '">' +
            '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">' + C.MOTIFS[t.motif].split('{c}').join(t.mcol) + '</svg>' +
            '<span class="stack"><span>' + t.month + '</span><span style="color:' + t.acctext + '">' + t.name + '</span></span><i style="background:' + t.acc + '"></i></button>';
        }).join('') + '</div>';
    } else {
      const perm = (act, text, sub, on) => srow(act, '<span class="stack"><span>' + text + '</span><span class="ssub">' + sub + '</span></span>', '', on ? '<span class="sub ok">On</span>' : '<span class="sub go">Turn on</span>');
      const t = C.themeFor(state);
      h += '<h3 class="stitle">Launcher settings</h3>' +
        srow('s-colors', '<span class="stack"><span>Colors</span><span class="ssub">' + (state.theme.auto ? 'Changes with the month · ' : 'Kept · ') + t.month + ', ' + t.name + '</span></span>', '', '<span class="sub">' + svg(I.palette, 18) + '</span>') +
        '<div class="srow static"><span class="stack"><span>App icons</span><span class="ssub">' + (unified() ? 'Glow Pro, in the month’s colors' : 'Each app’s own icon') + '</span></span>' +
          '<span class="seg" role="group" aria-label="App icons">' +
          [['pro', 'Glow Pro'], ['original', 'Original']].map((o) =>
            '<button type="button" data-act="s-icons" data-v="' + o[0] + '" aria-pressed="' + (state.icons === o[0]) + '">' + o[1] + '</button>').join('') +
          '</span></div>' +
        srow('s-lockscreen', '<span class="stack"><span>Lock screen</span><span class="ssub">' + (state.lock.on ? 'On · shows over Samsung’s lock' : 'Off') + '</span></span>', '', '<span class="sub">' + svg('M6.5 10.5h11v9.5h-11z M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5', 18) + '</span>') +
        srow('s-pause', '<span class="stack"><span>Mindful pause</span><span class="ssub">' + (state.pause.apps.length ? state.pause.apps.length + (state.pause.apps.length === 1 ? ' app' : ' apps') + ' · ' + state.pause.secs + ' second breath' : 'Off. A breath before apps you want to use less') + '</span></span>', '', '<span class="sub">' + svg(I.leaf, 18) + '</span>') +
        srow('s-inks', '<span class="stack"><span>Draw to open</span><span class="ssub">' + (state.draw.length ? state.draw.length + (state.draw.length === 1 ? ' shape' : ' shapes') : 'Draw a shape on the home screen to open an app') + '</span></span>', '', '<span class="sub">' + svg(I.squiggle, 18) + '</span>') +
        (() => {
          const n = state.dust && status.usage ? allApps.filter((a, i, arr) => arr.findIndex((b) => b.p === a.p) === i && idleDays(a.p) >= 30).length : 0;
          return srow('s-dusty', '<span class="stack"><span>Dusty apps</span><span class="ssub">' + (!state.dust ? 'Off' : !status.usage ? 'Needs App usage' : n ? n + ' gathering dust' : 'No dust') + '</span></span>', '', '<span class="sub">' + svg(I.dust, 18) + '</span>');
        })() +
        srow('s-pet', '<span class="stack"><span>Your pet</span><span class="ssub">' + (state.pet.on ? esc(state.pet.name) + ' · ' + C.PET_STAGES[C.petStage(state.pet.xp)] + ' · goal ' + C.fmtMins(state.pet.goal) : 'Hidden') + '</span></span>', '',
          '<span class="sub">' + petSvg('happy', C.petStage(state.pet.xp), 30, '') + '</span>') +
        sw('s-pulse', 'Music pulse', !!(state.pulse && status.mic), status.mic ? 'The wheel pulses to whatever is playing' : 'Android calls this microphone access. Ticker only reads what the phone plays, never the mic') +
        sw('s-memory', 'On this day', !!(state.memory && status.photos), status.photos ? 'A photo from this date in an earlier year, behind the clock' : 'Needs access to your photos') +
        srow('s-words', '<span class="stack"><span>Secret words</span><span class="ssub">' + (state.words.length ? esc(state.words.slice(0, 3).map((x) => x.w).join(', ')) + (state.words.length > 3 ? ' and ' + (state.words.length - 3) + ' more' : '') : 'Your own code words for search') + '</span></span>', '', '<span class="sub">' + svg(I.keyw, 18) + '</span>') +
        srow('s-week', '<span class="stack"><span>Your week</span><span class="ssub">Top apps, pickups and your best day. Tap to see it now</span></span>', '', '<span class="sub">' + svg(I.chart, 18) + '</span>') +
        sw('s-wrapped', 'Sunday recap', state.wrapped, 'A card on the home screen every Sunday') +
        sw('s-shots', 'Screenshot shelf', !!(state.shots && status.photos && !status.photosSome), status.photosSome ? 'Ticker can only see photos you picked. Tap, then choose Photos and videos › Allow all' : status.photos ? 'A new screenshot waits on the home screen with Share, Edit and Delete' : 'Needs access to your photos') +
        sw('s-surge', 'Power surge', state.surge, 'Energy flows into the wheel when you plug in. The glow fades when the battery is low') +
        sw('s-moons', 'Notification moons', state.moons, 'New messages orbit their app, faster the longer they wait') +
        sw('s-clip', 'Clipboard magic', state.clip, 'Copy a tracking number, address, phone number or link and the home screen offers what’s next') +
        srow('s-hidden', '<span class="stack"><span>Hidden apps</span><span class="ssub">' + (state.hidden.length ? state.hidden.length + ' in Private · All apps › Private' : 'None. Hold an app › Edit › Hide app') + '</span></span>', '', '<span class="sub">' + svg(I.eyeoff, 18) + '</span>') +
        srow('s-edit', 'Edit the wheel', '', '<span class="sub">' + svg(I.pencil, 18) + '</span>') +
        sw('s-tips', 'Gesture tips on the home screen', state.tips) +
        '<div class="srow static"><span class="stack"><span>Vibration</span><span class="ssub">Taps as you spin, hold and slide</span></span>' +
          '<span class="seg" role="group" aria-label="Vibration">' +
          [['off', 'Off'], ['light', 'Light'], ['strong', 'Strong']].map((o) =>
            '<button type="button" data-act="s-haptics" data-v="' + o[0] + '" aria-pressed="' + (state.haptics === o[0]) + '">' + o[1] + '</button>').join('') +
          '</span></div>' +
        perm('s-notif', 'Notifications', 'Inbox, counts on the wheel, music card', status.notif) +
        perm('s-usage', 'App usage', 'Puts your most used apps first in each group', status.usage) +
        perm('s-contacts', 'Contacts in search', 'Find people when you search', status.contacts) +
        perm('s-lock', 'Double-tap to lock', 'Double-tap an empty spot', status.lock) +
        srow('s-home', status.isDefault ? 'Ticker is your home app' : 'Make Ticker your home app', '', status.isDefault ? '<span class="sub ok">On</span>' : '<span class="sub go">Set</span>') +
        srow('s-android', 'Android settings') +
        '<div class="slabel">BACKUP</div>' +
        '<div class="bcard"><div class="bhead"><span class="bico' + (state.backup.last ? ' ok' : '') + '" aria-hidden="true">' + svg(state.backup.last ? I.check : I.cloud, 20, 2.2) + '</span>' +
          '<span class="stack"><span class="bt" role="status">' + esc(C.backupLabel(state.backup.last, Date.now())) + '</span><span class="ssub">Wheel, folders, dock, groups, colors, icons, names, hidden apps and lock screen</span></span></div>' +
          '<div class="bbtns"><button type="button" class="bb solid" data-act="s-backup">Back up now</button><button type="button" class="bb" data-act="s-restore">Restore</button></div></div>' +
        sw('s-auto', 'Daily backup', state.backup.auto, 'Saves once a day and keeps the last 7') +
        (() => {
          const folder = N ? call('backupFolder') : '';
          const plain = (status.sdk || 0) >= 29 ? 'Downloads › Ticker' : 'Ticker’s app folder';
          return srow('s-bfolder', '<span class="stack"><span>Saved to</span><span class="ssub">' + esc(folder || plain) + '</span></span>', '', '<span class="sub go">' + (folder ? 'Change' : 'Choose folder') + '</span>') +
            (folder ? srow('s-bclear', 'Save to ' + plain + ' again') : '<div class="snote">Pick a folder on an SD card, or one a cloud app keeps in sync, so backups survive a lost phone.</div>');
        })() +
        '<div class="sfoot">Ticker Launcher, Orbit · build ' + esc(BUILD) + '</div>';
    }
    $('sheet').innerHTML = h;
  }

  // ---- backup -------------------------------------------------------------------------
  function backupPayload() {
    return JSON.stringify({
      app: 'ticker-launcher',
      v: 2,
      at: Date.now(),
      state: {
        favs: state.favs, dock: state.dock, cats: state.cats, haptics: state.haptics, backup: { auto: state.backup.auto },
        edge: state.edge, group: state.group, theme: state.theme, tips: state.tips, replies: state.replies, icons: state.icons, lock: state.lock,
        names: state.names, glyph: state.glyph, hidden: state.hidden, pause: state.pause, living: state.living, depth: state.depth, nowEdge: true,
        draw: state.draw, dust: state.dust, moons: state.moons, clip: state.clip, pet: state.pet, pulse: state.pulse, memory: state.memory,
        words: state.words, shots: state.shots, surge: state.surge, wrapped: state.wrapped
      }
    });
  }
  function doBackup(manual) {
    if (!N) return;
    const where = call('backup', backupPayload());
    if (where) {
      state.backup.last = Date.now();
      save();
      if (manual) { toast('Backed up to ' + where); buzz('click'); }
    } else if (manual) toast('Could not save the backup');
    if (ui.sheet && ui.sheet.type === 'settings') renderSheet();
  }
  function autoBackup() {
    if (N && state.backup.auto && apps.length && Date.now() - state.backup.last > 20 * 3600000) doBackup(false);
  }

  // ---- taps ---------------------------------------------------------------------------
  function act(name, el) {
    const k = el.dataset ? el.dataset.k : null;
    switch (name) {
      case 'settings': openSheet({ type: 'settings' }); break;
      case 'tipsok': state.tips = false; save(); renderTips(); break;
      case 'inbox': openInbox(); break;
      case 'search': openSearch(); break;
      case 'edit': setEditing(true); break;
      case 'done': setEditing(false); buzz('click'); break;
      case 'grp': setGroup(el.dataset.g); break;
      case 'fback': closeFolder(); break;
      case 'fsheet': {
        const i = state.favs.findIndex((x) => C.isFolder(x) && x.id === ui.folder);
        if (i >= 0) openSheet({ type: 'rename', i: i });
        break;
      }
      case 'ring': {
        const it = ringList[Number(el.dataset.n)];
        if (!it || ui.editing) break;
        if (it.kind === 'folder') {
          if (it.f.cover && it.f.apps.length) launch(it.f.apps[0], el); else openFolder(it.f.id);
        } else launch(it.a, el);
        break;
      }
      case 'dockapp': {
        const i = Number(el.dataset.i);
        const d = state.dock[i];
        if (ui.editing || !d) openDrawer('dock', { slot: i }); else launch(d, el);
        break;
      }
      case 'rmring': unpinAt(Number(el.dataset.i)); buzz('tick'); renderWheel(false); renderEditbar(); break;
      case 'rmdock': state.dock[Number(el.dataset.i)] = null; save(); buzz('tick'); renderWheel(false); break;
      case 'edge': openSheet({ type: 'edge' }); break;
      case 'tadd': { const a = byKey[k]; if (a && pinApp(a)) { buzz('tick'); toast('Pinned ' + a.l); renderWheel(false); renderEditbar(); } break; }
      case 'tmore': openDrawer('pin'); break;
      case 'mopen': { const r = rectOf(el); leftAt = Date.now(); call('mediaOpen', r[0], r[1], r[2], r[3]); break; }
      case 'mcmd': {
        const c = el.dataset.c;
        call('mediaCmd', c);
        buzz('click');
        if (c === 'play' || c === 'pause') {
          media.playing = c === 'play';
          mediaPending = { key: mediaKeyOf(media), playing: media.playing, until: Date.now() + 3000 };
          media.pos = mediaPos(); media.at = 0; media.now = 0; mediaAt = Date.now();
          renderMedia();
        }
        setTimeout(() => { loadMedia(); renderMedia(); }, 700);
        break;
      }
      case 'petal': runPetal(Number(el.dataset.n)); break;

      case 'dclose': closeDrawer(); break;
      case 'dialg': ui.drawer.g = el.dataset.g; buzz('tick'); $('dlist').scrollTop = 0; renderDrawer(); if (ui.drawer.g === 'private' && !ui.privOpen) askPrivate(); break;
      case 'punlock': askPrivate(); break;
      case 'unhide': setHidden(el.dataset.p, false); break;
      case 'dopen': launch(byKey[k], el); closeDrawer(); break;
      case 'dpick': { const a = byKey[k]; if (a) pickInDrawer(a); break; }

      case 'iclose': closeInbox(); break;
      case 'ifilter': ui.inbox.app = el.dataset.p || null; buzz('tick'); $('ilist').scrollTop = 0; renderInbox(); break;
      case 'imore': ui.inbox.open[el.dataset.p] = true; buzz('tick'); renderInbox(); break;
      case 'iapp': { const p = el.dataset.p; launch(byPkg[p] || { p: p, c: 'app' }, el); closeInbox(); break; }
      case 'nopen': { const r = rectOf(el); leftAt = Date.now(); call('openNotif', k, r[0], r[1], r[2], r[3]); closeInbox(); break; }
      case 'qreply': if (sendReply(el.dataset.k, el.dataset.t)) setTimeout(afterNotifChange, 400); break;
      case 'iclear': {
        const p = el.dataset.p;
        call('dismissAll', p);
        buzz('tick');
        inboxData = inboxData.map((g) => (g.p === p ? Object.assign({}, g, { items: g.items.filter((x) => !x.clear) }) : g)).filter((g) => g.items.length);
        renderInbox();
        setTimeout(afterNotifChange, 300);
        break;
      }
      case 'iclearall': {
        if (Date.now() - ui.inbox.confirm < 3000) {
          ui.inbox.confirm = 0;
          call('dismissEvery');
          buzz('click');
          inboxData = inboxData.map((g) => Object.assign({}, g, { items: g.items.filter((x) => !x.clear) })).filter((g) => g.items.length);
          renderInbox();
          setTimeout(afterNotifChange, 300);
        } else {
          ui.inbox.confirm = Date.now();
          buzz('tick');
          renderInbox();
          setTimeout(() => { if (ui.inbox && ui.inbox.confirm && Date.now() - ui.inbox.confirm >= 3000) renderInbox(); }, 3050);
        }
        break;
      }

      case 'sclose': closeSearch(); break;
      case 'rec': ui.query = el.dataset.q; $('q').value = ui.query; renderResults(); $('q').focus(); break;
      case 'res-copy': {
        const v = el.dataset.v;
        try { localStorage.setItem(CLIPSEEN, String(Date.now() + 3000)); } catch (e) { /* fine */ }
        call('copy', v);
        buzz('click');
        remember(ui.query);
        if (!(status.sdk >= 33)) toast('Copied ' + v);
        break;
      }
      case 'res-app': remember(ui.query); launch(byKey[k], el); closeSearch(); break;
      case 'res-set': {
        const key = el.dataset.k;
        remember(ui.query);
        closeSearch();
        if (key === 'ticker') openSheet({ type: 'settings' }); else { leftAt = Date.now(); call('openSetting', key); }
        break;
      }
      case 'pet': tapPet(); break;
      case 'shot-go': if (!el.disabled) { buzz('click'); runShot(el.dataset.w, el.dataset.id); } break;
      case 'shot-pick': pickShot(el.dataset.id); break;
      case 'shot-x':
        try { localStorage.setItem(SHOTSEEN, String(Date.now())); } catch (e) { /* fine */ }
        shotList = []; buzz('tick'); renderShelf();
        break;
      case 'wrap-open': openWrapped(); break;
      case 'wrap-x': wrapSeen(); buzz('tick'); renderShelf(); break;
      case 'wrap-close': closeWrapped(); break;
      case 'wrap-next': stepWrapped(1); break;
      case 'wrap-prev': stepWrapped(-1); break;
      case 's-week': openWrapped(); break;
      case 's-wrapped': state.wrapped = !state.wrapped; save(); buzz('tick'); loadLive(); renderShelf(); renderSheet(); break;
      case 's-shots':
        if (!status.photos) { state.shots = true; save(); call('askPerm', 'photos'); break; }
        if (status.photosSome) { state.shots = true; save(); leftAt = Date.now(); call('info', C.SELF); break; }
        state.shots = !state.shots; save(); buzz('tick'); if (state.shots) checkShot(); renderShelf(); renderSheet();
        break;
      case 's-surge': state.surge = !state.surge; save(); buzz('tick'); renderPower(); renderSheet(); break;
      case 's-words': openSheet({ type: 'words' }); break;
      case 's-wordnew': openSheet({ type: 'word', i: -1, w: '', do: 'apps', apps: [] }); break;
      case 's-wordedit': {
        const x = state.words[Number(el.dataset.i)];
        if (x) openSheet({ type: 'word', i: Number(el.dataset.i), w: x.w, do: x.do, apps: x.apps.map((a) => ({ p: a.p, c: a.c })) });
        break;
      }
      case 's-worddo': ui.sheet.do = el.dataset.v; ui.sheet.note = ''; buzz('tick'); renderSheet(); break;
      case 's-wordapp': {
        const sh = ui.sheet;
        const a = byKey[el.dataset.k];
        if (!a) break;
        const keep = $('sheet').scrollTop;
        const at = sh.apps.findIndex((x) => C.key(x) === C.key(a));
        if (at >= 0) sh.apps.splice(at, 1);
        else if (sh.apps.length < 4) sh.apps.push({ p: a.p, c: a.c });
        else { toast('Four apps at most'); break; }
        buzz('tick'); renderSheet(); $('sheet').scrollTop = keep;
        break;
      }
      case 's-wordsave': {
        const sh = ui.sheet;
        const w = C.cleanWord(sh.w);
        sh.note = '';
        if (!w) sh.note = 'Use 2 to 20 letters or numbers.';
        else if (state.words.some((x, k) => x.w === w && k !== sh.i)) sh.note = 'You already have that word.';
        else if (sh.do === 'apps' && !sh.apps.length) sh.note = 'Pick at least one app.';
        else if (sh.i < 0 && state.words.length >= 30) sh.note = 'Thirty words at most.';
        if (sh.note) { buzz('tick'); renderSheet(); $('sheet').scrollTop = 0; break; }
        const x = { w: w, do: sh.do, apps: sh.do === 'apps' ? sh.apps : [] };
        if (sh.i >= 0) state.words[sh.i] = x; else state.words.push(x);
        save(); buzz('click'); toast('Type “' + w + '” in search');
        openSheet({ type: 'words' });
        break;
      }
      case 's-worddel': state.words.splice(ui.sheet.i, 1); save(); buzz('click'); openSheet({ type: 'words' }); break;
      case 's-pet': openSheet({ type: 'pet' }); break;
      case 's-peton': state.pet.on = !state.pet.on; save(); buzz('tick'); renderPet(); renderSheet(); break;
      case 's-petgoal': state.pet.goal = Number(el.dataset.v) || 180; save(); buzz('click'); renderPet(); renderSheet(); break;
      case 's-pulse':
        if (!status.mic) { state.pulse = true; save(); call('askPerm', 'mic'); break; }
        state.pulse = !state.pulse; save(); buzz('tick'); syncPulse(); renderSheet();
        break;
      case 's-memory':
        if (!status.photos) { state.memory = true; save(); call('askPerm', 'photos'); break; }
        state.memory = !state.memory; save(); buzz('tick');
        memo = state.memory ? ask('memory', {}) || {} : {};
        renderClock(); renderMemory(); renderSheet();
        break;
      case 'memopen': if (memo && memo.id) { leftAt = Date.now(); call('openMemory', String(memo.id)); } break;
      case 'clip-go': buzz('click'); runClip(el.dataset.w); break;
      case 'clip-x': clipCard = null; buzz('tick'); renderShelf(); break;
      case 'res-cmd': runCommand(ui.cmds[Number(el.dataset.i) | 0]); break;
      case 'res-note': { remember(ui.query); const r = rectOf(el); leftAt = Date.now(); call('openNotif', k, r[0], r[1], r[2], r[3]); closeSearch(); break; }
      case 'res-contact': remember(ui.query); call('openContact', String(el.dataset.id), String(el.dataset.key)); closeSearch(); break;
      case 'res-web': remember(ui.query); call('webSearch', ui.query.trim()); closeSearch(); break;

      case 's-open': launch(ui.sheet.app, null); closeSheet(); closeDrawer(); break;
      case 's-dockslot': {
        const a = ui.sheet.app;
        state.dock[Number(el.dataset.slot)] = { p: a.p, c: a.c };
        save(); buzz('click'); toast(label(a) + ' is in the dock'); closeSheet(); renderWheel(false);
        break;
      }
      case 's-tofolder': {
        const a = ui.sheet.app;
        const target = state.favs[Number(el.dataset.f)];
        const key = C.key(a);
        state.favs = state.favs.filter((f) => C.isFolder(f) || C.key(f) !== key);
        if (!target.apps.some((x) => C.key(x) === key)) target.apps.push({ p: a.p, c: a.c });
        save(); buzz('click'); toast('Moved to ' + target.name); closeSheet(); renderWheel(false);
        break;
      }
      case 's-newfolder': {
        const a = ui.sheet.app;
        let at = state.favs.findIndex((f) => !C.isFolder(f) && C.key(f) === C.key(a));
        if (at >= 0) state.favs.splice(at, 1); else at = state.favs.length;
        const fi = newFolder(at, [{ p: a.p, c: a.c }]);
        buzz('click'); renderWheel(false); openSheet({ type: 'rename', i: fi });
        break;
      }
      case 's-cat': {
        const a = ui.sheet.app;
        const c = el.dataset.c;
        if (c) state.cats[a.p] = c; else delete state.cats[a.p];
        save(); buzz('click');
        toast(label(a) + ' is in ' + C.CAT_TAG[catFor(a)]);
        closeSheet(); renderWheel(false);
        if (ui.drawer) renderDrawer();
        break;
      }
      case 's-edgeg': {
        const g = el.dataset.g;
        let picked = state.edge.filter((x) => x !== 'pinned');
        if (picked.indexOf(g) >= 0) picked = picked.filter((x) => x !== g);
        else if (picked.length < 3) picked.push(g);
        else { toast('Three groups at most. Take one off first.'); break; }
        state.edge = ['pinned'].concat(picked);
        save(); buzz('tick'); renderSheet(); renderWheel(false);
        break;
      }
      case 's-colors': openSheet({ type: 'colors' }); break;
      case 's-lockscreen': openSheet({ type: 'lockscreen' }); break;
      case 's-lkon': state.lock.on = !state.lock.on; save(); call('setLock', state.lock.on); buzz('tick'); renderSheet(); break;
      case 's-lkclock': state.lock.clock = el.dataset.v === 'stacked' ? 'stacked' : 'big'; save(); buzz('click'); renderSheet(); break;
      case 's-lknotif': state.lock.notif = ['all', 'names', 'off'].indexOf(el.dataset.v) >= 0 ? el.dataset.v : 'all'; save(); buzz('click'); renderSheet(); break;
      case 's-lkprivs': openSheet({ type: 'lockpriv' }); break;
      case 's-lkpriv': {
        const p = el.dataset.p;
        const keep = $('sheet').scrollTop;
        const i = state.lock.priv.indexOf(p);
        if (i >= 0) state.lock.priv.splice(i, 1);
        else if (state.lock.priv.length < 100) state.lock.priv.push(p);
        save(); buzz('tick'); renderSheet();
        $('sheet').scrollTop = keep;
        break;
      }
      case 's-lkmoney': {
        apps.forEach((a) => { if (catFor(a) === 'money' && state.lock.priv.indexOf(a.p) < 0 && state.lock.priv.length < 100) state.lock.priv.push(a.p); });
        save(); buzz('click'); renderSheet();
        break;
      }
      case 's-lkreplies': state.lock.replies = !state.lock.replies; save(); buzz('tick'); renderSheet(); break;
      case 's-lkmusic': state.lock.music = !state.lock.music; save(); buzz('tick'); renderSheet(); break;
      case 's-lkoverlay': call('openSetting', 'overlay'); break;
      case 's-lkawake': call('openSetting', 'keepawake'); break;
      case 's-lktry': save(); call('showLock'); break;
      case 's-tauto': {
        const cur = C.themeFor(state);
        state.theme.auto = !state.theme.auto;
        if (!state.theme.auto) state.theme.month = ui.preview || C.THEMES.indexOf(cur) + 1;
        ui.preview = 0;
        save(); buzz('tick'); applyTheme(); renderSheet();
        break;
      }
      case 's-tpat': state.theme.pattern = !state.theme.pattern; save(); buzz('tick'); applyTheme(); renderSheet(); break;
      case 's-lvhol': state.living.holidays = !state.living.holidays; save(); buzz('tick'); themeShown = ''; applyTheme(); renderSheet(); break;
      case 's-lvsky': state.living.weather = !state.living.weather; save(); buzz('tick'); if (state.living.weather && !status.location) call('askPerm', 'location'); applyTheme(); renderSheet(); break;
      case 's-lveve': state.living.evening = !state.living.evening; save(); buzz('tick'); applyTheme(); renderSheet(); break;
      case 's-depth': state.depth = !state.depth; save(); buzz('tick'); if (!state.depth) resetTilt(); renderSheet(); break;
      case 's-month': {
        const m = Number(el.dataset.m);
        if (state.theme.auto) ui.preview = ui.preview === m ? 0 : m;
        else { state.theme.month = m; save(); }
        buzz('tick'); applyTheme(); renderSheet();
        break;
      }
      case 's-lock': call('open', 'lock'); break;
      case 's-info': call('info', ui.sheet.app.p); closeSheet(); break;
      case 's-uninstall': call('uninstall', ui.sheet.app.p); closeSheet(); break;
      case 's-aname': openSheet({ type: 'aname', app: ui.sheet.app }); break;
      case 's-anamereset': setName(ui.sheet.app, ''); openSheet({ type: 'info', app: ui.sheet.app }); break;
      case 's-aicon': openSheet({ type: 'aicon', app: ui.sheet.app }); break;
      case 's-glyph': {
        const a = ui.sheet.app;
        const g = el.dataset.g;
        if (g) state.glyph[a.p] = g; else delete state.glyph[a.p];
        save(); buzz('click');
        renderAll();
        openSheet({ type: 'info', app: a });
        break;
      }
      case 's-apause': togglePause(ui.sheet.app.p); renderSheet(); break;
      case 's-ahide': {
        const a = ui.sheet.app;
        closeSheet();
        setHidden(a.p, !isHidden(a.p));
        break;
      }
      case 's-pause': openSheet({ type: 'pause' }); break;
      case 's-ink': openSheet({ type: 'ink', app: ui.sheet.app }); break;
      case 's-inks': openSheet({ type: 'inks' }); break;
      case 's-inkapp': { const a = byPkg[el.dataset.p]; if (a) openSheet({ type: 'ink', app: a, from: 'inks' }); break; }
      case 's-inkback': openSheet(ui.sheet.from === 'inks' ? { type: 'inks' } : { type: 'info', app: ui.sheet.app }); break;
      case 's-inksave': {
        const sh = ui.sheet;
        if (!sh.draft) break;
        const clash = state.draw.find((x) => x.p !== sh.app.p && byPkg[x.p] && C.inkDistance(sh.draft, x.pts) < C.INK_MATCH + 3);
        if (clash) { sh.note = 'Too close to the shape for ' + byPkg[clash.p].l + '. Try something different.'; sh.draft = null; buzz('tick'); renderSheet(); break; }
        state.draw = state.draw.filter((x) => x.p !== sh.app.p);
        state.draw.push({ p: sh.app.p, pts: sh.draft });
        if (state.draw.length > 40) state.draw.shift();
        save(); buzz('click');
        toast('Draw it on the home screen to open ' + label(sh.app));
        openSheet(sh.from === 'inks' ? { type: 'inks' } : { type: 'info', app: sh.app });
        break;
      }
      case 's-inkdel': {
        const sh = ui.sheet;
        state.draw = state.draw.filter((x) => x.p !== sh.app.p);
        save(); buzz('click');
        openSheet(sh.from === 'inks' ? { type: 'inks' } : { type: 'info', app: sh.app });
        break;
      }
      case 's-dusty': openSheet({ type: 'dusty' }); break;
      case 's-dusttog': state.dust = !state.dust; save(); buzz('tick'); loadLive(); renderAll(); break;
      case 's-dhide': { const keep = $('sheet').scrollTop; setHidden(el.dataset.p, true); renderSheet(); $('sheet').scrollTop = keep; break; }
      case 's-dun': call('uninstall', el.dataset.p); break;
      case 's-moons': state.moons = !state.moons; save(); buzz('tick'); loadAges(); renderWheel(false); renderSheet(); break;
      case 's-clip': state.clip = !state.clip; save(); buzz('tick'); if (!state.clip) { clipCard = null; renderShelf(); } renderSheet(); break;
      case 's-pausesecs': state.pause.secs = Number(el.dataset.v) || 5; save(); buzz('click'); renderSheet(); break;
      case 's-pauseapp': { const keep = $('sheet').scrollTop; togglePause(el.dataset.p); renderSheet(); $('sheet').scrollTop = keep; break; }
      case 's-pausesoc': {
        allApps.forEach((a) => {
          if (['social', 'games', 'media'].indexOf(catFor(a)) >= 0 && state.pause.apps.indexOf(a.p) < 0 && state.pause.apps.length < 100) state.pause.apps.push(a.p);
        });
        save(); buzz('click'); renderSheet();
        break;
      }
      case 's-hidden':
        closeSheet();
        if (!state.hidden.length) { toast('Hold an app, tap Edit, then Hide app'); break; }
        openDrawer('browse', { g: 'private' });
        askPrivate();
        break;
      case 'pause-no': closePause(true); break;
      case 'pause-go': if (!el.disabled) openPaused(); break;
      case 's-edit': closeSheet(); setEditing(true); break;
      case 's-bfolder': call('pickBackupFolder'); break;
      case 's-bclear': call('clearBackupFolder'); renderSheet(); toast('Backups go to Downloads again'); break;
      case 's-tips': state.tips = !state.tips; save(); buzz('tick'); renderSheet(); renderTips(); break;
      case 's-haptics': state.haptics = el.dataset.v; save(); buzz('click'); renderSheet(); break;
      case 's-icons': state.icons = el.dataset.v === 'original' ? 'original' : 'pro'; save(); buzz('click'); renderAll(); renderSheet(); break;
      case 's-usage': call('open', 'usage'); break;
      case 's-notif': call('open', 'notif'); break;
      case 's-contacts': if (status.contacts) toast('Contacts are already on'); else call('askContacts'); break;
      case 's-home': call('open', 'home'); break;
      case 's-android': call('open', 'settings'); break;
      case 's-backup': doBackup(true); break;
      case 's-restore': call('pickBackup'); break;
      case 's-auto': state.backup.auto = !state.backup.auto; save(); buzz('tick'); renderSheet(); autoBackup(); break;
    }
  }

  // ---- touch: spin, hold, drag, swipe ------------------------------------------------------
  let swallowAt = 0;   // the click that ends a hold, spin or drag is not a tap
  let pt = null;
  let holdTimer = null;
  const HOLD_MS = 450;
  const inWheel = (x, y) => { const d = Math.hypot(x - geo.cx, y - geo.cy); return d > 44 && d < geo.r3 + 34; };
  function clearHold() { clearTimeout(holdTimer); holdTimer = null; }

  document.addEventListener('pointerdown', (e) => {
    swallowAt = 0;
    clearHold();
    if (ui.petals) {
      // A second touch while the petals are open: pick or close.
      pt = { kind: 'petals', x0: e.clientX, y0: e.clientY };
      return;
    }
    const x = e.clientX;
    const y = e.clientY;
    const ringEl = e.target.closest('#ring .app, #wheel .dock');
    const trayEl = e.target.closest('.tapp[data-drag]');
    const noteEl = e.target.closest('.ntfg[data-swipe]');
    const cardEl = !noteEl && e.target.closest('.mcard');
    const holdEl = e.target.closest('[data-hold]');
    if (e.target.closest('#wrapped, .sstrip')) { pt = null; return; }
    const padEl = e.target.closest('#inkpad');
    pt = { x0: x, y0: y, x: x, y: y, t0: Date.now(), moved: false, kind: 'screen', el: null, off0: ui.offset, path: [[x, y]] };
    if (padEl) {
      const r = padEl.getBoundingClientRect();
      pt.kind = 'pad';
      pt.el = padEl;
      pt.r = r;
      pt.path = [[x - r.left, y - r.top]];
      padEl.classList.add('drawing');
      $('padd').setAttribute('d', '');
      return;
    }
    if (noteEl) { pt.kind = 'note'; pt.el = noteEl; return; }
    if (cardEl) { pt.kind = 'media'; pt.el = cardEl; return; }
    if (trayEl) { pt.kind = 'tray'; pt.el = trayEl; return; }
    if (ringEl || (!e.target.closest('#overlay-any') && $('home').contains(e.target) && inWheel(x, y) && !e.target.closest('.chip, .hub, button:not(.app):not(.dock)'))) {
      pt.kind = 'wheel';
      pt.el = ringEl;
      pt.a0 = Math.atan2(y - geo.cy, x - geo.cx);
      if (ringEl) {
        holdTimer = setTimeout(() => {
          holdTimer = null;
          if (!pt || pt.moved) return;
          const t = targetOf(ringEl);
          if (!t) return;
          swallowAt = Date.now();
          if (ui.editing) {
            if (t.kind === 'dock') startDrag(t, 'dock', pt.x, pt.y);
            else if (t.kind === 'pin' || t.kind === 'folder') startDrag(t, 'ring', pt.x, pt.y);
            pt.kind = 'drag';
          } else {
            openPetals(t, ringEl);
            pt.kind = 'hold';
          }
        }, ui.editing ? 260 : HOLD_MS);
      }
      return;
    }
    if (holdEl) {
      pt.kind = 'row';
      pt.el = holdEl;
      holdTimer = setTimeout(() => {
        holdTimer = null;
        if (!pt || pt.moved) return;
        const t = targetOf(holdEl);
        if (!t) return;
        swallowAt = Date.now();
        openPetals(t, holdEl);
        pt.kind = 'hold';
      }, HOLD_MS);
    }
  });

  document.addEventListener('pointermove', (e) => {
    if (!pt) return;
    const x = e.clientX;
    const y = e.clientY;
    pt.x = x; pt.y = y;
    const dx = x - pt.x0;
    const dy = y - pt.y0;
    const far = Math.hypot(dx, dy) > 10;
    if (far && !pt.moved) { pt.moved = true; if (pt.kind !== 'hold' && pt.kind !== 'drag') clearHold(); }
    if (pt.kind === 'hold' || pt.kind === 'petals') { hotPetal(x, y); return; }
    if (pt.kind === 'pad') {
      const last = pt.path[pt.path.length - 1];
      const q = [x - pt.r.left, y - pt.r.top];
      if (Math.hypot(q[0] - last[0], q[1] - last[1]) >= 2) { pt.path.push(q); $('padd').setAttribute('d', drawPath(pt.path)); }
      return;
    }
    if (pt.kind === 'screen' && state.draw.length && !ui.drawer && !ui.inbox && !ui.search && !ui.sheet && !ui.editing && !ui.pause) {
      const last = pt.path[pt.path.length - 1];
      if (Math.hypot(x - last[0], y - last[1]) >= 3) pt.path.push([x, y]);
      if (!pt.ink) {
        const len = C.inkLength(pt.path);
        // A curve, or a stroke that isn't heading straight up or down, is a drawing rather than a swipe.
        if (len > 40 && (Math.hypot(dx, dy) / len < 0.9 || (Math.abs(dx) > Math.abs(dy) && len > 60))) { pt.ink = true; inkStart(); }
      }
      if (pt.ink) { inkDraw(pt.path); swallowAt = Date.now(); }
    }
    if (pt.kind === 'drag') { moveDrag(x, y); return; }
    if (pt.kind === 'tray' && far) {
      if (Math.abs(dy) > Math.abs(dx) && dy > 0) {
        const a = byKey[pt.el.dataset.k];
        if (a) { swallowAt = Date.now(); startDrag({ kind: 'app', a: a }, 'tray', x, y); pt.kind = 'drag'; }
      } else pt.kind = 'scroll';
      return;
    }
    if (pt.kind === 'wheel' && pt.moved) {
      const n = ringList.length;
      let delta = (Math.atan2(y - geo.cy, x - geo.cx) - pt.a0) * 180 / Math.PI;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      const max = C.maxOffset(n);
      let off = pt.off0 - delta / C.RING.step;
      if (off < 0) off = off / 3;
      if (off > max) off = max + (off - max) / 3;
      if (Math.round(off) !== Math.round(ui.offset)) buzz('tick');
      ui.offset = off;
      cancelAnimationFrame(spinAnim);
      placeRing();
      swallowAt = Date.now();
      return;
    }
    if ((pt.kind === 'note' || pt.kind === 'media') && pt.el) {
      if (!pt.on && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) pt.on = true;
      if (!pt.on) return;
      const d = pt.kind === 'note' ? Math.min(0, dx) : dx;
      pt.dx = d;
      pt.el.style.transition = 'none';
      pt.el.style.transform = 'translateX(' + d + 'px)';
      if (pt.kind === 'media') pt.el.style.opacity = String(Math.max(0.25, 1 - Math.abs(d) / 320));
      const past = pt.kind === 'note' ? d < -90 : Math.abs(d) > 100;
      if (past !== !!pt.past) { pt.past = past; if (past) buzz('tick'); }
      swallowAt = Date.now();
    }
  }, { passive: true });

  document.addEventListener('pointerup', (e) => {
    if (swallowAt) swallowAt = Date.now();
    const p = pt;
    pt = null;
    clearHold();
    if (!p) return;
    if (p.kind === 'petals') {
      const k = Array.prototype.findIndex.call(document.querySelectorAll('#petals .pet'), (b) => b.contains(e.target));
      if (k >= 0) { swallowAt = Date.now(); runPetal(k); }
      else if (!e.target.closest('.pcard')) { swallowAt = Date.now(); closePetals(); }
      return;
    }
    if (p.kind === 'hold') {
      if (ui.petals && ui.petals.hot >= 0) runPetal(ui.petals.hot);
      // Let go without sliding: the petals stay so you can tap one.
      return;
    }
    if (p.kind === 'drag') { endDrag(); return; }
    if (p.kind === 'pad') { p.el.classList.remove('drawing'); padDone(p.path); return; }
    if (p.kind === 'wheel' && p.moved) { settleRing(ui.offset); return; }
    if (p.kind === 'screen' && state.draw.length && p.path.length > 4 && !ui.drawer && !ui.inbox && !ui.search && !ui.sheet && !ui.editing) {
      const ddx = e.clientX - p.x0;
      const ddy = e.clientY - p.y0;
      const len = C.inkLength(p.path);
      const vertical = Math.abs(ddy) > 70 && Math.abs(ddy) > Math.abs(ddx) * 1.3 && Date.now() - p.t0 < 700;
      const straight = Math.hypot(ddx, ddy) / (len || 1) > 0.9;
      if (!(vertical && straight) && len > 110 && (p.ink || !vertical)) {
        swallowAt = Date.now();
        if (!p.ink) inkStart();
        inkDraw(p.path);
        runInk(p.path);
        return;
      }
      if (p.ink) inkEnd('miss');
    }
    if ((p.kind === 'note' || p.kind === 'media') && p.on) {
      if (p.past && p.kind === 'note') dismissNote(p.el);
      else if (p.past && p.kind === 'media') hideMedia(p.el, p.dx < 0 ? -1 : 1);
      else {
        p.el.style.transition = 'transform .26s cubic-bezier(.2,.9,.3,1.2), opacity .2s ease';
        p.el.style.transform = '';
        p.el.style.opacity = '';
      }
      return;
    }
    if ((p.kind === 'screen' || p.kind === 'media') && !ui.drawer && !ui.inbox && !ui.search && !ui.sheet && !ui.editing && $('home').contains(e.target)) {
      const dx = e.clientX - p.x0;
      const dy = e.clientY - p.y0;
      if (Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(dx) * 1.3 && Date.now() - p.t0 < 700) {
        swallowAt = Date.now();
        if (dy < 0) openDrawer('browse');
        else openInbox();
        return;
      }
      if (!p.moved && p.kind === 'screen') doubleTap(e);
    }
  });
  document.addEventListener('pointercancel', () => {
    const p = pt;
    pt = null;
    clearHold();
    if (p && p.ink) inkEnd('miss');
    if (p && p.kind === 'pad') p.el.classList.remove('drawing');
    if (p && p.kind === 'drag') endDrag();
    if (p && p.kind === 'wheel' && p.moved) settleRing(ui.offset);
  });

  // Double-tap an empty spot to lock the phone.
  let tapAt = 0;
  let tapX = 0;
  let tapY = 0;
  let lockHinted = false;
  function doubleTap(e) {
    if (e.target.closest('button, input, label, a, form, .mcard, .app, .dock, .chip, .hub, .tip')) { tapAt = 0; return; }
    const now = Date.now();
    if (now - tapAt < 330 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 40) {
      tapAt = 0;
      if (status.lock) { buzz('click'); call('lockScreen'); }
      else if (!lockHinted) { lockHinted = true; toast('Turn on Double-tap to lock in settings'); }
    } else { tapAt = now; tapX = e.clientX; tapY = e.clientY; }
  }

  document.addEventListener('click', (e) => {
    // Only a real tap right after the finger lifts; a form's own Enter "click" (detail 0) always goes through.
    if (swallowAt && e.detail !== 0 && Date.now() - swallowAt < 500) { swallowAt = 0; e.preventDefault(); return; }
    swallowAt = 0;
    if (e.target === $('scrim')) { closeSheet(); return; }
    const el = e.target.closest('[data-act]');
    if (el) act(el.dataset.act, el);
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  // Replies and folder names.
  document.addEventListener('submit', (e) => {
    if (e.target.closest('.petname')) {
      e.preventDefault();
      const n = $('petname').value.replace(/\s+/g, ' ').trim().slice(0, 16);
      $('petname').blur();
      if (n) { state.pet.name = n; save(); buzz('click'); renderPet(); toast('Say hi to ' + n); }
      renderSheet();
      return;
    }
    const an = e.target.closest('.aname');
    if (an) {
      e.preventDefault();
      const a = ui.sheet && ui.sheet.app;
      $('aname').blur();
      if (a) { setName(a, $('aname').value); openSheet({ type: 'info', app: a }); } else closeSheet();
      return;
    }
    const rn = e.target.closest('.rename');
    if (rn) {
      e.preventDefault();
      const f = ui.sheet && state.favs[ui.sheet.i];
      if (f && C.isFolder(f)) {
        f.name = $('fname').value.trim().slice(0, 30) || 'Folder';
        save();
        buzz('click');
      }
      $('fname').blur();
      closeSheet();
      renderWheel(false);
      return;
    }
    const form = e.target.closest('.reply');
    if (!form) return;
    e.preventDefault();
    const input = form.querySelector('.rin');
    const text = input.value.trim();
    if (!text) return;
    if (sendReply(form.dataset.k, text)) { input.value = ''; setTimeout(afterNotifChange, 400); }
  });
  document.addEventListener('focusout', (e) => {
    if (e.target.classList && e.target.classList.contains('rin')) setTimeout(() => { if (inboxPending) renderInbox(); }, 50);
  });

  // Search as you type.
  $('q').addEventListener('input', () => { ui.query = $('q').value; renderResults(); });
  $('q').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const q = ui.query.trim();
    if (!q) return;
    if (ui.cmds && ui.cmds.length) { runCommand(ui.cmds[0]); return; }
    const top = C.search(apps, q, 1)[0];
    const math = C.calc(q);
    const conv = math ? null : C.convert(q);
    remember(q);
    if (top) { launch(top, document.querySelector('[data-act="res-app"]')); closeSearch(); }
    else if (math || conv) act('res-copy', { dataset: { v: math ? math.copy : conv.copy } });
    else { call('webSearch', q); closeSearch(); }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id !== 'bday') return;
    const m = String(e.target.value || '').match(/^\d{4}-(\d{2}-\d{2})$/);
    state.living.bday = m ? m[1] : '';
    save(); buzz('click'); themeShown = ''; applyTheme(); renderSheet();
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'wword' && ui.sheet && ui.sheet.type === 'word') { ui.sheet.w = e.target.value; return; }
    if (e.target.id !== 'gq') return;
    const q = e.target.value.trim().toLowerCase();
    let any = false;
    document.querySelectorAll('#sheet .gtile').forEach((t) => {
      const g = t.dataset.g;
      const show = q ? !!g && g !== 'own' && g.indexOf(q) >= 0 : true;
      t.hidden = !show;
      if (show) any = true;
    });
    const none = $('gnone');
    if (none) none.hidden = any;
  });
  $('qclear').addEventListener('click', (e) => { e.stopPropagation(); ui.query = ''; $('q').value = ''; renderResults(); $('q').focus(); });
  $('dq').addEventListener('input', () => { ui.dq = $('dq').value; renderDrawer(); });
  $('dq').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !ui.drawer || !ui.dq) return;
    const top = C.search(apps, ui.dq, 1)[0];
    if (!top) return;
    if (ui.drawer.mode === 'browse') { launch(top); closeDrawer(); } else pickInDrawer(top);
  });

  // Turn the All apps dial by dragging along it.
  let dialY = null;
  $('dial').addEventListener('pointerdown', (e) => { dialY = e.clientY; });
  $('dial').addEventListener('pointermove', (e) => {
    if (dialY == null || !ui.drawer) return;
    const steps = Math.trunc((e.clientY - dialY) / 46);
    if (!steps) return;
    const groups = dialGroups();
    const s = Math.max(0, groups.findIndex((g) => g[0] === ui.drawer.g));
    const n = Math.max(0, Math.min(groups.length - 1, s - steps));
    dialY = e.clientY;
    if (n !== s) { ui.drawer.g = groups[n][0]; swallowAt = Date.now(); buzz('tick'); $('dlist').scrollTop = 0; renderDrawer(); }
  });
  const dialEnd = () => { dialY = null; };
  $('dial').addEventListener('pointerup', dialEnd);
  $('dial').addEventListener('pointercancel', dialEnd);

  window.addEventListener('resize', () => { renderWheel(false); applyTheme(); });

  // ---- the phone calls these ---------------------------------------------------------
  window.T = {
    event: function (name) {
      if (name === 'apps') { loadApps(); renderAll(); }
      else if (name === 'notifs') { loadMedia(); renderMedia(); loadAges(); afterNotifChange(); renderPet(); }
      else if (name === 'focus') setTimeout(() => { checkShot(); checkClip(); }, 120);
      else if (name === 'plugged') { status = ask('status', {}) || {}; renderPower(); surge(); }
      else if (name === 'power') { status = ask('status', {}) || {}; renderPower(); }
      else if (name === 'week') { weekData = status.usage && state.wrapped ? ask('week', {}) || {} : {}; renderShelf(); }
      else if (name === 'shot') checkShot();
      else if (name === 'shotgone') { const n = shotPending.length; markShots(shotPending); shotPending = []; renderShelf(); toast(n > 1 ? n + ' screenshots deleted' : 'Screenshot deleted'); }
      else if (name === 'shotkept') renderShelf();
      else if (name === 'pulsefail') { pulseOn = false; toast('This phone won’t share the music beat'); }
      else if (name === 'media') { loadMedia(); renderMedia(); }
      else if (name === 'resume') {
        pulseOn = false;
        setTimeout(() => checkShot(), 300);
        if (leftAt) {
          leftAt = 0;
          const h = $('home');
          h.classList.remove('back');
          void h.offsetWidth;
          h.classList.add('back');
        }
        refresh();
      }
      else if (name === 'launchfail') toast('Couldn’t open that app');
      else if (name === 'perm') { refresh(); checkShot(); }
      else if (name === 'home') { closePause(false); goHome(); }
      else if (name === 'hourly') { hourly = status.usage ? ask('hourly', {}) || {} : {}; renderWheel(false); }
      else if (name === 'weather') { weatherNow = ask('weather', {}) || {}; applyTheme(); }
      else if (name === 'backupdir') { renderSheet(); if (call('backupFolder')) doBackup(true); }
      else if (name === 'auth:ok') privateResult('ok');
      else if (name === 'auth:none') privateResult('none');
      else if (name === 'auth:fail') privateResult('fail');
      else if (name === 'back') goBack();
    },
    beat: function (v) {
      const b = Math.max(0, Math.min(1, Number(v) || 0));
      document.documentElement.style.setProperty('--beat', b.toFixed(2));
    },
    restore: function (text) {
      let obj = null;
      try { obj = JSON.parse(text); } catch (e) { obj = null; }
      if (!obj || obj.app !== 'ticker-launcher' || !obj.state || typeof obj.state !== 'object') {
        toast('That file isn’t a Ticker backup');
        return;
      }
      const last = state.backup.last;
      state = C.load(JSON.stringify(Object.assign({}, obj.state, { seeded: true })));
      state.backup.last = last;
      if (allApps.length) C.prune(state, allApps);
      save();
      syncApps();
      ui.group = state.group;
      closeSheet();
      renderAll();
      buzz('click');
      toast('Restored your home screen');
    }
  };

  // ---- start --------------------------------------------------------------------------
  loadApps();
  loadLive();
  renderAll();
  autoBackup();
  petTick();
  setInterval(() => {
    const c = C.clock(new Date());
    if (c.time + c.ampm !== lastMinute) { renderClock(); applyTheme(); }
    if (media.playing) tickMedia();
  }, 1000);
  setInterval(() => { if (!document.hidden) refresh(); }, 60000);
})();
