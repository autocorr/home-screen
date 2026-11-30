// Time zones for the converter section (site/js/tzconv.js), with no DOM so it can be
// checked in Node (tests/tz_check.mjs).
//
// resolveZone() reads what the user typed as a zone:
//   - UTC / GMT / Z, and `local` (this browser's zone)
//   - a UTC offset: +5:30, -0700, UTC-7, GMT+2
//   - an abbreviation (MT, MST, PDT, CET, JST, IST = India, CST = US Central, ...). These
//     name the region's zone, so MST in July gives MDT, as people usually mean.
//   - an IANA name (America/Denver, us/mountain, asia/tokyo), spaces for underscores allowed
//   - a city: any IANA city (Tokyo, New York, Sao Paulo) or one of CITIES below, then a
//     country in COUNTRIES; finally the first name that starts with what was typed.
// It returns a zone { id, name, offset(ms) -> minutes east of UTC, abbr(ms) } or null.

const DAY = 86400e3;

// Abbreviations and region names -> IANA zone.
const ABBR = {
  mt: 'America/Denver', mst: 'America/Denver', mdt: 'America/Denver', mountain: 'America/Denver',
  pt: 'America/Los_Angeles', pst: 'America/Los_Angeles', pdt: 'America/Los_Angeles', pacific: 'America/Los_Angeles',
  ct: 'America/Chicago', cst: 'America/Chicago', cdt: 'America/Chicago', central: 'America/Chicago',
  et: 'America/New_York', est: 'America/New_York', edt: 'America/New_York', eastern: 'America/New_York',
  akst: 'America/Anchorage', akdt: 'America/Anchorage', alaska: 'America/Anchorage',
  hst: 'Pacific/Honolulu', hast: 'Pacific/Honolulu', hawaii: 'Pacific/Honolulu',
  az: 'America/Phoenix', arizona: 'America/Phoenix',
  ast: 'America/Halifax', adt: 'America/Halifax', atlantic: 'America/Halifax',
  nst: 'America/St_Johns', ndt: 'America/St_Johns',
  bst: 'Europe/London', wet: 'Europe/Lisbon', west: 'Europe/Lisbon',
  cet: 'Europe/Berlin', cest: 'Europe/Berlin', eet: 'Europe/Athens', eest: 'Europe/Athens',
  msk: 'Europe/Moscow', ist: 'Asia/Kolkata', pkt: 'Asia/Karachi', ict: 'Asia/Bangkok',
  wib: 'Asia/Jakarta', sgt: 'Asia/Singapore', hkt: 'Asia/Hong_Kong', pht: 'Asia/Manila',
  jst: 'Asia/Tokyo', kst: 'Asia/Seoul', awst: 'Australia/Perth', acst: 'Australia/Adelaide',
  acdt: 'Australia/Adelaide', aest: 'Australia/Sydney', aedt: 'Australia/Sydney',
  nzst: 'Pacific/Auckland', nzdt: 'Pacific/Auckland', sast: 'Africa/Johannesburg',
  wat: 'Africa/Lagos', cat: 'Africa/Maputo', eat: 'Africa/Nairobi',
  brt: 'America/Sao_Paulo', art: 'America/Argentina/Buenos_Aires', clt: 'America/Santiago',
};

// Cities that aren't IANA zone names (IANA cities such as Tokyo or Chicago are found
// directly). Written as displayed; matched without case, accents or punctuation.
const CITIES = {
  'America/Denver': ['Socorro', 'Albuquerque', 'Santa Fe', 'Las Cruces', 'Los Alamos', 'El Paso',
    'Salt Lake City', 'Colorado Springs', 'Boulder', 'Cheyenne', 'Calgary'],
  'America/Phoenix': ['Tucson', 'Flagstaff', 'Kitt Peak'],
  'America/Los_Angeles': ['San Francisco', 'San Diego', 'San Jose', 'Seattle', 'Portland',
    'Sacramento', 'Pasadena', 'Las Vegas', 'Owens Valley'],
  'America/Chicago': ['Dallas', 'Houston', 'Austin', 'San Antonio', 'Minneapolis', 'St Louis',
    'Saint Louis', 'Kansas City', 'New Orleans', 'Milwaukee', 'Madison', 'Oklahoma City', 'Winnipeg'],
  'America/New_York': ['Washington', 'Washington DC', 'Boston', 'Philadelphia', 'Baltimore',
    'Atlanta', 'Miami', 'Pittsburgh', 'Charlottesville', 'Green Bank', 'Cambridge MA', 'Ithaca'],
  'America/Toronto': ['Ottawa', 'Montreal', 'Quebec'],
  'Pacific/Honolulu': ['Hilo', 'Mauna Kea'],
  'America/Santiago': ['ALMA', 'Atacama', 'San Pedro de Atacama'],
  'Europe/London': ['Manchester', 'Edinburgh', 'Jodrell Bank', 'Cambridge UK', 'Oxford'],
  'Europe/Berlin': ['Bonn', 'Munich', 'Frankfurt', 'Hamburg', 'Heidelberg', 'Garching', 'Effelsberg'],
  'Europe/Amsterdam': ['Dwingeloo', 'Leiden', 'Groningen'],
  'Europe/Zurich': ['Geneva'],
  'Europe/Moscow': ['Saint Petersburg', 'St Petersburg'],
  'Asia/Kolkata': ['Mumbai', 'Bombay', 'Delhi', 'New Delhi', 'Bangalore', 'Bengaluru', 'Chennai',
    'Hyderabad', 'Pune'],
  'Asia/Shanghai': ['Beijing', 'Guangzhou', 'Shenzhen'],
  'Asia/Tokyo': ['Osaka', 'Kyoto', 'Mitaka'],
  'Australia/Sydney': ['Canberra', 'Narrabri', 'Parkes'],
  'Australia/Perth': ['Murchison'],
  'Pacific/Auckland': ['Wellington'],
  'Africa/Johannesburg': ['Cape Town', 'Pretoria'],
  'America/Sao_Paulo': ['Rio de Janeiro', 'Rio', 'Brasilia'],
};

