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
    boxes: ['battery', 'bogus', 'new'],
    filter: 'personal',
    accent: '#ff0000',
    hint: false
  }));
  assert.deepStrictEqual(s.favs, [{ p: 'a', c: 'a.Main', g: 'work' }, { p: 'b', c: 'b.Main', g: 'projects' }]);
  assert.deepStrictEqual(s.dock, [{ p: 'd', c: 'd.Main' }, null, null, null]);
  assert.deepStrictEqual(s.boxes, ['battery', 'alarm', 'new']);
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
  assert.strictEqual(C.cycle(C.BOXES, 'screen'), 'battery');
  assert.strictEqual(C.nextBox(['battery', 'alarm', 'new'], 1), 'storage', 'skips kinds already shown');
  assert.strictEqual(C.nextBox(['battery', 'screen', 'new'], 1), 'alarm', 'wraps around');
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

console.log(passed + ' checks passed' + (process.exitCode ? ', some failed' : ''));
