/* Ticker Launcher: the parts of the home screen that don't touch the screen or the phone.
   Loaded by the app (as window.Core) and by tests/check.js (as a Node module). */
(function (root) {
  'use strict';

  const SELF = 'com.sirbigsad.tickerlauncher';
  const GROUPS = ['work', 'projects', 'personal'];
  const GROUP_NAME = { work: 'Work', projects: 'Projects', personal: 'Personal' };
  const GROUP_TAG = { work: 'WORK', projects: 'PROJECT', personal: 'PERSONAL' };
  const BOXES = ['battery', 'alarm', 'new', 'storage', 'screen', 'event', 'weather', 'steps', 'data'];
  const ACCENTS = ['#16c784', '#22d3ee', '#f59e0b', '#a78bfa'];
  const ACCENT_NAME = { '#16c784': 'Green', '#22d3ee': 'Cyan', '#f59e0b': 'Amber', '#a78bfa': 'Purple' };
  const DOCK_KINDS = ['phone', 'messages', 'browser', 'camera'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const LETTERS = '#ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  function defaults() {
    return {
      v: 1,
      favs: [],
      dock: [null, null, null, null],
      boxes: [['battery'], ['alarm'], ['new']],
      boxPos: [0, 0, 0],
      filter: 'all',
      accent: ACCENTS[0],
      hint: true,
      seeded: false,
      haptics: 'light',
      backup: { auto: true, last: 0 },
      cats: {}
    };
  }

  function isApp(x) {
    return !!x && typeof x.p === 'string' && typeof x.c === 'string' && x.p.length > 0 && x.c.length > 0;
  }

  function key(a) {
    return a.p + '/' + a.c;
  }

  // A folder in the favorites list: { id, name, g, apps: [{ p, c }] }.
  function isFolder(x) {
    return !!x && typeof x.id === 'string' && x.id.length > 0 && Array.isArray(x.apps);
  }

  function uniqueApps(list) {
    const seen = {};
    return list.filter((a) => {
      const k = key(a);
      if (seen[k]) return false;
      seen[k] = true;
      return true;
    });
  }

  function uniqueFavs(list) {
    const seen = {};
    return list.filter((f) => {
      const k = isFolder(f) ? 'folder:' + f.id : key(f);
      if (seen[k]) return false;
      seen[k] = true;
      return true;
    });
  }

  function cleanFolder(f) {
    return {
      id: String(f.id).slice(0, 40),
      name: String(f.name == null ? '' : f.name).trim().slice(0, 30) || 'Folder',
      g: GROUPS.indexOf(f.g) >= 0 ? f.g : 'projects',
      apps: uniqueApps(f.apps.filter(isApp).map((a) => ({ p: a.p, c: a.c }))),
      cover: f.cover === true
    };
  }

  // Read saved settings, keeping only what is valid.
  function load(raw) {
    const s = defaults();
    let d = null;
    try { d = raw ? JSON.parse(raw) : null; } catch (e) { d = null; }
    if (!d || typeof d !== 'object') return s;
    if (Array.isArray(d.favs)) {
      s.favs = uniqueFavs(d.favs.filter((f) => isApp(f) || isFolder(f)).map((f) => (isFolder(f)
        ? cleanFolder(f)
        : { p: f.p, c: f.c, g: GROUPS.indexOf(f.g) >= 0 ? f.g : 'projects' })));
    }
    if (Array.isArray(d.dock)) {
      s.dock = [0, 1, 2, 3].map((i) => (isApp(d.dock[i]) ? { p: d.dock[i].p, c: d.dock[i].c } : null));
    }
    if (Array.isArray(d.boxes) && d.boxes.length === 3) {
      s.boxes = d.boxes.map((b, i) => {
        const list = (Array.isArray(b) ? b : [b]).filter((k, j, arr) => BOXES.indexOf(k) >= 0 && arr.indexOf(k) === j).slice(0, 4);
        return list.length ? list : s.boxes[i].slice();
      });
    }
    if (Array.isArray(d.boxPos) && d.boxPos.length === 3) {
      s.boxPos = d.boxPos.map((n, i) => Math.max(0, Math.min(s.boxes[i].length - 1, Number(n) | 0)));
    }
    if (d.filter === 'all' || GROUPS.indexOf(d.filter) >= 0) s.filter = d.filter;
    if (ACCENTS.indexOf(d.accent) >= 0) s.accent = d.accent;
    if (d.hint === false) s.hint = false;
    if (d.seeded === true) s.seeded = true;
    if (d.haptics === false) s.haptics = 'off';
    else if (['off', 'light', 'strong'].indexOf(d.haptics) >= 0) s.haptics = d.haptics;
    if (d.cats && typeof d.cats === 'object' && !Array.isArray(d.cats)) {
      Object.keys(d.cats).slice(0, 2000).forEach((p) => {
        if (p.length > 0 && p.length < 256 && CATS.indexOf(d.cats[p]) >= 0) s.cats[p] = d.cats[p];
      });
    }
    if (d.backup && typeof d.backup === 'object') {
      if (d.backup.auto === false) s.backup.auto = false;
      if (typeof d.backup.last === 'number' && d.backup.last > 0) s.backup.last = d.backup.last;
    }
    return s;
  }

  function sortApps(apps) {
    return apps.slice().sort((a, b) => a.l.localeCompare(b.l, undefined, { sensitivity: 'base' }) || a.p.localeCompare(b.p));
  }

  function guessGroup(label) {
    const l = String(label || '').toLowerCase();
    if (/crm|work|blaze|invoice|quote|parts|outlook|teams|slack/.test(l)) return 'work';
    if (/mail|gmail|bank|photo|music|maps|messages|camera|weather/.test(l)) return 'personal';
    return 'projects';
  }

  // First start: the user's own apps (com.sirbigsad.*) become favorites,
  // and the dock gets the phone's own phone, messages, browser and camera apps.
  function seed(state, apps, defs) {
    if (state.seeded || !apps.length) return state;
    state.favs = uniqueFavs(apps
      .filter((a) => a.p.indexOf('com.sirbigsad.') === 0 && a.p !== SELF)
      .map((a) => ({ p: a.p, c: a.c, g: guessGroup(a.l) })));
    const d = defs || {};
    state.dock = DOCK_KINDS.map((k, i) => state.dock[i] || (isApp(d[k]) ? { p: d[k].p, c: d[k].c } : null));
    state.seeded = true;
    return state;
  }

  // Drop apps that were uninstalled; follow an app whose start screen was renamed by an update.
  function prune(state, apps) {
    if (!apps.length) return state;
    const byKey = {};
    const byPkg = {};
    apps.forEach((a) => {
      byKey[key(a)] = a;
      if (!byPkg[a.p]) byPkg[a.p] = a;
    });
    const fix = (x) => {
      if (!x) return null;
      if (byKey[key(x)]) return x;
      const other = byPkg[x.p];
      return other ? Object.assign({}, x, { c: other.c }) : null;
    };
    state.favs = uniqueFavs(state.favs
      .map((f) => (isFolder(f) ? Object.assign({}, f, { apps: uniqueApps(f.apps.map(fix).filter(Boolean)) }) : fix(f)))
      .filter(Boolean));
    state.dock = state.dock.map(fix);
    if (state.cats) Object.keys(state.cats).forEach((p) => { if (!byPkg[p]) delete state.cats[p]; });
    return state;
  }

  function fmtMins(m) {
    m = Math.max(0, Math.round(Number(m) || 0));
    return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + 'm';
  }

  function clock(d) {
    let h = d.getHours();
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return {
      time: h + ':' + String(d.getMinutes()).padStart(2, '0'),
      ampm: ampm,
      date: DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate()
    };
  }

  // Today, Tomorrow, a weekday, or a date.
  function dayLabel(ms, now) {
    const at = new Date(ms);
    const a0 = new Date(ms); a0.setHours(0, 0, 0, 0);
    const n0 = new Date(now); n0.setHours(0, 0, 0, 0);
    const days = Math.round((a0.getTime() - n0.getTime()) / 86400000);
    return days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : days < 7 ? DAYS[at.getDay()] : MONTHS[at.getMonth()] + ' ' + at.getDate();
  }

  function alarm(ms, now) {
    if (!ms || ms <= 0) return null;
    const c = clock(new Date(ms));
    return { time: c.time, ampm: c.ampm, day: dayLabel(ms, now) };
  }

  // The next calendar event as a box: { val, unit, ft }. All-day events are stored at UTC midnight.
  function eventBox(ev, now) {
    if (!ev || !ev.begin) return null;
    const title = String(ev.title || '(No title)');
    if (ev.allDay) {
      const u = new Date(ev.begin);
      const local = new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()).getTime();
      const day = dayLabel(Math.max(local, now), now);
      return { val: 'All day', unit: '', ft: (day === 'Today' ? '' : day + ' · ') + title };
    }
    if (ev.begin <= now) return { val: 'Now', unit: '', ft: title };
    const c = clock(new Date(ev.begin));
    const day = dayLabel(ev.begin, now);
    return { val: c.time, unit: c.ampm, ft: (day === 'Today' ? '' : day + ' · ') + title };
  }

  // Weather codes from Open-Meteo (WMO) in a word or two.
  function weatherText(code) {
    const c = Number(code);
    if (c === 0) return 'Clear';
    if (c === 1) return 'Mostly clear';
    if (c === 2) return 'Partly cloudy';
    if (c === 3) return 'Cloudy';
    if (c === 45 || c === 48) return 'Fog';
    if (c >= 51 && c <= 57) return 'Drizzle';
    if (c >= 61 && c <= 67) return 'Rain';
    if (c >= 71 && c <= 77) return 'Snow';
    if (c >= 80 && c <= 82) return 'Showers';
    if (c === 85 || c === 86) return 'Snow showers';
    if (c >= 95) return 'Storms';
    return '';
  }

  // Bytes as a number and a unit: { v: '1.2', u: 'GB' }.
  function fmtBytes(n) {
    const b = Math.max(0, Number(n) || 0);
    const mb = b / 1048576;
    if (mb < 1) return { v: String(Math.round(b / 1024)), u: 'KB' };
    if (mb < 1024) return { v: mb < 10 ? mb.toFixed(1) : String(Math.round(mb)), u: 'MB' };
    const gb = mb / 1024;
    return { v: gb < 10 ? gb.toFixed(1) : String(Math.round(gb)), u: 'GB' };
  }

  function fmtCount(n) {
    return String(Math.max(0, Math.round(Number(n) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function cycle(list, cur) {
    const i = list.indexOf(cur);
    return list[(i + 1) % list.length];
  }

  // The next kind of box for slot i, skipping kinds the other boxes already show.
  function nextBox(boxes, i) {
    const others = boxes.filter((b, j) => j !== i);
    let k = boxes[i];
    for (let n = 0; n < BOXES.length; n++) {
      k = cycle(BOXES, k);
      if (others.indexOf(k) < 0) return k;
    }
    return boxes[i];
  }

  // Adds a kind to a box's stack (up to 4) or takes it out (a box always keeps one).
  function toggleStack(stack, kind) {
    const i = stack.indexOf(kind);
    if (i >= 0) return stack.length > 1 ? stack.filter((k) => k !== kind) : stack.slice();
    return stack.length < 4 ? stack.concat([kind]) : stack.slice();
  }

  function move(list, i, d) {
    const j = i + d;
    if (i < 0 || i >= list.length || j < 0 || j >= list.length) return list;
    const next = list.slice();
    const t = next[i]; next[i] = next[j]; next[j] = t;
    return next;
  }

  function initials(label) {
    return label.split(/[\s\-_.]+/).filter(Boolean).map((w) => w.charAt(0)).join('');
  }

  // Apps whose names match what was typed, best matches first.
  function search(apps, q, max) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return [];
    const hits = [];
    apps.forEach((a) => {
      const l = a.l.toLowerCase();
      let s = -1;
      if (l === q) s = 0;
      else if (l.indexOf(q) === 0) s = 1;
      else if (l.split(/[\s\-_.]+/).some((w) => w.indexOf(q) === 0)) s = 2;
      else if (l.indexOf(q) >= 0) s = 3;
      else if (q.length > 1 && initials(l).indexOf(q) === 0) s = 4;
      if (s >= 0) hits.push({ a: a, s: s });
    });
    hits.sort((x, y) => x.s - y.s || x.a.l.localeCompare(y.a.l, undefined, { sensitivity: 'base' }));
    return hits.slice(0, max || 8).map((h) => h.a);
  }

  function sumCounts(map, skip) {
    let total = 0;
    let apps = 0;
    Object.keys(map || {}).forEach((p) => {
      if (p === skip) return;
      const n = Math.max(0, Number(map[p]) | 0);
      if (n > 0) { total += n; apps += 1; }
    });
    return { total: total, apps: apps };
  }

  function sumMins(map, skip) {
    let total = 0;
    Object.keys(map || {}).forEach((p) => {
      if (p !== skip) total += Math.max(0, Number(map[p]) || 0);
    });
    return total;
  }

  // Today against the same time of day on the last 7 days: { label: '▲ 12%', dir: 'up' | 'down' | 'flat' }.
  function trend(today, past) {
    const vals = (past || []).map(Number).filter((v) => isFinite(v) && v >= 0);
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    const t = Math.max(0, Number(today) || 0);
    if (avg < 1) return t < 1 ? { label: '–', dir: 'flat' } : { label: '▲ new', dir: 'up' };
    const pct = Math.round(((t - avg) / avg) * 100);
    if (pct === 0) return { label: '0%', dir: 'flat' };
    return { label: (pct > 0 ? '▲ ' : '▼ ') + Math.min(Math.abs(pct), 999) + '%', dir: pct > 0 ? 'up' : 'down' };
  }

  // Points for a small line chart, oldest to newest, in a w by h box.
  function spark(vals, w, h) {
    const v = (vals || []).map((x) => Math.max(0, Number(x) || 0));
    if (v.length < 2) return '';
    const max = Math.max.apply(null, v.concat([1]));
    const pad = 2;
    return v.map((x, i) => {
      const px = Math.round((i * w) / (v.length - 1) * 10) / 10;
      const py = Math.round((h - pad - (x / max) * (h - pad * 2)) * 10) / 10;
      return px + ',' + py;
    }).join(' ');
  }

  // Adds up several apps' 7-day lists, day by day.
  function sumSeries(map, skip, field) {
    const out = [0, 0, 0, 0, 0, 0, 0];
    Object.keys(map || {}).forEach((p) => {
      if (p === skip || !map[p] || !Array.isArray(map[p][field])) return;
      map[p][field].forEach((x, i) => { if (i < 7) out[i] += Math.max(0, Number(x) || 0); });
    });
    return out;
  }

  // How long ago, short: now, 5m, 2h, 3d.
  function ago(ms, now) {
    const m = Math.floor(Math.max(0, now - ms) / 60000);
    if (m < 1) return 'now';
    if (m < 60) return m + 'm';
    if (m < 1440) return Math.floor(m / 60) + 'h';
    return Math.floor(m / 1440) + 'd';
  }

  function backupLabel(last, now) {
    if (!last) return 'No backup yet';
    if (now - last < 120000) return 'Backed up just now';
    const d = new Date(last);
    const c = clock(d);
    const d0 = new Date(last); d0.setHours(0, 0, 0, 0);
    const n0 = new Date(now); n0.setHours(0, 0, 0, 0);
    const days = Math.round((n0.getTime() - d0.getTime()) / 86400000);
    if (days <= 0) return 'Backed up today at ' + c.time + ' ' + c.ampm;
    if (days === 1) return 'Backed up yesterday at ' + c.time + ' ' + c.ampm;
    return 'Backed up ' + MONTHS[d.getMonth()] + ' ' + d.getDate();
  }

  // Which A–Z section an app name goes in.
  function sectionOf(label) {
    const ch = String(label || '').trim().charAt(0).toUpperCase();
    return ch >= 'A' && ch <= 'Z' ? ch : '#';
  }

  // ---- app groups for All apps -------------------------------------------------------
  const CATS = ['mine', 'social', 'media', 'games', 'work', 'news', 'travel', 'money', 'tools', 'other'];
  const CAT_NAME = {
    mine: 'Apps you made', social: 'Calls, messages & social', media: 'Music, video & photos', games: 'Games', work: 'Work & productivity',
    news: 'News, weather & reading', travel: 'Maps, travel & cars', money: 'Shopping, food & money', tools: 'Tools & system', other: 'Other'
  };
  const CAT_TAG = { mine: 'Mine', social: 'Social', media: 'Media', games: 'Games', work: 'Work', news: 'News', travel: 'Travel', money: 'Money', tools: 'Tools', other: 'Other' };
  // Android's own categories (ApplicationInfo.category), when the app sets one.
  const ANDROID_CAT = { 0: 'games', 1: 'media', 2: 'media', 3: 'media', 4: 'social', 5: 'news', 6: 'travel', 7: 'work', 8: 'tools' };
  // Otherwise a guess from the app's name, then its package name. Order matters: the first match wins.
  const CAT_WORDS = [
    ['tools', /\b(play store|galaxy store|app store|settings|my files|files by google|file manager|calculator|clock|authenticator|keyboard|launcher|smartthings|galaxy wearable|vpn)\b/],
    ['games', /\b(games?|roblox|minecraft|clash|candy crush|pubg|fortnite|steam|xbox|playstation|chess|solitaire|sudoku|puzzle|pokemon|pokémon|genshin|call of duty)\b/],
    ['travel', /\b(maps?|waze|uber|lyft|airbnb|booking|expedia|hopper|transit|gasbuddy|gas|fuel|parking|flights?|airlines?|hotels?|trip|travel|android auto|tesla|trucks?|trucker|trucking|navigation|gps|onstar|mychevy|fordpass|carplay)\b/],
    ['money', /\b(bank|banking|pay|paypal|venmo|zelle|cash app|wallet|chase|wells fargo|capital one|discover|amex|credit|finance|invest|investing|robinhood|coinbase|crypto|fidelity|schwab|budget|amazon|ebay|walmart|target|etsy|temu|shein|costco|shop|shopping|doordash|uber eats|grubhub|instacart|starbucks|mcdonald's|dominos|domino's|taco bell|wendy's|kroger|aldi|meijer|coupons?|rewards)\b/],
    ['media', /\b(spotify|music|youtube|netflix|hulu|disney\+?|prime video|twitch|plex|podcasts?|audible|pandora|soundcloud|gallery|photos?|camera|videos?|player|radio|tv|shazam|deezer|tidal|crunchyroll|peacock|paramount\+?|vlc|iheartradio|siriusxm|tubi|pluto|capcut)\b/],
    ['social', /\b(whatsapp|messenger|messages?|messaging|sms|telegram|signal|discord|slack|teams|snapchat|instagram|facebook|twitter|threads|reddit|tiktok|phone|dialer|contacts|mail|gmail|outlook|email|e-mail|zoom|meet|skype|linkedin|wechat|viber|groupme|bereal|pinterest|tumblr|mastodon|bluesky|nextdoor)\b/],
    ['news', /\b(news|reader|kindle|books?|medium|flipboard|feedly|bbc|cnn|nytimes|new york times|wsj|weather|magazines?|comics?|webtoon|wattpad|libby|scribd)\b/],
    ['work', /\b(docs|sheets|slides|drive|office|word|excel|powerpoint|onenote|notion|obsidian|evernote|keep|notes|calendar|to ?do|tasks|trello|asana|jira|github|dropbox|onedrive|box|scanner|pdf|adobe|acrobat|crm|zoho|salesforce|quickbooks|indeed|workday|adp|paycom|planner|invoices?|quotes?)\b/],
    ['tools', /\b(chrome|browser|firefox|internet|edge|opera|brave|duckduckgo|google|assistant|gemini|chatgpt|claude|copilot|translate|lens|health|fit|fitness|home|alexa|buds|watch|recorder|flashlight|security|cleaner|backup|bixby|find my|tips|members|samsung|system|device care)\b/]
  ];
  function autoCat(a) {
    if (String(a.p || '').indexOf('com.sirbigsad.') === 0) return 'mine';
    if (Object.prototype.hasOwnProperty.call(ANDROID_CAT, a.cat)) return ANDROID_CAT[a.cat];
    const l = String(a.l || '').toLowerCase();
    const p = String(a.p || '').toLowerCase().replace(/[._]/g, ' ');
    for (let i = 0; i < CAT_WORDS.length; i++) if (CAT_WORDS[i][1].test(l)) return CAT_WORDS[i][0];
    for (let i = 0; i < CAT_WORDS.length; i++) if (CAT_WORDS[i][1].test(p)) return CAT_WORDS[i][0];
    return a.sys ? 'tools' : 'other';
  }
  // The user's own pick wins over the automatic one.
  function catOf(a, cats) {
    const o = cats && cats[a.p];
    return CATS.indexOf(o) >= 0 ? o : autoCat(a);
  }
  function catCounts(apps, cats) {
    const n = {};
    apps.forEach((a) => { const c = catOf(a, cats); n[c] = (n[c] || 0) + 1; });
    return n;
  }

  // ---- smarter search: math, conversions, settings ---------------------------------------
  function fmtNum(n) {
    if (!isFinite(n)) return '';
    if (n !== 0 && (Math.abs(n) >= 1e15 || Math.abs(n) < 1e-6)) return n.toExponential(6).replace(/\.?0+e/, 'e');
    return Number(n.toPrecision(12)).toLocaleString('en-US', { maximumFractionDigits: 10 });
  }
  const plainNum = (n) => String(Number(n.toPrecision(12)));

  // A small calculator: + - * / ^ % ( ) and sqrt. "50 + 10%" is 55, "15% of 80" is 12.
  function calc(q) {
    let s = String(q || '').trim().toLowerCase();
    if (!s || s.length > 120) return null;
    s = s.replace(/[×✕]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/\*\*/g, '^')
      .replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/=+\s*$/, '').replace(/sqrt|√/g, '√').trim();
    let m = s.match(/^(-?\d*\.?\d+)\s*(?:%|percent)\s+of\s+(-?\d*\.?\d+)$/);
    if (m) {
      const v = parseFloat(m[1]) / 100 * parseFloat(m[2]);
      return isFinite(v) ? { expr: m[1] + '% of ' + m[2], value: v, text: fmtNum(v), copy: plainNum(v) } : null;
    }
    s = s.replace(/([\d).])\s*x\s*(?=[\d(.√])/g, '$1*');
    if (!/^[\d\s.+\-*/^%()√]+$/.test(s) || !/\d/.test(s)) return null;
    if (!/[\d).%]\s*[+\-*/^]\s*[\d(.√+-]|√|\)\s*\(|\d\s*\(/.test(s)) return null;
    if (/^\d+(-\d+)+$/.test(s)) return null; // looks like a phone number or a code, not a sum
    const t = s.match(/\d*\.?\d+|[+\-*/^%()√]/g) || [];
    if (t.join('') !== s.replace(/\s+/g, '')) return null;
    let i = 0;
    const peek = () => t[i];
    const num = (x) => (x.p ? x.v / 100 : x.v);
    function expr() {
      let a = term();
      while (peek() === '+' || peek() === '-') {
        const op = t[i++];
        const b = term();
        const bv = b.p ? num(a) * b.v / 100 : b.v;
        a = { v: op === '+' ? num(a) + bv : num(a) - bv };
      }
      return a;
    }
    function term() {
      let a = unary();
      for (;;) {
        const op = peek();
        if (op === '*' || op === '/') {
          i++;
          const b = unary();
          a = { v: op === '*' ? num(a) * num(b) : num(a) / num(b) };
        } else if (op === '(' || op === '√' || (op && /\d/.test(op) && t[i - 1] === ')')) {
          const b = unary();
          a = { v: num(a) * num(b) };
        } else return a;
      }
    }
    function unary() {
      if (peek() === '-') { i++; const x = unary(); return { v: -x.v, p: x.p }; }
      if (peek() === '+') { i++; return unary(); }
      return power();
    }
    function power() {
      const a = postfix();
      if (peek() === '^') { i++; const b = unary(); return { v: Math.pow(num(a), num(b)) }; }
      return a;
    }
    function postfix() {
      const a = primary();
      if (peek() === '%') { i++; return { v: num(a), p: true }; }
      return a;
    }
    function primary() {
      const x = t[i++];
      if (x === '(') {
        const v = expr();
        if (t[i++] !== ')') throw new Error('paren');
        return { v: num(v) };
      }
      if (x === '√') { const v = unary(); return { v: Math.sqrt(num(v)) }; }
      if (x !== undefined && /^\d*\.?\d+$/.test(x)) return { v: parseFloat(x) };
      throw new Error('bad');
    }
    try {
      const r = expr();
      if (i !== t.length) return null;
      const v = num(r);
      if (!isFinite(v)) return null;
      return { expr: s.replace(/\*/g, '×').replace(/\//g, '÷').replace(/\s*([+\-×÷^])\s*/g, ' $1 ').replace(/\s+/g, ' ').trim(), value: v, text: fmtNum(v), copy: plainNum(v) };
    } catch (e) {
      return null;
    }
  }

  // Unit conversions: "5 mi to km", "70f", "2 cups in ml", "5'10".
  const UNITS = {
    mm: ['len', 0.001, 'mm'], cm: ['len', 0.01, 'cm'], m: ['len', 1, 'm'], km: ['len', 1000, 'km'],
    in: ['len', 0.0254, 'in'], ft: ['len', 0.3048, 'ft'], yd: ['len', 0.9144, 'yd'], mi: ['len', 1609.344, 'mi'],
    mg: ['mass', 1e-6, 'mg'], g: ['mass', 0.001, 'g'], kg: ['mass', 1, 'kg'], oz: ['mass', 0.028349523125, 'oz'],
    lb: ['mass', 0.45359237, 'lb'], st: ['mass', 6.35029318, 'st'], ton: ['mass', 907.18474, 'tons'], tonne: ['mass', 1000, 'tonnes'],
    ml: ['vol', 0.001, 'mL'], l: ['vol', 1, 'L'], tsp: ['vol', 0.00492892159375, 'tsp'], tbsp: ['vol', 0.01478676478125, 'tbsp'],
    floz: ['vol', 0.0295735295625, 'fl oz'], cup: ['vol', 0.2365882365, 'cups'], pt: ['vol', 0.473176473, 'pints'],
    qt: ['vol', 0.946352946, 'quarts'], gal: ['vol', 3.785411784, 'gal'],
    mph: ['speed', 0.44704, 'mph'], kph: ['speed', 1 / 3.6, 'km/h'], mps: ['speed', 1, 'm/s'], kn: ['speed', 0.514444, 'knots'],
    kb: ['data', 1e3, 'KB'], mb: ['data', 1e6, 'MB'], gb: ['data', 1e9, 'GB'], tb: ['data', 1e12, 'TB'],
    sec: ['time', 1, 'sec'], min: ['time', 60, 'min'], hr: ['time', 3600, 'hr'], day: ['time', 86400, 'days'], wk: ['time', 604800, 'weeks'],
    c: ['temp', 0, '°C'], f: ['temp', 0, '°F'], k: ['temp', 0, 'K']
  };
  const UNIT_ALIAS = {};
  [
    ['mm', 'millimeter', 'millimeters', 'millimetre', 'millimetres'], ['cm', 'centimeter', 'centimeters', 'centimetre', 'centimetres'],
    ['m', 'meter', 'meters', 'metre', 'metres'], ['km', 'kms', 'kilometer', 'kilometers', 'kilometre', 'kilometres', 'klicks'],
    ['in', 'inch', 'inches', '"'], ['ft', 'foot', 'feet', "'"], ['yd', 'yds', 'yard', 'yards'], ['mi', 'mile', 'miles'],
    ['mg', 'milligram', 'milligrams'], ['g', 'gram', 'grams', 'gm', 'gms'], ['kg', 'kgs', 'kilo', 'kilos', 'kilogram', 'kilograms'],
    ['oz', 'ounce', 'ounces'], ['lb', 'lbs', 'pound', 'pounds'], ['st', 'stone', 'stones'], ['ton', 'tons', 'short ton', 'short tons'],
    ['tonne', 'tonnes', 'metric ton', 'metric tons'],
    ['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres'], ['l', 'liter', 'liters', 'litre', 'litres', 'ltr'],
    ['tsp', 'teaspoon', 'teaspoons'], ['tbsp', 'tbs', 'tablespoon', 'tablespoons'], ['floz', 'fl oz', 'fl. oz', 'fluid ounce', 'fluid ounces'],
    ['cup', 'cups'], ['pt', 'pint', 'pints'], ['qt', 'quart', 'quarts'], ['gal', 'gals', 'gallon', 'gallons'],
    ['mph', 'mi/h', 'miles per hour'], ['kph', 'kmh', 'km/h', 'kmph', 'kilometers per hour'], ['mps', 'm/s', 'meters per second'],
    ['kn', 'knot', 'knots', 'kt', 'kts'],
    ['kb', 'kilobyte', 'kilobytes'], ['mb', 'megabyte', 'megabytes', 'megs'], ['gb', 'gig', 'gigs', 'gigabyte', 'gigabytes'], ['tb', 'terabyte', 'terabytes'],
    ['sec', 's', 'secs', 'second', 'seconds'], ['min', 'mins', 'minute', 'minutes'], ['hr', 'h', 'hrs', 'hour', 'hours'],
    ['day', 'days', 'd'], ['wk', 'wks', 'week', 'weeks'],
    ['c', '°c', '° c', 'celsius', 'degc', 'deg c', 'degrees c', 'degrees celsius', 'centigrade'],
    ['f', '°f', '° f', 'fahrenheit', 'degf', 'deg f', 'degrees f', 'degrees fahrenheit'], ['k', 'kelvin']
  ].forEach((list) => list.forEach((w) => { UNIT_ALIAS[w] = list[0]; }));
  // With no "to", show the everyday other unit (US first).
  const BARE_TO = {
    mi: 'km', km: 'mi', m: 'ft', ft: 'm', in: 'cm', cm: 'in', mm: 'in', yd: 'm', kg: 'lb', lb: 'kg', g: 'oz', oz: 'g',
    tonne: 'ton', ton: 'tonne', l: 'gal', gal: 'l', ml: 'floz', floz: 'ml', cup: 'ml', tsp: 'ml', tbsp: 'ml', pt: 'ml', qt: 'l',
    mph: 'kph', kph: 'mph', kn: 'mph', c: 'f', f: 'c', min: 'hr', hr: 'min', day: 'hr', wk: 'day', mb: 'gb', gb: 'mb', tb: 'gb'
  };
  function toC(v, u) { return u === 'c' ? v : u === 'f' ? (v - 32) * 5 / 9 : v - 273.15; }
  function fromC(v, u) { return u === 'c' ? v : u === 'f' ? v * 9 / 5 + 32 : v + 273.15; }
  function fmtConv(x, temp) {
    const a = Math.abs(x);
    const r = temp || a >= 1000 ? Math.round(x * 10) / 10 : a >= 1 ? Number(x.toPrecision(4)) : Number(x.toPrecision(3));
    return fmtNum(r);
  }
  const withUnit = (n, u) => {
    let name = UNITS[u][2];
    if (n === '1' && /s$/.test(name) && name.indexOf('/') < 0) name = name.slice(0, -1);
    return n + (UNITS[u][0] === 'temp' && u !== 'k' ? '' : ' ') + name;
  };
  function convert(q) {
    const s = String(q || '').trim().toLowerCase().replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/\s+/g, ' ');
    if (!s || s.length > 60) return null;
    let m = s.match(/^(\d+(?:\.\d+)?)\s*(?:'|ft|feet|foot)\s*(\d+(?:\.\d+)?)\s*(?:"|in|inch|inches)?$/);
    if (m) {
      const inches = parseFloat(m[1]) * 12 + parseFloat(m[2]);
      const cm = inches * 2.54;
      return { from: m[1] + ' ft ' + m[2] + ' in', to: fmtConv(cm) + ' cm', copy: plainNum(Math.round(cm * 10) / 10), also: fmtConv(cm / 100) + ' m' };
    }
    m = s.match(/^(-?\d*\.?\d+)\s*([a-z°"'/. ]+?)(?:\s+(?:to|in|into|as|=|->|→)\s+([a-z°"'/. ]+))?$/);
    if (!m) return null;
    const v = parseFloat(m[1]);
    const from = UNIT_ALIAS[m[2].trim()];
    if (!from || !isFinite(v)) return null;
    let to = m[3] ? UNIT_ALIAS[m[3].trim()] : BARE_TO[from];
    if (!m[3] && /^[a-z]$/.test(m[2].trim()) && 'cfmgl'.indexOf(m[2].trim()) < 0) to = null;
    if (!to || to === from || UNITS[to][0] !== UNITS[from][0]) return null;
    const temp = UNITS[from][0] === 'temp';
    const out = temp ? fromC(toC(v, from), to) : v * UNITS[from][1] / UNITS[to][1];
    const shown = fmtConv(out, temp);
    return { from: withUnit(fmtNum(v), from), to: withUnit(shown, to), copy: shown.replace(/,/g, '') };
  }

  // Android settings pages you can jump to from search.
  const SETTINGS = [
    { k: 'wifi', n: 'Wi-Fi', w: ['wifi', 'wi-fi', 'wireless', 'internet', 'network'] },
    { k: 'bluetooth', n: 'Bluetooth', w: ['bluetooth', 'pair', 'headphones', 'earbuds', 'speaker'] },
    { k: 'mobile', n: 'Mobile network', w: ['mobile network', 'mobile data', 'cellular', 'data', 'sim', 'apn', 'roaming', 'carrier', '5g', 'lte'] },
    { k: 'hotspot', n: 'Hotspot and tethering', w: ['hotspot', 'tethering', 'tether'] },
    { k: 'airplane', n: 'Airplane mode', w: ['airplane mode', 'flight mode', 'aeroplane'] },
    { k: 'datausage', n: 'Data usage', w: ['data usage', 'data saver', 'data limit', 'data warning'] },
    { k: 'display', n: 'Display', w: ['display', 'screen', 'brightness', 'dark mode', 'night mode', 'eye comfort', 'blue light', 'font size', 'screen timeout', 'refresh rate'] },
    { k: 'wallpaper', n: 'Wallpaper', w: ['wallpaper', 'background'] },
    { k: 'sound', n: 'Sounds and vibration', w: ['sound', 'sounds', 'volume', 'ringtone', 'vibration', 'vibrate', 'silent', 'mute'] },
    { k: 'dnd', n: 'Do not disturb', w: ['do not disturb', 'dnd', 'quiet hours', 'focus mode'] },
    { k: 'notifications', n: 'Notifications', w: ['notifications', 'notification', 'alerts'] },
    { k: 'apps', n: 'Apps', w: ['apps', 'applications', 'app info', 'permissions', 'uninstall', 'force stop'] },
    { k: 'defaults', n: 'Default apps', w: ['default apps', 'default browser', 'default', 'home app', 'launcher'] },
    { k: 'battery', n: 'Battery', w: ['battery', 'power saving', 'power saver', 'charging'] },
    { k: 'storage', n: 'Storage', w: ['storage', 'space', 'free up'] },
    { k: 'location', n: 'Location', w: ['location', 'gps'] },
    { k: 'security', n: 'Security and lock screen', w: ['security', 'lock screen', 'password', 'pin', 'fingerprint', 'face unlock', 'biometrics'] },
    { k: 'privacy', n: 'Privacy', w: ['privacy', 'permission manager'] },
    { k: 'accounts', n: 'Accounts and sync', w: ['accounts', 'account', 'sync', 'google account'] },
    { k: 'accessibility', n: 'Accessibility', w: ['accessibility', 'talkback', 'magnification'] },
    { k: 'wellbeing', n: 'Digital wellbeing and screen time', w: ['screen time', 'digital wellbeing', 'wellbeing', 'app timer', 'bedtime'] },
    { k: 'keyboard', n: 'Keyboard and input', w: ['keyboard', 'input', 'autocorrect', 'spell check'] },
    { k: 'language', n: 'Language', w: ['language', 'languages', 'locale'] },
    { k: 'date', n: 'Date and time', w: ['date', 'time', 'time zone', 'timezone'] },
    { k: 'update', n: 'Software update', w: ['update', 'software update', 'system update'] },
    { k: 'about', n: 'About phone', w: ['about phone', 'phone info', 'model number', 'android version', 'imei'] },
    { k: 'developer', n: 'Developer options', w: ['developer options', 'developer', 'usb debugging'] },
    { k: 'nfc', n: 'NFC and payments', w: ['nfc', 'tap to pay', 'contactless'] },
    { k: 'cast', n: 'Cast and screen mirroring', w: ['cast', 'screen mirroring', 'smart view', 'mirror'] },
    { k: 'vpn', n: 'VPN', w: ['vpn'] },
    { k: 'all', n: 'All Android settings', w: ['settings', 'setting', 'phone settings'] },
    { k: 'ticker', n: 'Ticker settings', w: ['ticker', 'launcher settings', 'home screen', 'backup', 'restore', 'accent', 'color', 'colour', 'haptics', 'double tap'] }
  ];
  function settingsSearch(q, max) {
    q = String(q || '').trim().toLowerCase();
    if (q.length < 2) return [];
    const hits = [];
    SETTINGS.forEach((st, order) => {
      let best = 9;
      st.w.concat([st.n.toLowerCase()]).forEach((w) => {
        let sc = 9;
        if (w === q) sc = 0;
        else if (w.indexOf(q) === 0) sc = 1;
        else if (w.split(/[\s-]+/).some((p) => p.indexOf(q) === 0)) sc = 2;
        else if (w.length >= 3 && new RegExp('(^|\\s)' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\s|$)').test(q)) sc = 3;
        if (sc < best) best = sc;
      });
      if (best < 9) hits.push({ st: st, s: best, o: order });
    });
    hits.sort((a, b) => a.s - b.s || a.o - b.o);
    return hits.slice(0, max || 3).map((h) => h.st);
  }

  const Core = {
    SELF, GROUPS, GROUP_NAME, GROUP_TAG, BOXES, ACCENTS, ACCENT_NAME, DOCK_KINDS, LETTERS,
    defaults, load, key, isApp, isFolder, uniqueApps, sortApps, guessGroup, seed, prune,
    dayLabel, eventBox, weatherText, fmtBytes, fmtCount,
    fmtMins, clock, alarm, cycle, nextBox, toggleStack, move, search, sumCounts, sumMins,
    trend, spark, sumSeries, ago, backupLabel, sectionOf,
    CATS, CAT_NAME, CAT_TAG, autoCat, catOf, catCounts, calc, convert, settingsSearch, fmtNum
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else root.Core = Core;
})(typeof window !== 'undefined' ? window : globalThis);
