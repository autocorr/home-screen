// Checks the time zone converter's logic (site/js/tz.js) in Node, without a browser:
//   node tests/tz_check.mjs
import { resolveZone, parseWhen, fromWall, fields } from '../site/js/tz.js';

let fails = 0;
const check = (name, ok, detail = '') => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) fails++;
};

// Zones: names, offsets, abbreviations, IANA ids and cities.
const JAN = Date.UTC(2026, 0, 15, 12), JUL = Date.UTC(2026, 6, 15, 12);
const ZONES = [
  ['UTC', 'UTC'], ['utc', 'UTC'], ['GMT', 'UTC'], ['Z', 'UTC'], ['UTC+0', 'UTC'],
  ['MT', 'America/Denver'], ['mst', 'America/Denver'], ['MDT', 'America/Denver'],
  ['Denver', 'America/Denver'], ['Socorro', 'America/Denver'], ['Albuquerque', 'America/Denver'],
  ['America/Denver', 'America/Denver'], ['america/denver', 'America/Denver'], ['US/Mountain', 'America/Denver'],
  ['America/New York', 'America/New_York'], ['new york', 'America/New_York'], ['NEW YORK', 'America/New_York'],
  ['EST', 'America/New_York'], ['Green Bank', 'America/New_York'], ['Washington DC', 'America/New_York'],
  ['Tokyo', 'Asia/Tokyo'], ['JST', 'Asia/Tokyo'], ['Japan', 'Asia/Tokyo'],
  ['São Paulo', 'America/Sao_Paulo'], ['sao paulo', 'America/Sao_Paulo'],
  ['IST', 'Asia/Kolkata'], ['Mumbai', 'Asia/Kolkata'], ['India', 'Asia/Kolkata'],
  ['London', 'Europe/London'], ['UK', 'Europe/London'], ['Bonn', 'Europe/Berlin'], ['CET', 'Europe/Berlin'],
  ['Germany', 'Europe/Berlin'], ['San Francisco', 'America/Los_Angeles'], ['PT', 'America/Los_Angeles'],
  ['Sydney', 'Australia/Sydney'], ['Port-au-Prince', 'America/Port-au-Prince'],
  ['Phoenix', 'America/Phoenix'], ['Tucson', 'America/Phoenix'],
  ['Honol', 'Pacific/Honolulu'],   // prefix
];
for (const [text, id] of ZONES) {
  const z = resolveZone(text);
  check(`zone ${JSON.stringify(text)} -> ${id}`, z?.id === id, z?.id ?? 'null');
}
const OFFSETS = [['+5:30', 330], ['UTC-7', -420], ['utc−7', -420], ['-0700', -420], ['GMT+2', 120],
  ['+0545', 345], ['UTC+14', 840], ['-12', -720]];
for (const [text, min] of OFFSETS) {
  const z = resolveZone(text);
  check(`offset ${JSON.stringify(text)} = ${min} min`, z?.offset(JAN) === min && z?.offset(JUL) === min, z?.id ?? 'null');
}
for (const text of ['', '   ', 'Nowhere', 'UTC+15', '+5:75', 'ab', '//']) {
  check(`no zone for ${JSON.stringify(text)}`, resolveZone(text) === null, resolveZone(text)?.id);
}
check('local zone', resolveZone('local', 'Asia/Tokyo')?.id === 'Asia/Tokyo');
const den = resolveZone('MT');
check('Denver offset: −7 in winter, −6 in summer', den.offset(JAN) === -420 && den.offset(JUL) === -360);
check('Denver abbreviation follows DST', den.abbr(JAN) === 'MST' && den.abbr(JUL) === 'MDT', `${den.abbr(JAN)} ${den.abbr(JUL)}`);
check('Tokyo has no "GMT+9" abbreviation', resolveZone('Tokyo').abbr(JAN) === '');
check('Kathmandu +5:45', resolveZone('Kathmandu').offset(JAN) === 345);