// Countries with one zone (or one that almost everyone means).
const COUNTRIES = {
  'Asia/Tokyo': ['Japan'], 'Europe/Berlin': ['Germany'], 'Asia/Kolkata': ['India'],
  'Asia/Shanghai': ['China'], 'Europe/London': ['UK', 'United Kingdom', 'England', 'Britain', 'Scotland'],
  'Europe/Dublin': ['Ireland'], 'Europe/Paris': ['France'], 'Europe/Rome': ['Italy'],
  'Europe/Madrid': ['Spain'], 'Europe/Lisbon': ['Portugal'], 'Europe/Amsterdam': ['Netherlands'],
  'Europe/Zurich': ['Switzerland'], 'Europe/Warsaw': ['Poland'], 'Europe/Stockholm': ['Sweden'],
  'Europe/Oslo': ['Norway'], 'Europe/Helsinki': ['Finland'], 'Europe/Athens': ['Greece'],
  'Europe/Istanbul': ['Turkey'], 'Atlantic/Reykjavik': ['Iceland'], 'Asia/Jerusalem': ['Israel'],
  'Africa/Cairo': ['Egypt'], 'Africa/Johannesburg': ['South Africa'], 'Africa/Lagos': ['Nigeria'],
  'Africa/Nairobi': ['Kenya'], 'Asia/Seoul': ['Korea', 'South Korea'], 'Asia/Taipei': ['Taiwan'],
  'Asia/Manila': ['Philippines'], 'Asia/Bangkok': ['Thailand'], 'Asia/Ho_Chi_Minh': ['Vietnam'],
  'Pacific/Auckland': ['New Zealand'], 'America/Santiago': ['Chile'],
  'America/Argentina/Buenos_Aires': ['Argentina'],
};

