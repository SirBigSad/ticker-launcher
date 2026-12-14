// Checks the home screen logic in src/core.js. Run: node tests/check.js
'use strict';
const assert = require('assert');
const C = require('../src/core.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed += 1; } catch (e) { console.error('FAIL: ' + name + '\n  ' + e.message); process.exitCode = 1; }
}

const apps = C.sortApps([
  { p: 'com.sirbigsad.crmoffline', c: 'com.sirbigsad.crmoffline.MainActivity', l: 'CRM Offline' },
  { p: 'com.sirbigsad.mailsorter', c: 'com.sirbigsad.mailsorter.MainActivity', l: 'Mail Sorter' },
  { p: 'com.sirbigsad.castaways', c: 'com.sirbigsad.castaways.MainActivity', l: 'Castaways' },
  { p: 'com.sirbigsad.tickerlauncher', c: 'com.sirbigsad.tickerlauncher.MainActivity', l: 'Ticker' },
  { p: 'com.android.chrome', c: 'com.google.android.apps.chrome.Main', l: 'Chrome' },
  { p: 'com.google.android.calendar', c: 'com.android.calendar.AllInOneActivity', l: 'Calendar' },
  { p: 'com.google.android.apps.maps', c: 'com.google.android.maps.MapsActivity', l: 'Maps' }
]);

test('bad or missing saved settings give the defaults', () => {
  assert.deepStrictEqual(C.load(null), C.defaults());
  assert.deepStrictEqual(C.load('{not json'), C.defaults());
  assert.deepStrictEqual(C.load('"text"'), C.defaults());
});

test('saved settings keep only valid values', () => {
  const s = C.load(JSON.stringify({
    favs: [{ p: 'a', c: 'a.Main', g: 'work' }, { p: 'a', c: 'a.Main', g: 'personal' }, { p: '', c: 'x' }, { p: 'b', c: 'b.Main', g: 'nope' }],
    dock: [{ p: 'd', c: 'd.Main' }, 'junk'],
    boxes: ['battery', 'bogus', ['new', 'new', 'steps']],
    filter: 'personal',
    accent: '#ff0000',
    hint: false
  }));
  assert.deepStrictEqual(s.favs, [{ p: 'a', c: 'a.Main', g: 'work' }, { p: 'b', c: 'b.Main', g: 'projects' }]);
  assert.deepStrictEqual(s.dock, [{ p: 'd', c: 'd.Main' }, null, null, null]);
  assert.deepStrictEqual(s.boxes, [['battery'], ['alarm'], ['new', 'steps']], 'old single boxes become stacks');
  assert.strictEqual(s.filter, 'personal');
  assert.strictEqual(s.accent, C.ACCENTS[0]);
  assert.strictEqual(s.hint, false);
});

test('first start makes your own apps the favorites and fills the dock', () => {
  const s = C.seed(C.defaults(), apps, {
    phone: { p: 'com.google.android.dialer', c: 'com.google.android.dialer.Main' },
    browser: { p: 'com.android.chrome', c: 'com.google.android.apps.chrome.Main' }
  });
  assert.deepStrictEqual(s.favs.map((f) => f.p), ['com.sirbigsad.castaways', 'com.sirbigsad.crmoffline', 'com.sirbigsad.mailsorter']);
  assert.deepStrictEqual(s.favs.map((f) => f.g), ['projects', 'work', 'personal']);
  assert.strictEqual(s.dock[0].p, 'com.google.android.dialer');
  assert.strictEqual(s.dock[1], null);
  assert.strictEqual(s.dock[2].p, 'com.android.chrome');
  assert.strictEqual(s.seeded, true);
  const again = C.seed(Object.assign(C.defaults(), { seeded: true, favs: [] }), apps, {});
  assert.deepStrictEqual(again.favs, [], 'seeding only happens once');
});

test('uninstalled apps drop out and renamed start screens are followed', () => {
  const s = C.defaults();
  s.favs = [
    { p: 'com.sirbigsad.crmoffline', c: 'com.sirbigsad.crmoffline.OldActivity', g: 'work' },
    { p: 'gone.app', c: 'gone.app.Main', g: 'projects' }
  ];
  s.dock = [{ p: 'gone.app', c: 'gone.app.Main' }, { p: 'com.android.chrome', c: 'com.google.android.apps.chrome.Main' }, null, null];
  C.prune(s, apps);
  assert.deepStrictEqual(s.favs, [{ p: 'com.sirbigsad.crmoffline', c: 'com.sirbigsad.crmoffline.MainActivity', g: 'work' }]);
  assert.strictEqual(s.dock[0], null);
  assert.strictEqual(s.dock[1].p, 'com.android.chrome');
  const untouched = C.prune(C.load(JSON.stringify({ favs: [{ p: 'x', c: 'x.M', g: 'work' }] })), []);
  assert.strictEqual(untouched.favs.length, 1, 'an empty app list never wipes favorites');
});

test('minutes read like 1h 12m', () => {
  assert.strictEqual(C.fmtMins(0), '0m');
  assert.strictEqual(C.fmtMins(25), '25m');
  assert.strictEqual(C.fmtMins(72), '1h 12m');
  assert.strictEqual(C.fmtMins(120), '2h 0m');
  assert.strictEqual(C.fmtMins(undefined), '0m');
});

test('the clock and date', () => {
  const c = C.clock(new Date(2026, 11, 12, 17, 54));
  assert.deepStrictEqual(c, { time: '5:54', ampm: 'PM', date: 'Saturday, Dec 12' });
  assert.strictEqual(C.clock(new Date(2026, 11, 12, 0, 5)).time, '12:05');
  assert.strictEqual(C.clock(new Date(2026, 11, 12, 0, 5)).ampm, 'AM');
});

test('next alarm says which day', () => {
  const now = new Date(2026, 11, 12, 17, 54).getTime();
  assert.strictEqual(C.alarm(0, now), null);
  assert.deepStrictEqual(C.alarm(new Date(2026, 11, 12, 21, 0).getTime(), now), { time: '9:00', ampm: 'PM', day: 'Today' });
  assert.strictEqual(C.alarm(new Date(2026, 11, 13, 6, 0).getTime(), now).day, 'Tomorrow');
  assert.strictEqual(C.alarm(new Date(2026, 11, 14, 6, 0).getTime(), now).day, 'Monday');
  assert.strictEqual(C.alarm(new Date(2026, 11, 25, 6, 0).getTime(), now).day, 'Dec 25');
});

