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
      cats: {},
      edge: ['pinned', 'now', 'mine', 'social'],
      nowEdge: true,
      group: 'pinned',
      theme: { auto: true, pattern: true, month: 0 },
      icons: 'pro',
      lock: { on: false, clock: 'big', notif: 'all', replies: true, music: true, priv: [] },
      names: {},
      glyph: {},
      hidden: [],
      pause: { apps: [], secs: 5 },
      living: { holidays: true, weather: true, evening: true, bday: '' },
      depth: true,
      draw: [],
      dust: true,
      moons: true,
      clip: true,
      pet: { on: true, name: 'Pip', goal: 180, xp: 0, streak: 0 },
      pulse: true,
      memory: true,
      shots: true,
      surge: true,
      wrapped: true,
      words: [{ w: 'party', do: 'confetti', apps: [] }, { w: 'bye', do: 'lock', apps: [] }],
      tips: true,
      replies: ['On my way', 'Yes', 'Call you'],
      recent: []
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
    if (Array.isArray(d.edge)) {
      let picks = d.edge.filter((g, i, arr) => (CATS.indexOf(g) >= 0 || g === 'now') && arr.indexOf(g) === i);
      // Build 15 added "For now": it goes on the edge once, right after Pinned. After that it is your call.
      if (d.nowEdge !== true && picks.indexOf('now') < 0) picks = ['now'].concat(picks);
      s.edge = ['pinned'].concat(picks).slice(0, 4);
    }
    if (d.group === 'pinned' || d.group === 'now' || CATS.indexOf(d.group) >= 0) s.group = d.group;
    if (d.theme && typeof d.theme === 'object') {
      if (d.theme.auto === false) s.theme.auto = false;
      if (d.theme.pattern === false) s.theme.pattern = false;
      const mo = Number(d.theme.month) | 0;
      if (mo >= 1 && mo <= 12) s.theme.month = mo;
    }
    if (d.icons === 'original') s.icons = 'original';
    const isPkg = (p) => typeof p === 'string' && /^[A-Za-z0-9_.]{1,150}$/.test(p);
    const pkgList = (v, max) => (Array.isArray(v) ? v.filter((p, i, a) => isPkg(p) && a.indexOf(p) === i).slice(0, max) : []);
    if (d.names && typeof d.names === 'object') {
      Object.keys(d.names).slice(0, 300).forEach((p) => {
        const n = typeof d.names[p] === 'string' ? d.names[p].replace(/\s+/g, ' ').trim().slice(0, 40) : '';
        if (isPkg(p) && n) s.names[p] = n;
      });
    }
    if (d.glyph && typeof d.glyph === 'object') {
      Object.keys(d.glyph).slice(0, 300).forEach((p) => {
        if (isPkg(p) && typeof d.glyph[p] === 'string' && /^[a-z0-9]{1,24}$/.test(d.glyph[p])) s.glyph[p] = d.glyph[p];
      });
    }
    s.hidden = pkgList(d.hidden, 300);
    if (d.living && typeof d.living === 'object') {
      ['holidays', 'weather', 'evening'].forEach((k) => { if (d.living[k] === false) s.living[k] = false; });
      const b = String(d.living.bday || '');
      const m = b.match(/^(\d{2})-(\d{2})$/);
      if (m && Number(m[1]) >= 1 && Number(m[1]) <= 12 && Number(m[2]) >= 1 && Number(m[2]) <= 31) s.living.bday = b;
    }
    if (d.depth === false) s.depth = false;
    ['dust', 'moons', 'clip', 'pulse', 'memory', 'shots', 'surge', 'wrapped'].forEach((k) => { if (d[k] === false) s[k] = false; });
    if (Array.isArray(d.words)) {
      const seenW = {};
      s.words = [];
      d.words.forEach((x) => {
        const w = cleanWord(x && x.w);
        if (!w || seenW[w] || WORD_DO.indexOf(x.do) < 0 || s.words.length >= 30) return;
        const apps = Array.isArray(x.apps) ? uniqueApps(x.apps.filter(isApp).map((a) => ({ p: a.p, c: a.c }))).slice(0, 4) : [];
        if (x.do === 'apps' && !apps.length) return;
        seenW[w] = true;
        s.words.push({ w: w, do: x.do, apps: x.do === 'apps' ? apps : [] });
      });
    }
    if (d.pet && typeof d.pet === 'object') {
      const P = d.pet;
      if (P.on === false) s.pet.on = false;
      const nm = typeof P.name === 'string' ? P.name.replace(/\s+/g, ' ').trim().slice(0, 16) : '';
      if (nm) s.pet.name = nm;
      if (PET_GOALS.indexOf(P.goal) >= 0) s.pet.goal = P.goal;
      s.pet.xp = Math.max(0, Math.min(9999, Number(P.xp) | 0));
      s.pet.streak = Math.max(0, Math.min(9999, Number(P.streak) | 0));
    }
    if (Array.isArray(d.draw)) {
      const seen = {};
      d.draw.forEach((x) => {
        if (!x || !isPkg(x.p) || seen[x.p] || !Array.isArray(x.pts) || x.pts.length !== INK_N || s.draw.length >= 40) return;
        const ok = x.pts.every((q) => Array.isArray(q) && q.length === 2 && q.every((v) => typeof v === 'number' && isFinite(v) && Math.abs(v) <= 100));
        if (!ok) return;
        seen[x.p] = true;
        s.draw.push({ p: x.p, pts: x.pts.map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]) });
      });
    }
    if (d.pause && typeof d.pause === 'object') {
      s.pause = { apps: pkgList(d.pause.apps, 100), secs: [3, 5, 10].indexOf(d.pause.secs) >= 0 ? d.pause.secs : 5 };
    }
    if (d.lock && typeof d.lock === 'object') {
      const l = d.lock;
      s.lock = {
        on: l.on === true,
        clock: l.clock === 'stacked' ? 'stacked' : 'big',
        notif: ['all', 'names', 'off'].indexOf(l.notif) >= 0 ? l.notif : 'all',
        replies: l.replies !== false,
        music: l.music !== false,
        priv: Array.isArray(l.priv) ? l.priv.filter((p, i, a) => typeof p === 'string' && /^[A-Za-z0-9_.]{1,150}$/.test(p) && a.indexOf(p) === i).slice(0, 100) : []
      };
    }
    if (d.tips === false) s.tips = false;
    if (Array.isArray(d.replies)) {
      const r = d.replies.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 40)).slice(0, 5);
      if (r.length) s.replies = r;
    }
    if (Array.isArray(d.recent)) {
      s.recent = d.recent.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 60))
        .filter((x, i, arr) => arr.indexOf(x) === i).slice(0, 6);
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
    // Names, icons, hidden and paused apps go with the app when it is uninstalled.
    ['names', 'glyph'].forEach((k) => { if (state[k]) Object.keys(state[k]).forEach((p) => { if (!byPkg[p]) delete state[k][p]; }); });
    if (Array.isArray(state.hidden)) state.hidden = state.hidden.filter((p) => byPkg[p]);
    if (state.pause && Array.isArray(state.pause.apps)) state.pause.apps = state.pause.apps.filter((p) => byPkg[p]);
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

  // Edit distance with swaps counted as one, stopping early once it is past max.
  function near(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return false;
    const n = a.length;
    const m = b.length;
    let prev2 = null;
    let prev = [];
    for (let j = 0; j <= m; j++) prev[j] = j;
    for (let i = 1; i <= n; i++) {
      const cur = [i];
      let best = i;
      for (let j = 1; j <= m; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
        cur[j] = v;
        if (v < best) best = v;
      }
      if (best > max) return false;
      prev2 = prev;
      prev = cur;
    }
    return prev[m] <= max;
  }
  // A typo-tolerant match: the typed word is within one slip (two for long words) of the start of the name or one of its words.
  function fuzzy(label, q) {
    if (q.length < 4) return false;
    const max = q.length >= 7 ? 2 : 1;
    const words = [label].concat(label.split(/[\s\-_.]+/).filter(Boolean));
    return words.some((w) => near(q, w.slice(0, q.length), max) || near(q, w, max));
  }

  /*
   * Things to do, typed into search: "timer 10", "10 min timer", "alarm 6:30", "alarm 7pm",
   * "call mom", "text mom running late". Returns null when it isn't one of those.
   */
  function command(q, now) {
    const t = String(q || '').trim().replace(/\s+/g, ' ');
    const low = t.toLowerCase();
    const unit = (u) => (!u || /^m/.test(u) ? 60 : /^s/.test(u) ? 1 : 3600);
    let m = low.match(/^(?:set (?:a )?)?timer (?:for )?(\d+(?:\.\d+)?) ?(s|secs?|seconds?|m|mins?|minutes?|h|hrs?|hours?)?$/) ||
      low.match(/^(\d+(?:\.\d+)?) ?(s|secs?|seconds?|m|mins?|minutes?|h|hrs?|hours?) timer$/);
    if (m) {
      const secs = Math.round(parseFloat(m[1]) * unit(m[2]));
      if (secs < 1 || secs > 86400) return null;
      const h = Math.floor(secs / 3600);
      const mm = Math.floor(secs / 60) % 60;
      const ss = secs % 60;
      const parts = [];
      if (h) parts.push(h + (h === 1 ? ' hour' : ' hours'));
      if (mm) parts.push(mm + (mm === 1 ? ' minute' : ' minutes'));
      if (ss) parts.push(ss + (ss === 1 ? ' second' : ' seconds'));
      return { kind: 'timer', secs: secs, text: parts.join(' ') };
    }
    m = low.match(/^(?:set (?:an? )?)?alarm (?:for |at )?(\d{1,2})(?::(\d{2}))? ?(am|pm|a|p)?$/) ||
      low.match(/^wake me (?:up )?(?:at )?(\d{1,2})(?::(\d{2}))? ?(am|pm|a|p)?$/);
    if (m) {
      let h = Number(m[1]);
      const min = Number(m[2] || 0);
      if (h > 23 || min > 59) return null;
      if (m[3]) {
        if (h < 1 || h > 12) return null;
        const pm = m[3].charAt(0) === 'p';
        h = (h % 12) + (pm ? 12 : 0);
      } else if (h >= 1 && h <= 12 && now) {
        // No am/pm: the next time that comes round.
        const d = now instanceof Date ? now : new Date(now);
        const mins = d.getHours() * 60 + d.getMinutes();
        const am = (h % 12) * 60 + min;
        if (am <= mins && am + 720 > mins) h = (h % 12) + 12;
        else h = h % 12;
      }
      const ap = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return { kind: 'alarm', h: h, m: min, text: h12 + ':' + String(min).padStart(2, '0') + ' ' + ap };
    }
    m = t.match(/^call (.+)$/i);
    if (m) return { kind: 'call', rest: m[1] };
    m = t.match(/^(?:text|message|msg|sms) (.+)$/i);
    if (m) return { kind: 'text', rest: m[1] };
    return null;
  }

  function initials(label) {
    return label.split(/[\s\-_.]+/).filter(Boolean).map((w) => w.charAt(0)).join('');
  }

  // Apps whose names match what was typed, best matches first.
  function search(apps, q, max) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return [];
    const hits = [];
    const score = (l) => {
      if (l === q) return 0;
      if (l.indexOf(q) === 0) return 1;
      if (l.split(/[\s\-_.]+/).some((w) => w.indexOf(q) === 0)) return 2;
      if (l.indexOf(q) >= 0) return 3;
      if (q.length > 1 && initials(l).indexOf(q) === 0) return 4;
      if (fuzzy(l, q)) return 5;
      return -1;
    };
    apps.forEach((a) => {
      let s = score(a.l.toLowerCase());
      // An app you renamed is still found by its real name.
      if (s < 0 && a.o && a.o !== a.l) s = score(String(a.o).toLowerCase());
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

  // ---- Orbit: monthly colors ----------------------------------------------------------
  const THEMES = [{"key": "Jan", "month": "January", "name": "Frost", "bg": "#0B1118", "disc": "#141920", "ring": "#282E34", "dash": "#373C42", "chip": "#181E25", "chipb": "#30353B", "dock": "#20252C", "muted": "#8B98B0", "soft": "#B0BCD1", "acc": "#7CC4FF", "acctext": "#8CCBFF", "on": "#04121F", "glow": "rgba(124,196,255,.14)", "motif": "snow", "mcol": "#A9D8FF", "motif2": "snow", "mcol2": "#5E8DB8"}, {"key": "Feb", "month": "February", "name": "Valentine", "bg": "#140B10", "disc": "#1C1418", "ring": "#30282D", "dash": "#3E373B", "chip": "#21181D", "chipb": "#373034", "dock": "#282024", "muted": "#9A8DA2", "soft": "#BDB2C5", "acc": "#FF5C8A", "acctext": "#FF7098", "on": "#22030D", "glow": "rgba(255,92,138,.14)", "motif": "heart", "mcol": "#FF8FB0", "motif2": "heart", "mcol2": "#9E3557"}, {"key": "Mar", "month": "March", "name": "Clover", "bg": "#09130E", "disc": "#121B16", "ring": "#272F2B", "dash": "#353D39", "chip": "#17201B", "chipb": "#2E3632", "dock": "#1E2722", "muted": "#849BA1", "soft": "#AABEC5", "acc": "#3DDC84", "acctext": "#54E093", "on": "#03180B", "glow": "rgba(61,220,132,.14)", "motif": "clover", "mcol": "#6FE3A1", "motif2": "clover", "mcol2": "#2A8F58"}, {"key": "Apr", "month": "April", "name": "Showers", "bg": "#0D0F18", "disc": "#151720", "ring": "#2A2C34", "dash": "#393A42", "chip": "#1A1C25", "chipb": "#31333B", "dock": "#22232C", "muted": "#9193B0", "soft": "#B4B7D1", "acc": "#A795FF", "acctext": "#B2A2FF", "on": "#120B2E", "glow": "rgba(167,149,255,.14)", "motif": "drop", "mcol": "#B8AAFF", "motif2": "drop", "mcol2": "#5A6FD8"}, {"key": "May", "month": "May", "name": "Blossom", "bg": "#140E10", "disc": "#1C1618", "ring": "#302B2D", "dash": "#3E393B", "chip": "#211B1D", "chipb": "#373234", "dock": "#282224", "muted": "#9A94A0", "soft": "#BDB8C4", "acc": "#FF9E7D", "acctext": "#FFAA8D", "on": "#2A0C04", "glow": "rgba(255,158,125,.14)", "motif": "flower", "mcol": "#FFB49A", "motif2": "flower", "mcol2": "#E46FA0"}, {"key": "Jun", "month": "June", "name": "Sunshine", "bg": "#12100A", "disc": "#1A1813", "ring": "#2E2D27", "dash": "#3D3B36", "chip": "#1F1D17", "chipb": "#36342F", "dock": "#26241F", "muted": "#9A9A9A", "soft": "#BDBDBE", "acc": "#FFD23F", "acctext": "#FFD756", "on": "#221A00", "glow": "rgba(255,210,63,.14)", "motif": "sun", "mcol": "#FFE07A", "motif2": "sun", "mcol2": "#C99A1A"}, {"key": "Jul", "month": "July", "name": "Fireworks", "bg": "#0A0D18", "disc": "#131520", "ring": "#272A34", "dash": "#363942", "chip": "#171A25", "chipb": "#2F313B", "dock": "#1F222C", "muted": "#9A8B9E", "soft": "#BDB0C1", "acc": "#FF4D5E", "acctext": "#FF6271", "on": "#22030A", "glow": "rgba(255,77,94,.14)", "motif": "star", "mcol": "#FF7A86", "motif2": "star", "mcol2": "#5D8DFF"}, {"key": "Aug", "month": "August", "name": "Lake", "bg": "#08131A", "disc": "#111B22", "ring": "#262F35", "dash": "#343D43", "chip": "#162027", "chipb": "#2D363C", "dock": "#1D272D", "muted": "#829AAA", "soft": "#A8BDCB", "acc": "#2ED3C6", "acctext": "#47D8CD", "on": "#021B19", "glow": "rgba(46,211,198,.14)", "motif": "wave", "mcol": "#62E3D8", "motif2": "wave", "mcol2": "#2B8FB0"}, {"key": "Sep", "month": "September", "name": "Harvest", "bg": "#13100A", "disc": "#1B1813", "ring": "#2F2D27", "dash": "#3D3B36", "chip": "#201D17", "chipb": "#36342F", "dock": "#27241F", "muted": "#99969A", "soft": "#BCBABE", "acc": "#F2B33D", "acctext": "#F4BC54", "on": "#221500", "glow": "rgba(242,179,61,.14)", "motif": "leaf", "mcol": "#F5C566", "motif2": "leaf", "mcol2": "#A8742A"}, {"key": "Oct", "month": "October", "name": "Pumpkin", "bg": "#100B14", "disc": "#18141C", "ring": "#2D2830", "dash": "#3B373E", "chip": "#1D1821", "chipb": "#343037", "dock": "#242028", "muted": "#9A8F97", "soft": "#BDB4BA", "acc": "#FF7A1A", "acctext": "#FF8A35", "on": "#1A0E05", "glow": "rgba(255,122,26,.14)", "motif": "moon", "mcol": "#FFA14D", "motif2": "star", "mcol2": "#9B6BFF"}, {"key": "Nov", "month": "November", "name": "Ember", "bg": "#140D0A", "disc": "#1C1513", "ring": "#302A27", "dash": "#3E3936", "chip": "#211A17", "chipb": "#37312F", "dock": "#28221F", "muted": "#978E99", "soft": "#BAB3BD", "acc": "#E0683A", "acctext": "#E47A52", "on": "#200904", "glow": "rgba(224,104,58,.14)", "motif": "maple", "mcol": "#E98A5F", "motif2": "maple", "mcol2": "#A1452A"}, {"key": "Dec", "month": "December", "name": "Evergreen", "bg": "#08140F", "disc": "#111C17", "ring": "#26302C", "dash": "#343E3A", "chip": "#16211C", "chipb": "#2D3733", "dock": "#1D2823", "muted": "#998D9E", "soft": "#BDB1C1", "acc": "#FF5A5F", "acctext": "#FF6E72", "on": "#24050A", "glow": "rgba(255,90,95,.14)", "motif": "ornament", "mcol": "#FF7A7E", "motif2": "star", "mcol2": "#F5C451"}];
  const MOTIFS = {"snow": "<path d=\"M12 2v20 M3.3 7l17.4 10 M3.3 17l17.4-10 M9 3.5l3 2.5 3-2.5 M9 20.5l3-2.5 3 2.5 M3 10.5l3.5 1.5-1 3.5 M21 13.5l-3.5-1.5 1-3.5 M3 13.5l3.5-1.5-1-3.5 M21 10.5l-3.5 1.5 1 3.5\" fill=\"none\" stroke=\"{c}\" stroke-width=\"1.4\" stroke-linecap=\"round\"></path>", "heart": "<path d=\"M12 21s-7.5-4.6-9.6-9.3A5.4 5.4 0 0 1 12 6.3a5.4 5.4 0 0 1 9.6 5.4C19.5 16.4 12 21 12 21z\" fill=\"{c}\"></path>", "clover": "<circle cx=\"12\" cy=\"7.2\" r=\"4.2\" fill=\"{c}\"></circle><circle cx=\"7.4\" cy=\"13.4\" r=\"4.2\" fill=\"{c}\"></circle><circle cx=\"16.6\" cy=\"13.4\" r=\"4.2\" fill=\"{c}\"></circle><path d=\"M12 13q1 5 4 9\" fill=\"none\" stroke=\"{c}\" stroke-width=\"1.6\" stroke-linecap=\"round\"></path>", "drop": "<path d=\"M12 2.5c3.8 5.2 6.5 8.6 6.5 11.8a6.5 6.5 0 0 1-13 0c0-3.2 2.7-6.6 6.5-11.8z\" fill=\"{c}\"></path>", "flower": "<circle cx=\"12\" cy=\"6.5\" r=\"3.6\" fill=\"{c}\"></circle><circle cx=\"17.2\" cy=\"10.3\" r=\"3.6\" fill=\"{c}\"></circle><circle cx=\"15.2\" cy=\"16.5\" r=\"3.6\" fill=\"{c}\"></circle><circle cx=\"8.8\" cy=\"16.5\" r=\"3.6\" fill=\"{c}\"></circle><circle cx=\"6.8\" cy=\"10.3\" r=\"3.6\" fill=\"{c}\"></circle><circle cx=\"12\" cy=\"12\" r=\"2.6\" fill=\"#00000055\"></circle>", "sun": "<circle cx=\"12\" cy=\"12\" r=\"4.6\" fill=\"{c}\"></circle><path d=\"M12 1.5v3 M12 19.5v3 M1.5 12h3 M19.5 12h3 M4.6 4.6l2.1 2.1 M17.3 17.3l2.1 2.1 M4.6 19.4l2.1-2.1 M17.3 6.7l2.1-2.1\" fill=\"none\" stroke=\"{c}\" stroke-width=\"1.8\" stroke-linecap=\"round\"></path>", "star": "<path d=\"M12 2.5l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.8 6.2 20l1.4-6.4-4.9-4.4 6.5-.7z\" fill=\"{c}\"></path>", "wave": "<path d=\"M1 9c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 5-2.5 7.5 0 M1 15.5c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 5-2.5 7.5 0\" fill=\"none\" stroke=\"{c}\" stroke-width=\"1.8\" stroke-linecap=\"round\"></path>", "leaf": "<path d=\"M4.5 19.5C4.5 10 10.5 3.5 20.5 3.5c0 10-6.5 16-16 16z\" fill=\"{c}\"></path><path d=\"M4.5 19.5L14 10\" fill=\"none\" stroke=\"#00000066\" stroke-width=\"1.3\" stroke-linecap=\"round\"></path>", "moon": "<path d=\"M15.5 3a9 9 0 1 0 6 15.4A7.3 7.3 0 0 1 15.5 3z\" fill=\"{c}\"></path>", "maple": "<path d=\"M12 2l2 4.5 3-1.5-.5 4 4.5-.5-2.5 3.5 3 2-4.5 1 .5 3.5-4-2.2V22h-1.5v-5.7l-4 2.2.5-3.5-4.5-1 3-2-2.5-3.5 4.5.5-.5-4 3 1.5z\" fill=\"{c}\"></path>", "ornament": "<circle cx=\"12\" cy=\"14\" r=\"7\" fill=\"{c}\"></circle><path d=\"M10 6.5h4v2h-4z\" fill=\"{c}\"></path><path d=\"M12 3v3.5\" fill=\"none\" stroke=\"{c}\" stroke-width=\"1.4\"></path>"};
  // Which month's colors to show: this month, or the one the user kept.
  // Blends two #RRGGBB colors: t = 0 gives a, 1 gives b.
  function mixHex(a, b, t) {
    const p = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16) || 0);
    const x = p(a);
    const y = p(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  function rgba(c, alpha) {
    const v = [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16) || 0);
    return 'rgba(' + v.join(',') + ',' + alpha + ')';
  }
  function themeFor(st, date) {
    const t = st && st.theme ? st.theme : { auto: true, month: 0 };
    const m = !t.auto && t.month >= 1 && t.month <= 12 ? t.month : (date || new Date()).getMonth() + 1;
    return THEMES[m - 1];
  }
  // Faint pattern spots in the area above the wheel: x as a share of the width, y in px.
  const SPOTS = [[0.73, 236, 30, -12, 0.30, 0], [0.88, 284, 18, 18, 0.24, 1], [0.77, 352, 40, 8, 0.20, 0], [0.91, 410, 22, -20, 0.26, 1],
    [0.64, 404, 16, 28, 0.22, 1], [0.52, 446, 20, -6, 0.18, 0], [0.89, 150, 16, 10, 0.22, 1], [0.69, 300, 12, 0, 0.24, 1],
    [0.31, 420, 14, 20, 0.16, 1], [0.10, 440, 18, -14, 0.14, 0]];
  function pattern(theme, width) {
    return SPOTS.map((sp) => {
      const which = sp[5] === 0 ? [theme.motif, theme.mcol] : [theme.motif2, theme.mcol2];
      return { x: Math.round(sp[0] * width - sp[2] / 2), y: sp[1] - Math.round(sp[2] / 2), size: sp[2], rot: sp[3], op: sp[4],
        inner: (MOTIFS[which[0]] || '').split('{c}').join(which[1]) };
    });
  }

  // ---- Orbit: the thumb wheel ---------------------------------------------------------
  // Everything is measured from the hub in the bottom-right corner, scaled a little for narrow or wide phones.
  const RING = { dock: [182, 211, 240, 269], first: 186, step: 21, shown: 5, edge: [199, 220, 241, 262] };
  function wheel(w, h) {
    const s = Math.max(0.86, Math.min(1.1, (Number(w) || 390) / 390));
    return { cx: (Number(w) || 390) - 60, cy: (Number(h) || 844) - 60, s: s, r1: 118 * s, r2: 212 * s, r3: 292 * s };
  }
  function polar(g, r, deg) {
    const t = deg * Math.PI / 180;
    return { x: g.cx + r * Math.cos(t), y: g.cy + r * Math.sin(t) };
  }
  // Angle of the i-th item on the group ring when the ring has been spun by "offset" slots.
  const slotAngle = (i, offset) => RING.first + (i - offset) * RING.step;
  // How visible an item at that angle is: 1 on the arc, fading out past either end.
  function slotFade(deg) {
    const lo = RING.first - 10;
    const hi = RING.first + RING.step * (RING.shown - 1) + 10;
    if (deg < lo) return Math.max(0, 1 - (lo - deg) / 14);
    if (deg > hi) return Math.max(0, 1 - (deg - hi) / 14);
    return 1;
  }
  // Furthest the ring can spin for n items.
  const maxOffset = (n) => Math.max(0, n - RING.shown);
  // Which slot a point on the ring is nearest to, given the spin.
  function slotAt(g, x, y, offset, n) {
    let deg = Math.atan2(y - g.cy, x - g.cx) * 180 / Math.PI;
    if (deg < 0) deg += 360;
    const i = Math.round((deg - RING.first) / RING.step + offset);
    return Math.max(0, Math.min(n, i));
  }
  // The groups shown on the wheel's edge: Pinned first, then the user's picks that have apps.
  function edgeGroups(st, counts) {
    const list = ['pinned'];
    (st.edge || []).forEach((g) => { if (g !== 'pinned' && counts[g] && list.indexOf(g) < 0) list.push(g); });
    if (list.length < 4) CATS.forEach((g) => { if (list.length < 4 && counts[g] && list.indexOf(g) < 0 && !(st.edge || []).length) list.push(g); });
    return list.slice(0, 4);
  }
  // Apps of one group, most used today first, then A to Z.
  function groupApps(apps, cats, g, usage) {
    const u = usage || {};
    return apps.filter((a) => catOf(a, cats) === g)
      .sort((a, b) => (u[b.p] || 0) - (u[a.p] || 0) || a.l.localeCompare(b.l, undefined, { sensitivity: 'base' }));
  }
  // ---- For now: the apps you tend to open around this time of day ------------------------
  // hours and mine are { pkg: [24 counts] }: Android's record of the last two weeks, and Ticker's own launches (counted double).
  function forNow(hours, mine, hour, apps, max) {
    const score = {};
    const add = (src, w) => Object.keys(src || {}).forEach((p) => {
      const a = src[p];
      if (!Array.isArray(a) || a.length !== 24) return;
      const n = (i) => Math.max(0, Number(a[(i + 24) % 24]) || 0);
      const v = n(hour) + 0.5 * (n(hour - 1) + n(hour + 1));
      if (v > 0) score[p] = (score[p] || 0) + v * w;
    });
    add(hours, 1);
    add(mine, 2);
    const seen = {};
    return apps.filter((a) => a.p !== SELF && score[a.p] >= 2 && !seen[a.p] && (seen[a.p] = true))
      .sort((a, b) => score[b.p] - score[a.p] || a.l.localeCompare(b.l, undefined, { sensitivity: 'base' }))
      .slice(0, max || 10);
  }
  // Ticker's own launch log: one more open of p at this hour. Keeps the 200 most used apps.
  function logHour(log, p, hour) {
    const out = {};
    Object.keys(log || {}).forEach((k) => { if (Array.isArray(log[k]) && log[k].length === 24) out[k] = log[k].map((v) => Math.max(0, Number(v) | 0)); });
    if (!out[p]) out[p] = new Array(24).fill(0);
    out[p][hour] = Math.min(9999, out[p][hour] + 1);
    const keys = Object.keys(out);
    if (keys.length > 200) {
      const sum = (k) => out[k].reduce((t, v) => t + v, 0);
      keys.sort((a, b) => sum(b) - sum(a)).slice(200).forEach((k) => { if (k !== p) delete out[k]; });
    }
    return out;
  }

  // ---- living themes: holidays, your birthday, the weather, evenings ----------------------
  function easter(y) {
    const a = y % 19;
    const b = Math.floor(y / 100);
    const c = y % 100;
    const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    return [Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1];
  }
  // Today's holiday (US) or your birthday ("MM-DD"), or null.
  function holiday(date, bday) {
    const m = date.getMonth() + 1;
    const d = date.getDate();
    const wd = date.getDay();
    const md = m * 100 + d;
    const H = (key, name, motif, motif2, extra) => Object.assign({ key: key, name: name, motif: motif, motif2: motif2, confetti: false }, extra || {});
    if (bday && /^\d{2}-\d{2}$/.test(bday) && Number(bday.slice(0, 2)) === m && Number(bday.slice(3)) === d) return H('bday', 'Happy birthday', 'star', 'heart', { confetti: true });
    if (md === 101) return H('newyear', 'Happy New Year', 'star', 'star', { confetti: true });
    if (md === 214) return H('valentine', 'Valentine’s Day', 'heart', 'heart');
    if (md === 317) return H('stpat', 'St. Patrick’s Day', 'clover', 'clover');
    const e = easter(date.getFullYear());
    if (m === e[0] && d === e[1]) return H('easter', 'Easter', 'flower', 'flower');
    if (m === 5 && wd === 0 && d >= 8 && d <= 14) return H('mom', 'Mother’s Day', 'flower', 'heart');
    if (m === 6 && wd === 0 && d >= 15 && d <= 21) return H('dad', 'Father’s Day', 'sun', 'star');
    if (md === 704) return H('july4', 'Fourth of July', 'star', 'star', { mcol: '#FF5A5F', mcol2: '#6E9BFF', confetti: true });
    if (md === 1031) return H('halloween', 'Halloween', 'moon', 'star', { mcol: '#FF8A35', mcol2: '#9B6BFF' });
    if (m === 11 && wd === 4 && d >= 22 && d <= 28) return H('thanks', 'Thanksgiving', 'maple', 'leaf');
    if (md === 1224) return H('xmaseve', 'Christmas Eve', 'ornament', 'snow');
    if (md === 1225) return H('xmas', 'Merry Christmas', 'ornament', 'snow', { confetti: true });
    if (md === 1231) return H('nye', 'New Year’s Eve', 'star', 'star', { confetti: true });
    return null;
  }
  // The month's colors wearing today's holiday shapes.
  function dressTheme(t, hol) {
    if (!hol) return t;
    return Object.assign({}, t, { motif: hol.motif, motif2: hol.motif2, mcol: hol.mcol || t.mcol, mcol2: hol.mcol2 || t.mcol2 || t.mcol, holiday: hol.name });
  }
  // Rain, snow or a storm from the weather code (open-meteo / WMO), or ''.
  function sky(code) {
    const c = Number(code);
    if (c >= 95 && c <= 99) return 'storm';
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return 'rain';
    return '';
  }
  // How far into the evening it is: 0 in daylight, 1 at night. Fades in from 20 minutes before sunset to 40 after,
  // and out from 40 minutes before sunrise to 20 after. Without the real times, a typical day for the month.
  const SUN = [[7.3, 17.2], [7.0, 17.8], [7.2, 19.2], [6.6, 19.7], [6.0, 20.2], [5.8, 20.5], [6.0, 20.4], [6.4, 19.9], [6.9, 19.2], [7.3, 18.4], [6.9, 16.9], [7.2, 16.7]];
  function dusk(now, rise, set) {
    const d = new Date(now);
    const mid = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const day = 86400000;
    const H = 3600000;
    let r;
    let s;
    if (rise > 0 && set > 0 && Math.abs(set - now) < 2 * day) {
      r = mid + (((rise - mid) % day) + day) % day;
      s = mid + (((set - mid) % day) + day) % day;
    } else {
      const t = SUN[d.getMonth()];
      r = mid + t[0] * H;
      s = mid + t[1] * H;
    }
    const up = Math.min(1, Math.max(0, (now - (s - H / 3)) / H));
    const down = Math.min(1, Math.max(0, (r + H / 3 - now) / H));
    return Math.round(Math.max(up, down) * 100) / 100;
  }

  // ---- draw to open: a small one-stroke shape matcher ----------------------------------------
  // A stroke is spaced out to 32 even points, scaled to fit 100 (keeping its proportions) and
  // centered. Two shapes match when their points are close on average, drawn either direction.
  const INK_N = 32;
  function inkLength(pts) {
    let d = 0;
    for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return d;
  }
  function inkResample(pts, n) {
    const step = inkLength(pts) / (n - 1);
    if (!(step > 0)) return null;
    const src = pts.map((q) => [q[0], q[1]]);
    const out = [[src[0][0], src[0][1]]];
    let acc = 0;
    for (let i = 1; i < src.length; i++) {
      const d = Math.hypot(src[i][0] - src[i - 1][0], src[i][1] - src[i - 1][1]);
      if (acc + d >= step && d > 0) {
        const t = (step - acc) / d;
        const q = [src[i - 1][0] + t * (src[i][0] - src[i - 1][0]), src[i - 1][1] + t * (src[i][1] - src[i - 1][1])];
        out.push(q);
        src.splice(i, 0, q);
        acc = 0;
      } else acc += d;
    }
    while (out.length < n) out.push([src[src.length - 1][0], src[src.length - 1][1]]);
    return out.slice(0, n);
  }
  function inkShape(pts) {
    if (!Array.isArray(pts) || pts.length < 2) return null;
    const r = inkResample(pts, INK_N);
    if (!r) return null;
    let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
    r.forEach((q) => { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
    const size = Math.max(x1 - x0, y1 - y0) || 1;
    let cx = 0;
    let cy = 0;
    r.forEach((q) => { cx += q[0]; cy += q[1]; });
    cx /= r.length;
    cy /= r.length;
    return r.map((q) => [Math.round((q[0] - cx) / size * 1000) / 10, Math.round((q[1] - cy) / size * 1000) / 10]);
  }
  const inkClosed = (q) => Math.hypot(q[0][0] - q[INK_N - 1][0], q[0][1] - q[INK_N - 1][1]) < 22;
  function inkDistance(a, b) {
    const one = (bb) => { let d = 0; for (let i = 0; i < INK_N; i++) d += Math.hypot(a[i][0] - bb[i][0], a[i][1] - bb[i][1]); return d / INK_N; };
    let best = Math.min(one(b), one(b.slice().reverse()));
    // A loop (like a circle) can start anywhere on it: try every starting point.
    if (inkClosed(a) && inkClosed(b)) {
      const ring = b.slice(0, INK_N - 1);
      for (let k = 1; k < INK_N - 1; k++) {
        const r = ring.slice(k).concat(ring.slice(0, k));
        r.push(r[0]);
        best = Math.min(best, one(r), one(r.slice().reverse()));
      }
    }
    return best;
  }
  const INK_MATCH = 15;
  // The saved shape a drawn stroke matches best, or null when none is close enough.
  function inkMatch(stroke, shapes) {
    const a = inkShape(stroke);
    if (!a) return null;
    let best = null;
    (shapes || []).forEach((x) => {
      if (!x || !Array.isArray(x.pts) || x.pts.length !== INK_N) return;
      const d = inkDistance(a, x.pts);
      if (!best || d < best.d) best = { p: x.p, d: Math.round(d * 10) / 10 };
    });
    return best && best.d <= INK_MATCH ? best : null;
  }

  // ---- clipboard magic: what you just copied, and what to do with it -------------------------
  function clipKind(text) {
    const t = String(text || '').trim();
    if (!t || t.length > 300) return null;
    const one = t.replace(/\s+/g, ' ');
    const bare = one.replace(/[\s-]/g, '').toUpperCase();
    const track = (carrier, url) => ({ kind: 'track', carrier: carrier, id: bare, url: url + encodeURIComponent(bare) });
    if (/^1Z[0-9A-Z]{16}$/.test(bare)) return track('UPS', 'https://www.ups.com/track?tracknum=');
    if (/^TBA\d{12}$/.test(bare)) return track('Amazon', 'https://track.amazon.com/tracking/');
    if (/^9[1-5]\d{18,24}$/.test(bare) || /^[A-Z]{2}\d{9}US$/.test(bare)) return track('USPS', 'https://tools.usps.com/go/TrackConfirmAction?tLabels=');
    if (/^(\d{12}|\d{15}|\d{20}|\d{22})$/.test(bare)) return track('FedEx', 'https://www.fedex.com/fedextrack/?trknbr=');
    let m = one.match(/^(https?:\/\/[^\s]+)$/i) || one.match(/^(www\.[^\s]+\.[a-z]{2,}[^\s]*)$/i);
    if (m) {
      const url = /^https?:/i.test(m[1]) ? m[1] : 'https://' + m[1];
      const host = url.replace(/^https?:\/\//i, '').split(/[\/?#]/)[0].replace(/^www\./i, '');
      return { kind: 'link', url: url, host: host };
    }
    if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(one)) return { kind: 'email', to: one };
    const digits = one.replace(/\D/g, '');
    if (/^\+?[\d\s().-]{7,20}$/.test(one) && (digits.length === 10 || (digits.length === 11 && digits.charAt(0) === '1') || (one.charAt(0) === '+' && digits.length >= 8 && digits.length <= 15))) {
      return { kind: 'phone', num: one };
    }
    if (/^\d{1,6}\s+[A-Za-z0-9.'#\- ]{2,60}?\s(st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|way|ct|court|pl|place|pkwy|parkway|hwy|highway|cir|circle|ter|terrace|trl|trail|pike)\b\.?/i.test(one)) {
      return { kind: 'place', q: one };
    }
    return null;
  }

  // ---- dusty apps: 1 after a month unopened, 2 after two, 3 (cobwebs) after three ---------------
  function dustLevel(days) {
    const d = Number(days);
    if (!(d >= 30)) return 0;
    return d >= 90 ? 3 : d >= 60 ? 2 : 1;
  }
  // How fast notification moons orbit (seconds per turn): faster the longer the oldest one waits.
  function orbitSecs(age) {
    const a = Number(age) || 0;
    return a > 4 * 3600000 ? 2.6 : a > 3600000 ? 4.5 : a > 600000 ? 8 : 13;
  }

  // ---- secret words: your own code words in search --------------------------------------------
  const WORD_DO = ['apps', 'confetti', 'lock', 'torch'];
  const cleanWord = (w) => {
    const t = String(w == null ? '' : w).toLowerCase().replace(/\s+/g, ' ').trim();
    return /^[a-z0-9][a-z0-9 ]{1,19}$/.test(t) ? t : '';
  };
  function findWord(words, q) {
    const t = String(q || '').toLowerCase().replace(/\s+/g, ' ').trim();
    return (words || []).find((x) => x.w === t) || null;
  }

  // ---- what you missed, in one line (the pet says it) ------------------------------------------
  // groups: the inbox, [{ p, l, items: [{ k, who, text, reply }] }]. Returns { text, keys }.
  function digest(groups) {
    const from = {};
    const order = [];
    let calls = '';
    let pkg = '';
    let other = 0;
    const keys = [];
    (groups || []).forEach((g) => {
      (g && Array.isArray(g.items) ? g.items : []).forEach((n) => {
        if (!n || !n.k) return;
        keys.push(n.k);
        const who = String(n.who || '').trim();
        const both = who + ' ' + String(n.text || '');
        if (/missed call/i.test(both)) {
          const name = /missed call/i.test(who) ? String(n.text || '').trim() : who;
          if (!calls) calls = name && name.length <= 24 && !/missed call/i.test(name) ? 'a missed call from ' + name : 'a missed call';
        } else if (/\b(out for delivery|delivered|shipped|has shipped|arriving|on its way|your order is on the way)\b/i.test(both) && !n.reply) {
          const now = /delivered/i.test(both) ? 'a package was delivered' : /out for delivery|arriving/i.test(both) ? 'a package is out for delivery' : 'a package shipped';
          if (!pkg || /delivered/.test(now)) pkg = now;
        } else if (n.reply && who) {
          if (!from[who]) { from[who] = 0; order.push(who); }
          from[who]++;
        } else other++;
      });
    });
    if (!keys.length) return { text: '', keys: [] };
    const parts = [];
    order.sort((a, b) => from[b] - from[a]);
    order.slice(0, 2).forEach((w) => parts.push(from[w] + ' from ' + (w.length > 18 ? w.slice(0, 17) + '…' : w)));
    const moreMsgs = order.slice(2).reduce((t, w) => t + from[w], 0);
    if (calls) parts.push(calls);
    if (pkg) parts.push(pkg);
    const rest = other + moreMsgs;
    let text;
    if (!parts.length) text = keys.length === 1 ? 'Just 1 new thing, and it’s not a message.' : keys.length + ' new, but no messages or calls.';
    else {
      if (rest) parts.push(rest === 1 ? '1 more can wait' : 'the other ' + rest + ' can wait');
      text = parts.join(', ') + '.';
      text = text.charAt(0).toUpperCase() + text.slice(1);
    }
    return { text: text, keys: keys };
  }

  // ---- your week, wrapped -----------------------------------------------------------------------
  // data: { days: [{ t, mins, picks }] (oldest first), apps: [[pkg, mins]] }. null when there's nothing to show.
  function weekStats(data, goal) {
    const days = data && Array.isArray(data.days) ? data.days.filter((d) => d && d.t > 0).map((d) => ({ t: d.t, mins: Math.max(0, Number(d.mins) || 0), picks: Math.max(0, Number(d.picks) || 0) })) : [];
    const used = days.filter((d) => d.mins > 0);
    if (!used.length) return null;
    const total = used.reduce((t, d) => t + d.mins, 0);
    const picks = days.reduce((t, d) => t + d.picks, 0);
    const best = used.reduce((a, b) => (b.mins < a.mins ? b : a));
    const worst = used.reduce((a, b) => (b.mins > a.mins ? b : a));
    const apps = (data && Array.isArray(data.apps) ? data.apps : []).filter((a) => Array.isArray(a) && typeof a[0] === 'string' && Number(a[1]) > 0)
      .map((a) => ({ p: a[0], mins: Math.round(Number(a[1])) })).slice(0, 5);
    return {
      days: days, total: Math.round(total), avg: Math.round(total / used.length), picks: picks, picksAvg: Math.round(picks / days.length),
      best: best, worst: worst, good: used.filter((d) => d.mins <= goal).length, counted: used.length, apps: apps
    };
  }

  // ---- the pocket pet -------------------------------------------------------------------------
  const PET_GOALS = [60, 120, 180, 240, 300, 360];
  const PET_STAGES = ['Sprout', 'Wisp', 'Glow', 'Star'];
  const PET_NEXT = [3, 10, 25, 0];
  // It grows with good days (days you stayed under your screen-time goal).
  function petStage(xp) {
    const x = Number(xp) || 0;
    return x >= 25 ? 3 : x >= 10 ? 2 : x >= 3 ? 1 : 0;
  }
  // o: { hour, mins (screen time today, or -1 when unknown), scroll (social, video and games), goal, kept (Not now taps today) }
  function petMood(o) {
    if (o.hour >= 23 || o.hour < 6) return 'sleepy';
    if (o.mins >= 0) {
      if (o.scroll >= 60) return 'grumpy';
      if (o.goal && o.mins > o.goal) return 'tired';
    }
    if (o.kept > 0) return 'proud';
    if (o.mins >= 0 && o.goal && o.mins <= o.goal * 0.4) return 'happy';
    return 'ok';
  }
  function petLines(mood, o) {
    const known = o.mins >= 0;
    const m = known ? fmtMins(o.mins) : '';
    const g = o.goal % 60 ? fmtMins(o.goal) : (o.goal / 60) + 'h';
    const L = {
      sleepy: ['It’s late… I’m sleepy. Are you?', 'Zzz… oh! Still up? Bed soon?', known ? m + ' on the phone today. Let’s rest.' : 'Let’s both get some sleep.'],
      grumpy: [fmtMins(o.scroll) + ' of scrolling and videos today. My eyes hurt.', 'Maybe put the feed down for a bit?', 'Hmph. Too much scrolling.'],
      tired: [m + ' today. That’s past our ' + g + ' goal.', 'I’m worn out. Phone break?', 'Let’s take a walk without the phone.'],
      proud: ['You put it down ' + o.kept + (o.kept === 1 ? ' time' : ' times') + ' today. Proud of you!', 'Look at you, taking breaks!', 'Breaks make me glow.'],
      happy: [known ? 'Only ' + m + ' today. I feel great!' : 'I feel great!', 'Hi! Good day so far.', 'Tap me again, it tickles.'],
      ok: [known ? m + ' today. We’re doing okay.' : 'Hey there!', 'Hey there!', known ? 'Goal: under ' + g + '. We can do it.' : 'What are we doing today?']
    };
    return L[mood] || L.ok;
  }
  // Yesterday's record ({ day, mins }) once a new day starts: was it a good day? null when there's nothing to judge.
  function petJudge(rec, today, goal) {
    if (!rec || !rec.day || rec.day === today || !(Number(rec.mins) > 0)) return null;
    return Number(rec.mins) <= goal;
  }

  // Remember a search: newest first, no repeats, six at most.
  function addRecent(list, q) {
    q = String(q || '').trim().slice(0, 60);
    if (!q) return list || [];
    return [q].concat((list || []).filter((x) => x !== q)).slice(0, 6);
  }

  const Core = {
    WORD_DO, cleanWord, findWord, digest, weekStats,
    PET_GOALS, PET_STAGES, PET_NEXT, petStage, petMood, petLines, petJudge,
    INK_N, INK_MATCH, inkShape, inkDistance, inkMatch, inkLength, clipKind, dustLevel, orbitSecs,
    command, fuzzy, near, forNow, logHour, holiday, dressTheme, sky, dusk, easter,
    SELF, GROUPS, GROUP_NAME, GROUP_TAG, BOXES, ACCENTS, ACCENT_NAME, DOCK_KINDS, LETTERS,
    defaults, load, key, isApp, isFolder, uniqueApps, sortApps, guessGroup, seed, prune,
    dayLabel, eventBox, weatherText, fmtBytes, fmtCount,
    fmtMins, clock, alarm, cycle, nextBox, toggleStack, move, search, sumCounts, sumMins,
    trend, spark, sumSeries, ago, backupLabel, sectionOf,
    CATS, CAT_NAME, CAT_TAG, autoCat, catOf, catCounts, calc, convert, settingsSearch, fmtNum,
    THEMES, MOTIFS, themeFor, pattern, mixHex, rgba, RING, wheel, polar, slotAngle, slotFade, maxOffset, slotAt, edgeGroups, groupApps, addRecent
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else root.Core = Core;
})(typeof window !== 'undefined' ? window : globalThis);
