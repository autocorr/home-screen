// Checks the MJD converter's logic (site/js/mjd.js) in Node, without a browser:
//   node tests/mjd_check.mjs
import { msToMjd, mjdToMs, mjdToJd, fmtMjd, parseMjd, dayOfYear } from '../site/js/mjd.js';

let fails = 0;
const check = (name, ok, detail = '') => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) fails++;
};
const iso = (ms) => new Date(ms).toISOString().slice(0, 19);

// Known epochs.
check('MJD 0 = 1858-11-17 00:00', iso(mjdToMs(0)) === '1858-11-17T00:00:00', iso(mjdToMs(0)));
check('MJD 40587 = 1970-01-01', iso(mjdToMs(40587)) === '1970-01-01T00:00:00');
check('MJD 51544.5 = J2000 (2000-01-01 12:00)', iso(mjdToMs(51544.5)) === '2000-01-01T12:00:00');
check('2026-12-01 00:00 = MJD 61375', msToMjd(Date.UTC(2026, 11, 1)) === 61375, msToMjd(Date.UTC(2026, 11, 1)));
check('round trip', Math.abs(msToMjd(mjdToMs(61375.123456)) - 61375.123456) < 1e-9);
check('JD of J2000 = 2451545.0', mjdToJd(51544.5) === 2451545);
check('fmtMjd 5 decimals', fmtMjd(61375.5) === '61375.50000');
check('day of year', dayOfYear({ y: 2026, mo: 1, d: 1 }) === 1 && dayOfYear({ y: 2026, mo: 12, d: 1 }) === 335
  && dayOfYear({ y: 2028, mo: 12, d: 31 }) === 366);

// Parsing.
const OK = [['61375', 61375], ['61375.25', 61375.25], [' 61375.5 ', 61375.5], ['MJD 61375.5', 61375.5],
  ['mjd61375', 61375], ['61,375.5', 61375.5], ['.5', 0.5], ['-1', -1], ['−1', -1],
  ['JD 2451545', 51544.5], ['jd 2461375.5', 61375], ['2451545.0', 51544.5]];
for (const [text, want] of OK) {
  const got = parseMjd(text);
  check(`MJD ${JSON.stringify(text)} = ${want}`, got === want, JSON.stringify(got));
}
for (const text of ['', '  ', 'now', 'NOW']) check(`${JSON.stringify(text)} is now`, parseMjd(text) === null);
for (const text of ['abc', '61375.5.5', '1e5', '12:30', 'MJD', '9999999', '-700000']) {
  check(`bad MJD ${JSON.stringify(text)}`, !!parseMjd(text)?.error, JSON.stringify(parseMjd(text)));
}

console.log(fails ? `\n${fails} failed` : '\nall passed');
process.exit(fails ? 1 : 0);