test('cycling and moving', () => {
  assert.strictEqual(C.cycle(C.GROUPS, 'work'), 'projects');
  assert.strictEqual(C.cycle(C.GROUPS, 'personal'), 'work');
  assert.strictEqual(C.cycle(C.BOXES, 'data'), 'battery');
  assert.strictEqual(C.nextBox(['battery', 'alarm', 'new'], 1), 'storage', 'skips kinds already shown');
  assert.strictEqual(C.nextBox(['battery', 'data', 'new'], 1), 'alarm', 'wraps around');
  assert.deepStrictEqual(C.move([1, 2, 3], 0, 1), [2, 1, 3]);
  assert.deepStrictEqual(C.move([1, 2, 3], 0, -1), [1, 2, 3]);
  assert.deepStrictEqual(C.move([1, 2, 3], 2, 1), [1, 2, 3]);
});

test('search puts the best match first', () => {
  assert.deepStrictEqual(C.search(apps, 'ma').map((a) => a.l), ['Mail Sorter', 'Maps']);
  assert.deepStrictEqual(C.search(apps, 'sorter').map((a) => a.l), ['Mail Sorter']);
  assert.deepStrictEqual(C.search(apps, 'ms').map((a) => a.l), ['Mail Sorter']);
  assert.deepStrictEqual(C.search(apps, '  '), []);
  assert.strictEqual(C.search(apps, 'a', 2).length, 2);
});

test('totals leave out the launcher itself', () => {
  assert.deepStrictEqual(C.sumCounts({ a: 4, b: 0, c: 2, [C.SELF]: 9 }, C.SELF), { total: 6, apps: 2 });
  assert.strictEqual(C.sumMins({ a: 30, b: 45, [C.SELF]: 100 }, C.SELF), 75);
});

test('groups are guessed from app names', () => {
  assert.strictEqual(C.guessGroup('CRM Offline'), 'work');
  assert.strictEqual(C.guessGroup('Mail Sorter'), 'personal');
  assert.strictEqual(C.guessGroup('Castaways'), 'projects');
});

test('trend compares today with the same time on past days', () => {
  assert.deepStrictEqual(C.trend(0, [0, 0, 0]), { label: '–', dir: 'flat' });
  assert.deepStrictEqual(C.trend(5, [0, 0, 0.5]), { label: '▲ new', dir: 'up' });
  assert.deepStrictEqual(C.trend(12, [10, 10, 10, 10, 10, 10, 10]), { label: '▲ 20%', dir: 'up' });
  assert.deepStrictEqual(C.trend(6, [10, 10]), { label: '▼ 40%', dir: 'down' });
  assert.deepStrictEqual(C.trend(10, [10]), { label: '0%', dir: 'flat' });
  assert.strictEqual(C.trend(500, [2, 2]).label, '▲ 999%', 'big jumps are capped');
});

test('spark draws inside its box', () => {
  assert.strictEqual(C.spark([1], 40, 20), '');
  const pts = C.spark([0, 5, 10], 40, 20).split(' ').map((p) => p.split(',').map(Number));
  assert.deepStrictEqual(pts[0], [0, 18]);
  assert.deepStrictEqual(pts[2], [40, 2]);
  pts.forEach(([x, y]) => assert.ok(x >= 0 && x <= 40 && y >= 0 && y <= 20));
  assert.strictEqual(C.spark([0, 0, 0], 40, 20), '0,18 20,18 40,18');
});

test('day-by-day totals leave out the launcher', () => {
  const hist = { a: { c: [1, 2, 3, 4, 5, 6, 7] }, b: { c: [1, 1, 1, 1, 1, 1, 1] }, [C.SELF]: { c: [9, 9, 9, 9, 9, 9, 9] } };
  assert.deepStrictEqual(C.sumSeries(hist, C.SELF, 'c'), [2, 3, 4, 5, 6, 7, 8]);
  assert.deepStrictEqual(C.sumSeries({}, C.SELF, 'c'), [0, 0, 0, 0, 0, 0, 0]);
});

test('notification times and backup labels', () => {
  const now = new Date(2026, 11, 12, 21, 30).getTime();
  assert.strictEqual(C.ago(now - 20000, now), 'now');
  assert.strictEqual(C.ago(now - 5 * 60000, now), '5m');
  assert.strictEqual(C.ago(now - 3 * 3600000, now), '3h');
  assert.strictEqual(C.ago(now - 2 * 86400000, now), '2d');
  assert.strictEqual(C.backupLabel(0, now), 'No backup yet');
  assert.strictEqual(C.backupLabel(now - 30000, now), 'Backed up just now');
  assert.strictEqual(C.backupLabel(new Date(2026, 11, 12, 21, 12).getTime(), now), 'Backed up today at 9:12 PM');
  assert.strictEqual(C.backupLabel(new Date(2026, 11, 11, 8, 5).getTime(), now), 'Backed up yesterday at 8:05 AM');
  assert.strictEqual(C.backupLabel(new Date(2026, 11, 8, 8, 5).getTime(), now), 'Backed up Dec 8');
});

test('A to Z sections', () => {
  assert.strictEqual(C.sectionOf('maps'), 'M');
  assert.strictEqual(C.sectionOf('7-Eleven'), '#');
  assert.strictEqual(C.sectionOf('Élan'), '#');
  assert.strictEqual(C.LETTERS.length, 27);
});

test('backup settings are kept and checked', () => {
  const s = C.load(JSON.stringify({ backup: { auto: false, last: 1234 }, haptics: false }));
  assert.deepStrictEqual(s.backup, { auto: false, last: 1234 });
  assert.strictEqual(s.haptics, 'off', 'old on/off setting carries over');
  assert.strictEqual(C.load(JSON.stringify({ haptics: true })).haptics, 'light');
  assert.strictEqual(C.load(JSON.stringify({ haptics: 'strong' })).haptics, 'strong');
  assert.strictEqual(C.load(JSON.stringify({ haptics: 'loud' })).haptics, 'light');
  assert.deepStrictEqual(C.load(JSON.stringify({ backup: 'x' })).backup, { auto: true, last: 0 });
});

