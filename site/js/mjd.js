// Modified Julian Date conversions for the MJD converter section (site/js/mjdconv.js),
// with no DOM so they can be checked in Node (tests/mjd_check.mjs).
// MJD 0 = 1858-11-17 00:00 UTC; JD = MJD + 2400000.5. UTC here ignores leap seconds,
// as JavaScript time does.

const DAY = 86400e3;
const EPOCH = 40587;   // MJD of 1970-01-01

export const msToMjd = (ms) => ms / DAY + EPOCH;
export const mjdToMs = (mjd) => (mjd - EPOCH) * DAY;
export const mjdToJd = (mjd) => mjd + 2400000.5;

/** MJD to 5 decimals (0.86 s), as shown in the converter. */
export const fmtMjd = (mjd) => mjd.toFixed(5);

// Years 1 to 9999, so dates stay four-digit and inside what Date can hold.
const MIN = -678575, MAX = 2973484;

/**
 * Read an MJD typed by the user: 61375, 61375.25, "MJD 61375.5", or a JD
 * ("JD 2461375.5", or any number over 2,400,000). Returns null for empty or "now",
 * the MJD, or { error }.
 */
export function parseMjd(text) {
  let s = String(text ?? '').trim().toLowerCase().replace(/[\s,_]/g, '').replace('−', '-');
  if (!s || s === 'now') return null;
  let jd = false;
  if (s.startsWith('mjd')) s = s.slice(3);
  else if (s.startsWith('jd')) { s = s.slice(2); jd = true; }
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return { error: `Can't read “${String(text).trim()}” as an MJD` };
  let v = Number(s);
  if (jd || v >= 2400000) v -= 2400000.5;
  if (v < MIN || v >= MAX) return { error: 'MJD out of range (years 1 to 9999)' };
  return v;
}

/** Day of the year (1 = Jan 1) of a UTC date { y, mo, d }. */
export const dayOfYear = ({ y, mo, d }) => (Date.UTC(y, mo - 1, d) - Date.UTC(y, 0, 1)) / DAY + 1;
