/* Ticker Launcher: the home screen.
   window.Native is the phone (android/java/MainActivity.java); window.T is how the phone calls back. */
(function () {
  'use strict';

  const C = window.Core;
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
  const svg = (d, size, sw) => '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 1.8) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  const fill = (d, size) => '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + d + '"/></svg>';
  const I = {
    sliders: 'M4 7h9 M17 7h3 M4 17h3 M11 17h9 M15 5v4 M9 15v4',
    pencil: 'M4 20h4L19 9l-4-4L4 16z M13 7l4 4',
    minus: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M8 12h8',
    plus: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 8v8 M8 12h8',
    add: 'M12 5v14 M5 12h14',
    up: 'M6 15l6-6 6 6',
    down: 'M6 9l6 6 6-6',
    grid: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
    close: 'M6 6l12 12 M18 6L6 18',
    web: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18',
    person: 'M12 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8z M4 21a8 8 0 0 1 16 0',
    check: 'M5 12l5 5 9-10',
    send: 'M4 12l16-8-6 16-3-7z',
    trash: 'M5 7h14 M9 7V4h6v3 M7 7l1 13h8l1-13',
    copy: 'M9 9h11v11H9z M5 15H4V4h11v1',
    gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z M12 2v3 M12 19v3 M4.9 4.9l2.1 2.1 M17 17l2.1 2.1 M2 12h3 M19 12h3 M4.9 19.1L7 17 M17 7l2.1-2.1',
    equals: 'M5 9h14 M5 15h14',
    swap: 'M7 7h12l-3-3 M17 17H5l3 3',
    inbox: 'M3 13l3-8h12l3 8v6H3z M3 13h5l1 3h6l1-3h5',
    music: 'M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0z M20 16a3 3 0 1 1-6 0a3 3 0 1 1 6 0z',
    cloud: 'M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z',
    prev: 'M18 6v12l-9-6z M6 6h2v12H6z',
    next: 'M6 6v12l9-6z M16 6h2v12h-2z',
    play: 'M8 5v14l11-7z',
    folder: 'M3 7h6l2 2h10v10H3z',
    chev: 'M9 6l6 6-6 6',
    dock: 'M3 15h18v5H3z M8 4h8v8H8z',
    bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z M10 21h4',
    pause: 'M7 5h4v14H7z M13 5h4v14h-4z'
  };
  const iconUrl = (a) => '/icon/' + encodeURIComponent(a.p) + '/' + encodeURIComponent(a.c) + '.png';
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
    toastTimer = setTimeout(() => { t.hidden = true; }, 2000);
  }

  // ---- saved settings ----------------------------------------------------------------
  let state;
  try { state = C.load(localStorage.getItem(STORE)); } catch (e) { state = C.defaults(); }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* storage unavailable */ } }
  function buzz(kind) { if (state.haptics !== 'off') call('buzz', kind, state.haptics); }

  // ---- what the phone tells us ------------------------------------------------------
  let apps = [];
  let byKey = {};
  let byPkg = {};
  let status = {};
  let usage = {};
  let hist = {};
  let histAt = 0;
  let notifs = {};
  let media = {};
  let mediaAt = 0;
  let mediaPending = null;   // what we just asked the player to do, until it catches up
  let mediaHidden = null;    // { key, paused } after the card is swiped away
  let extras = {};           // next event, weather, steps, mobile data (only what the boxes show)
  let leftAt = 0;            // when we last opened an app, for the coming-back animation

  function loadApps() {
    const list = ask('apps', []);
    apps = Array.isArray(list) ? C.sortApps(list.filter(C.isApp).map((a) => ({
      p: a.p, c: a.c, l: String(a.l || a.p), cat: typeof a.cat === 'number' ? a.cat : -1, sys: a.sys === true
    }))) : [];
    byKey = {};
    byPkg = {};
    apps.forEach((a) => {
      byKey[C.key(a)] = a;
      if (!byPkg[a.p]) byPkg[a.p] = a;
    });
    if (apps.length) {
      C.seed(state, apps, ask('defaults', {}));
      C.prune(state, apps);
      save();
    }
  }
  function loadHist(force) {
    if (!status.usage) { hist = {}; return; }
    if (force || Date.now() - histAt > 10 * 60000) {
      hist = ask('history', {}) || {};
      histAt = Date.now();
    }
  }
  const mediaKeyOf = (m) => (m && m.title ? m.pkg + '|' + m.title : '');
  function loadMedia() {
    const m = status.notif ? ask('media', {}) || {} : {};
    const p = mediaPending;
    if (p && Date.now() < p.until && mediaKeyOf(m) === p.key && !!m.playing !== p.playing) return; // the player hasn't caught up yet
    mediaPending = null;
    media = m;
    mediaAt = Date.now();
  }
  function loadExtras() {
    const want = {};
    state.boxes.forEach((stack) => stack.forEach((k) => { want[k] = true; }));
    extras = {
      event: want.event && status.calendar ? ask('nextEvent', {}) || {} : {},
      weather: want.weather && status.location ? ask('weather', {}) || {} : {},
      steps: want.steps ? ask('steps', {}) || {} : {},
      data: want.data && status.usage ? ask('dataUse', {}) || {} : {}
    };
  }
  function loadLive() {
    status = ask('status', {}) || {};
    usage = status.usage ? ask('usage', {}) : {};
    notifs = status.notif ? ask('notifs', {}) : {};
    loadHist(false);
    loadMedia();
    loadExtras();
  }
  const label = (x) => (byKey[C.key(x)] || byPkg[x.p] || { l: x.p }).l;

  // ---- what is on screen -------------------------------------------------------------
  const ui = { editing: false, drawer: null, sheet: null, query: '', dq: '', open: null, openList: [], folder: null, lockHinted: false, inbox: null };
  let inboxData = [];
  let inboxPending = false;
  const catFor = (a) => C.catOf(byPkg[a.p] || a, state.cats);
  const BOX_INFO = {
    battery: ['Battery', 'Charge level'],
    alarm: ['Next alarm', 'Your next alarm'],
    new: ['New notifications', 'Waiting across all apps'],
    storage: ['Storage', 'How full the phone is'],
    screen: ['Screen time', 'Today, against your usual'],
    event: ['Next event', 'From your calendar'],
    weather: ['Weather', 'Where you are now'],
    steps: ['Steps', 'Counted by the phone today'],
    data: ['Mobile data', 'Used today and this month']
  };
  function tidyFavs() { state.favs = C.load(JSON.stringify({ favs: state.favs })).favs; }

  function iconHtml(a, l) {
    return '<span class="ic" aria-hidden="true">' + esc((l || '?').charAt(0).toUpperCase()) +
      '<img src="' + esc(iconUrl(a)) + '" alt="" loading="lazy" onerror="this.remove()"></span>';
  }

  function trendFor(p) {
    const h = hist[p] || {};
    const past = Array.isArray(h.c) && h.c.length === 7 ? h.c : [0, 0, 0, 0, 0, 0, 0];
    const today = usage[p] || 0;
    const t = C.trend(today, past);
    return { label: t.label, dir: t.dir, pts: C.spark(past.concat([today]), 40, 20) };
  }

  // Drawer and search rows: time today and the NEW count.
  function cells(a) {
    const mins = usage[a.p] || 0;
    const today = status.usage ? '<span class="today' + (mins < 0.5 ? ' off' : '') + '">' + C.fmtMins(mins) + '</span>' : '<span class="today off">–</span>';
    const n = Math.max(0, Number(notifs[a.p]) | 0);
    const pill = status.notif ? '<span class="pill' + (n > 0 ? ' on' : '') + '">' + n + '</span>' : '<span class="pill">–</span>';
    return today + pill;
  }

  function rowHtml(a, l, tag, attrs, right) {
    return '<button type="button" class="row" ' + attrs + '>' + iconHtml(a, l) +
      '<span class="nm"><span class="name">' + esc(l) + '</span>' + (tag ? '<span class="tag">' + esc(tag) + '</span>' : '') + '</span>' +
      (right == null ? cells(a) : right) + '</button>';
  }

  let lastMinute = '';
  function renderHead() {
    const c = C.clock(new Date());
    lastMinute = c.time + c.ampm;
    $('head').innerHTML =
      '<button type="button" class="clock" data-act="alarms" aria-label="' + esc(c.time + ' ' + c.ampm + '. Open alarms') + '">' +
        '<span class="time">' + c.time + '<span class="ampm">' + c.ampm + '</span></span>' +
        (ui.editing ? '<span class="date up">Editing home screen</span>' : '<span class="date">' + esc(c.date) + '</span>') +
      '</button>' +
      (ui.editing
        ? '<button type="button" class="done" data-act="done">Done</button>'
        : '<button type="button" class="iconbtn" data-act="settings" aria-label="Launcher settings">' + svg(I.sliders) + '</button>');
  }

  function boxData(kind) {
    if (kind === 'battery') {
      const lv = status.battery;
      const has = typeof lv === 'number' && lv >= 0;
      return { lb: status.charging ? 'CHARGING' : 'BATTERY', val: has ? lv + '%' : '–', bar: has ? lv : null };
    }
    if (kind === 'alarm') {
      const a = C.alarm(status.alarm, Date.now());
      return a ? { lb: 'NEXT ALARM', val: a.time, unit: a.ampm, ft: a.day } : { lb: 'NEXT ALARM', val: '–', ft: 'None set' };
    }
    if (kind === 'new') {
      if (!status.notif) return { lb: 'NEW', val: '–', ft: 'Needs access' };
      const s = C.sumCounts(notifs, C.SELF);
      return { lb: 'NEW', val: String(s.total), ft: s.apps ? 'in ' + s.apps + (s.apps === 1 ? ' app' : ' apps') : 'All clear', up: s.apps > 0 };
    }
    if (kind === 'storage') {
      const u = status.storage;
      const has = typeof u === 'number' && u >= 0;
      return { lb: 'STORAGE', val: has ? u + '%' : '–', bar: has ? u : null, blue: true };
    }
    if (kind === 'event') {
      if (!status.calendar) return { lb: 'NEXT EVENT', val: '–', ft: 'Tap to allow' };
      const ev = C.eventBox(extras.event, Date.now());
      return ev ? { lb: 'NEXT EVENT', val: ev.val, unit: ev.unit, ft: ev.ft.replace(/^Tomorrow · /, 'Tmrw · ') } : { lb: 'NEXT EVENT', val: '–', ft: 'Nothing this week' };
    }
    if (kind === 'weather') {
      if (!status.location) return { lb: 'WEATHER', val: '–', ft: 'Tap to allow' };
      const w = extras.weather || {};
      if (typeof w.temp !== 'number') return { lb: 'WEATHER', val: '…', ft: 'Getting weather' };
      return { lb: 'WEATHER', val: w.temp + '°', unit: w.unit || '', ft: w.hi + '/' + w.lo + '° ' + C.weatherText(w.code) };
    }
    if (kind === 'steps') {
      const st = extras.steps || {};
      if (st.why === 'perm') return { lb: 'STEPS', val: '–', ft: 'Tap to allow' };
      if (st.why === 'none') return { lb: 'STEPS', val: '–', ft: 'No step sensor' };
      return { lb: 'STEPS', val: C.fmtCount(st.n || 0), ft: 'today' };
    }
    if (kind === 'data') {
      if (!status.usage) return { lb: 'MOBILE DATA', val: '–', ft: 'Needs access' };
      const d = extras.data || {};
      if (typeof d.today !== 'number') return { lb: 'MOBILE DATA', val: '–', ft: 'Not available' };
      const t = C.fmtBytes(d.today);
      const mo = C.fmtBytes(d.month);
      return { lb: 'MOBILE DATA', val: t.v, unit: t.u, ft: 'Month ' + mo.v + ' ' + mo.u };
    }
    if (kind === 'screen') {
      if (!status.usage) return { lb: 'SCREEN TIME', val: '–', ft: 'Needs access' };
      const total = C.sumMins(usage, C.SELF);
      const past = C.sumSeries(hist, C.SELF, 'c');
      const t = C.trend(total, past);
      return { lb: 'SCREEN TIME', val: C.fmtMins(total), spark: { label: t.label, dir: t.dir, pts: C.spark(past.concat([total]), 44, 14) } };
    }
    return { lb: '', val: '' };
  }

  function boxInner(b) {
    let foot;
    if (b.spark) {
      foot = '<span class="bspark"><span class="tp ' + b.spark.dir + '">' + esc(b.spark.label) + '</span>' +
        '<svg class="spark ' + b.spark.dir + '" width="44" height="14" viewBox="0 0 44 14" aria-hidden="true"><polyline points="' + b.spark.pts + '"/></svg></span>';
    } else if (b.bar != null) {
      foot = '<span class="bar"><i><b class="' + (b.blue ? 'blue' : '') + '" style="width:' + Math.max(0, Math.min(100, b.bar)) + '%"></b></i></span>';
    } else {
      foot = '<span class="ft' + (b.up ? ' up' : '') + '">' + esc(b.ft || '') + '</span>';
    }
    return '<span class="lb">' + esc(b.lb) + '</span>' +
      '<span class="val' + ((String(b.val) + (b.unit || '')).length > 6 ? ' sm' : '') + '">' + esc(b.val) + (b.unit ? '<span class="unit">' + esc(b.unit) + '</span>' : '') + '</span>' + foot;
  }

  // Each box is a stack of up to 4 kinds; swipe a box sideways to flip through them.
  function renderTiles(slide) {
    $('tiles').innerHTML = state.boxes.map((stack, i) => {
      const pos = Math.min(state.boxPos[i] || 0, stack.length - 1);
      const b = boxData(stack[pos]);
      const extra = b.spark ? ', ' + b.spark.label.replace('▲', 'up').replace('▼', 'down') + ' against usual' : b.ft ? ', ' + b.ft : '';
      const aria = ui.editing ? 'Choose what box ' + (i + 1) + ' shows' :
        b.lb.toLowerCase() + ' ' + b.val + (b.unit ? ' ' + b.unit : '') + extra + (stack.length > 1 ? '. ' + (pos + 1) + ' of ' + stack.length + ', swipe for more' : '');
      const dots = stack.length > 1 ? '<span class="bdots" aria-hidden="true">' + stack.map((k, j) => '<i' + (j === pos ? ' class="on"' : '') + '></i>').join('') + '</span>' : '';
      const anim = slide && slide.i === i ? ' from-' + slide.dir : '';
      return '<button type="button" class="box' + (ui.editing ? ' edit' : '') + (stack.length > 1 ? ' stack' : '') + '" data-act="box" data-i="' + i + '" aria-label="' + esc(aria) + '">' +
        '<span class="bin' + anim + '">' + boxInner(b) + '</span>' + dots + '</button>';
    }).join('');
  }
  function flipBox(i, dir) {
    const stack = state.boxes[i];
    if (!stack || stack.length < 2) return;
    state.boxPos[i] = ((state.boxPos[i] || 0) + (dir === 'l' ? 1 : -1) + stack.length) % stack.length;
    save();
    buzz('tick');
    renderTiles({ i: i, dir: dir === 'l' ? 'r' : 'l' });
  }

  const UNDER = '<div class="rbg" aria-hidden="true"><span class="rbl">' + svg(I.bell, 18, 2) + 'Notifications</span>' +
    '<span class="rbr">Dock' + svg(I.dock, 18, 2) + '</span></div>';

  function trendHtml(tr, mins) {
    return (tr ? '<svg class="spark ' + tr.dir + '" width="40" height="20" viewBox="0 0 40 20" aria-hidden="true"><polyline points="' + tr.pts + '"/></svg>' : '<span class="spark"></span>') +
      '<span class="tcol"><span class="tv' + (tr ? '' : ' off') + '">' + (tr ? C.fmtMins(mins) : '–') + '</span>' +
      (tr ? '<span class="tp ' + tr.dir + '">' + esc(tr.label) + '</span>' : '') + '</span>';
  }

  // One app in the favorites (or inside a folder). launchAttrs say how a tap opens it.
  function appRow(a, launchAttrs, lpKind, tag) {
    const l = label(a);
    const tr = status.usage ? trendFor(a.p) : null;
    const n = Math.max(0, Number(notifs[a.p]) | 0);
    const isOpen = ui.open === a.p;
    let pill;
    if (!status.notif) pill = '<span class="npill">–</span>';
    else if (n > 0) {
      pill = '<button type="button" class="npill on' + (isOpen ? ' ring' : '') + '" data-act="nexp" data-p="' + esc(a.p) + '" aria-expanded="' + isOpen + '" aria-label="' +
        esc((isOpen ? 'Hide ' : 'Show ') + n + ' new from ' + l) + '">' + n + '</button>';
    } else pill = '<span class="npill">0</span>';
    let h = '<div class="frow" data-sp="' + esc(a.p) + '" data-sc="' + esc(a.c) + '">' + UNDER +
      '<div class="fline">' +
        '<button type="button" class="fmain" ' + launchAttrs + ' data-lp="' + lpKind + '">' + iconHtml(a, l) +
          '<span class="nm"><span class="name">' + esc(l) + '</span>' + (tag ? '<span class="tag">' + tag + '</span>' : '') + '</span>' +
          trendHtml(tr, usage[a.p] || 0) +
        '</button>' + pill +
      '</div>';
    if (isOpen) h += expandedHtml(a, l, launchAttrs);
    return h + '</div>';
  }

  function folderIcon(f) {
    if (f.cover && f.apps.length) {
      const m = f.apps[0];
      return '<span class="ic fcov" aria-hidden="true">' + esc(label(m).charAt(0).toUpperCase()) +
        '<img src="' + esc(iconUrl(m)) + '" alt="" loading="lazy" onerror="this.remove()"><span class="fbadge">' + svg(I.folder, 11, 2.4) + '</span></span>';
    }
    const kids = f.apps.slice(0, 4);
    if (!kids.length) return '<span class="ic fic empty" aria-hidden="true">' + svg(I.folder, 20) + '</span>';
    return '<span class="ic fic" aria-hidden="true">' + kids.map((k) =>
      '<img src="' + esc(iconUrl(k)) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">').join('') + '</span>';
  }

  // A folder: tap opens it in place (or opens its main app, if it has one; then swipe the row to open it).
  function folderRow(f, i) {
    const open = ui.folder === f.id;
    const cover = f.cover && f.apps.length > 0;
    let mins = 0;
    let n = 0;
    const past = [0, 0, 0, 0, 0, 0, 0];
    f.apps.forEach((k) => {
      mins += usage[k.p] || 0;
      n += Math.max(0, Number(notifs[k.p]) | 0);
      const h = hist[k.p];
      if (h && Array.isArray(h.c)) h.c.forEach((x, d) => { if (d < 7) past[d] += Math.max(0, Number(x) || 0); });
    });
    let tr = null;
    if (status.usage) {
      const t = C.trend(mins, past);
      tr = { label: t.label, dir: t.dir, pts: C.spark(past.concat([mins]), 40, 20) };
    }
    const pill = !status.notif ? '<span class="npill">–</span>' : '<span class="npill' + (n > 0 ? ' on' : '') + '">' + n + '</span>';
    const act = cover ? 'data-act="fcover" data-i="' + i + '"' : 'data-act="fold" data-i="' + i + '" aria-expanded="' + open + '"';
    const aria = f.name + ', folder with ' + f.apps.length + (f.apps.length === 1 ? ' app' : ' apps') + (cover ? '. Tap opens ' + label(f.apps[0]) + '; swipe to open the folder' : '');
    let h = '<div class="frow folder' + (open ? ' open' : '') + '" data-fid="' + esc(f.id) + '"><div class="fline">' +
      '<button type="button" class="fmain" ' + act + ' data-lp="fold" aria-label="' + esc(aria) + '">' + folderIcon(f) +
        '<span class="nm"><span class="name">' + esc(f.name) + '<span class="chev">' + svg(I.chev, 14, 2.6) + '</span></span>' +
        '<span class="tag">' + C.GROUP_TAG[f.g] + ' · ' + f.apps.length + '</span></span>' +
        trendHtml(tr, mins) +
      '</button>' + pill + '</div>';
    if (open) {
      h += '<div class="fkids drop">' + (f.apps.length
        ? f.apps.map((k, j) => appRow(k, 'data-act="fapp" data-i="' + i + '" data-j="' + j + '"', 'fapp', '')).join('')
        : '<div class="nempty">Empty. Long-press a favorite and pick Move to ' + esc(f.name) + ', or tap the pencil.</div>') + '</div>';
    }
    return h + '</div>';
  }

  function expandedHtml(a, l, launchAttrs) {
    const list = ui.openList;
    const now = Date.now();
    let h = '<div class="exp drop">';
    if (!list.length) h += '<div class="nempty">Nothing new right now</div>';
    list.forEach((n) => {
      h += '<div class="nt"><div class="ntbg" aria-hidden="true">' + svg(I.trash, 16, 2) + 'Clear</div>' +
        '<button type="button" class="ntfg" data-act="nopen" data-k="' + esc(n.k) + '"' + (n.clear ? ' data-swipe="1"' : '') + '>' +
          '<span class="ntx"><span class="who">' + esc(n.who) + '</span>' + (n.text ? '<span class="txt">' + esc(n.text) + '</span>' : '') + '</span>' +
          '<span class="ntt">' + C.ago(n.t, now) + '</span>' +
        '</button></div>';
    });
    const r = list.find((n) => n.reply);
    if (r) {
      h += '<form class="reply" data-k="' + esc(r.k) + '"><input class="rin" type="text" enterkeyhint="send" autocomplete="off" placeholder="' + esc('Reply to ' + r.who) + '" aria-label="' + esc('Reply to ' + r.who) + '">' +
        '<button type="submit" class="send" aria-label="Send">' + svg(I.send, 16, 2.2) + '</button></form>';
    }
    h += '<div class="eacts">' +
      (list.some((n) => n.clear) ? '<button type="button" class="ebtn" data-act="nclear" data-p="' + esc(a.p) + '">Clear all</button>' : '') +
      '<button type="button" class="ebtn solid" ' + launchAttrs + '>Open ' + esc(l) + '</button></div>';
    return h + '</div>';
  }

  let favsPending = false;
  const typingReply = () => !!(document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('rin'));

  function renderFavs() {
    if (typingReply()) { favsPending = true; return; }
    favsPending = false;
    const list = $('list');
    const keep = list.scrollTop;
    if (ui.editing) {
      $('favbar').innerHTML = '<div class="hint-line">Tap a box to choose what it shows. Tap a tag to change it.</div>';
      $('cols').innerHTML = '<div class="cols"><span class="grow">FAVORITES · ' + state.favs.length + '</span><span class="c-move">MOVE</span></div>';
      list.innerHTML = state.favs.map((f, i) => {
        const moves = '<button type="button" class="mv" data-act="up" data-i="' + i + '" aria-label="Move up"' + (i === 0 ? ' disabled' : '') + '>' + svg(I.up, 20, 2) + '</button>' +
          '<button type="button" class="mv" data-act="down" data-i="' + i + '" aria-label="Move down"' + (i === state.favs.length - 1 ? ' disabled' : '') + '>' + svg(I.down, 20, 2) + '</button>';
        if (C.isFolder(f)) {
          return '<div class="erow">' +
            '<button type="button" class="x" data-act="rm" data-i="' + i + '" aria-label="' + esc('Remove folder ' + f.name + ' (its apps stay)') + '">' + svg(I.minus, 22, 2) + '</button>' +
            folderIcon(f) +
            '<button type="button" class="grp" data-act="grp" data-i="' + i + '" aria-label="' + esc('Change group for ' + f.name + ', now ' + C.GROUP_NAME[f.g]) + '">' +
              '<span class="name">' + esc(f.name) + '</span><span class="tag pick">' + C.GROUP_TAG[f.g] + svg(I.down, 10, 3) + '</span>' +
            '</button>' + moves + '</div>' +
            '<div class="fedit">' + f.apps.map((k, j) => '<button type="button" class="fchip" data-act="frm" data-i="' + i + '" data-j="' + j + '" aria-label="' + esc('Take ' + label(k) + ' out of ' + f.name) + '">' +
              '<img src="' + esc(iconUrl(k)) + '" alt="" onerror="this.remove()"><span>' + esc(label(k)) + '</span>' + svg(I.close, 14, 2.4) + '</button>').join('') +
            '<button type="button" class="fchip add" data-act="fadd" data-i="' + i + '">' + svg(I.add, 14, 2.4) + '<span>Add</span></button>' +
            '<button type="button" class="fchip add" data-act="fren" data-i="' + i + '">' + svg(I.pencil, 14, 2) + '<span>Rename</span></button></div>';
        }
        const l = label(f);
        return '<div class="erow">' +
          '<button type="button" class="x" data-act="rm" data-i="' + i + '" aria-label="' + esc('Remove ' + l) + '">' + svg(I.minus, 22, 2) + '</button>' +
          iconHtml(f, l) +
          '<button type="button" class="grp" data-act="grp" data-i="' + i + '" aria-label="' + esc('Change group for ' + l + ', now ' + C.GROUP_NAME[f.g]) + '">' +
            '<span class="name">' + esc(l) + '</span><span class="tag pick">' + C.GROUP_TAG[f.g] + svg(I.down, 10, 3) + '</span>' +
          '</button>' +
          '<button type="button" class="mv" data-act="up" data-i="' + i + '" aria-label="' + esc('Move ' + l + ' up') + '"' + (i === 0 ? ' disabled' : '') + '>' + svg(I.up, 20, 2) + '</button>' +
          '<button type="button" class="mv" data-act="down" data-i="' + i + '" aria-label="' + esc('Move ' + l + ' down') + '"' + (i === state.favs.length - 1 ? ' disabled' : '') + '>' + svg(I.down, 20, 2) + '</button>' +
        '</div>';
      }).join('') + '<button type="button" class="addrow" data-act="add">' + svg(I.plus, 22, 2) + 'Add an app</button>' +
        '<button type="button" class="addrow" data-act="newfold">' + svg(I.folder, 22, 2) + 'New folder</button>';
      list.scrollTop = keep;
      return;
    }

    const chips = [['all', 'All']].concat(C.GROUPS.map((g) => [g, C.GROUP_NAME[g]]));
    $('favbar').innerHTML = '<div class="chips" role="group" aria-label="Filter favorites">' +
      chips.map((c) => '<button type="button" class="chip" data-act="filter" data-f="' + c[0] + '" aria-pressed="' + (state.filter === c[0]) + '">' + c[1] + '</button>').join('') +
      '<button type="button" class="iconbtn round" data-act="edit" aria-label="Edit favorites">' + svg(I.pencil, 18) + '</button></div>';

    const needs = !!N && state.hint && (!status.usage || !status.notif);
    $('cols').innerHTML =
      (needs ? '<div class="banner"><span>Turn on usage and notification access to fill in TODAY and NEW.</span>' +
        '<button type="button" class="go" data-act="settings">Set up</button>' +
        '<button type="button" class="iconbtn" data-act="hidehint" aria-label="Hide this tip">' + svg(I.close, 16, 2) + '</button></div>' : '') +
      '<div class="cols"><span class="grow">FAVORITES</span><span class="c-7d">7D</span><span class="c-today">TODAY</span><span class="c-new">NEW</span></div>';

    const shown = state.favs.map((f, i) => ({ f: f, i: i })).filter((x) => state.filter === 'all' || x.f.g === state.filter);
    if (!shown.length) {
      list.innerHTML = '<div class="empty">' + (state.favs.length
        ? 'Nothing in ' + C.GROUP_NAME[state.filter] + ' yet. Tap the pencil, then tap an app’s tag to move it here.'
        : 'No favorites yet. Tap the pencil to add your apps.') + '</div>';
      return;
    }
    list.innerHTML = shown.map((x) => (C.isFolder(x.f)
      ? folderRow(x.f, x.i)
      : appRow(x.f, 'data-act="fav" data-i="' + x.i + '"', 'fav', C.GROUP_TAG[x.f.g]))).join('');
    list.scrollTop = keep;
  }

  // ---- now playing ----------------------------------------------------------------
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
    const pos = mediaPos();
    bar.style.width = Math.min(100, (pos / media.dur) * 100) + '%';
    $('mpos').textContent = fmtTime(pos);
  }
  function renderMedia() {
    const m = media;
    const el = $('media');
    const key = mediaKeyOf(m);
    if (mediaHidden && (key !== mediaHidden.key || (mediaHidden.paused && m.playing))) mediaHidden = null;
    if (ui.editing || !key || mediaHidden) { el.innerHTML = ''; mediaKey = ''; return; }
    const card = el.querySelector('.mcard');
    if (card && key === mediaKey && card.dataset.art === String(m.art || '')) {
      // Same track: only change what changed, so nothing flickers.
      const btn = card.querySelector('.mbtn.play');
      const c = m.playing ? 'pause' : 'play';
      if (btn.dataset.c !== c) {
        btn.dataset.c = c;
        btn.setAttribute('aria-label', m.playing ? 'Pause' : 'Play');
        btn.innerHTML = fill(m.playing ? I.pause : I.play);
      }
      card.classList.toggle('playing', !!m.playing);
      tickMedia();
      return;
    }
    const fresh = key !== mediaKey;
    mediaKey = key;
    const appName = (byPkg[m.pkg] || {}).l || 'Music';
    el.innerHTML = '<div class="mcard' + (fresh ? ' drop' : '') + (m.playing ? ' playing' : '') + '" data-art="' + esc(m.art || '') + '">' +
      '<div class="mrow">' +
        '<button type="button" class="mopen" data-act="mopen" aria-label="' + esc('Open ' + appName) + '">' +
          '<span class="mart" aria-hidden="true">' + svg(I.music, 24) + (m.art ? '<img src="/art.png?v=' + esc(m.art) + '" alt="" onerror="this.remove()">' : '') + '</span>' +
          '<span class="mtx"><span class="mlb"><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>' + esc(appName.toUpperCase()) + '</span>' +
            '<span class="mtt">' + esc(m.title) + '</span>' + (m.artist ? '<span class="mar">' + esc(m.artist) + '</span>' : '') + '</span>' +
        '</button>' +
        '<button type="button" class="mbtn" data-act="mcmd" data-c="prev" aria-label="Previous">' + fill(I.prev) + '</button>' +
        '<button type="button" class="mbtn play" data-act="mcmd" data-c="' + (m.playing ? 'pause' : 'play') + '" aria-label="' + (m.playing ? 'Pause' : 'Play') + '">' + fill(m.playing ? I.pause : I.play) + '</button>' +
        '<button type="button" class="mbtn" data-act="mcmd" data-c="next" aria-label="Next">' + fill(I.next) + '</button>' +
      '</div>' +
      (m.dur > 0 ? '<div class="mprog"><span id="mpos">0:00</span><span class="mtrack"><span id="mbar"></span></span><span>' + fmtTime(m.dur) + '</span></div>' : '') +
    '</div>';
    tickMedia();
  }

  // Swiped away: hidden until the next track, or until it plays again if it was paused.
  function hideMedia(el, dir) {
    el.style.transition = 'transform .2s ease-in, opacity .2s ease-in';
    el.style.transform = 'translateX(' + (dir * 115) + '%)';
    el.style.opacity = '0';
    const box = $('media');
    const wasPaused = !media.playing;
    setTimeout(() => {
      box.style.height = box.offsetHeight + 'px';
      box.style.overflow = 'hidden';
      requestAnimationFrame(() => {
        box.style.transition = 'height .22s ease';
        box.style.height = '0px';
      });
      setTimeout(() => {
        box.removeAttribute('style');
        mediaHidden = { key: mediaKey, paused: wasPaused };
        renderMedia();
        toast(wasPaused ? 'Hidden until music plays again' : 'Hidden until the next track');
      }, 240);
    }, 200);
  }

  function renderDock() {
    $('dock').innerHTML = state.dock.map((d, i) => {
      const cls = 'slot' + (ui.editing ? ' edit' : '');
      if (!d) return '<button type="button" class="' + cls + '" data-act="dock" data-i="' + i + '" aria-label="Choose a dock app">' + svg(I.add, 22, 2) + '</button>';
      const l = label(d);
      return '<button type="button" class="' + cls + '" data-act="dock" data-i="' + i + '" data-lp="dock" aria-label="' + esc(ui.editing ? 'Change ' + l : l) + '">' +
        esc(l.charAt(0).toUpperCase()) + '<img src="' + esc(iconUrl(d)) + '" alt="" onerror="this.remove()"></button>';
    }).join('') + '<button type="button" class="slot all" data-act="apps" aria-label="All apps">' + svg(I.grid, 22) + '</button>';
  }

  function renderResults() {
    const q = ui.query.trim();
    $('home').classList.toggle('searching', !!q);
    $('qclear').hidden = !q;
    if (!q) { $('results').innerHTML = ''; return; }
    let h = '';
    const found = C.search(apps, q, 6);
    const math = C.calc(q);
    const conv = math ? null : C.convert(q);
    if (math || conv) {
      const top = math ? esc(math.expr) + ' =' : esc(conv.from) + ' =';
      const big = math ? esc(math.text) : esc(conv.to);
      h += '<div class="card"><button type="button" class="row answer" data-act="res-copy" data-v="' + esc(math ? math.copy : conv.copy) + '" aria-label="' +
        esc((math ? math.expr + ' equals ' + math.text : conv.from + ' equals ' + conv.to) + '. Tap to copy') + '">' +
        '<span class="ic ans" aria-hidden="true">' + svg(math ? I.equals : I.swap, 20, 2) + '</span>' +
        '<span class="nm"><span class="sub2">' + top + '</span><span class="aval">' + big + '</span>' +
        (conv && conv.also ? '<span class="sub2">' + esc(conv.also) + '</span>' : '') + '</span>' +
        '<span class="cpy">' + svg(I.copy, 18, 2) + 'Copy</span></button></div>';
    }
    if (found.length) {
      h += '<div class="rlabel">APPS</div><div class="card">' +
        found.map((a) => rowHtml(a, a.l, '', 'data-act="res-app" data-k="' + esc(C.key(a)) + '" data-lp="app"')).join('') + '</div>';
    }
    const sets = C.settingsSearch(q, math || conv ? 1 : 3);
    if (sets.length) {
      h += '<div class="rlabel">SETTINGS</div><div class="card">' + sets.map((st) =>
        '<button type="button" class="row" data-act="res-set" data-k="' + esc(st.k) + '">' +
        '<span class="ic" aria-hidden="true">' + svg(I.gear, 20) + '</span>' +
        '<span class="nm"><span class="name">' + esc(st.n) + '</span><span class="sub2">' + (st.k === 'ticker' ? 'In Ticker' : 'Android settings') + '</span></span></button>').join('') + '</div>';
    }
    if (status.contacts) {
      const people = q.length >= 2 ? ask('contacts', [], q) : [];
      if (Array.isArray(people) && people.length) {
        h += '<div class="rlabel">CONTACTS</div><div class="card">' + people.map((p) =>
          '<button type="button" class="row" data-act="res-contact" data-id="' + esc(p.id) + '" data-key="' + esc(p.k) + '">' +
          '<span class="ic" aria-hidden="true">' + svg(I.person, 20) + '</span><span class="nm"><span class="name">' + esc(p.n) + '</span></span></button>').join('') + '</div>';
      }
    } else if (N) {
      h += '<div class="card"><button type="button" class="row" data-act="s-contacts">' +
        '<span class="ic" aria-hidden="true">' + svg(I.person, 20) + '</span>' +
        '<span class="nm"><span class="name">Search contacts too</span><span class="sub2">Asks for permission once</span></span></button></div>';
    }
    h += '<div class="rlabel">WEB</div><div class="card"><button type="button" class="row" data-act="res-web">' +
      '<span class="ic" aria-hidden="true">' + svg(I.web, 20) + '</span>' +
      '<span class="nm"><span class="name">Search the web for “' + esc(q) + '”</span></span></button></div>';
    $('results').innerHTML = h;
  }

  function renderDrawer() {
    if (!ui.drawer) return;
    const m = ui.drawer.mode;
    const folder = m === 'folder' ? state.favs.find((f) => C.isFolder(f) && f.id === ui.drawer.fid) : null;
    const picking = m === 'fav' || m === 'folder';
    const title = m === 'fav' ? 'Add to favorites' : m === 'folder' ? 'Add to ' + esc(folder ? folder.name : 'folder') : m === 'dock' ? 'Choose a dock app' : 'All apps';
    $('dhead').innerHTML = '<h2>' + title + (m === 'browse' ? '<span class="count">' + apps.length + '</span>' : '') + '</h2>' +
      '<button type="button" class="iconbtn" data-act="dclose" aria-label="Close">' + svg(I.close, 20, 2) + '</button>';
    const counts = C.catCounts(apps, state.cats);
    if (ui.drawer.cat !== 'all' && !counts[ui.drawer.cat]) ui.drawer.cat = 'all';
    const cat = ui.drawer.cat;
    const chips = [['all', 'All', apps.length]].concat(C.CATS.filter((c) => counts[c]).map((c) => [c, C.CAT_TAG[c], counts[c]]));
    $('dchips').hidden = !!ui.dq || chips.length < 3;
    $('dchips').innerHTML = chips.map((c) => '<button type="button" class="chip" data-act="dcat" data-c="' + c[0] + '" aria-pressed="' + (cat === c[0]) + '">' +
      c[1] + '<span class="n">' + c[2] + '</span></button>').join('');
    const list = ui.dq ? C.search(apps, ui.dq, 300) : cat === 'all' ? apps : apps.filter((a) => C.catOf(a, state.cats) === cat);
    $('dcols').innerHTML = '<div class="cols"><span class="grow">' + (ui.dq ? 'MATCHES' : cat === 'all' ? 'A–Z' : esc(C.CAT_NAME[cat].toUpperCase())) + '</span>' +
      (picking ? '' : '<span class="c-today">TODAY</span><span class="c-new">NEW</span>') + '</div>';
    $('az').hidden = !!ui.dq || !apps.length;
    const dl = $('dlist');
    const keep = dl.scrollTop;
    if (!list.length) {
      dl.innerHTML = '<div class="empty">' + (apps.length ? 'No apps match “' + esc(ui.dq) + '”.' : 'No apps found.') + '</div>';
      return;
    }
    const favs = {};
    (m === 'folder' ? (folder ? folder.apps : []) : state.favs.filter((f) => !C.isFolder(f))).forEach((f) => { favs[C.key(f)] = true; });
    const act = m === 'browse' ? 'dopen' : 'dpick';
    let sec = null;
    let h = '';
    list.forEach((a) => {
      if (!ui.dq) {
        const s = C.sectionOf(a.l);
        if (s !== sec) {
          if (sec !== null) h += '</div>';
          sec = s;
          h += '<div class="secw" data-sec="' + s + '"><div class="sec">' + s + '</div>';
        }
      }
      const k = C.key(a);
      if (picking) {
        h += favs[k]
          ? rowHtml(a, a.l, '', 'data-act="none" aria-disabled="true"', '<span class="added">' + svg(I.check, 16, 2.4) + 'Added</span>')
          : rowHtml(a, a.l, '', 'data-act="dpick" data-k="' + esc(k) + '"', '<span class="added soft">' + svg(I.add, 16, 2.4) + 'Add</span>');
      } else {
        h += rowHtml(a, a.l, '', 'data-act="' + act + '" data-k="' + esc(k) + '"' + (m === 'browse' ? ' data-lp="app"' : ''));
      }
    });
    if (sec !== null) h += '</div>';
    dl.innerHTML = h;
    dl.scrollTop = keep;
    renderAz(list);
  }

  function renderAz(list) {
    const has = {};
    (list || apps).forEach((a) => { has[C.sectionOf(a.l)] = true; });
    $('azin').innerHTML = C.LETTERS.map((L) => '<span class="azl' + (has[L] ? '' : ' none') + '" data-l="' + L + '">' + L + '</span>').join('') +
      '<span id="azb" class="azb" aria-hidden="true" hidden></span>';
  }

  // ---- inbox: every notification, grouped by app ------------------------------------------
  function loadInbox() {
    const d = ask('inbox', []);
    inboxData = Array.isArray(d) ? d.filter((g) => g && g.p && Array.isArray(g.items) && g.items.length) : [];
  }
  function renderInbox() {
    if (!ui.inbox) return;
    if (typingReply()) { inboxPending = true; return; }
    inboxPending = false;
    const now = Date.now();
    const total = inboxData.reduce((n, g) => n + g.items.length, 0);
    const counts = {};
    inboxData.forEach((g) => { const c = catFor(g); counts[c] = (counts[c] || 0) + g.items.length; });
    if (ui.inbox.cat !== 'all' && !counts[ui.inbox.cat]) ui.inbox.cat = 'all';
    const cat = ui.inbox.cat;
    const confirming = Date.now() - ui.inbox.confirm < 3000;
    const clearable = inboxData.reduce((n, g) => n + g.items.filter((x) => x.clear).length, 0);
    $('ihead').innerHTML = '<h2>Inbox' + (total ? '<span class="count">' + total + ' new</span>' : '') + '</h2><span class="hacts">' +
      (clearable ? '<button type="button" class="ebtn' + (confirming ? ' warn' : '') + '" data-act="iclearall">' + (confirming ? 'Tap again to clear ' + clearable : 'Clear all') + '</button>' : '') +
      '<button type="button" class="iconbtn" data-act="iclose" aria-label="Close">' + svg(I.close, 20, 2) + '</button></span>';
    const chips = [['all', 'All', total]].concat(C.CATS.filter((c) => counts[c]).map((c) => [c, C.CAT_TAG[c], counts[c]]));
    $('ichips').hidden = chips.length < 3;
    $('ichips').innerHTML = chips.map((c) => '<button type="button" class="chip" data-act="icat" data-c="' + c[0] + '" aria-pressed="' + (cat === c[0]) + '">' +
      c[1] + '<span class="n">' + c[2] + '</span></button>').join('');
    const groups = cat === 'all' ? inboxData : inboxData.filter((g) => catFor(g) === cat);
    const il = $('ilist');
    const keep = il.scrollTop;
    if (!groups.length) {
      il.innerHTML = '<div class="caught"><span class="cico">' + svg(I.check, 30, 2.4) + '</span><b>All caught up</b><span>New notifications will show up here.</span></div>';
      return;
    }
    il.innerHTML = groups.map((g) => {
      const a = byPkg[g.p] || { p: g.p, c: 'app', l: g.l };
      const l = byPkg[g.p] ? byPkg[g.p].l : g.l || g.p;
      const anyClear = g.items.some((x) => x.clear);
      let h = '<div class="card ig"><div class="igh">' +
        '<button type="button" class="igapp" data-act="iapp" data-p="' + esc(g.p) + '" aria-label="' + esc('Open ' + l) + '">' + iconHtml(a, l) +
          '<span class="nm"><span class="name">' + esc(l) + '</span><span class="sub2">' + g.items.length + ' new · ' + C.ago(g.items[0].t, now) + '</span></span></button>' +
        (anyClear ? '<button type="button" class="ebtn" data-act="iclear" data-p="' + esc(g.p) + '">Clear</button>' : '') +
        '</div><div class="igb">';
      g.items.forEach((n) => {
        h += '<div class="nt"><div class="ntbg" aria-hidden="true">' + svg(I.trash, 16, 2) + 'Clear</div>' +
          '<button type="button" class="ntfg" data-act="nopen" data-k="' + esc(n.k) + '"' + (n.clear ? ' data-swipe="1"' : '') + '>' +
            '<span class="ntx"><span class="who">' + esc(n.who) + '</span>' + (n.text ? '<span class="txt">' + esc(n.text) + '</span>' : '') + '</span>' +
            '<span class="ntt">' + C.ago(n.t, now) + '</span>' +
          '</button></div>';
      });
      const r = g.items.find((n) => n.reply);
      if (r) {
        h += '<form class="reply" data-k="' + esc(r.k) + '"><input class="rin" type="text" enterkeyhint="send" autocomplete="off" placeholder="' + esc('Reply to ' + r.who) + '" aria-label="' + esc('Reply to ' + r.who) + '">' +
          '<button type="submit" class="send" aria-label="Send">' + svg(I.send, 16, 2.2) + '</button></form>';
      }
      return h + '</div></div>';
    }).join('');
    il.scrollTop = keep;
  }
  function openInbox() {
    if (!status.notif) { openSheet({ type: 'settings' }); return; }
    ui.inbox = { cat: 'all', confirm: 0 };
    loadInbox();
    const d = $('inbox');
    d.classList.remove('leaving');
    d.hidden = false;
    $('ilist').scrollTop = 0;
    buzz('tick');
    renderInbox();
  }
  function closeInbox() {
    if (!ui.inbox) return;
    ui.inbox = null;
    const d = $('inbox');
    if (document.activeElement && d.contains(document.activeElement)) document.activeElement.blur();
    d.classList.add('leaving');
    setTimeout(() => { if (!ui.inbox) d.hidden = true; d.classList.remove('leaving'); }, 160);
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
    if (s.type === 'app') {
      const a = s.app;
      const l = label(a);
      const k = C.key(a);
      const favIdx = state.favs.findIndex((f) => !C.isFolder(f) && C.key(f) === k);
      h += '<div class="shead">' + iconHtml(a, l) + '<h3>' + esc(l) + '</h3></div>' + srow('s-open', 'Open');
      if (s.src === 'fapp') {
        const f = state.favs[s.i];
        if (s.j > 0) h += srow('s-main', 'Make it the main app of ' + esc(f.name));
        h += srow('s-outfolder', 'Take out of ' + esc(f.name));
      } else if (favIdx >= 0) {
        h += srow('s-unfav', 'Remove from favorites');
        state.favs.forEach((f, i) => {
          if (C.isFolder(f)) h += srow('s-tofolder', 'Move to ' + esc(f.name), '', '<span class="sub">' + svg(I.folder, 18) + '</span>', ' data-f="' + i + '"');
        });
        h += srow('s-newfolder', 'New folder with this app', '', '<span class="sub">' + svg(I.add, 18, 2) + '</span>');
      } else h += srow('s-fav', 'Add to favorites');
      h += s.slot != null ? srow('s-redock', 'Change this dock app') + srow('s-undock', 'Remove from dock') : srow('s-todock', 'Put in the dock');
      h += srow('s-group', 'Group in All apps', '', '<span class="sub">' + C.CAT_TAG[catFor(a)] + '</span>');
      h += srow('s-info', 'App info') + srow('s-uninstall', 'Uninstall', 'danger');
    } else if (s.type === 'cat') {
      const a = s.app;
      const own = state.cats[a.p];
      const auto = C.autoCat(byPkg[a.p] || a);
      const ok = '<span class="sub ok">' + svg(I.check, 18, 2.4) + '</span>';
      h += '<h3 class="stitle">Group for ' + esc(label(a)) + '</h3>' +
        srow('s-cat', '<span class="stack"><span>Automatic</span><span class="ssub">' + esc(C.CAT_NAME[auto]) + '</span></span>', '', own ? '' : ok, ' data-c=""') +
        C.CATS.map((c) => srow('s-cat', esc(C.CAT_NAME[c]), '', own === c ? ok : '', ' data-c="' + c + '"')).join('');
    } else if (s.type === 'dock') {
      h += '<h3 class="stitle">Put ' + esc(label(s.app)) + ' in the dock</h3>' +
        state.dock.map((d, i) => srow('s-dockslot', d ? 'Replace ' + esc(label(d)) : 'Empty spot ' + (i + 1), '',
          d ? '<span class="sub">' + iconHtml(d, label(d)) + '</span>' : '', ' data-slot="' + i + '"')).join('');
    } else if (s.type === 'folder') {
      const f = state.favs[s.i];
      const main = f.apps.length ? label(f.apps[0]) : '';
      h += '<div class="shead">' + folderIcon(f) + '<h3>' + esc(f.name) + '</h3></div>' +
        srow('s-fopen', ui.folder === f.id ? 'Close folder' : 'Open folder') +
        srow('s-fadd', 'Add apps') + srow('s-fren', 'Rename') +
        (f.apps.length ? sw('s-fcover', 'Tap opens ' + esc(main), !!f.cover, 'Swipe the row to open the folder instead') : '') +
        srow('s-fgrp', 'Group', '', '<span class="sub">' + C.GROUP_NAME[f.g] + '</span>') +
        srow('s-fungroup', 'Remove folder (keep its apps)', 'danger');
    } else if (s.type === 'rename') {
      const f = state.favs[s.i];
      h += '<h3 class="stitle">Folder name</h3><form class="rename"><input id="fname" type="text" maxlength="30" value="' + esc(f.name) + '" aria-label="Folder name" autocomplete="off">' +
        '<button type="submit" class="bb solid">Save</button></form>';
    } else if (s.type === 'box') {
      const stack = state.boxes[s.i];
      h += '<h3 class="stitle">Box ' + (s.i + 1) + '</h3><div class="ssub spad">Pick up to 4. Swipe the box sideways to flip between them.</div>' +
        C.BOXES.map((k) => {
          const at = stack.indexOf(k);
          const other = state.boxes.findIndex((st, j) => j !== s.i && st.indexOf(k) >= 0);
          const sub = at >= 0 ? '<span class="sub ok">' + (stack.length > 1 ? (at + 1) + ' ' : '') + svg(I.check, 18, 2.4) + '</span>'
            : other >= 0 ? '<span class="sub">In box ' + (other + 1) + '</span>' : '';
          return srow('s-box', '<span class="stack"><span>' + BOX_INFO[k][0] + '</span><span class="ssub">' + BOX_INFO[k][1] + '</span></span>', '', sub,
            ' data-k="' + k + '" aria-pressed="' + (at >= 0) + '"');
        }).join('');
    } else {
      const perm = (act, text, on) => srow(act, text, '', on ? '<span class="sub ok">On</span>' : '<span class="sub go">Turn on</span>');
      h += '<h3 class="stitle">Launcher settings</h3>' +
        srow('s-edit', 'Edit home screen', '', '<span class="sub">' + svg(I.pencil, 18) + '</span>') +
        '<div class="srow static"><span>Accent color</span><span class="swatches">' +
          C.ACCENTS.map((c) => '<button type="button" class="sw" data-act="s-accent" data-c="' + c + '" style="background:' + c + '" aria-label="' + C.ACCENT_NAME[c] + '" aria-pressed="' + (state.accent === c) + '"></button>').join('') +
        '</span></div>' +
        '<div class="srow static"><span class="stack"><span>Vibration</span><span class="ssub">Taps as you scroll letters, swipe and press</span></span>' +
          '<span class="seg" role="group" aria-label="Vibration">' +
          [['off', 'Off'], ['light', 'Light'], ['strong', 'Strong']].map((o) =>
            '<button type="button" data-act="s-haptics" data-v="' + o[0] + '" aria-pressed="' + (state.haptics === o[0]) + '">' + o[1] + '</button>').join('') +
          '</span></div>' +
        perm('s-usage', 'App usage and trends', status.usage) +
        perm('s-notif', 'Notifications in the list', status.notif) +
        perm('s-contacts', 'Contacts in search', status.contacts) +
        perm('s-lock', 'Double-tap to lock', status.lock) +
        srow('s-home', status.isDefault ? 'Ticker is your home app' : 'Make Ticker your home app', '', status.isDefault ? '<span class="sub ok">On</span>' : '<span class="sub go">Set</span>') +
        srow('s-android', 'Android settings') +
        '<div class="slabel">BACKUP</div>' +
        '<div class="bcard"><div class="bhead"><span class="bico' + (state.backup.last ? ' ok' : '') + '" aria-hidden="true">' + svg(state.backup.last ? I.check : I.cloud, 20, 2.2) + '</span>' +
          '<span class="stack"><span class="bt" role="status">' + esc(C.backupLabel(state.backup.last, Date.now())) + '</span><span class="ssub">Favorites, groups, boxes, dock and colors</span></span></div>' +
          '<div class="bbtns"><button type="button" class="bb solid" data-act="s-backup">Back up now</button><button type="button" class="bb" data-act="s-restore">Restore</button></div></div>' +
        sw('s-auto', 'Daily backup', state.backup.auto, 'Saves once a day and keeps the last 7') +
        '<div class="srow static"><span>Saved to</span><span class="sub">' + ((status.sdk || 0) >= 29 ? 'Downloads › Ticker' : 'Ticker’s app folder') + '</span></div>' +
        '<div class="sfoot">Ticker Launcher · build ' + esc(BUILD) + '</div>';
    }
    $('sheet').innerHTML = h;
  }

  function applyAccent() {
    document.documentElement.style.setProperty('--up', state.accent);
  }

  function renderAll() {
    applyAccent();
    renderHead();
    renderTiles();
    renderFavs();
    renderMedia();
    renderDock();
    renderResults();
    renderDrawer();
    renderSheet();
  }

  // ---- opening and closing things ----------------------------------------------------
  function openDrawer(mode, slot, fid) {
    ui.drawer = { mode: mode, slot: slot, fid: fid, cat: 'all' };
    ui.dq = '';
    $('dq').value = '';
    const d = $('drawer');
    d.classList.remove('leaving');
    d.hidden = false;
    $('dlist').scrollTop = 0;
    renderDrawer();
  }
  function closeDrawer() {
    if (!ui.drawer) return;
    ui.drawer = null;
    const d = $('drawer');
    $('dq').blur();
    d.classList.add('leaving');
    setTimeout(() => { if (!ui.drawer) d.hidden = true; d.classList.remove('leaving'); }, 160);
  }
  function openSheet(s) {
    ui.sheet = s;
    renderSheet();
    $('sheet').classList.remove('leaving');
    $('scrim').hidden = false;
    $('sheet').hidden = false;
    if (s.type === 'rename') setTimeout(() => { const f = $('fname'); if (f) { f.focus(); f.select(); } }, 220);
  }
  function closeSheet() {
    if (!ui.sheet) return;
    ui.sheet = null;
    $('scrim').hidden = true;
    const sh = $('sheet');
    sh.classList.add('leaving');
    setTimeout(() => { if (!ui.sheet) sh.hidden = true; sh.classList.remove('leaving'); }, 160);
  }
  function clearSearch() {
    ui.query = '';
    $('q').value = '';
    $('q').blur();
    renderResults();
  }
  function collapse() {
    ui.open = null;
    ui.openList = [];
  }
  function setEditing(on) {
    ui.editing = on;
    collapse();
    if (on) { closeSheet(); clearSearch(); }
    renderAll();
  }
  function goHome() {
    closeSheet();
    closeInbox();
    closeDrawer();
    clearSearch();
    collapse();
    ui.folder = null;
    ui.editing = false;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    $('list').scrollTop = 0;
    renderAll();
  }
  function goBack() {
    if (ui.sheet) closeSheet();
    else if (ui.inbox) closeInbox();
    else if (ui.drawer) closeDrawer();
    else if (ui.query) clearSearch();
    else if (ui.open) { collapse(); renderFavs(); }
    else if (ui.folder) { ui.folder = null; renderFavs(); }
    else if (ui.editing) setEditing(false);
  }

  // Where on screen something was tapped, in phone pixels, so the app can grow out of it.
  function rectOf(el) {
    const d = window.devicePixelRatio || 1;
    const t = el && el.querySelector ? (el.querySelector('.ic, .mart, img') || el) : null;
    if (!t || !t.getBoundingClientRect) return [0, 0, 0, 0];
    const r = t.getBoundingClientRect();
    return [Math.round(r.left * d), Math.round(r.top * d), Math.round(r.width * d), Math.round(r.height * d)];
  }
  function launch(a, el) {
    if (!a) return;
    const r = rectOf(el);
    leftAt = Date.now();
    if (call('launchFrom', a.p, a.c, r[0], r[1], r[2], r[3]) === null && call('launch', a.p, a.c) === false) toast('Could not open ' + label(a));
  }
  function ungroup(i) {
    const f = state.favs[i];
    if (!C.isFolder(f)) return;
    state.favs.splice.apply(state.favs, [i, 1].concat(f.apps.map((k) => ({ p: k.p, c: k.c, g: f.g }))));
    tidyFavs();
    if (ui.folder === f.id) ui.folder = null;
    save();
    toast(f.apps.length ? 'Folder removed. Its apps are back in your list.' : 'Folder removed');
  }
  function takeOut(i, j) {
    const f = state.favs[i];
    if (!C.isFolder(f) || !f.apps[j]) return;
    const a = f.apps.splice(j, 1)[0];
    state.favs.splice(i + 1, 0, { p: a.p, c: a.c, g: f.g });
    tidyFavs();
    save();
  }
  function newFolder(at, apps, g) {
    const f = { id: 'f' + Date.now().toString(36), name: 'New folder', g: g || 'projects', apps: apps || [], cover: false };
    state.favs.splice(at, 0, f);
    save();
    return at;
  }
  function needPerm(kind) {
    if (kind === 'event' && !status.calendar) call('askPerm', 'calendar');
    else if (kind === 'weather' && !status.location) call('askPerm', 'location');
    else if (kind === 'steps' && extras.steps && extras.steps.why === 'perm') call('askPerm', 'activity');
  }
  function scrollRowIntoView(sel) {
    const el = document.querySelector(sel);
    if (el) setTimeout(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 30);
  }

  function refresh() {
    loadLive();
    if (ui.open) ui.openList = ask('notifList', [], ui.open) || [];
    renderAll();
    if (ui.inbox) { loadInbox(); renderInbox(); }
    autoBackup();
  }

  // ---- notifications ------------------------------------------------------------------
  function toggleOpen(p) {
    if (ui.open === p) collapse();
    else {
      ui.open = p;
      ui.openList = ask('notifList', [], p) || [];
    }
    buzz('tick');
    renderFavs();
    const ring = ui.open && document.querySelector('.npill.ring');
    const row = ring && ring.closest('.frow');
    if (row) setTimeout(() => row.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 30);
  }
  function afterNotifChange() {
    notifs = status.notif ? ask('notifs', {}) : {};
    if (ui.open) {
      ui.openList = ask('notifList', [], ui.open) || [];
      if (!ui.openList.length && !typingReply()) collapse();
    }
    renderTiles();
    renderFavs();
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
      ui.openList = ui.openList.filter((n) => n.k !== key);
      afterNotifChange();
    }, 180);
  }

  // ---- backup -------------------------------------------------------------------------
  function backupPayload() {
    return JSON.stringify({
      app: 'ticker-launcher',
      v: 1,
      at: Date.now(),
      state: {
        favs: state.favs, dock: state.dock, boxes: state.boxes, filter: state.filter, accent: state.accent,
        hint: state.hint, haptics: state.haptics, backup: { auto: state.backup.auto }, cats: state.cats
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
    const i = Number(el.dataset.i);
    const k = el.dataset.k;
    switch (name) {
      case 'alarms': call('open', 'alarms'); break;
      case 'settings': openSheet({ type: 'settings' }); break;
      case 'edit': setEditing(true); break;
      case 'done': setEditing(false); buzz('click'); break;
      case 'filter': state.filter = el.dataset.f; save(); collapse(); buzz('tick'); renderFavs(); break;
      case 'hidehint': state.hint = false; save(); renderFavs(); break;

      case 'box': {
        if (ui.editing) { openSheet({ type: 'box', i: i }); break; }
        const st = state.boxes[i];
        const kind = st[Math.min(state.boxPos[i] || 0, st.length - 1)];
        if (kind === 'battery') call('open', 'battery');
        else if (kind === 'alarm') call('open', 'alarms');
        else if (kind === 'storage') call('open', 'storage');
        else if (kind === 'new') openInbox();
        else if (kind === 'screen') { if (status.usage) call('open', 'wellbeing'); else openSheet({ type: 'settings' }); }
        else if (kind === 'event') {
          if (!status.calendar) call('askPerm', 'calendar');
          else if (extras.event && extras.event.id) { leftAt = Date.now(); call('openEvent', String(extras.event.id)); }
          else call('open', 'calendar');
        } else if (kind === 'weather') { if (!status.location) call('askPerm', 'location'); else call('webSearch', 'weather'); }
        else if (kind === 'steps') { if (extras.steps && extras.steps.why === 'perm') call('askPerm', 'activity'); else call('open', 'health'); }
        else if (kind === 'data') { if (!status.usage) openSheet({ type: 'settings' }); else call('open', 'data'); }
        break;
      }

      case 'fav': launch(state.favs[i], el); break;
      case 'fapp': { const f = state.favs[i]; launch(f && f.apps[Number(el.dataset.j)], el); break; }
      case 'fcover': { const f = state.favs[i]; launch(f && f.apps[0], el); break; }
      case 'fold': {
        const f = state.favs[i];
        ui.folder = ui.folder === f.id ? null : f.id;
        buzz('tick');
        renderFavs();
        if (ui.folder) scrollRowIntoView('.frow.folder.open');
        break;
      }
      case 'frm': takeOut(i, Number(el.dataset.j)); buzz('tick'); renderFavs(); break;
      case 'fadd': openDrawer('folder', null, state.favs[i].id); break;
      case 'fren': openSheet({ type: 'rename', i: i }); break;
      case 'newfold': { const at = newFolder(state.favs.length); buzz('tick'); renderFavs(); openSheet({ type: 'rename', i: at }); break; }
      case 'nexp': toggleOpen(el.dataset.p); break;
      case 'nopen': { const r = rectOf(el); leftAt = Date.now(); call('openNotif', k, r[0], r[1], r[2], r[3]); collapse(); renderFavs(); closeInbox(); break; }
      case 'iclose': closeInbox(); break;
      case 'icat': ui.inbox.cat = el.dataset.c; buzz('tick'); $('ilist').scrollTop = 0; renderInbox(); break;
      case 'iapp': { const p2 = el.dataset.p; launch(byPkg[p2] || { p: p2, c: 'app' }, el); closeInbox(); break; }
      case 'iclear': {
        const p2 = el.dataset.p;
        call('dismissAll', p2);
        buzz('tick');
        inboxData = inboxData.map((g) => (g.p === p2 ? Object.assign({}, g, { items: g.items.filter((x) => !x.clear) }) : g)).filter((g) => g.items.length);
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
      case 'res-copy': {
        const v = el.dataset.v;
        call('copy', v);
        buzz('click');
        if (!(status.sdk >= 33)) toast('Copied ' + v);
        break;
      }
      case 'res-set': {
        const key = el.dataset.k;
        clearSearch();
        if (key === 'ticker') openSheet({ type: 'settings' });
        else { leftAt = Date.now(); call('openSetting', key); }
        break;
      }
      case 'nclear': call('dismissAll', el.dataset.p); collapse(); buzz('tick'); setTimeout(afterNotifChange, 250); renderFavs(); break;
      case 'rm':
        if (C.isFolder(state.favs[i])) ungroup(i);
        else { state.favs.splice(i, 1); save(); }
        buzz('tick');
        renderFavs();
        break;
      case 'grp': state.favs[i].g = C.cycle(C.GROUPS, state.favs[i].g); save(); buzz('tick'); renderFavs(); break;
      case 'up': state.favs = C.move(state.favs, i, -1); save(); buzz('tick'); renderFavs(); break;
      case 'down': state.favs = C.move(state.favs, i, 1); save(); buzz('tick'); renderFavs(); break;
      case 'add': openDrawer('fav'); break;

      case 'mopen': { const r = rectOf(el); leftAt = Date.now(); call('mediaOpen', r[0], r[1], r[2], r[3]); break; }
      case 'mcmd': {
        const c = el.dataset.c;
        call('mediaCmd', c);
        buzz('tick');
        if (c === 'play' || c === 'pause') {
          media.pos = mediaPos();
          media.now = 0; media.at = 0; mediaAt = Date.now();
          media.playing = c === 'play';
          mediaPending = { key: mediaKeyOf(media), playing: media.playing, until: Date.now() + 3000 };
          renderMedia();
        } else mediaPending = null;
        break;
      }

      case 'dock': {
        const d = state.dock[i];
        if (ui.editing || !d) openDrawer('dock', i);
        else launch(d, el);
        break;
      }
      case 'apps': openDrawer('browse'); break;

      case 'dclose': closeDrawer(); break;
      case 'dcat': ui.drawer.cat = el.dataset.c; buzz('tick'); $('dlist').scrollTop = 0; renderDrawer(); break;
      case 'dopen': launch(byKey[k], el); closeDrawer(); break;
      case 'dpick': {
        const a = byKey[k];
        if (!a || !ui.drawer) break;
        if (ui.drawer.mode === 'fav') {
          state.favs.push({ p: a.p, c: a.c, g: C.guessGroup(a.l) });
          save();
          buzz('tick');
          toast('Added ' + a.l);
          renderFavs();
          renderDrawer();
        } else if (ui.drawer.mode === 'folder') {
          const f = state.favs.find((x) => C.isFolder(x) && x.id === ui.drawer.fid);
          if (f) {
            f.apps.push({ p: a.p, c: a.c });
            save();
            buzz('tick');
            toast('Added ' + a.l + ' to ' + f.name);
            renderFavs();
            renderDrawer();
          }
        } else if (ui.drawer.mode === 'dock') {
          state.dock[ui.drawer.slot] = { p: a.p, c: a.c };
          save();
          buzz('tick');
          closeDrawer();
          renderDock();
        }
        break;
      }

      case 'res-app': launch(byKey[k], el); clearSearch(); break;
      case 'res-contact': call('openContact', String(el.dataset.id), String(el.dataset.key)); clearSearch(); break;
      case 'res-web': call('webSearch', ui.query.trim()); clearSearch(); break;

      case 's-open': launch(ui.sheet.app, null); closeSheet(); closeDrawer(); break;
      case 's-fav': state.favs.push({ p: ui.sheet.app.p, c: ui.sheet.app.c, g: C.guessGroup(label(ui.sheet.app)) }); save(); toast('Added to favorites'); closeSheet(); renderAll(); break;
      case 's-unfav': {
        const key = C.key(ui.sheet.app);
        state.favs = state.favs.filter((f) => C.key(f) !== key);
        save(); toast('Removed from favorites'); closeSheet(); renderAll();
        break;
      }
      case 's-redock': { const slot = ui.sheet.slot; closeSheet(); openDrawer('dock', slot); break; }
      case 's-todock': openSheet({ type: 'dock', app: ui.sheet.app }); break;
      case 's-dockslot': {
        const a = ui.sheet.app;
        state.dock[Number(el.dataset.slot)] = { p: a.p, c: a.c };
        save(); buzz('click'); toast('Added to the dock'); closeSheet(); renderDock();
        break;
      }
      case 's-tofolder': {
        const a = ui.sheet.app;
        const target = state.favs[Number(el.dataset.f)];
        const key = C.key(a);
        state.favs = state.favs.filter((f) => C.isFolder(f) || C.key(f) !== key);
        if (!target.apps.some((x) => C.key(x) === key)) target.apps.push({ p: a.p, c: a.c });
        save(); buzz('click'); toast('Moved to ' + target.name); closeSheet(); renderFavs();
        break;
      }
      case 's-newfolder': {
        const a = ui.sheet.app;
        const at = state.favs.findIndex((f) => !C.isFolder(f) && C.key(f) === C.key(a));
        if (at < 0) break;
        const g = state.favs[at].g;
        state.favs.splice(at, 1);
        newFolder(at, [{ p: a.p, c: a.c }], g);
        ui.folder = state.favs[at].id;
        buzz('click'); renderFavs(); openSheet({ type: 'rename', i: at });
        break;
      }
      case 's-outfolder': takeOut(ui.sheet.i, ui.sheet.j); closeSheet(); renderFavs(); break;
      case 's-main': {
        const f = state.favs[ui.sheet.i];
        const a = f.apps.splice(ui.sheet.j, 1)[0];
        f.apps.unshift(a);
        save(); buzz('tick'); toast(label(a) + ' is now the main app'); closeSheet(); renderFavs();
        break;
      }
      case 's-fopen': { const f = state.favs[ui.sheet.i]; ui.folder = ui.folder === f.id ? null : f.id; closeSheet(); renderFavs(); break; }
      case 's-fadd': { const f = state.favs[ui.sheet.i]; closeSheet(); openDrawer('folder', null, f.id); break; }
      case 's-fren': openSheet({ type: 'rename', i: ui.sheet.i }); break;
      case 's-fcover': { const f = state.favs[ui.sheet.i]; f.cover = !f.cover; save(); buzz('tick'); renderSheet(); renderFavs(); break; }
      case 's-fgrp': { const f = state.favs[ui.sheet.i]; f.g = C.cycle(C.GROUPS, f.g); save(); buzz('tick'); renderSheet(); renderFavs(); break; }
      case 's-fungroup': ungroup(ui.sheet.i); closeSheet(); renderFavs(); break;
      case 's-box': {
        const k2 = el.dataset.k;
        const i2 = ui.sheet.i;
        const before = state.boxes[i2];
        state.boxes[i2] = C.toggleStack(before, k2);
        if (state.boxes[i2].indexOf(k2) >= 0 && before.indexOf(k2) < 0) state.boxPos[i2] = state.boxes[i2].length - 1;
        state.boxPos[i2] = Math.min(state.boxPos[i2] || 0, state.boxes[i2].length - 1);
        save(); buzz('tick');
        loadExtras(); renderSheet(); renderTiles();
        if (state.boxes[i2].indexOf(k2) >= 0) needPerm(k2);
        break;
      }
      case 's-lock': call('open', 'lock'); break;
      case 's-undock': state.dock[ui.sheet.slot] = null; save(); closeSheet(); renderDock(); break;
      case 's-info': call('info', ui.sheet.app.p); closeSheet(); break;
      case 's-group': openSheet({ type: 'cat', app: ui.sheet.app }); break;
      case 's-cat': {
        const a = ui.sheet.app;
        const c = el.dataset.c;
        if (c) state.cats[a.p] = c; else delete state.cats[a.p];
        save();
        buzz('click');
        toast(label(a) + ' is in ' + C.CAT_TAG[catFor(a)]);
        closeSheet();
        if (ui.drawer) renderDrawer();
        if (ui.inbox) renderInbox();
        break;
      }
      case 's-uninstall': call('uninstall', ui.sheet.app.p); closeSheet(); break;
      case 's-edit': setEditing(true); break;
      case 's-accent': state.accent = el.dataset.c; save(); buzz('tick'); renderAll(); break;
      case 's-haptics': state.haptics = el.dataset.v; save(); buzz('click'); renderSheet(); break;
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

  // Long press: a menu for that app.
  function longPress(el) {
    const kind = el.dataset.lp;
    const li = Number(el.dataset.i);
    const lj = Number(el.dataset.j);
    if (kind === 'fav') openSheet({ type: 'app', src: 'fav', app: state.favs[li] });
    else if (kind === 'fapp') openSheet({ type: 'app', src: 'fapp', i: li, j: lj, app: state.favs[li].apps[lj] });
    else if (kind === 'fold') openSheet({ type: 'folder', i: li });
    else if (kind === 'app') openSheet({ type: 'app', app: byKey[el.dataset.k] });
    else if (kind === 'dock') openSheet({ type: 'app', app: state.dock[Number(el.dataset.i)], slot: Number(el.dataset.i) });
  }

  let lpTimer = null;
  let lpEl = null;
  let lpX = 0;
  let lpY = 0;
  let swallow = false;
  let sw = null;
  function cancelLp() { clearTimeout(lpTimer); lpTimer = null; lpEl = null; }

  document.addEventListener('pointerdown', (e) => {
    swallow = false;
    cancelLp();
    const fg = e.target.closest('.ntfg[data-swipe]');
    const mc = fg ? null : e.target.closest('.mcard');
    const ln = fg || mc || ui.editing ? null : e.target.closest('.frow > .fline');
    const bx = fg || mc || ln || ui.editing ? null : e.target.closest('.box.stack');
    let type = null;
    if (fg) type = 'note';
    else if (mc) type = 'media';
    else if (ln) type = ln.parentElement.classList.contains('folder') ? 'folder' : 'row';
    else if (bx) type = 'box';
    sw = type ? { type: type, el: fg || mc || (ln ? ln : bx.querySelector('.bin')), row: ln ? ln.parentElement : bx, x0: e.clientX, y0: e.clientY, dx: 0, on: false, past: false } : null;
    const el = e.target.closest('[data-lp]');
    if (!el || ui.editing) return;
    lpEl = el; lpX = e.clientX; lpY = e.clientY;
    lpTimer = setTimeout(() => {
      const target = lpEl;
      lpTimer = null; lpEl = null;
      if (!target || !target.isConnected) return;
      swallow = true;
      buzz('click');
      longPress(target);
    }, 450);
  });
  document.addEventListener('pointermove', (e) => {
    if (lpEl && Math.hypot(e.clientX - lpX, e.clientY - lpY) > 10) cancelLp();
    if (!sw) return;
    const dx = e.clientX - sw.x0;
    const dy = e.clientY - sw.y0;
    if (!sw.on && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { sw.on = true; cancelLp(); }
    if (!sw.on) return;
    if (sw.type === 'note') sw.dx = Math.min(0, dx);
    else if (sw.type === 'row' || sw.type === 'folder') sw.dx = Math.max(-150, Math.min(150, dx));
    else if (sw.type === 'box') sw.dx = Math.max(-60, Math.min(60, dx * 0.6));
    else sw.dx = dx;
    sw.el.style.transition = 'none';
    sw.el.style.transform = 'translateX(' + sw.dx + 'px)';
    if (sw.type === 'media') sw.el.style.opacity = String(Math.max(0.25, 1 - Math.abs(sw.dx) / 320));
    if (sw.type === 'row') sw.row.dataset.dir = sw.dx > 0 ? 'r' : 'l';
    if (sw.type === 'box') sw.el.style.opacity = String(1 - Math.abs(sw.dx) / 120);
    const limit = { note: 90, media: 100, row: 80, folder: 70, box: 28 }[sw.type];
    const past = sw.type === 'note' ? sw.dx < -limit : Math.abs(sw.dx) > limit;
    if (past !== sw.past) { sw.past = past; if (past) buzz('tick'); }
  });
  document.addEventListener('pointerup', () => {
    if (lpTimer) cancelLp();
    if (sw && sw.on) {
      swallow = true;
      const done = sw;
      if (done.past && done.type === 'note') dismissNote(done.el);
      else if (done.past && done.type === 'media') hideMedia(done.el, done.dx < 0 ? -1 : 1);
      else if (done.past && done.type === 'box') flipBox(Number(done.row.dataset.i), done.dx < 0 ? 'l' : 'r');
      else {
        done.el.style.transition = 'transform .26s cubic-bezier(.2,.9,.3,1.2), opacity .2s ease';
        done.el.style.transform = '';
        done.el.style.opacity = '';
        if (done.type === 'row') setTimeout(() => { delete done.row.dataset.dir; }, 260);
        if (done.past && done.type === 'row') rowSwipe(done.row, done.dx > 0 ? 'r' : 'l');
        if (done.past && done.type === 'folder') {
          const id = done.row.dataset.fid;
          ui.folder = ui.folder === id ? null : id;
          setTimeout(() => { renderFavs(); if (ui.folder) scrollRowIntoView('.frow.folder.open'); }, 120);
        }
      }
    }
    sw = null;
  });
  document.addEventListener('pointercancel', () => {
    cancelLp();
    if (sw && sw.on) { sw.el.style.transition = 'transform .2s, opacity .2s'; sw.el.style.transform = ''; sw.el.style.opacity = ''; }
    sw = null;
  });
  document.addEventListener('scroll', cancelLp, true);
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('click', (e) => {
    if (swallow) { swallow = false; e.preventDefault(); return; }
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    act(el.dataset.act, el);
  });
  $('scrim').addEventListener('click', closeSheet);

  // Swipe a favorite right for its notifications, left to put it in the dock.
  function rowSwipe(row, dir) {
    const a = { p: row.dataset.sp, c: row.dataset.sc };
    if (dir === 'r') {
      if (!status.notif) { openSheet({ type: 'settings' }); return; }
      if ((Number(notifs[a.p]) | 0) > 0) { if (ui.open !== a.p) setTimeout(() => toggleOpen(a.p), 120); }
      else toast('No new notifications from ' + label(a));
    } else openSheet({ type: 'dock', app: a });
  }

  // Double-tap an empty spot to lock the phone.
  let tapAt = 0;
  let tapX = 0;
  let tapY = 0;
  const emptySpot = (t) => !t.closest('button, input, label, a, form, .frow, .erow, .mcard, .box, .slot, .nt, .banner, .fedit');
  $('home').addEventListener('pointerup', (e) => {
    if (ui.editing || ui.query || ui.sheet || ui.drawer || !emptySpot(e.target)) { tapAt = 0; return; }
    const now = Date.now();
    if (now - tapAt < 330 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 40) {
      tapAt = 0;
      if (status.lock) { buzz('click'); call('lockScreen'); }
      else if (!ui.lockHinted) { ui.lockHinted = true; toast('Turn on Double-tap to lock in settings'); }
    } else { tapAt = now; tapX = e.clientX; tapY = e.clientY; }
  });

  // Reply from the list.
  document.addEventListener('submit', (e) => {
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
      renderFavs();
      return;
    }
    const form = e.target.closest('.reply');
    if (!form) return;
    e.preventDefault();
    const input = form.querySelector('.rin');
    const text = input.value.trim();
    if (!text) return;
    if (call('reply', form.dataset.k, text) === true) {
      input.value = '';
      buzz('click');
      toast('Sent');
    } else toast('Couldn’t send from here. Open the app to reply.');
  });
  document.addEventListener('focusout', (e) => {
    if (e.target.classList && e.target.classList.contains('rin')) setTimeout(() => { if (favsPending) renderFavs(); if (inboxPending) renderInbox(); }, 50);
  });
  document.addEventListener('focusin', (e) => {
    if (e.target.classList && e.target.classList.contains('rin')) setTimeout(() => e.target.scrollIntoView({ block: 'nearest' }), 250);
  });

  // Swipe up for all apps, swipe down for notifications.
  let sx = 0;
  let sy = 0;
  let sOk = false;
  $('home').addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    sx = t.clientX; sy = t.clientY;
    sOk = e.touches.length === 1 && !ui.query && !e.target.closest('.list, .results, input, .mcard');
  }, { passive: true });
  $('home').addEventListener('touchend', (e) => {
    if (!sOk) return;
    sOk = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - sx;
    const dy = t.clientY - sy;
    if (Math.abs(dx) > 60) return;
    if (dy < -70 && !ui.editing) { cancelLp(); swallow = false; openDrawer('browse'); }
    else if (dy > 70) { cancelLp(); swallow = false; call('shade'); }
  }, { passive: true });

  // A–Z: slide a finger down the letters; the letters near it bend out and the list jumps.
  const az = $('az');
  let azActive = -1;
  let azHold = false;
  let azTimer = null;
  function azWave(i) {
    const els = $('azin').querySelectorAll('.azl');
    const SHIFT = [-26, -17, -9, -3];
    els.forEach((el, j) => {
      const d = i < 0 ? 99 : Math.abs(j - i);
      el.style.transform = d < SHIFT.length ? 'translateX(' + SHIFT[d] + 'px) scale(' + (d === 0 ? 1.45 : d === 1 ? 1.2 : 1.05) + ')' : '';
      el.classList.toggle('cur', d === 0);
    });
    const b = $('azb');
    if (!b) return;
    if (i < 0) { b.hidden = true; return; }
    const el = els[i];
    b.textContent = C.LETTERS[i];
    b.style.top = (el.offsetTop + el.offsetHeight / 2 - 28) + 'px';
    b.hidden = false;
  }
  function azJump(i) {
    const dl = $('dlist');
    let target = null;
    for (let j = i; j < C.LETTERS.length && !target; j++) target = dl.querySelector('.secw[data-sec="' + C.LETTERS[j] + '"]');
    for (let j = i - 1; j >= 0 && !target; j--) target = dl.querySelector('.secw[data-sec="' + C.LETTERS[j] + '"]');
    if (target) dl.scrollTop = target.offsetTop;
  }
  function azAt(y) {
    const r = $('azin').getBoundingClientRect();
    const n = C.LETTERS.length;
    return Math.max(0, Math.min(n - 1, Math.floor(((y - r.top) / r.height) * n)));
  }
  function azSet(i) {
    if (i === azActive) return;
    azActive = i;
    buzz('tick');
    azWave(i);
    azJump(i);
  }
  az.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { az.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
    clearTimeout(azTimer);
    azHold = true;
    azActive = -1;
    azSet(azAt(e.clientY));
  });
  az.addEventListener('pointermove', (e) => { if (azHold) azSet(azAt(e.clientY)); });
  const azEnd = () => {
    if (!azHold) return;
    azHold = false;
    azTimer = setTimeout(() => { azActive = -1; azWave(-1); }, 450);
  };
  az.addEventListener('pointerup', azEnd);
  az.addEventListener('pointercancel', azEnd);

  // Search on the home screen.
  $('q').addEventListener('input', () => { ui.query = $('q').value; renderResults(); });
  $('q').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const q = ui.query.trim();
    if (!q) return;
    const top = C.search(apps, q, 1)[0];
    const math = C.calc(q);
    const conv = math ? null : C.convert(q);
    if (top) launch(top, document.querySelector('[data-act="res-app"]'));
    else if (math || conv) { act('res-copy', { dataset: { v: math ? math.copy : conv.copy } }); return; }
    else call('webSearch', q);
    clearSearch();
  });
  $('qclear').addEventListener('click', (e) => { e.stopPropagation(); clearSearch(); });

  // Search in all apps.
  $('dq').addEventListener('input', () => { ui.dq = $('dq').value; $('dlist').scrollTop = 0; renderDrawer(); });
  $('dq').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !ui.drawer) return;
    const top = ui.dq ? C.search(apps, ui.dq, 1)[0] : null;
    if (!top) return;
    if (ui.drawer.mode === 'browse') { launch(top); closeDrawer(); }
    else act('dpick', { dataset: { k: C.key(top) } });
  });

  // ---- the phone calls these ---------------------------------------------------------
  window.T = {
    event: function (name) {
      if (name === 'apps') { loadApps(); renderAll(); }
      else if (name === 'notifs') { loadMedia(); renderMedia(); afterNotifChange(); }
      else if (name === 'media') { loadMedia(); renderMedia(); }
      else if (name === 'resume') {
        if (leftAt) {
          leftAt = 0;
          const h = $('home');
          h.classList.remove('back');
          void h.offsetWidth;
          h.classList.add('back');
        }
        loadHist(false);
        refresh();
      }
      else if (name === 'weather') { extras.weather = status.location ? ask('weather', {}) || {} : {}; renderTiles(); }
      else if (name === 'steps') { extras.steps = ask('steps', {}) || {}; if (state.boxes.some((st, i) => st[Math.min(state.boxPos[i] || 0, st.length - 1)] === 'steps')) renderTiles(); }
      else if (name === 'launchfail') toast('Couldn’t open that app');
      else if (name === 'perm') { loadHist(true); refresh(); }
      else if (name === 'home') goHome();
      else if (name === 'back') goBack();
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
      if (apps.length) C.prune(state, apps);
      save();
      collapse();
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
  setInterval(() => {
    const c = C.clock(new Date());
    if (c.time + c.ampm !== lastMinute) renderHead();
    if (media.playing) tickMedia();
  }, 1000);
  setInterval(() => { if (!document.hidden) refresh(); }, 60000);
})();