test('folders are kept, cleaned and pruned', () => {
  const s = C.load(JSON.stringify({ favs: [
    { id: 'f1', name: '  Truck tools  ', g: 'work', apps: [{ p: 'a', c: 'a.M' }, { p: 'a', c: 'a.M' }, { p: '', c: 'x' }] },
    { id: 'f1', name: 'dupe', apps: [] },
    { id: 'f2', name: '', g: 'nope', apps: [] },
    { p: 'b', c: 'b.M', g: 'personal' }
  ] }));
  assert.deepStrictEqual(s.favs, [
    { id: 'f1', name: 'Truck tools', g: 'work', apps: [{ p: 'a', c: 'a.M' }], cover: false },
    { id: 'f2', name: 'Folder', g: 'projects', apps: [], cover: false },
    { p: 'b', c: 'b.M', g: 'personal' }
  ]);
  const st = C.defaults();
  st.favs = [{ id: 'f', name: 'F', g: 'work', apps: [{ p: 'gone.app', c: 'x' }, { p: 'com.sirbigsad.crmoffline', c: 'old' }] }];
  C.prune(st, apps);
  assert.deepStrictEqual(st.favs[0].apps, [{ p: 'com.sirbigsad.crmoffline', c: 'com.sirbigsad.crmoffline.MainActivity' }]);
  assert.strictEqual(C.isFolder(st.favs[0]), true);
  assert.strictEqual(C.isFolder({ p: 'a', c: 'b' }), false);
  assert.strictEqual(C.load(JSON.stringify({ favs: [{ id: 'x', name: 'X', apps: [], cover: true }] })).favs[0].cover, true);
});

test('new box kinds are allowed', () => {
  assert.deepStrictEqual(C.load(JSON.stringify({ boxes: ['event', 'weather', 'data'] })).boxes, [['event'], ['weather'], ['data']]);
  const st = C.load(JSON.stringify({ boxes: [['battery', 'weather', 'steps', 'data', 'event'], ['alarm'], ['new']], boxPos: [9, 0, -2] }));
  assert.deepStrictEqual(st.boxes[0], ['battery', 'weather', 'steps', 'data'], 'a stack holds up to 4');
  assert.deepStrictEqual(st.boxPos, [3, 0, 0]);
  assert.deepStrictEqual(C.toggleStack(['battery'], 'weather'), ['battery', 'weather']);
  assert.deepStrictEqual(C.toggleStack(['battery', 'weather'], 'battery'), ['weather']);
  assert.deepStrictEqual(C.toggleStack(['battery'], 'battery'), ['battery'], 'never empty');
  assert.deepStrictEqual(C.toggleStack(['a', 'b', 'c', 'd'], 'e'), ['a', 'b', 'c', 'd'], 'full');
  assert.strictEqual(C.nextBox(['battery', 'alarm', 'new'], 2), 'storage');
});

test('calendar, weather, data and step boxes read well', () => {
  const now = new Date(2026, 11, 12, 21, 30).getTime();
  assert.deepStrictEqual(C.eventBox({ title: 'Dentist', begin: new Date(2026, 11, 14, 14, 30).getTime(), allDay: false }, now), { val: '2:30', unit: 'PM', ft: 'Monday · Dentist' });
  assert.deepStrictEqual(C.eventBox({ title: 'Call', begin: new Date(2026, 11, 12, 22, 0).getTime(), allDay: false }, now), { val: '10:00', unit: 'PM', ft: 'Call' });
  assert.deepStrictEqual(C.eventBox({ title: 'Meeting', begin: now - 60000, allDay: false }, now), { val: 'Now', unit: '', ft: 'Meeting' });
  assert.deepStrictEqual(C.eventBox({ title: 'Holiday', begin: Date.UTC(2026, 11, 13), allDay: true }, now), { val: 'All day', unit: '', ft: 'Tomorrow · Holiday' });
  assert.strictEqual(C.eventBox({}, now), null);
  assert.strictEqual(C.weatherText(3), 'Cloudy');
  assert.strictEqual(C.weatherText(63), 'Rain');
  assert.strictEqual(C.weatherText(999), 'Storms');
  assert.deepStrictEqual(C.fmtBytes(512 * 1024), { v: '512', u: 'KB' });
  assert.deepStrictEqual(C.fmtBytes(5.25 * 1048576), { v: '5.3', u: 'MB' });
  assert.deepStrictEqual(C.fmtBytes(340 * 1048576), { v: '340', u: 'MB' });
  assert.deepStrictEqual(C.fmtBytes(1.24 * 1073741824), { v: '1.2', u: 'GB' });
  assert.strictEqual(C.fmtCount(6412), '6,412');
  assert.strictEqual(C.fmtCount(1234567), '1,234,567');
});

test('apps are sorted into groups, and your own pick wins', () => {
  assert.strictEqual(C.catOf({ p: 'com.spotify.music', l: 'Spotify' }), 'media');
  assert.strictEqual(C.catOf({ p: 'x.y', l: 'Whatever', cat: 6 }), 'travel');
  assert.strictEqual(C.catOf({ p: 'x.y', l: 'Whatever', cat: 0 }), 'games');
  assert.strictEqual(C.catOf({ p: 'com.samsung.android.messaging', l: 'Messages' }), 'social');
  assert.strictEqual(C.catOf({ p: 'com.android.vending', l: 'Play Store' }), 'tools');
  assert.strictEqual(C.catOf({ p: 'com.google.android.apps.maps', l: 'Google Maps' }), 'travel');
  assert.strictEqual(C.catOf({ p: 'com.sirbigsad.crmoffline', l: 'CRM Offline' }), 'mine');
  assert.strictEqual(C.catOf({ p: 'com.foo', l: 'Foo', sys: true }), 'tools');
  assert.strictEqual(C.catOf({ p: 'com.foo', l: 'Foo' }), 'other');
  assert.strictEqual(C.catOf({ p: 'com.spotify.music', l: 'Spotify' }, { 'com.spotify.music': 'work' }), 'work');
  assert.strictEqual(C.catOf({ p: 'com.spotify.music', l: 'Spotify' }, { 'com.spotify.music': 'junk' }), 'media');
  const s = C.load(JSON.stringify({ cats: { 'a.b': 'games', 'c.d': 'nope', 'e.f': 'mine' } }));
  assert.deepStrictEqual(s.cats, { 'a.b': 'games', 'e.f': 'mine' });
  assert.deepStrictEqual(C.load(JSON.stringify({ cats: ['x'] })).cats, {});
  const st = C.load(JSON.stringify({ cats: { 'com.android.chrome': 'work', 'gone.app': 'media' } }));
  C.prune(st, apps);
  assert.deepStrictEqual(st.cats, { 'com.android.chrome': 'work' });
});