/** Lowercase, without accents, punctuation or extra spaces ("São Paulo" -> "sao paulo"). */
export const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[_.,'’()-]/g, ' ').replace(/\s+/g, ' ').trim();

// Current names that some browsers still list under the old one (Asia/Calcutta).
const RENAMED = ['Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Ho_Chi_Minh', 'Asia/Yangon', 'Europe/Kyiv',
  'America/Nuuk', 'Atlantic/Faroe', 'America/Argentina/Buenos_Aires', 'America/Indiana/Indianapolis'];
const valid = (id) => { try { new Intl.DateTimeFormat('en-US', { timeZone: id }); return true; } catch { return false; } };

let ianaIds = null;
const iana = () => ianaIds ??= (() => {
  const ids = new Set(Intl.supportedValuesOf?.('timeZone') ?? []);
  ['UTC', ...RENAMED].filter(valid).forEach((id) => ids.add(id));
  return [...ids];
})();

// IANA city part, normalized -> id ("new york" -> America/New_York). The first id wins.
let cityIndex = null;
const cities = () => cityIndex ??= (() => {
  const m = new Map();
  const add = (name, id) => { const k = norm(name); if (k && !m.has(k)) m.set(k, { name, id }); };
  for (const [id, names] of Object.entries(CITIES)) names.forEach((n) => add(n, id));
  for (const id of iana()) add(id.split('/').pop().replace(/_/g, ' '), id);
  for (const [id, names] of Object.entries(COUNTRIES)) names.forEach((n) => add(n, id));
  return m;
})();

/** Suggestions for the zone inputs: cities, abbreviations and IANA names. */
export function suggestions() {
  const seen = new Set(), out = [];
  const add = (s) => { if (!seen.has(s)) { seen.add(s); out.push(s); } };
  ['UTC', 'local', 'MT', 'PT', 'CT', 'ET'].forEach(add);
  [...cities().values()].map((c) => c.name).sort((a, b) => a.localeCompare(b)).forEach(add);
  iana().forEach(add);
  return out;
}

const fmtCache = new Map();
const dtf = (id) => {
  if (!fmtCache.has(id)) {
    fmtCache.set(id, {
      parts: new Intl.DateTimeFormat('en-US', { timeZone: id, hourCycle: 'h23', year: 'numeric',
        month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }),
      abbr: new Intl.DateTimeFormat('en-US', { timeZone: id, timeZoneName: 'short' }),
    });
  }
  return fmtCache.get(id);
};

/** Zone for an IANA id (or alias such as US/Mountain), or null if the browser lacks it. */
function ianaZone(id, name) {
  let canon;
  try { canon = new Intl.DateTimeFormat('en-US', { timeZone: id }).resolvedOptions().timeZone; } catch { return null; }
  // Keep a listed id as it is (the browser may resolve Asia/Kolkata to Asia/Calcutta);
  // otherwise use the browser's name for it (US/Mountain -> America/Denver).
  const listed = iana().find((i) => i.toLowerCase() === id.toLowerCase());
  if (listed && !['Etc/UTC', 'Etc/GMT', 'GMT'].includes(listed)) canon = listed;
  if (canon === 'Etc/UTC' || canon === 'Etc/GMT' || canon === 'GMT') canon = 'UTC';
  const f = dtf(canon);
  return {
    id: canon, name: name ?? canon,
    offset(ms) {
      const p = Object.fromEntries(f.parts.formatToParts(ms).map((x) => [x.type, x.value]));
      const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
      return Math.round((asUTC - Math.floor(ms / 1000) * 1000) / 60e3);
    },
    abbr(ms) {
      const a = f.abbr.formatToParts(ms).find((x) => x.type === 'timeZoneName')?.value ?? '';
      // Zones without a common abbreviation come back as "GMT+9": leave those to the offset.
      return canon === 'UTC' ? 'UTC' : /^GMT[+-]/.test(a) ? '' : a;
    },
  };
}

/** "+5:30", "−7" style offset label (U+2212 minus), from minutes east of UTC. */
export function fmtOffset(min) {
  const a = Math.abs(min);
  return `${min < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? `:${String(a % 60).padStart(2, '0')}` : ''}`;
}

function fixedZone(min) {
  if (min === 0) return ianaZone('UTC');
  const label = `UTC${fmtOffset(min)}`;
  return { id: label, name: label, offset: () => min, abbr: () => '' };
}

// UTC±h[:mm], ±hhmm, GMT+2 (also with U+2212 minus).
const OFFSET_RE = /^(?:utc|gmt|ut)?\s*([+\-−])\s*(\d{1,2})(?:(?::|h)?(\d{2}))?$/;

/** The zone the text names, or null. See the top of this file for what is understood. */
export function resolveZone(text, localZone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const raw = String(text ?? '').trim();
  if (!raw) return null;
  const low = raw.toLowerCase().replace(/\s+/g, ' ');
  if (['utc', 'gmt', 'z', 'zulu', 'ut', 'utc+0', 'utc-0', 'gmt+0', 'utc 0', '+0', '-0'].includes(low)) return ianaZone('UTC');
  if (['local', 'here', 'browser', 'my time'].includes(low)) return ianaZone(localZone, 'Local');
  const m = low.match(OFFSET_RE);
  if (m) {
    const h = +m[2], mi = +(m[3] ?? 0);
    if (h > 14 || mi >= 60) return null;
    return fixedZone((m[1] === '+' ? 1 : -1) * (h * 60 + mi));
  }
  if (ABBR[low]) return ianaZone(ABBR[low], raw.toUpperCase());
  if (raw.includes('/') || /^[a-z]+$/i.test(raw)) {
    const z = ianaZone(raw.replace(/ /g, '_'));
    if (z) return z;
    // IANA ids typed without the right case ("america/new york").
    const want = norm(raw.replace(/\//g, ' / '));
    const id = iana().find((i) => norm(i.replace(/\//g, ' / ')) === want);
    if (id) return ianaZone(id);
  }
  const key = norm(raw);
  if (!key) return null;
  const hit = cities().get(key);
  if (hit) return ianaZone(hit.id, hit.name);
  // The first name starting with what was typed (at least 3 letters).
  if (key.length >= 3) {
    for (const [k, c] of cities()) if (k.startsWith(key)) return ianaZone(c.id, c.name);
  }
  return null;
}

/** Wall-clock fields of the instant `ms` in `zone`: { y, mo, d, h, mi, s, wd }. */
export function fields(ms, zone) {
  const t = new Date(ms + zone.offset(ms) * 60e3);
  return { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(),
    mi: t.getUTCMinutes(), s: t.getUTCSeconds(), wd: t.getUTCDay() };
}

/**
 * The instant at wall time `f` ({ y, mo, d, h, mi, s }) in `zone`: { ms, note }.
 * A time skipped by a DST change is moved forward by the change (note 'gap'); a time
 * that happens twice is the first of the two (note 'repeat').
 */
export function fromWall(f, zone) {
  const t = Date.UTC(f.y, f.mo - 1, f.d, f.h, f.mi, f.s ?? 0);
  const before = zone.offset(t - DAY / 2), after = zone.offset(t + DAY / 2);
  const cands = [...new Set([t - before * 60e3, t - after * 60e3])]
    .filter((ms) => ms + zone.offset(ms) * 60e3 === t).sort((a, b) => a - b);
  if (cands.length) return { ms: cands[0], note: cands.length > 1 ? 'repeat' : '' };
  return { ms: t - before * 60e3, note: 'gap' };
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MON = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
const YEAR = '((?:19|20)\\d{2})';   // so "Dec 1 1430" reads 14:30, not the year 1430

/**
 * Read a date and time typed by the user, as wall-clock fields in the zone it is in.
 * `today` is { y, mo, d } in that zone. Returns null for "now" (empty), the fields, or
 * { error }. Understands e.g. 14:30, 2:30pm, 1430, noon, tomorrow 9am, 2026-12-01 09:00,
 * 12/1 9:00, Dec 1 9am, 1 Dec 2026 21:15:30, 2026-12-01T09:00.
 */
export function parseWhen(text, today) {
  let s = String(text ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!s || s === 'now') return null;
  let date = null, shift = 0, m;
  const take = (re, fn) => {
    m = s.match(re);
    if (!m) return false;
    fn(m); s = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).trim();
    return true;
  };
  take(/\b(today|tonight|tomorrow|tmrw|yesterday)\b/, (m) => {
    shift = { tomorrow: 1, tmrw: 1, yesterday: -1 }[m[1]] ?? 0;
  });
  take(/\b(\d{4})-(\d{1,2})-(\d{1,2})(?:t|\b)/, (m) => { date = { y: +m[1], mo: +m[2], d: +m[3] }; })
    || take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?\b/, (m) => {
      date = { y: m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : today.y, mo: +m[1], d: +m[2] };
    })
    || take(new RegExp(`\\b${MON} (\\d{1,2})(?:st|nd|rd|th)?(?:,? ${YEAR})?\\b`), (m) => {
      date = { y: m[3] ? +m[3] : today.y, mo: MONTHS.indexOf(m[1]) + 1, d: +m[2] };
    })
    || take(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)? ${MON}(?:,? ${YEAR})?\\b`), (m) => {
      date = { y: m[3] ? +m[3] : today.y, mo: MONTHS.indexOf(m[2]) + 1, d: +m[1] };
    });
  s = s.replace(/^(at|,)\s*|\s*(at|,)$/g, '').replace(/^,|,$/g, '').trim();
  let h = 0, mi = 0, sec = 0;
  if (s === 'noon') h = 12;
  else if (s === 'midnight') h = 0;
  else if (s) {
    const t = s.match(/^(\d{1,2})(?::(\d{2})(?::(\d{2}))?)?\s*([ap])?\.?m?\.?$/)
      ?? s.match(/^(\d{2})(\d{2})()\s*([ap])?\.?m?\.?$/);   // 1430, 0915
    if (!t) return { error: `Can't read “${text.trim()}” as a time` };
    h = +t[1]; mi = +(t[2] || 0); sec = +(t[3] || 0);
    if (t[4]) {
      if (h < 1 || h > 12) return { error: `${h} isn't a 12-hour time` };
      h = (h % 12) + (t[4] === 'p' ? 12 : 0);
    }
    if (h > 23 || mi > 59 || sec > 59) return { error: 'No such time of day' };
  }
  const base = date ?? today;
  if (base.mo < 1 || base.mo > 12 || base.d < 1
    || base.d > new Date(Date.UTC(base.y, base.mo, 0)).getUTCDate()) return { error: 'No such date' };
  const day = new Date(Date.UTC(base.y, base.mo - 1, base.d + shift));
  return { y: day.getUTCFullYear(), mo: day.getUTCMonth() + 1, d: day.getUTCDate(), h, mi, s: sec };
}
