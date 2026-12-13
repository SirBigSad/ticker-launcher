/* Ticker lock screen. Shown over Samsung's lock by LockActivity; unlocking always goes through
   Android (fingerprint, face or PIN). Shares core.js (colors, clock) and glyphs.js (Glow Pro icons). */
(function () {
  'use strict';
  const C = window.Core;
  const GL = window.Glyphs;
  const N = window.Native;
  const STORE = 'ticker.v1';
  const $ = (id) => document.getElementById(id);

  function call(name) {
    const args = Array.prototype.slice.call(arguments, 1);
    try { return N && typeof N[name] === 'function' ? N[name].apply(N, args) : null; } catch (e) { return null; }
  }
  function ask(name, fallback) {
    const raw = call(name);
    if (raw == null || raw === '') return fallback;
    try { return JSON.parse(raw); } catch (e) { return fallback; }
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const svg = (d, size, sw) => '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  const fill = (d, size) => '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + d + '"/></svg>';
  const I = {
    bolt: 'M13 2.5L5 13.5h6l-1 8 8-11h-6z',
    up: 'M12 19V5 M6 11l6-6 6 6',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    chev: 'M6 9l6 6 6-6',
    lock: 'M6.5 10.5h11v9.5h-11z M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5',
    send: 'M4 12l16-8-6 16-2.5-6.5z',
    music: 'M9 18V6l11-2v12 M9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0z M20 16a3 3 0 1 1-6 0a3 3 0 1 1 6 0z',
    play: 'M7 4.5l13 7.5-13 7.5z',
    pause: 'M6 5h4v14H6z M14 5h4v14h-4z',
    next: 'M5 5l10 7-10 7z M17 5h2v14h-2z'
  };

  let state = C.defaults();
  let apps = [];
  let byPkg = {};
  let status = {};
  let inbox = [];
  let media = {};
  let mediaAt = 0;
  let live = [];
  let weather = {};
  let alarm = 0;
  let geo = C.wheel(390, 844);
  let monoColor = 'FFFFFF';
  const ui = { open: '', writing: '', torch: false, gone: false };

  function load() {
    try { state = C.load(localStorage.getItem(STORE)); } catch (e) { state = C.defaults(); }
    const list = ask('apps', []);
    apps = Array.isArray(list) ? list : [];
    byPkg = {};
    apps.forEach((a) => { if (a && a.p && !byPkg[a.p]) byPkg[a.p] = Object.assign({}, a, { o: a.l, l: state.names[a.p] || a.l }); });
    status = ask('status', {}) || {};
    weather = ask('weather', {}) || {};
    alarm = Number(call('nextAlarm')) || 0;
    loadNotes();
    ui.torch = !!call('torchOn');
  }
  function loadNotes() {
    const d = status.notif ? ask('inbox', []) : [];
    inbox = Array.isArray(d) ? d.filter((g) => g && g.p && Array.isArray(g.items) && g.items.length) : [];
    const lv = status.notif ? ask('live', []) : [];
    live = Array.isArray(lv) ? lv.filter((x) => x && x.k && x.p) : [];
    media = status.notif && state.lock.music ? ask('media', {}) || {} : {};
    mediaAt = Date.now();
  }

  // ---- colors: the month's theme, same as the home screen ------------------------------
  function applyTheme() {
    const hol = state.living.holidays ? C.holiday(new Date(), state.living.bday) : null;
    const t = C.dressTheme(C.themeFor(state), hol);
    const root = document.documentElement.style;
    [['--bg', t.bg], ['--disc', t.disc], ['--ring', t.ring], ['--dash', t.dash], ['--chip', t.chip], ['--chipb', t.chipb], ['--dock', t.dock],
      ['--muted', t.muted], ['--soft', t.soft], ['--acc', t.acc], ['--acctext', t.acctext], ['--on', t.on], ['--glow', t.glow]]
      .forEach((v) => root.setProperty(v[0], v[1]));
    root.setProperty('--ulight', C.mixHex(t.dock, t.acc, 0.34));
    root.setProperty('--udark', C.mixHex(t.bg, t.dock, 0.3));
    root.setProperty('--uedge', C.rgba(t.chipb, 0.6));
    root.setProperty('--glow2', C.rgba(t.acc, 0.55));
    monoColor = t.acctext.replace('#', '').toUpperCase();
    $('tlabel').textContent = t.holiday ? t.holiday + ' · ' + t.month : t.month + ' · ' + t.name;
    $('pattern').innerHTML = state.theme.pattern ? C.pattern(t, window.innerWidth).map((p) =>
      '<svg width="' + p.size + '" height="' + p.size + '" viewBox="0 0 24 24" style="left:' + p.x + 'px;top:' + p.y + 'px;opacity:' + p.op + ';transform:rotate(' + p.rot + 'deg)">' + p.inner + '</svg>').join('') : '';
  }

  // ---- Glow Pro icons, lit from the unlock button ----------------------------------------
  function glyphSvg(key, cls) {
    const g = GL.G[key];
    return '<svg class="' + (cls || 'gl') + '" viewBox="0 0 24 24" aria-hidden="true">' + (g[1] ? '<path class="gf" d="' + g[1] + '"/>' : '') + '<path d="' + g[0] + '"/></svg>';
  }
  function lightVars(x, y) {
    const dx = geo.cx - x;
    const dy = geo.cy - y;
    const len = Math.hypot(dx, dy) || 1;
    return '--lx:' + Math.round(50 + dx / len * 38) + '%;--ly:' + Math.round(50 + dy / len * 38) + '%;--rd:' + Math.round(Math.atan2(dx / len, -dy / len) * 180 / Math.PI) + 'deg';
  }
  function appIcon(p, label, x, y) {
    const a = byPkg[p] || { p: p, c: 'app', l: label };
    const l = a.l || label || p;
    const style = ' style="' + lightVars(x, y) + '"';
    const pick = state.glyph[p];
    if (state.icons === 'original' || pick === 'own') {
      return '<span class="bub"' + style + ' aria-hidden="true">' + esc(l.charAt(0).toUpperCase()) +
        '<img src="/icon/' + encodeURIComponent(a.p) + '/' + encodeURIComponent(a.c || 'app') + '.png" alt="" onerror="this.remove()"></span>';
    }
    const key = pick && GL.G[pick] ? pick : GL.find(a.o || l, a.p);
    let inner;
    if (key) inner = glyphSvg(key);
    else {
      const cats = ['games', 'media', 'media', 'media', 'social', 'news', 'travel', 'tools', 'tools'];
      const g = GL.guess(l, typeof a.cat === 'number' && a.cat >= 0 ? cats[a.cat] : '');
      inner = '<span class="fb">' + (g ? glyphSvg(g) : '<b class="glt">' + esc(l.charAt(0).toUpperCase()) + '</b>') + '</span>' +
        '<img class="mono" src="/mono/' + encodeURIComponent(a.p) + '/' + encodeURIComponent(a.c || 'app') + '.png?c=' + monoColor + '" alt="" onerror="this.parentNode.classList.add(\'nomono\');this.remove()">';
    }
    return '<span class="bub uic"' + style + ' aria-hidden="true"><span class="rim"></span>' + inner + '</span>';
  }
  function shortcutIcon(key, x, y) {
    return '<span class="bub uic" style="' + lightVars(x, y) + '" aria-hidden="true"><span class="rim"></span>' + glyphSvg(key) + '</span>';
  }

  // ---- drawing ----------------------------------------------------------------------------
  function renderClock() {
    const now = new Date();
    const c = C.clock(now);
    const parts = c.time.split(':');
    const big = state.lock.clock !== 'stacked';
    const b = Number(status.battery);
    const bits = [];
    if (alarm > now.getTime()) bits.push('<span>' + svg(GL.G.alarm[0], 14, 2) + esc(alarmText(alarm, now)) + '</span>');
    if (weather && weather.temp != null) bits.push('<span>' + svg(GL.G.weather[0], 14, 2) + esc(weather.temp + '° ' + C.weatherText(weather.code)) + '</span>');
    if (b >= 0) bits.push('<span>' + (status.charging ? svg(I.bolt, 14, 2) : '') + esc(b + '%') + '</span>');
    $('lclock').innerHTML = (big
      ? '<div class="time"><b>' + esc(c.time) + '</b><span>' + c.ampm + '</span></div>'
      : '<div class="stack"><span>' + esc(parts[0].padStart(2, '0')) + '</span><i>' + esc(parts[1]) + '</i></div>') +
      '<div class="date">' + esc(c.date) + '</div>' +
      (bits.length ? '<div class="stat">' + bits.join('<i class="sep">·</i>') + '</div>' : '');
    $('lmid').style.top = midTop() + 'px';
  }

  // "6:30 AM" when it's within a day, "Mon 6:30 AM" when it's further off.
  function alarmText(t, now) {
    const d = new Date(t);
    const c = C.clock(d);
    const soon = t - now.getTime() < 20 * 3600000;
    return (soon ? '' : d.toLocaleDateString('en-US', { weekday: 'short' }) + ' ') + c.time + ' ' + c.ampm;
  }
  const isPriv = (p) => (state.lock.priv || []).indexOf(p) >= 0;
  const midTop = () => (state.lock.clock !== 'stacked' ? 252 : 362);
  // The notifications and music stop above the shortcuts in the thumb corner.
  function roomBelow() {
    const p = C.polar(geo, geo.r1, 269);
    return p.y - 25 - 12 - midTop();
  }
  function groupHtml(g, i) {
    const name = (byPkg[g.p] || {}).l || g.l || g.p;
    const n = g.items.length;
    const top = g.items[0];
    const mode = state.lock.notif === 'all' && isPriv(g.p) ? 'names' : state.lock.notif;
    const open = mode === 'all' && ui.open === g.p;
    const y = midTop() + 38 + i * 72;
    let line;
    if (mode === 'all') line = (top.who ? '<b>' + esc(top.who) + '</b> ' : '') + esc(top.text);
    else line = n + ' new ' + (n === 1 ? 'notification' : 'notifications');
    const clears = g.items.some((x) => x.clear);
    let h = '<div class="lcard' + (open ? ' open' : '') + '" data-swipe="group" data-p="' + esc(g.p) + '" data-clear="' + clears + '"><button type="button" class="lgrp" data-act="grp" data-p="' + esc(g.p) + '" aria-expanded="' + open + '">' +
      appIcon(g.p, name, 44, y) +
      '<span class="lx"><span class="la">' + esc(name) + ' · ' + esc(C.ago(top.t, Date.now())) + '</span><span class="lm">' + line + '</span></span>' +
      '<span class="ln">' + n + '</span><span class="lc">' + svg(mode === 'all' ? I.chev : I.lock, mode === 'all' ? 16 : 15, 2.2) + '</span></button>';
    if (open) {
      const shown = g.items.slice(0, 3);
      h += shown.map((x) => '<button type="button" class="lnote" data-act="nopen" data-swipe="note" data-k="' + esc(x.k) + '" data-p="' + esc(g.p) + '" data-clear="' + !!x.clear + '"><span>' + (x.who ? '<b>' + esc(x.who) + ':</b> ' : '') + esc(x.text) + '</span><time>' + esc(C.ago(x.t, Date.now())) + '</time></button>').join('');
      if (n > shown.length) h += '<div class="lmore">' + (n - shown.length) + ' more after you unlock</div>';
      const r = state.lock.replies ? shown.find((x) => x.reply) : null;
      if (r && ui.writing === r.k) {
        h += '<form class="lwrite" data-k="' + esc(r.k) + '"><input id="lwin" type="text" enterkeyhint="send" autocomplete="off" placeholder="Reply to ' + esc(r.who || name) + '" aria-label="Reply">' +
          '<button type="submit" class="lchip go" aria-label="Send">' + svg(I.send, 16, 2.2) + '</button></form>';
      } else if (r) {
        h += '<div class="lreplies">' + (state.replies || []).slice(0, 3).map((t) =>
          '<button type="button" class="lchip" data-act="qr" data-k="' + esc(r.k) + '" data-t="' + esc(t) + '">' + esc(t) + '</button>').join('') +
          '<button type="button" class="lchip go" data-act="write" data-k="' + esc(r.k) + '">Write…</button></div>';
      } else {
        h += '<div class="lreplies">' + (top.clear ? '<button type="button" class="lchip" data-act="dismiss" data-p="' + esc(g.p) + '">Dismiss</button>' : '') +
          '<button type="button" class="lchip go" data-act="nopen" data-k="' + esc(top.k) + '">Unlock to open</button></div>';
      }
    }
    return h + '</div>';
  }

  // ---- live cards: deliveries, rides, timers, downloads that are still going --------------
  function chrono(x, now) {
    let ms = x.down ? x.when - now : now - x.when;
    if (!(ms > 0)) ms = 0;
    const sec = Math.floor(ms / 1000);
    const h = Math.floor(sec / 3600);
    const m = Math.floor(sec / 60) % 60;
    const ss = String(sec % 60).padStart(2, '0');
    return h ? h + ':' + String(m).padStart(2, '0') + ':' + ss : m + ':' + ss;
  }
  function liveHtml(x, i) {
    const name = (byPkg[x.p] || {}).l || x.l || x.p;
    const priv = isPriv(x.p);
    const title = priv ? 'In progress' : (x.title || name);
    const text = priv ? '' : (x.text || x.sub || '');
    const bar = typeof x.prog === 'number' ? '<span class="lvbar"><i style="width:' + Math.round(x.prog * 100) + '%"></i></span>'
      : (x.busy ? '<span class="lvbar busy"><i></i></span>' : '');
    return '<div class="lcard live"><button type="button" class="lgrp" data-act="nopen" data-k="' + esc(x.k) + '">' +
      appIcon(x.p, name, 44, midTop() + 34 + i * 78) +
      '<span class="lx"><span class="la"><i class="ldot"></i>' + esc(name) + '</span><span class="lm"><b>' + esc(title) + '</b>' + (text ? ' ' + esc(text) : '') + '</span>' + bar + '</span>' +
      (x.when ? '<b class="lvt" data-when="' + Number(x.when) + '" data-down="' + (x.down ? 1 : 0) + '">' + chrono(x, Date.now()) + '</b>' : '') + '</button></div>';
  }
  function tickLive() {
    const now = Date.now();
    document.querySelectorAll('.lvt').forEach((el) => {
      el.textContent = chrono({ when: Number(el.dataset.when), down: el.dataset.down === '1' }, now);
    });
  }

  // A swiped-away music card stays hidden (even after unlocking and locking again) until a different
  // song or video plays, or, if it was paused, until it plays again. Same rule as the home screen.
  const MHIDE = 'ticker.lock.mhide';
  const mediaKeyOf = (m) => (m && m.title ? m.pkg + '|' + m.title : '');
  function mediaShown() {
    const key = mediaKeyOf(media);
    if (!key) return false;
    let h = null;
    try { h = JSON.parse(localStorage.getItem(MHIDE) || 'null'); } catch (e) { h = null; }
    if (h && (h.key !== key || (h.paused && media.playing))) {
      try { localStorage.removeItem(MHIDE); } catch (e) { /* storage off */ }
      h = null;
    }
    return !h;
  }
  function hideMedia() {
    const paused = !media.playing;
    try { localStorage.setItem(MHIDE, JSON.stringify({ key: mediaKeyOf(media), paused: paused })); } catch (e) { /* storage off */ }
    toast(paused ? 'Hidden until it plays again' : 'Hidden until the next song');
  }
  function mediaHtml() {
    const m = media;
    if (!mediaShown()) return '';
    const appName = (byPkg[m.pkg] || {}).l || 'Music';
    return '<div class="mcard" data-swipe="media" data-clear="true"><span class="mopen" aria-hidden="false">' +
      '<span class="mart" aria-hidden="true">' + svg(I.music, 20) + (m.art ? '<img src="/art.png?v=' + esc(m.art) + '" alt="" onerror="this.remove()">' : '') + '</span>' +
      '<span class="mtx"><span class="mtt">' + esc(m.title) + '</span><span class="mar">' + esc([m.artist, appName].filter(Boolean).join(' · ')) + '</span>' +
      (m.dur > 0 ? '<span class="mtrack"><i id="mbar"></i></span>' : '') + '</span></span>' +
      '<button type="button" class="mbtn play" data-act="mcmd" data-c="' + (m.playing ? 'pause' : 'play') + '" aria-label="' + (m.playing ? 'Pause' : 'Play') + '">' + fill(m.playing ? I.pause : I.play, 16) + '</button>' +
      '<button type="button" class="mbtn" data-act="mcmd" data-c="next" aria-label="Next">' + fill(I.next, 18) + '</button></div>';
  }
  function tickMedia() {
    const bar = $('mbar');
    const m = media;
    if (!bar || !(m.dur > 0)) return;
    let pos = Number(m.pos) || 0;
    if (m.playing) pos += ((Number(m.now) || 0) - (Number(m.at) || 0) + (Date.now() - mediaAt)) * (Number(m.speed) || 1);
    bar.style.width = Math.max(0, Math.min(100, pos / m.dur * 100)) + '%';
  }

  function renderMid() {
    const mode = state.lock.notif;
    const total = inbox.reduce((n, g) => n + g.items.length, 0);
    let h = '';
    const lives = ui.open ? [] : live.slice(0, 2);
    h += lives.map(liveHtml).join('');
    if (!status.notif || mode === 'off' || !total) {
      h += '<div class="lnone">' + svg(I.check, 16, 2.4) + (total && mode === 'off' ? total + ' new · unlock to see' : 'All caught up') + '</div>';
    } else {
      h += '<div class="lhead"><span>NOTIFICATIONS · ' + total + '</span><span>' + (mode === 'all' ? 'TAP OR SWIPE AWAY' : 'SWIPE AWAY TO CLEAR') + '</span></div>';
      const open = ui.open ? inbox.filter((g) => g.p === ui.open) : [];
      if (open.length) h += groupHtml(open[0], 0);
      else {
        const hasMusic = mediaShown();
        const room = Math.max(1, Math.floor((roomBelow() - 28 - (hasMusic ? 74 : 0) - lives.length * 78 - 24) / 78));
        h += inbox.slice(0, room).map(groupHtml).join('');
        if (inbox.length > room) h += '<div class="lhead"><span></span><span>+' + (inbox.length - room) + ' MORE ' + (inbox.length - room === 1 ? 'APP' : 'APPS') + '</span></div>';
      }
    }
    if (!ui.open) h += mediaHtml();
    $('lmid').innerHTML = h;
    tickMedia();
    tickLive();
    const input = $('lwin');
    if (input) input.focus();
  }

  function renderThumb() {
    const W = window.innerWidth || 390;
    const H = window.innerHeight || 844;
    geo = C.wheel(W, H);
    const r1 = geo.r1;
    const hub = 88;
    let h = '<svg class="rings" width="' + W + '" height="' + H + '" aria-hidden="true">' +
      '<circle cx="' + geo.cx + '" cy="' + geo.cy + '" r="' + Math.round(210 * geo.s) + '" fill="var(--disc)"/>' +
      '<circle cx="' + geo.cx + '" cy="' + geo.cy + '" r="' + Math.round(r1) + '" fill="none" stroke="var(--ring)"/>' +
      '<circle cx="' + geo.cx + '" cy="' + geo.cy + '" r="' + Math.round(210 * geo.s) + '" fill="none" stroke="var(--dash)" stroke-dasharray="2 7"/></svg>';
    [[205, 'camera', 'camera', 'Camera'], [237, 'torch', 'flashlight', 'Flashlight'], [269, 'timer', 'timer', 'Timer']].forEach((s) => {
      const p = C.polar(geo, r1, s[0]);
      h += '<button type="button" class="lsc' + (s[1] === 'torch' && ui.torch ? ' on' : '') + '" data-act="' + s[1] + '" aria-label="' + s[3] + '"' +
        (s[1] === 'torch' ? ' aria-pressed="' + ui.torch + '"' : '') + ' style="left:' + Math.round(p.x - 25) + 'px;top:' + Math.round(p.y - 25) + 'px">' + shortcutIcon(s[2], p.x, p.y) + '</button>';
    });
    h += '<button type="button" class="lhub" data-act="unlock" aria-label="Unlock" style="left:' + (geo.cx - hub / 2) + 'px;top:' + (geo.cy - hub / 2) + 'px">' +
      '<svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + GL.G.fingerprint[0] + '"/></svg></button>';
    $('lthumb').innerHTML = h;
    $('lhint').innerHTML = '<b>' + svg(I.up, 16, 2.4) + 'Swipe up to unlock</b><span>or use your fingerprint</span>';
  }

  function renderAll() {
    applyTheme();
    renderThumb();
    renderClock();
    renderMid();
  }

  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { t.hidden = true; }, 1800);
  }
  function buzz(kind) {
    if (state.haptics !== 'off') call('buzz', kind, state.haptics);
  }

  // ---- doing things ------------------------------------------------------------------------
  function unlock(then) {
    buzz('click');
    slideTo(-window.innerHeight * 0.35, true);
    call('unlock', then || '');
  }
  function sendReply(k, text) {
    text = String(text || '').trim();
    if (!text) return;
    const ok = call('reply', k, text);
    buzz('click');
    ui.writing = '';
    ui.open = '';
    toast(ok === false ? 'Couldn’t send. Unlock to reply.' : 'Sent: ' + text);
    setTimeout(() => { loadNotes(); renderMid(); }, 400);
    renderMid();
  }

  function act(el) {
    const a = el.dataset.act;
    if (a === 'grp') {
      const p = el.dataset.p;
      const g = inbox.find((x) => x.p === p);
      if (!g) return;
      if (state.lock.notif !== 'all' || isPriv(p)) { unlock('notif:' + g.items[0].k); return; }
      ui.open = ui.open === p ? '' : p;
      ui.writing = '';
      buzz('tick');
      renderMid();
    } else if (a === 'nopen') unlock('notif:' + el.dataset.k);
    else if (a === 'qr') sendReply(el.dataset.k, el.dataset.t);
    else if (a === 'write') { ui.writing = el.dataset.k; renderMid(); }
    else if (a === 'dismiss') { call('dismissAll', el.dataset.p); ui.open = ''; buzz('click'); setTimeout(() => { loadNotes(); renderMid(); }, 300); }
    else if (a === 'mcmd') {
      const c = el.dataset.c;
      call('mediaCmd', c);
      buzz('tick');
      if (c === 'play' || c === 'pause') { media.playing = c === 'play'; renderMid(); }
    } else if (a === 'camera') { buzz('click'); call('lockCamera'); }
    else if (a === 'torch') { ui.torch = !!call('torch'); buzz('click'); renderThumb(); }
    else if (a === 'timer') unlock('timer');
    else if (a === 'unlock') unlock('');
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el && !swallow) act(el);
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target.closest('form.lwrite');
    if (f) sendReply(f.dataset.k, ($('lwin') || {}).value);
  });

  // ---- swipe a notification sideways to clear it -------------------------------------------
  // A whole app's card clears all of that app's notifications; inside an open card, one message at a time.
  // Ones that can't be cleared (an ongoing call, a delivery being tracked) stretch a little and snap back.
  function clearSwiped(el, dir) {
    const kind = el.dataset.swipe;
    const p = el.dataset.p;
    const k = el.dataset.k;
    buzz('click');
    el.style.transition = 'transform .18s ease-out, opacity .18s ease-out';
    el.style.transform = 'translateX(' + (dir * (window.innerWidth || 390)) + 'px)';
    el.style.opacity = '0';
    setTimeout(() => {
      el.style.transition = 'height .18s ease-out, margin .18s ease-out';
      el.style.height = el.offsetHeight + 'px';
      el.style.overflow = 'hidden';
      void el.offsetHeight;
      el.style.height = '0px';
      if (kind !== 'note') el.style.marginTop = '-8px';
    }, 170);
    setTimeout(() => {
      if (kind === 'media') {
        hideMedia();
      } else if (kind === 'group') {
        call('dismissAll', p);
        inbox = inbox.filter((g) => g.p !== p);
        if (ui.open === p) { ui.open = ''; ui.writing = ''; }
      } else {
        call('dismiss', k);
        inbox = inbox.map((g) => g.p !== p ? g : Object.assign({}, g, { items: g.items.filter((x) => x.k !== k) })).filter((g) => g.items.length);
        if (!inbox.some((g) => g.p === ui.open)) { ui.open = ''; ui.writing = ''; }
      }
      renderMid();
      if (kind !== 'media') setTimeout(() => { loadNotes(); renderMid(); }, 500);
    }, 380);
  }

  // ---- swipe up anywhere to unlock -----------------------------------------------------------
  let drag = null;
  let swallow = false;
  function slideTo(y, animate) {
    const m = $('lock');
    m.classList.toggle('slide', !!animate);
    m.style.transform = y ? 'translateY(' + y + 'px)' : '';
    m.style.opacity = y ? String(Math.max(0.2, 1 + y / (window.innerHeight * 0.6))) : '';
  }
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('input, form')) return;
    const card = e.target.closest('[data-swipe="note"]') || e.target.closest('[data-swipe="group"]') || e.target.closest('[data-swipe="media"]');
    drag = { id: e.pointerId, y: e.clientY, x: e.clientX, t: Date.now(), dy: 0, dx: 0, axis: '', el: card, past: false };
    swallow = false;
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const mx = e.clientX - drag.x;
    const my = e.clientY - drag.y;
    if (!drag.axis) {
      if (drag.el && Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.2) {
        drag.axis = 'x';
        drag.el.style.transition = '';
      } else if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)) drag.axis = 'y';
    }
    if (drag.axis === 'x') {
      const free = drag.el.dataset.clear === 'true';
      const dx = free ? mx : Math.sign(mx) * Math.min(40, Math.abs(mx) * 0.3);
      drag.dx = dx;
      drag.el.style.transform = 'translateX(' + dx + 'px)';
      drag.el.style.opacity = free ? String(Math.max(0.25, 1 - Math.abs(dx) / ((window.innerWidth || 390) * 0.9))) : '';
      const past = free && Math.abs(dx) > 110;
      if (past !== drag.past) { drag.past = past; if (past) buzz('tick'); }
    } else if (drag.axis === 'y') {
      drag.dy = Math.min(0, my);
      slideTo(drag.dy, false);
    }
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.axis) { doubleTap(e); return; }
    swallow = true;
    setTimeout(() => { swallow = false; }, 50);
    if (d.axis === 'x') {
      const fast = Math.abs(d.dx) > 50 && Math.abs(d.dx) / Math.max(1, Date.now() - d.t) > 0.6;
      if (e.type !== 'pointercancel' && d.el.dataset.clear === 'true' && (Math.abs(d.dx) > 110 || fast)) clearSwiped(d.el, d.dx < 0 ? -1 : 1);
      else {
        d.el.style.transition = 'transform .2s ease-out, opacity .2s ease-out';
        d.el.style.transform = '';
        d.el.style.opacity = '';
      }
      return;
    }
    if (d.dy < -110) unlock('');
    else slideTo(0, true);
  }
  let tapAt = 0;
  let tapX = 0;
  let tapY = 0;
  let sleepHinted = false;
  function doubleTap(e) {
    if (e.type !== 'pointerup' || e.target.closest('button, input, form, a, .lcard, .mcard')) { tapAt = 0; return; }
    const now = Date.now();
    if (now - tapAt < 330 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 40) {
      tapAt = 0;
      if (status.lock) { buzz('click'); call('lockScreen'); }
      else if (!sleepHinted) { sleepHinted = true; toast('Turn on Double-tap to lock in Ticker’s settings'); }
    } else { tapAt = now; tapX = e.clientX; tapY = e.clientY; }
  }
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);

  // ---- from the phone ------------------------------------------------------------------------
  function reset() {
    ui.open = '';
    ui.writing = '';
    load();
    renderAll();
    slideTo(0, false);
  }
  window.T = {
    event: function (name) {
      if (name === 'notifs' || name === 'media') { loadNotes(); renderMid(); }
      else if (name === 'weather') { weather = ask('weather', {}) || {}; renderClock(); }
      else if (name === 'show' || name === 'resume') reset();
      else if (name === 'lockstay') slideTo(0, true);
      else if (name === 'back') { if (ui.open) { ui.open = ''; ui.writing = ''; renderMid(); } }
    },
    restore: function () {}
  };
  window.addEventListener('resize', renderAll);
  setInterval(() => {
    renderClock();
    tickMedia();
  }, 15000);
  setInterval(() => { tickMedia(); tickLive(); }, 1000);

  reset();
})();