test('search does math', () => {
  const v = (q) => { const r = C.calc(q); return r ? r.value : null; };
  assert.strictEqual(v('2+2'), 4);
  assert.strictEqual(v('12 x 3.5'), 42);
  assert.strictEqual(v('50 + 10%'), 55);
  assert.strictEqual(v('80 - 25%'), 60);
  assert.strictEqual(v('15% of 80'), 12);
  assert.strictEqual(v('2^10'), 1024);
  assert.strictEqual(v('sqrt(16)+1'), 5);
  assert.strictEqual(v('2(3+4)'), 14);
  assert.strictEqual(v('1,250 * 4'), 5000);
  assert.strictEqual(v('-3 * -2'), 6);
  assert.strictEqual(v('2 + 3 * 4'), 14);
  assert.strictEqual(v('2 - 3 - 4'), -5);
  assert.strictEqual(v('2 ^ 3 ^ 2'), 512);
  assert.strictEqual(C.calc('2^10').text, '1,024');
  ['2024', '-5', '5/0', '10%', 'spotify', '555-1234', '(2+3', '2+', 'alert(1)'].forEach((q) => assert.strictEqual(C.calc(q), null, q));
});

test('search converts units', () => {
  const to = (q) => { const r = C.convert(q); return r ? r.to : null; };
  assert.strictEqual(to('5 mi to km'), '8.047 km');
  assert.strictEqual(to('70f'), '21.1°C');
  assert.strictEqual(to('30 c to f'), '86°F');
  assert.strictEqual(to('2 cups in ml'), '473.2 mL');
  assert.strictEqual(to("5'10"), '177.8 cm');
  assert.strictEqual(to('100 km'), '62.14 mi');
  assert.strictEqual(to('10 kg'), '22.05 lb');
  assert.strictEqual(to('90 min'), '1.5 hr');
  assert.strictEqual(to('5 fl oz to ml'), '147.9 mL');
  assert.strictEqual(to('1 day'), '24 hr');
  assert.strictEqual(C.convert('1 ton in tonnes').from, '1 ton');
  ['5 m to kg', '8 s', 'spotify', '5', 'mi to km'].forEach((q) => assert.strictEqual(C.convert(q), null, q));
});

test('search finds settings pages', () => {
  const k = (q) => C.settingsSearch(q).map((s) => s.k);
  assert.deepStrictEqual(k('wifi').slice(0, 1), ['wifi']);
  assert.deepStrictEqual(k('turn on bluetooth').slice(0, 1), ['bluetooth']);
  assert.deepStrictEqual(k('bright').slice(0, 1), ['display']);
  assert.deepStrictEqual(k('lock').slice(0, 1), ['security']);
  assert.deepStrictEqual(k('backup').slice(0, 1), ['ticker']);
  assert.deepStrictEqual(k('w'), []);
  assert.deepStrictEqual(k('spotify'), []);
});

test('Orbit settings keep only valid values', () => {
  const d = C.defaults();
  assert.deepStrictEqual(d.edge, ['pinned', 'now', 'mine', 'social']);
  assert.deepStrictEqual(d.theme, { auto: true, pattern: true, month: 0 });
  const s = C.load(JSON.stringify({ edge: ['social', 'junk', 'social', 'media', 'tools', 'games'], group: 'nope',
    theme: { auto: false, pattern: false, month: 13 }, tips: false, replies: ['  Hi  ', '', 7], recent: ['a', 'a', ' b ', 3] }));
  assert.deepStrictEqual(s.edge, ['pinned', 'now', 'social', 'media'], 'For now joins the edge once');
  assert.deepStrictEqual(C.load(JSON.stringify({ edge: ['pinned', 'social'], nowEdge: true })).edge, ['pinned', 'social'], 'and stays off if you take it off');
  assert.strictEqual(C.load(JSON.stringify({ group: 'now' })).group, 'now');
  assert.strictEqual(s.group, 'pinned');
  assert.deepStrictEqual(s.theme, { auto: false, pattern: false, month: 0 });
  assert.strictEqual(s.tips, false);
  assert.deepStrictEqual(s.replies, ['Hi']);
  assert.deepStrictEqual(s.recent, ['a', 'b']);
  assert.strictEqual(C.load(JSON.stringify({ theme: { month: 7 } })).theme.month, 7);
});