// Times.
const today = { y: 2026, mo: 11, d: 30 };
const at = (y, mo, d, h, mi, s = 0) => ({ y, mo, d, h, mi, s });
const TIMES = [
  ['', null], ['now', null], ['  NOW ', null],
  ['14:30', at(2026, 11, 30, 14, 30)], ['2:30pm', at(2026, 11, 30, 14, 30)], ['2:30 p.m.', at(2026, 11, 30, 14, 30)],
  ['12am', at(2026, 11, 30, 0, 0)], ['12pm', at(2026, 11, 30, 12, 0)], ['9', at(2026, 11, 30, 9, 0)],
  ['1430', at(2026, 11, 30, 14, 30)], ['0915', at(2026, 11, 30, 9, 15)], ['21:15:30', at(2026, 11, 30, 21, 15, 30)],
  ['noon', at(2026, 11, 30, 12, 0)], ['midnight', at(2026, 11, 30, 0, 0)],
  ['tomorrow 9am', at(2026, 12, 1, 9, 0)], ['9am tomorrow', at(2026, 12, 1, 9, 0)], ['yesterday 23:00', at(2026, 11, 29, 23, 0)],
  ['2026-12-31 23:59', at(2026, 12, 31, 23, 59)], ['2026-12-01T09:00', at(2026, 12, 1, 9, 0)], ['2027-01-05', at(2027, 1, 5, 0, 0)],
  ['12/1 18:00', at(2026, 12, 1, 18, 0)], ['3/8/2027 2:30', at(2027, 3, 8, 2, 30)], ['1/2/27 5pm', at(2027, 1, 2, 17, 0)],
  ['Dec 1 9am', at(2026, 12, 1, 9, 0)], ['december 1, 2027 at 9:00', at(2027, 12, 1, 9, 0)], ['1 Dec 2026 21:15', at(2026, 12, 1, 21, 15)],
  ['Dec 1 1430', at(2026, 12, 1, 14, 30)], ['Mar 3rd 7pm', at(2026, 3, 3, 19, 0)],
];
for (const [text, want] of TIMES) {
  const got = parseWhen(text, today);
  check(`time ${JSON.stringify(text)}`, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got));
}
for (const text of ['25:00', '13pm', '12:61', 'soon', '2026-02-30 10:00', '9am pizza']) {
  check(`bad time ${JSON.stringify(text)}`, !!parseWhen(text, today)?.error, JSON.stringify(parseWhen(text, today)));
}

// Wall time -> instant, including DST changes in Denver (2026: Mar 8 forward, Nov 1 back).
const iso = (ms) => new Date(ms).toISOString().slice(0, 16);
let r = fromWall(at(2026, 11, 30, 14, 30), den);
check('14:30 MST = 21:30 UTC', iso(r.ms) === '2026-11-30T21:30' && !r.note, iso(r.ms));
r = fromWall(at(2026, 7, 4, 12, 0), den);
check('noon MDT = 18:00 UTC', iso(r.ms) === '2026-07-04T18:00' && !r.note, iso(r.ms));
r = fromWall(at(2026, 3, 8, 2, 30), den);
check('2:30 on Mar 8 is skipped: moved to 3:30 MDT', r.note === 'gap' && iso(r.ms) === '2026-03-08T09:30', `${r.note} ${iso(r.ms)}`);
const f = fields(r.ms, den);
check('…which reads 03:30 in Denver', f.h === 3 && f.mi === 30, `${f.h}:${f.mi}`);
r = fromWall(at(2026, 11, 1, 1, 30), den);
check('1:30 on Nov 1 happens twice: the first (MDT)', r.note === 'repeat' && iso(r.ms) === '2026-11-01T07:30', `${r.note} ${iso(r.ms)}`);
r = fromWall(at(2026, 6, 1, 9, 0), resolveZone('+5:30'));
check('09:00 UTC+5:30 = 03:30 UTC', iso(r.ms) === '2026-06-01T03:30', iso(r.ms));
r = fromWall(at(2026, 11, 30, 9, 0), resolveZone('Tokyo'));
const fd = fields(r.ms, den);
check('09:00 Tokyo Mon = 17:00 Denver the day before', fd.d === 29 && fd.h === 17 && fd.wd === 0, JSON.stringify(fd));

console.log(fails ? `\n${fails} failed` : '\nall passed');
process.exit(fails ? 1 : 0);
