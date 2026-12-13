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
    music: 'M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0z M20 16a3 3 0 1 1-6 0a3 3 0 1 1 6 0z',
    cloud: 'M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z',
    prev: 'M18 6v12l-9-6z M6 6h2v12H6z',
    next: 'M6 6v12l9-6z M16 6h2v12h-2z',
    play: 'M8 5v14l11-7z',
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

  function loadApps() {
    const list = ask('apps', []);
    apps = Array.isArray(list) ? C.sortApps(list.filter(C.isApp).map((a) => ({ p: a.p, c: a.c, l: String(a.l || a.p) }))) : [];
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
  function loadLive() {
    status = ask('status', {}) || {};
    usage = status.usage ? ask('usage', {}) : {};
    notifs = status.notif ? ask('notifs', {}) : {};
    loadHist(false);
    loadMedia();
  }
  const label = (x) => (byKey[C.key(x)] || byPkg[x.p] || { l: x.p }).l;

  // ---- what is on screen -------------------------------------------------------------
  const ui = { editing: false, drawer: null, sheet: null, query: '', dq: '', open: null, openList: [] };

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
    if (kind === 'screen') {
      if (!status.usage) return { lb: 'SCREEN TIME', val: '–', ft: 'Needs access' };
      const total = C.sumMins(usage, C.SELF);
      const past = C.sumSeries(hist, C.SELF, 'c');
      const t = C.trend(total, past);
      return { lb: 'SCREEN TIME', val: C.fmtMins(total), spark: { label: t.label, dir: t.dir, pts: C.spark(past.concat([total]), 44, 14) } };
    }
    return { lb: '', val: '' };
  }

  function renderTiles() {
    $('tiles').innerHTML = state.boxes.map((k, i) => {
      const b = boxData(k);
      let foot;
      if (b.spark) {
        foot = '<span class="bspark"><span class="tp ' + b.spark.dir + '">' + esc(b.spark.label) + '</span>' +
          '<svg class="spark ' + b.spark.dir + '" width="44" height="14" viewBox="0 0 44 14" aria-hidden="true"><polyline points="' + b.spark.pts + '"/></svg></span>';
      } else if (b.bar != null) {
        foot = '<span class="bar"><i><b class="' + (b.blue ? 'blue' : '') + '" style="width:' + Math.max(0, Math.min(100, b.bar)) + '%"></b></i></span>';
      } else {
        foot = '<span class="ft' + (b.up ? ' up' : '') + '">' + esc(b.ft || '') + '</span>';
      }
      const extra = b.spark ? ', ' + b.spark.label.replace('▲', 'up').replace('▼', 'down') + ' against usual' : b.ft ? ', ' + b.ft : '';
      const aria = ui.editing ? 'Change the ' + b.lb.toLowerCase() + ' box' : b.lb.toLowerCase() + ' ' + b.val + (b.unit ? ' ' + b.unit : '') + extra;
      return '<button type="button" class="box' + (ui.editing ? ' edit' : '') + '" data-act="box" data-i="' + i + '" aria-label="' + esc(aria) + '">' +
        '<span class="lb">' + esc(b.lb) + '</span>' +
        '<span class="val">' + esc(b.val) + (b.unit ? '<span class="unit">' + esc(b.unit) + '</span>' : '') + '</span>' + foot +
      '</button>';
    }).join('');
  }

  function favRow(f, i) {
    const l = label(f);
    const tr = status.usage ? trendFor(f.p) : null;
    const n = Math.max(0, Number(notifs[f.p]) | 0);
    const isOpen = ui.open === f.p;
    let pill;
    if (!status.notif) pill = '<span class="npill">–</span>';
    else if (n > 0) {
      pill = '<button type="button" class="npill on' + (isOpen ? ' ring' : '') + '" data-act="nexp" data-p="' + esc(f.p) + '" aria-expanded="' + isOpen + '" aria-label="' +
        esc((isOpen ? 'Hide ' : 'Show ') + n + ' new from ' + l) + '">' + n + '</button>';
    } else pill = '<span class="npill">0</span>';
    let h = '<div class="frow">' +
      '<div class="fline">' +
        '<button type="button" class="fmain" data-act="fav" data-i="' + i + '" data-lp="fav">' + iconHtml(f, l) +
          '<span class="nm"><span class="name">' + esc(l) + '</span><span class="tag">' + C.GROUP_TAG[f.g] + '</span></span>' +
          (tr ? '<svg class="spark ' + tr.dir + '" width="40" height="20" viewBox="0 0 40 20" aria-hidden="true"><polyline points="' + tr.pts + '"/></svg>' : '<span class="spark"></span>') +
          '<span class="tcol"><span class="tv' + (tr ? '' : ' off') + '">' + (tr ? C.fmtMins(usage[f.p] || 0) : '–') + '</span>' +
            (tr ? '<span class="tp ' + tr.dir + '">' + esc(tr.label) + '</span>' : '') + '</span>' +
        '</button>' + pill +
      '</div>';
    if (isOpen) h += expandedHtml(f, l, i);
    return h + '</div>';
  }

  function expandedHtml(f, l, i) {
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
      (list.some((n) => n.clear) ? '<button type="button" class="ebtn" data-act="nclear" data-p="' + esc(f.p) + '">Clear all</button>' : '') +
      '<button type="button" class="ebtn solid" data-act="fav" data-i="' + i + '">Open ' + esc(l) + '</button></div>';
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
      $('favbar').innerHTML = '<div class="hint-line">Tap a box or a tag to change it. Arrows reorder.</div>';
      $('cols').innerHTML = '<div class="cols"><span class="grow">FAVORITES · ' + state.favs.length + '</span><span class="c-move">MOVE</span></div>';
      list.innerHTML = state.favs.map((f, i) => {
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
      }).join('') + '<button type="button" class="addrow" data-act="add">' + svg(I.plus, 22, 2) + 'Add an app</button>';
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
    list.innerHTML = shown.map((x) => favRow(x.f, x.i)).join('');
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
    if (found.length) {
      h += '<div class="rlabel">APPS</div><div class="card">' +
        found.map((a) => rowHtml(a, a.l, '', 'data-act="res-app" data-k="' + esc(C.key(a)) + '" data-lp="app"')).join('') + '</div>';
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
    const title = m === 'fav' ? 'Add to favorites' : m === 'dock' ? 'Choose a dock app' : 'All apps';
    $('dhead').innerHTML = '<h2>' + title + (m === 'browse' ? '<span class="count">' + apps.length + '</span>' : '') + '</h2>' +
      '<button type="button" class="iconbtn" data-act="dclose" aria-label="Close">' + svg(I.close, 20, 2) + '</button>';
    const list = ui.dq ? C.search(apps, ui.dq, 300) : apps;
    $('dcols').innerHTML = '<div class="cols"><span class="grow">' + (ui.dq ? 'MATCHES' : 'A–Z') + '</span>' +
      (m === 'fav' ? '' : '<span class="c-today">TODAY</span><span class="c-new">NEW</span>') + '</div>';
    $('az').hidden = !!ui.dq || !apps.length;
    const dl = $('dlist');
    const keep = dl.scrollTop;
    if (!list.length) {
      dl.innerHTML = '<div class="empty">' + (apps.length ? 'No apps match “' + esc(ui.dq) + '”.' : 'No apps found.') + '</div>';
      return;
    }
    const favs = {};
    state.favs.forEach((f) => { favs[C.key(f)] = true; });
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
      if (m === 'fav') {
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
    renderAz();
  }

  function renderAz() {
    const has = {};
    apps.forEach((a) => { has[C.sectionOf(a.l)] = true; });
    $('azin').innerHTML = C.LETTERS.map((L) => '<span class="azl' + (has[L] ? '' : ' none') + '" data-l="' + L + '">' + L + '</span>').join('') +
      '<span id="azb" class="azb" aria-hidden="true" hidden></span>';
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
      const isFav = state.favs.some((f) => C.key(f) === k);
      h += '<div class="shead">' + iconHtml(a, l) + '<h3>' + esc(l) + '</h3></div>' +
        srow('s-open', 'Open') +
        (isFav ? srow('s-unfav', 'Remove from favorites') : srow('s-fav', 'Add to favorites')) +
        (s.slot != null ? srow('s-redock', 'Change this dock app') + srow('s-undock', 'Remove from dock') : '') +
        srow('s-info', 'App info') +
        srow('s-uninstall', 'Uninstall', 'danger');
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
  function openDrawer(mode, slot) {
    ui.drawer = { mode: mode, slot: slot };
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
    closeDrawer();
    clearSearch();
    collapse();
    ui.editing = false;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    $('list').scrollTop = 0;
    renderAll();
  }
  function goBack() {
    if (ui.sheet) closeSheet();
    else if (ui.drawer) closeDrawer();
    else if (ui.query) clearSearch();
    else if (ui.open) { collapse(); renderFavs(); }
    else if (ui.editing) setEditing(false);
  }

  function launch(a) {
    if (!a) return;
    if (call('launch', a.p, a.c) === false) toast('Could not open ' + label(a));
  }

  function refresh() {
    loadLive();
    if (ui.open) ui.openList = ask('notifList', [], ui.open) || [];
    renderAll();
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
        hint: state.hint, haptics: state.haptics, backup: { auto: state.backup.auto }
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
        const kind = state.boxes[i];
        if (ui.editing) {
          state.boxes[i] = C.nextBox(state.boxes, i);
          save();
          buzz('tick');
          renderTiles();
        } else if (kind === 'battery') call('open', 'battery');
        else if (kind === 'alarm') call('open', 'alarms');
        else if (kind === 'storage') call('open', 'storage');
        else if (kind === 'new') { if (status.notif) call('shade'); else openSheet({ type: 'settings' }); }
        else if (kind === 'screen') { if (status.usage) call('open', 'wellbeing'); else openSheet({ type: 'settings' }); }
        break;
      }

      case 'fav': launch(state.favs[i]); break;
      case 'nexp': toggleOpen(el.dataset.p); break;
      case 'nopen': call('openNotif', k); collapse(); renderFavs(); break;
      case 'nclear': call('dismissAll', el.dataset.p); collapse(); buzz('tick'); setTimeout(afterNotifChange, 250); renderFavs(); break;
      case 'rm': state.favs.splice(i, 1); save(); buzz('tick'); renderFavs(); break;
      case 'grp': state.favs[i].g = C.cycle(C.GROUPS, state.favs[i].g); save(); buzz('tick'); renderFavs(); break;
      case 'up': state.favs = C.move(state.favs, i, -1); save(); buzz('tick'); renderFavs(); break;
      case 'down': state.favs = C.move(state.favs, i, 1); save(); buzz('tick'); renderFavs(); break;
      case 'add': openDrawer('fav'); break;

      case 'mopen': call('mediaOpen'); break;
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
        else launch(d);
        break;
      }
      case 'apps': openDrawer('browse'); break;

      case 'dclose': closeDrawer(); break;
      case 'dopen': launch(byKey[k]); closeDrawer(); break;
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
        } else if (ui.drawer.mode === 'dock') {
          state.dock[ui.drawer.slot] = { p: a.p, c: a.c };
          save();
          buzz('tick');
          closeDrawer();
          renderDock();
        }
        break;
      }

      case 'res-app': launch(byKey[k]); clearSearch(); break;
      case 'res-contact': call('openContact', String(el.dataset.id), String(el.dataset.key)); clearSearch(); break;
      case 'res-web': call('webSearch', ui.query.trim()); clearSearch(); break;

      case 's-open': launch(ui.sheet.app); closeSheet(); closeDrawer(); break;
      case 's-fav': state.favs.push({ p: ui.sheet.app.p, c: ui.sheet.app.c, g: C.guessGroup(label(ui.sheet.app)) }); save(); toast('Added to favorites'); closeSheet(); renderAll(); break;
      case 's-unfav': {
        const key = C.key(ui.sheet.app);
        state.favs = state.favs.filter((f) => C.key(f) !== key);
        save(); toast('Removed from favorites'); closeSheet(); renderAll();
        break;
      }
      case 's-redock': { const slot = ui.sheet.slot; closeSheet(); openDrawer('dock', slot); break; }
      case 's-undock': state.dock[ui.sheet.slot] = null; save(); closeSheet(); renderDock(); break;
      case 's-info': call('info', ui.sheet.app.p); closeSheet(); break;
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
    if (kind === 'fav') openSheet({ type: 'app', app: state.favs[Number(el.dataset.i)] });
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
    sw = fg || mc ? { type: fg ? 'note' : 'media', el: fg || mc, x0: e.clientX, y0: e.clientY, dx: 0, on: false, past: false } : null;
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
    sw.dx = sw.type === 'note' ? Math.min(0, dx) : dx;
    sw.el.style.transition = 'none';
    sw.el.style.transform = 'translateX(' + sw.dx + 'px)';
    if (sw.type === 'media') sw.el.style.opacity = String(Math.max(0.25, 1 - Math.abs(sw.dx) / 320));
    const past = sw.type === 'note' ? sw.dx < -90 : Math.abs(sw.dx) > 100;
    if (past !== sw.past) { sw.past = past; if (past) buzz('tick'); }
  });
  document.addEventListener('pointerup', () => {
    if (lpTimer) cancelLp();
    if (sw && sw.on) {
      swallow = true;
      if (sw.past) {
        if (sw.type === 'note') dismissNote(sw.el);
        else hideMedia(sw.el, sw.dx < 0 ? -1 : 1);
      } else {
        sw.el.style.transition = 'transform .24s cubic-bezier(.2,.9,.3,1.2), opacity .2s ease';
        sw.el.style.transform = '';
        sw.el.style.opacity = '';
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

  // Reply from the list.
  document.addEventListener('submit', (e) => {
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
    if (e.target.classList && e.target.classList.contains('rin')) setTimeout(() => { if (favsPending) renderFavs(); }, 50);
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
    if (top) launch(top); else call('webSearch', q);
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
      else if (name === 'resume') { loadHist(false); refresh(); }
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