test('monthly colors follow the month unless one is kept', () => {
  assert.strictEqual(C.THEMES.length, 12);
  assert.strictEqual(C.themeFor(C.defaults(), new Date(2026, 11, 13)).name, 'Evergreen');
  assert.strictEqual(C.themeFor(C.defaults(), new Date(2027, 0, 1)).name, 'Frost');
  assert.strictEqual(C.themeFor({ theme: { auto: false, month: 6 } }, new Date(2026, 11, 13)).name, 'Sunshine');
  assert.strictEqual(C.themeFor({ theme: { auto: true, month: 6 } }, new Date(2026, 9, 2)).name, 'Pumpkin');
  C.THEMES.forEach((th) => { assert.ok(C.MOTIFS[th.motif] && C.MOTIFS[th.motif2], th.key); assert.ok(/^#[0-9A-F]{6}$/.test(th.acc), th.key); });
  const p = C.pattern(C.THEMES[0], 400);
  assert.strictEqual(p.length, 10);
  assert.ok(p[0].inner.indexOf('{c}') < 0 && p[0].inner.indexOf('#A9D8FF') >= 0);
});

test('the wheel is laid out from the bottom-right corner', () => {
  const g = C.wheel(390, 844);
  assert.deepStrictEqual([g.cx, g.cy, g.r2], [330, 784, 212]);
  const p = C.polar(g, g.r2, 270);
  assert.ok(Math.abs(p.x - 330) < 0.01 && Math.abs(p.y - 572) < 0.01);
  assert.strictEqual(C.wheel(300, 700).s, 0.86);
  assert.strictEqual(C.slotAngle(0, 0), 186);
  assert.strictEqual(C.slotAngle(2, 1), 207);
  assert.strictEqual(C.slotFade(200), 1);
  assert.strictEqual(C.slotFade(150), 0);
  assert.ok(C.slotFade(170) > 0 && C.slotFade(170) < 1);
  assert.strictEqual(C.maxOffset(3), 0);
  assert.strictEqual(C.maxOffset(9), 4);
  const q = C.polar(g, g.r2, 228);
  assert.strictEqual(C.slotAt(g, q.x, q.y, 0, 5), 2);
  assert.strictEqual(C.slotAt(g, q.x, q.y, 2, 9), 4);
  assert.strictEqual(C.slotAt(g, q.x, q.y, 0, 1), 1);
});

test('edge groups and group rings', () => {
  const counts = { mine: 5, social: 3, media: 0, tools: 2 };
  assert.deepStrictEqual(C.edgeGroups(C.defaults(), counts), ['pinned', 'mine', 'social']);
  assert.deepStrictEqual(C.edgeGroups({ edge: [] }, counts), ['pinned', 'mine', 'social', 'tools']);
  const list = [{ p: 'com.spotify.music', l: 'Spotify' }, { p: 'com.google.android.youtube', l: 'YouTube' }, { p: 'x.photos', l: 'Photos' }];
  assert.deepStrictEqual(C.groupApps(list, {}, 'media', { 'com.google.android.youtube': 50 }).map((a) => a.l), ['YouTube', 'Photos', 'Spotify']);
  assert.deepStrictEqual(C.addRecent(['b', 'a'], ' a '), ['a', 'b']);
  assert.strictEqual(C.addRecent(['1', '2', '3', '4', '5', '6'], 'x').length, 6);
});

const GL = require('../src/glyphs.js');

test('every app on the list has a drawing, and every drawing is plain path data', () => {
  Object.keys(GL.MAP).forEach((n) => {
    const v = GL.MAP[n];
    (Array.isArray(v) ? v : [v]).forEach((k) => assert.ok(GL.G[k], n + ' -> ' + k));
  });
  GL.KEYWORDS.forEach((k) => assert.ok(GL.G[k[1]], k[1]));
  Object.keys(GL.CAT).forEach((c) => assert.ok(GL.G[GL.CAT[c]], c));
  Object.keys(GL.G).forEach((k) => GL.G[k].forEach((d) => assert.ok(/^[MmLlHhVvCcSsQqTtAaZz0-9 .,\-]*$/.test(d), k)));
  assert.ok(Object.keys(GL.MAP).length >= 230);
});

test('apps find their own drawing by name, and twins by maker', () => {
  assert.strictEqual(GL.find("Domino's"), 'pizza');
  assert.strictEqual(GL.find('Pokémon GO'), 'footprints');
  assert.strictEqual(GL.find('  mail sorter '), 'sorter');
  assert.strictEqual(GL.find('Calendar', 'com.samsung.android.calendar'), 'calendar2');
  assert.strictEqual(GL.find('Calendar', 'com.google.android.calendar'), 'calendar');
  assert.strictEqual(GL.find('Clock', 'com.sec.android.app.clockpackage'), 'clock');
  assert.strictEqual(GL.find('Phone', 'com.samsung.android.dialer'), 'phone');
  assert.strictEqual(GL.find('Phone', 'com.google.android.dialer'), 'dialpad');
  assert.strictEqual(GL.find('Some new app'), '');
});

test('apps not on the list get a guess from their name, then their kind, else nothing', () => {
  assert.strictEqual(GL.guess('Fifth Third Bank'), 'bank');
  assert.strictEqual(GL.guess('Block Blast'), '');
  assert.strictEqual(GL.guess('Zzz', 'games'), 'game');
  assert.strictEqual(GL.guess('Zzz', 'other'), '');
});

test('the icon setting and color blending', () => {
  assert.strictEqual(C.defaults().icons, 'pro');
  assert.strictEqual(C.load(JSON.stringify({ icons: 'original' })).icons, 'original');
  assert.strictEqual(C.load(JSON.stringify({ icons: 'weird' })).icons, 'pro');
  assert.strictEqual(C.mixHex('#000000', '#FFFFFF', 0.5), '#808080');
  assert.strictEqual(C.mixHex('#08140F', '#FF5A5F', 0), '#08140F');
  assert.strictEqual(C.rgba('#FF5A5F', 0.5), 'rgba(255,90,95,0.5)');
});

test('lock screen settings keep only valid values', () => {
  const d = C.defaults().lock;
  assert.deepStrictEqual(d, { on: false, clock: 'big', notif: 'all', replies: true, music: true, priv: [] });
  const l = C.load(JSON.stringify({ lock: { on: true, clock: 'stacked', notif: 'names', replies: false, music: false, priv: ['com.chase.sig.android'] } })).lock;
  assert.deepStrictEqual(l, { on: true, clock: 'stacked', notif: 'names', replies: false, music: false, priv: ['com.chase.sig.android'] });
  const w = C.load(JSON.stringify({ lock: { on: 'yes', clock: 'huge', notif: 'all-of-it', priv: ['com.a', 'com.a', 7, 'bad pkg!', '<x>'] } })).lock;
  assert.deepStrictEqual(w, { on: false, clock: 'big', notif: 'all', replies: true, music: true, priv: ['com.a'] });
});

test('search commands: timers, alarms, calls and texts', () => {
  const at = new Date(2026, 11, 13, 17, 20);
  assert.deepStrictEqual(C.command('timer 10', at), { kind: 'timer', secs: 600, text: '10 minutes' });
  assert.strictEqual(C.command('Set a timer for 90 seconds', at).text, '1 minute 30 seconds');
  assert.strictEqual(C.command('5 min timer', at).secs, 300);
  assert.strictEqual(C.command('timer 2h', at).secs, 7200);
  assert.strictEqual(C.command('timer 0', at), null);
  assert.strictEqual(C.command('timer 99999', at), null);
  assert.deepStrictEqual(C.command('alarm 6:30am', at), { kind: 'alarm', h: 6, m: 30, text: '6:30 AM' });
  assert.deepStrictEqual(C.command('alarm 7pm', at), { kind: 'alarm', h: 19, m: 0, text: '7:00 PM' });
  assert.strictEqual(C.command('alarm 12am', at).h, 0);
  assert.strictEqual(C.command('alarm 18:45', at).h, 18);
  assert.strictEqual(C.command('alarm 6:30', at).text, '6:30 PM', 'no am/pm: the next 6:30 to come round');
  assert.strictEqual(C.command('alarm 6:30', new Date(2026, 11, 13, 23, 0)).text, '6:30 AM');
  assert.strictEqual(C.command('alarm 25:00', at), null);
  assert.deepStrictEqual(C.command('call mom', at), { kind: 'call', rest: 'mom' });
  assert.deepStrictEqual(C.command('Text Mom running late', at), { kind: 'text', rest: 'Mom running late' });
  assert.strictEqual(C.command('spotify', at), null);
  assert.strictEqual(C.command('calculator', at), null);
});

test('search forgives small typos', () => {
  const apps = [{ l: 'Spotify' }, { l: 'Netflix' }, { l: 'YouTube' }, { l: 'Chrome' }, { l: 'Messages' }, { l: 'Cash App' }];
  assert.strictEqual(C.search(apps, 'spotfy', 3)[0].l, 'Spotify');
  assert.strictEqual(C.search(apps, 'yuotube', 3)[0].l, 'YouTube');
  assert.strictEqual(C.search(apps, 'chorme', 3)[0].l, 'Chrome');
  assert.strictEqual(C.search(apps, 'cash', 3)[0].l, 'Cash App', 'exact matches still come first');
  assert.strictEqual(C.search(apps, 'zzzz', 3).length, 0);
  assert.strictEqual(C.search(apps, 'nt', 3).length, 0, 'short words are not guessed at');
  assert.strictEqual(C.search([{ l: 'My Tunes', o: 'Spotify' }], 'spoti', 3)[0].l, 'My Tunes', 'renamed apps are found by their real name');
});

test('names, icons, hidden and paused apps keep only valid values', () => {
  const d = C.defaults();
  assert.deepStrictEqual([d.names, d.glyph, d.hidden, d.pause], [{}, {}, [], { apps: [], secs: 5 }]);
  const s = C.load(JSON.stringify({
    names: { 'com.spotify.music': '  My   music ', 'bad pkg': 'x', 'com.a': '' },
    glyph: { 'com.spotify.music': 'vinyl', 'com.b': 'own', 'com.c': '<svg>' },
    hidden: ['com.tinder', 'com.tinder', 5, 'no way'],
    pause: { apps: ['com.instagram.android', 'x y'], secs: 10 }
  }));
  assert.deepStrictEqual(s.names, { 'com.spotify.music': 'My music' });
  assert.deepStrictEqual(s.glyph, { 'com.spotify.music': 'vinyl', 'com.b': 'own' });
  assert.deepStrictEqual(s.hidden, ['com.tinder']);
  assert.deepStrictEqual(s.pause, { apps: ['com.instagram.android'], secs: 10 });
  assert.strictEqual(C.load(JSON.stringify({ pause: { apps: [], secs: 7 } })).pause.secs, 5);
  const gone = C.prune(Object.assign(C.defaults(), { names: { 'com.gone': 'X', 'com.here': 'Y' }, glyph: { 'com.gone': 'vinyl' }, hidden: ['com.gone', 'com.here'], pause: { apps: ['com.gone'], secs: 5 } }),
    [{ p: 'com.here', c: 'Main', l: 'Here' }]);
  assert.deepStrictEqual([gone.names, gone.glyph, gone.hidden, gone.pause.apps], [{ 'com.here': 'Y' }, {}, ['com.here'], []]);
});

test('For now ranks apps by this hour, with your own launches counted double', () => {
  const z = () => new Array(24).fill(0);
  const hours = { 'com.news': z(), 'com.spotify': z(), 'com.bank': z() };
  hours['com.news'][7] = 10; hours['com.spotify'][8] = 6; hours['com.bank'][19] = 9;
  const apps = [{ p: 'com.news', l: 'News' }, { p: 'com.spotify', l: 'Spotify' }, { p: 'com.bank', l: 'Bank' }, { p: C.SELF, l: 'Ticker' }];
  assert.deepStrictEqual(C.forNow(hours, {}, 7, apps).map((a) => a.l), ['News', 'Spotify']);
  assert.deepStrictEqual(C.forNow(hours, {}, 19, apps).map((a) => a.l), ['Bank']);
  let mine = C.logHour({}, 'com.spotify', 7);
  mine = C.logHour(mine, 'com.spotify', 7);
  mine = C.logHour(mine, 'com.spotify', 7);
  mine = C.logHour(mine, 'com.spotify', 7);
  assert.strictEqual(mine['com.spotify'][7], 4);
  assert.deepStrictEqual(C.forNow(hours, mine, 7, apps).map((a) => a.l), ['Spotify', 'News'], 'apps opened from Ticker count double');
  assert.deepStrictEqual(C.forNow({}, {}, 7, apps), []);
  assert.deepStrictEqual(C.forNow({ 'com.news': [1, 2] }, null, 7, apps), [], 'bad data is ignored');
});

test('living themes: holidays, birthday, weather and evenings', () => {
  const day = (y, m, d) => new Date(y, m - 1, d, 12);
  assert.strictEqual(C.holiday(day(2026, 12, 25)).key, 'xmas');
  assert.strictEqual(C.holiday(day(2026, 10, 31)).name, 'Halloween');
  assert.strictEqual(C.holiday(day(2026, 11, 26)).key, 'thanks');
  assert.strictEqual(C.holiday(day(2027, 11, 25)).key, 'thanks');
  assert.strictEqual(C.holiday(day(2026, 11, 19)), null);
  assert.deepStrictEqual(C.easter(2026), [4, 5]);
  assert.deepStrictEqual(C.easter(2027), [3, 28]);
  assert.strictEqual(C.holiday(day(2026, 5, 10)).key, 'mom');
  assert.strictEqual(C.holiday(day(2026, 6, 21)).key, 'dad');
  assert.strictEqual(C.holiday(day(2026, 12, 13)), null);
  assert.strictEqual(C.holiday(day(2026, 12, 13), '12-13').key, 'bday');
  assert.strictEqual(C.holiday(day(2026, 12, 25), '12-25').key, 'bday', 'your birthday wins');
  const t = C.dressTheme(C.THEMES[6], C.holiday(day(2026, 7, 4)));
  assert.strictEqual(t.holiday, 'Fourth of July');
  assert.strictEqual(t.mcol2, '#6E9BFF');
  assert.strictEqual(t.acc, C.THEMES[6].acc, 'the month keeps its colors');
  assert.strictEqual(C.sky(63), 'rain');
  assert.strictEqual(C.sky(81), 'rain');
  assert.strictEqual(C.sky(73), 'snow');
  assert.strictEqual(C.sky(95), 'storm');
  assert.strictEqual(C.sky(3), '');
  const at = (h, m) => new Date(2026, 11, 13, h, m).getTime();
  const rise = at(7, 40);
  const set = at(16, 50);
  assert.strictEqual(C.dusk(at(12, 0), rise, set), 0);
  assert.strictEqual(C.dusk(at(16, 30), rise, set), 0);
  assert.ok(C.dusk(at(17, 0), rise, set) > 0.3 && C.dusk(at(17, 0), rise, set) < 0.7);
  assert.strictEqual(C.dusk(at(21, 0), rise, set), 1);
  assert.strictEqual(C.dusk(at(3, 0), rise, set), 1);
  assert.strictEqual(C.dusk(at(8, 30), rise, set), 0);
  assert.strictEqual(C.dusk(at(12, 0)), 0, 'no sun times: a typical December day');
  assert.strictEqual(C.dusk(at(22, 0)), 1);
  const L = C.load(JSON.stringify({ living: { holidays: false, weather: false, bday: '13-45' }, depth: false }));
  assert.deepStrictEqual(L.living, { holidays: false, weather: false, evening: true, bday: '' });
  assert.strictEqual(L.depth, false);
  assert.strictEqual(C.load(JSON.stringify({ living: { bday: '03-09' } })).living.bday, '03-09');
  assert.strictEqual(C.defaults().depth, true);
});

test('draw to open: shapes match their own kind, any size, either direction', () => {
  const seg = (pts) => pts.flatMap((q, i, arr) => (i ? Array.from({ length: 12 }, (_, k) => [arr[i - 1][0] + (q[0] - arr[i - 1][0]) * (k + 1) / 12, arr[i - 1][1] + (q[1] - arr[i - 1][1]) * (k + 1) / 12]) : [q]));
  const circle = (r, start) => Array.from({ length: 48 }, (_, i) => { const a = start + i / 47 * Math.PI * 2; return [200 + r * Math.cos(a), 300 + r * Math.sin(a)]; });
  const Z = (s) => seg([[0, 0], [s, 0], [0, s], [s, s]]);
  const check = (s) => seg([[0, s * 0.5], [s * 0.35, s], [s * 1.1, -s * 0.1]]);
  const L = (s) => seg([[0, 0], [0, s], [s * 0.7, s]]);
  const shapes = [{ p: 'loop', pts: C.inkShape(circle(80, 0)) }, { p: 'zig', pts: C.inkShape(Z(120)) }, { p: 'tick', pts: C.inkShape(check(100)) }, { p: 'ell', pts: C.inkShape(L(100)) }];
  assert.strictEqual(shapes[0].pts.length, C.INK_N);
  assert.strictEqual(C.inkMatch(circle(140, 2.2), shapes).p, 'loop', 'a loop started somewhere else, bigger');
  assert.strictEqual(C.inkMatch(Z(60), shapes).p, 'zig');
  assert.strictEqual(C.inkMatch(Z(60).reverse(), shapes).p, 'zig', 'drawn backwards');
  assert.strictEqual(C.inkMatch(check(220), shapes).p, 'tick');
  assert.strictEqual(C.inkMatch(L(50), shapes).p, 'ell');
  assert.strictEqual(C.inkMatch(seg([[0, 0], [100, 100], [0, 100], [100, 0]]), shapes), null, 'an hourglass is none of them');
  assert.strictEqual(C.inkMatch([[1, 1]], shapes), null);
  const st = C.load(JSON.stringify({ draw: [{ p: 'com.a', pts: shapes[0].pts }, { p: 'com.a', pts: shapes[1].pts }, { p: 'bad pkg', pts: shapes[1].pts }, { p: 'com.b', pts: [[0, 0]] }, { p: 'com.c', pts: shapes[0].pts.map(() => [0, 999]) }] }));
  assert.deepStrictEqual(st.draw.map((x) => x.p), ['com.a']);
});

test('clipboard magic knows packages, links, emails, numbers and addresses', () => {
  assert.strictEqual(C.clipKind('1Z999AA10123456784').carrier, 'UPS');
  assert.strictEqual(C.clipKind('TBA123456789012').carrier, 'Amazon');
  assert.strictEqual(C.clipKind('9400 1000 0000 0000 0000 00').carrier, 'USPS');
  assert.strictEqual(C.clipKind('123456789012').carrier, 'FedEx');
  assert.ok(C.clipKind('1Z999AA10123456784').url.indexOf('ups.com') > 0);
  assert.deepStrictEqual(C.clipKind('www.kenworth.com'), { kind: 'link', url: 'https://www.kenworth.com', host: 'kenworth.com' });
  assert.strictEqual(C.clipKind('https://example.com/a?b=1').host, 'example.com');
  assert.strictEqual(C.clipKind('sam@example.com').kind, 'email');
  assert.strictEqual(C.clipKind('(317) 555-0142').kind, 'phone');
  assert.strictEqual(C.clipKind('+44 20 7946 0958').kind, 'phone');
  assert.strictEqual(C.clipKind('4410 W 16th St, Indianapolis, IN 46222').kind, 'place');
  assert.strictEqual(C.clipKind('hello there'), null);
  assert.strictEqual(C.clipKind('12345'), null);
  assert.strictEqual(C.clipKind('a'.repeat(400)), null);
});

test('dust levels, moon speed and the new switches', () => {
  assert.deepStrictEqual([0, 29, 30, 59, 60, 89, 90, 365].map(C.dustLevel), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.ok(C.orbitSecs(60000) > C.orbitSecs(2 * 3600000) && C.orbitSecs(2 * 3600000) > C.orbitSecs(9 * 3600000));
  const d = C.defaults();
  assert.deepStrictEqual([d.dust, d.moons, d.clip, d.draw], [true, true, true, []]);
  const s = C.load(JSON.stringify({ dust: false, moons: false, clip: false }));
  assert.deepStrictEqual([s.dust, s.moons, s.clip], [false, false, false]);
});

test('the pocket pet: moods, growth and its settings', () => {
  const o = (x) => Object.assign({ hour: 14, mins: 60, scroll: 10, goal: 180, kept: 0 }, x);
  assert.strictEqual(C.petMood(o({ hour: 23 })), 'sleepy');
  assert.strictEqual(C.petMood(o({ hour: 3, mins: 10 })), 'sleepy');
  assert.strictEqual(C.petMood(o({ scroll: 75 })), 'grumpy');
  assert.strictEqual(C.petMood(o({ mins: 200 })), 'tired');
  assert.strictEqual(C.petMood(o({ kept: 2, mins: 100 })), 'proud');
  assert.strictEqual(C.petMood(o({ mins: 50 })), 'happy');
  assert.strictEqual(C.petMood(o({ mins: 120 })), 'ok');
  assert.strictEqual(C.petMood(o({ mins: -1, scroll: 0 })), 'ok', 'without usage it just says hi');
  assert.deepStrictEqual([0, 2, 3, 9, 10, 24, 25, 400].map(C.petStage), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.ok(C.petLines('tired', o({ mins: 200 }))[0].indexOf('3h 20m') === 0);
  assert.ok(C.petLines('proud', o({ kept: 1 }))[0].indexOf('1 time today') > 0);
  assert.strictEqual(C.petJudge({ day: 'Sat Dec 12 2026', mins: 150 }, 'Sun Dec 13 2026', 180), true);
  assert.strictEqual(C.petJudge({ day: 'Sat Dec 12 2026', mins: 250 }, 'Sun Dec 13 2026', 180), false);
  assert.strictEqual(C.petJudge({ day: 'Sun Dec 13 2026', mins: 50 }, 'Sun Dec 13 2026', 180), null, 'same day: nothing yet');
  assert.strictEqual(C.petJudge({ day: 'Sat Dec 12 2026', mins: 0 }, 'Sun Dec 13 2026', 180), null);
  assert.strictEqual(C.petJudge(null, 'Sun Dec 13 2026', 180), null);
  const d = C.defaults();
  assert.deepStrictEqual(d.pet, { on: true, name: 'Pip', goal: 180, xp: 0, streak: 0 });
  assert.deepStrictEqual([d.pulse, d.memory], [true, true]);
  const s = C.load(JSON.stringify({ pet: { on: false, name: '  Bean   the  Great ', goal: 240, xp: 12.7, streak: -3 }, pulse: false, memory: false }));
  assert.deepStrictEqual(s.pet, { on: false, name: 'Bean the Great', goal: 240, xp: 12, streak: 0 });
  assert.deepStrictEqual([s.pulse, s.memory], [false, false]);
  assert.strictEqual(C.load(JSON.stringify({ pet: { goal: 7, name: '' } })).pet.goal, 180);
});

test('secret words keep only valid entries and match what you type', () => {
  assert.deepStrictEqual(C.defaults().words.map((x) => x.w), ['party', 'bye']);
  const w = C.load(JSON.stringify({ words: [{ w: ' GM ', do: 'apps', apps: [{ p: 'com.a', c: 'com.a.M' }, { p: 'com.a', c: 'com.a.M' }] }, { w: 'gm', do: 'lock' },
    { w: 'x', do: 'lock' }, { w: 'boom', do: 'explode' }, { w: 'empty', do: 'apps', apps: [] }, { w: 'lights out', do: 'torch', apps: [{ p: 'com.b', c: 'c' }] }] })).words;
  assert.deepStrictEqual(w, [{ w: 'gm', do: 'apps', apps: [{ p: 'com.a', c: 'com.a.M' }] }, { w: 'lights out', do: 'torch', apps: [] }]);
  assert.deepStrictEqual(C.load(JSON.stringify({ words: [] })).words, [], 'you can delete them all');
  assert.strictEqual(C.findWord(w, '  Lights  OUT ').do, 'torch');
  assert.strictEqual(C.findWord(w, 'gmail'), null);
  assert.strictEqual(C.cleanWord('<b>'), '');
});

test('the pet sums up what you missed', () => {
  const inbox = [
    { p: 'm', items: [{ k: '1', who: 'Mom', text: 'hi', reply: true }, { k: '2', who: 'Mom', text: 'there?', reply: true }, { k: '3', who: 'Mom', text: '?', reply: true }, { k: '4', who: 'Dana', text: 'yo', reply: true }] },
    { p: 'g', items: [{ k: '5', who: 'Kenworth Parts', text: 'Your order shipped. Tracking inside.' }, { k: '6', who: 'Promo', text: '50% off' }, { k: '7', who: 'News', text: 'x' }] },
    { p: 'd', items: [{ k: '8', who: 'Missed call', text: 'Mike Shop' }] }
  ];
  const d = C.digest(inbox);
  assert.strictEqual(d.text, '3 from Mom, 1 from Dana, a missed call from Mike Shop, a package shipped, the other 2 can wait.');
  assert.strictEqual(d.keys.length, 8);
  assert.strictEqual(C.digest([{ p: 'g', items: [{ k: '1', who: 'Promo', text: 'x' }, { k: '2', who: 'b', text: 'y' }] }]).text, '2 new, but no messages or calls.');
  assert.strictEqual(C.digest([{ p: 'a', items: [{ k: '1', who: 'UPS', text: 'Your package was delivered' }] }]).text, 'A package was delivered.');
  assert.strictEqual(C.digest([]).text, '');
});

test('your week adds up screen time, pickups and good days', () => {
  const t0 = new Date(2026, 11, 7, 12).getTime();
  const mins = [200, 95, 310, 150, 0, 240, 120];
  const data = { days: mins.map((m, i) => ({ t: t0 + i * 86400000, mins: m, picks: 40 + i })), apps: [['com.a', 300], ['com.b', 120.4], ['bad'], ['com.c', 0]] };
  const st = C.weekStats(data, 180);
  assert.strictEqual(st.total, 1115);
  assert.strictEqual(st.avg, 186, 'a day with no data is not averaged in');
  assert.strictEqual(st.best.mins, 95);
  assert.strictEqual(st.worst.mins, 310);
  assert.strictEqual(st.picks, 301);
  assert.strictEqual(st.picksAvg, 43);
  assert.deepStrictEqual([st.good, st.counted], [3, 6]);
  assert.deepStrictEqual(st.apps, [{ p: 'com.a', mins: 300 }, { p: 'com.b', mins: 120 }]);
  assert.strictEqual(C.weekStats({}, 180), null);
  assert.strictEqual(C.weekStats({ days: [{ t: 1, mins: 0, picks: 3 }] }, 180), null);
  const s = C.load(JSON.stringify({ shots: false, surge: false, wrapped: false }));
  assert.deepStrictEqual([s.shots, s.surge, s.wrapped], [false, false, false]);
});

console.log(passed + ' checks passed' + (process.exitCode ? ', some failed' : ''));
