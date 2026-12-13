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
      backup: { auto: true, last: 0 }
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

  const Core = {
    SELF, GROUPS, GROUP_NAME, GROUP_TAG, BOXES, ACCENTS, ACCENT_NAME, DOCK_KINDS, LETTERS,
    defaults, load, key, isApp, isFolder, uniqueApps, sortApps, guessGroup, seed, prune,
    dayLabel, eventBox, weatherText, fmtBytes, fmtCount,
    fmtMins, clock, alarm, cycle, nextBox, toggleStack, move, search, sumCounts, sumMins,
    trend, spark, sumSeries, ago, backupLabel, sectionOf
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else root.Core = Core;
})(typeof window !== 'undefined' ? window : globalThis);
