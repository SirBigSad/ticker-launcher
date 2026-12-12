/* Ticker Launcher: the home screen.
   window.Native is the phone (android/java/MainActivity.java); window.T.event() is how the phone calls back. */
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
    check: 'M5 12l5 5 9-10'
  };
  const iconUrl = (a) => '/icon/' + encodeURIComponent(a.p) + '/' + encodeURIComponent(a.c) + '.png';

  let toastTimer = null;
  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 1800);
  }

  // ---- saved settings ----------------------------------------------------------------
  let state;
  try { state = C.load(localStorage.getItem(STORE)); } catch (e) { state = C.defaults(); }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* storage unavailable */ } }

  // ---- what the phone tells us ------------------------------------------------------
  let apps = [];
  let byKey = {};
  let byPkg = {};
  let status = {};
  let usage = {};
  let notifs = {};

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
  function loadLive() {
    status = ask('status', {}) || {};
    usage = status.usage ? ask('usage', {}) : {};
    notifs = status.notif ? ask('notifs', {}) : {};
  }
  const label = (x) => (byKey[C.key(x)] || byPkg[x.p] || { l: x.p }).l;

  // ---- what is on screen -------------------------------------------------------------
  const ui = { editing: false, drawer: null, sheet: null, query: '', dq: '' };

  function iconHtml(a, l) {
    return '<span class="ic" aria-hidden="true">' + esc((l || '?').charAt(0).toUpperCase()) +
      '<img src="' + esc(iconUrl(a)) + '" alt="" loading="lazy" onerror="this.remove()"></span>';
  }

  function cells(a) {
    const today = status.usage ? '<span class="today">' + C.fmtMins(usage[a.p] || 0) + '</span>' : '<span class="today off">–</span>';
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
      return { lb: 'SCREEN TIME', val: C.fmtMins(C.sumMins(usage, C.SELF)), ft: 'today' };
    }
    return { lb: '', val: '' };
  }

  function renderTiles() {
    $('tiles').innerHTML = state.boxes.map((k, i) => {
      const b = boxData(k);
      const foot = b.bar != null
        ? '<span class="bar"><i><b class="' + (b.blue ? 'blue' : '') + '" style="width:' + Math.max(0, Math.min(100, b.bar)) + '%"></b></i></span>'
        : '<span class="ft' + (b.up ? ' up' : '') + '">' + esc(b.ft || '') + '</span>';
      const aria = ui.editing ? 'Change the ' + b.lb.toLowerCase() + ' box' : b.lb.toLowerCase() + ' ' + b.val + (b.unit ? ' ' + b.unit : '') + (b.ft ? ', ' + b.ft : '');
      return '<button type="button" class="box' + (ui.editing ? ' edit' : '') + '" data-act="box" data-i="' + i + '" aria-label="' + esc(aria) + '">' +
        '<span class="lb">' + esc(b.lb) + '</span>' +
        '<span class="val">' + esc(b.val) + (b.unit ? '<span class="unit">' + esc(b.unit) + '</span>' : '') + '</span>' + foot +
      '</button>';
    }).join('');
  }

  function renderFavs() {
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
      '<div class="cols"><span class="grow">FAVORITES</span><span class="c-today">TODAY</span><span class="c-new">NEW</span></div>';

    const shown = state.favs.map((f, i) => ({ f: f, i: i })).filter((x) => state.filter === 'all' || x.f.g === state.filter);
    if (!shown.length) {
      list.innerHTML = '<div class="empty">' + (state.favs.length
        ? 'Nothing in ' + C.GROUP_NAME[state.filter] + ' yet. Tap the pencil, then tap an app’s tag to move it here.'
        : 'No favorites yet. Tap the pencil to add your apps.') + '</div>';
      return;
    }
    list.innerHTML = shown.map((x) => rowHtml(x.f, label(x.f), C.GROUP_TAG[x.f.g], 'data-act="fav" data-i="' + x.i + '" data-lp="fav"')).join('');
    list.scrollTop = keep;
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
    const dl = $('dlist');
    const keep = dl.scrollTop;
    if (!list.length) {
      dl.innerHTML = '<div class="empty">' + (apps.length ? 'No apps match “' + esc(ui.dq) + '”.' : 'No apps found.') + '</div>';
      return;
    }
    const favs = {};
    state.favs.forEach((f) => { favs[C.key(f)] = true; });
    const act = m === 'browse' ? 'dopen' : 'dpick';
    dl.innerHTML = list.map((a) => {
      const k = C.key(a);
      if (m === 'fav') {
        return favs[k]
          ? rowHtml(a, a.l, '', 'data-act="none" aria-disabled="true"', '<span class="added">' + svg(I.check, 16, 2.4) + 'Added</span>')
          : rowHtml(a, a.l, '', 'data-act="dpick" data-k="' + esc(k) + '"', '<span class="added" style="color:var(--soft)">' + svg(I.add, 16, 2.4) + 'Add</span>');
      }
      return rowHtml(a, a.l, '', 'data-act="' + act + '" data-k="' + esc(k) + '"' + (m === 'browse' ? ' data-lp="app"' : ''));
    }).join('');
    dl.scrollTop = keep;
  }

  function renderSheet() {
    const s = ui.sheet;
    if (!s) return;
    let h = '<div class="grab"></div>';
    const srow = (act, text, cls, sub, attrs) =>
      '<button type="button" class="srow ' + (cls || '') + '" data-act="' + act + '"' + (attrs || '') + '><span>' + text + '</span>' + (sub || '') + '</button>';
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
        perm('s-usage', 'App usage for TODAY and screen time', status.usage) +
        perm('s-notif', 'Notification counts for NEW', status.notif) +
        perm('s-contacts', 'Contacts in search', status.contacts) +
        srow('s-home', status.isDefault ? 'Ticker is your home app' : 'Make Ticker your home app', '', status.isDefault ? '<span class="sub ok">On</span>' : '<span class="sub go">Set</span>') +
        srow('s-android', 'Android settings') +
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
    $('drawer').hidden = false;
    $('dlist').scrollTop = 0;
    renderDrawer();
  }
  function closeDrawer() {
    ui.drawer = null;
    $('drawer').hidden = true;
    $('dq').blur();
  }
  function openSheet(s) {
    ui.sheet = s;
    renderSheet();
    $('scrim').hidden = false;
    $('sheet').hidden = false;
  }
  function closeSheet() {
    ui.sheet = null;
    $('scrim').hidden = true;
    $('sheet').hidden = true;
  }
  function clearSearch() {
    ui.query = '';
    $('q').value = '';
    $('q').blur();
    renderResults();
  }
  function setEditing(on) {
    ui.editing = on;
    if (on) { closeSheet(); clearSearch(); }
    renderAll();
  }
  function goHome() {
    closeSheet();
    closeDrawer();
    clearSearch();
    ui.editing = false;
    $('list').scrollTop = 0;
    renderAll();
  }
  function goBack() {
    if (ui.sheet) closeSheet();
    else if (ui.drawer) closeDrawer();
    else if (ui.query) clearSearch();
    else if (ui.editing) setEditing(false);
  }

  function launch(a) {
    if (!a) return;
    if (call('launch', a.p, a.c) === false) toast('Could not open ' + label(a));
  }

  function refresh() {
    loadLive();
    renderAll();
  }

  // ---- taps ---------------------------------------------------------------------------
  function act(name, el) {
    const i = Number(el.dataset.i);
    const k = el.dataset.k;
    switch (name) {
      case 'alarms': call('open', 'alarms'); break;
      case 'settings': openSheet({ type: 'settings' }); break;
      case 'edit': setEditing(true); break;
      case 'done': setEditing(false); break;
      case 'filter': state.filter = el.dataset.f; save(); renderFavs(); break;
      case 'hidehint': state.hint = false; save(); renderFavs(); break;

      case 'box': {
        const kind = state.boxes[i];
        if (ui.editing) {
          state.boxes[i] = C.nextBox(state.boxes, i);
          save();
          renderTiles();
        } else if (kind === 'battery') call('open', 'battery');
        else if (kind === 'alarm') call('open', 'alarms');
        else if (kind === 'storage') call('open', 'storage');
        else if (kind === 'new') { if (status.notif) call('shade'); else openSheet({ type: 'settings' }); }
        else if (kind === 'screen') { if (status.usage) call('open', 'wellbeing'); else openSheet({ type: 'settings' }); }
        break;
      }

      case 'fav': launch(state.favs[i]); break;
      case 'rm': state.favs.splice(i, 1); save(); renderFavs(); break;
      case 'grp': state.favs[i].g = C.cycle(C.GROUPS, state.favs[i].g); save(); renderFavs(); break;
      case 'up': state.favs = C.move(state.favs, i, -1); save(); renderFavs(); break;
      case 'down': state.favs = C.move(state.favs, i, 1); save(); renderFavs(); break;
      case 'add': openDrawer('fav'); break;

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
          toast('Added ' + a.l);
          renderFavs();
          renderDrawer();
        } else if (ui.drawer.mode === 'dock') {
          state.dock[ui.drawer.slot] = { p: a.p, c: a.c };
          save();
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
      case 's-accent': state.accent = el.dataset.c; save(); renderAll(); break;
      case 's-usage': call('open', 'usage'); break;
      case 's-notif': call('open', 'notif'); break;
      case 's-contacts': if (status.contacts) toast('Contacts are already on'); else call('askContacts'); break;
      case 's-home': call('open', 'home'); break;
      case 's-android': call('open', 'settings'); break;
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
  function cancelLp() { clearTimeout(lpTimer); lpTimer = null; lpEl = null; }
  document.addEventListener('pointerdown', (e) => {
    swallow = false;
    cancelLp();
    const el = e.target.closest('[data-lp]');
    if (!el || ui.editing) return;
    lpEl = el; lpX = e.clientX; lpY = e.clientY;
    lpTimer = setTimeout(() => {
      const target = lpEl;
      lpTimer = null; lpEl = null;
      if (!target || !target.isConnected) return;
      swallow = true;
      call('haptic');
      longPress(target);
    }, 450);
  });
  document.addEventListener('pointermove', (e) => { if (lpEl && Math.hypot(e.clientX - lpX, e.clientY - lpY) > 10) cancelLp(); });
  document.addEventListener('pointerup', () => { if (lpTimer) cancelLp(); });
  document.addEventListener('pointercancel', cancelLp);
  document.addEventListener('scroll', cancelLp, true);
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('click', (e) => {
    if (swallow) { swallow = false; e.preventDefault(); return; }
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    act(el.dataset.act, el);
  });
  $('scrim').addEventListener('click', closeSheet);

  // Swipe up for all apps, swipe down for notifications.
  let sx = 0;
  let sy = 0;
  let sOk = false;
  $('home').addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    sx = t.clientX; sy = t.clientY;
    sOk = e.touches.length === 1 && !ui.query && !e.target.closest('.list, .results, input');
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
      else if (name === 'notifs') { notifs = status.notif ? ask('notifs', {}) : {}; renderTiles(); renderFavs(); renderDrawer(); }
      else if (name === 'resume' || name === 'perm') refresh();
      else if (name === 'home') goHome();
      else if (name === 'back') goBack();
    }
  };

  // ---- start --------------------------------------------------------------------------
  loadApps();
  loadLive();
  renderAll();
  setInterval(() => {
    const c = C.clock(new Date());
    if (c.time + c.ampm !== lastMinute) renderHead();
  }, 1000);
  setInterval(() => { if (!document.hidden) refresh(); }, 60000);
})();
