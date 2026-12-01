// MJD converter section: an MJD, a UTC time or a Mountain Time time; typing in one fills
// in the other two. All empty (or "now") shows the current time, ticking.
// MJDs are read by js/mjd.js, times and zones by js/tz.js.
import { resolveZone, parseWhen, fromWall, fields } from './tz.js';
import { msToMjd, mjdToMs, mjdToJd, fmtMjd, parseMjd, dayOfYear } from './mjd.js';

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = (n) => String(n).padStart(2, '0');
const wall = (f) => `${String(f.y).padStart(4, '0')}-${p2(f.mo)}-${p2(f.d)} ${p2(f.h)}:${p2(f.mi)}:${p2(f.s)}`;
const date = (f) => `${WD[f.wd]} ${MO[f.mo - 1]} ${f.d}${f.y !== new Date().getUTCFullYear() ? ` ${f.y}` : ''}`;

export function initMjdConv(root) {
  const $ = (s) => root.querySelector(s);
  const zones = { utc: resolveZone('UTC'), mt: resolveZone('MT') };
  const inputs = { mjd: $('#mjdc-mjd'), utc: $('#mjdc-utc'), mt: $('#mjdc-mt') };
  let source = null;   // the field last typed in, or null for now

  /** The instant the source field gives: { ms, note } , { error }, or null for now. */
  const read = () => {
    if (!source) return null;
    const text = inputs[source].value;
    if (source === 'mjd') {
      const v = parseMjd(text);
      return v === null || v.error ? v : { ms: Math.round(mjdToMs(v) / 1000) * 1000, note: '' };
    }
    const z = zones[source], w = parseWhen(text, fields(Date.now(), z));
    if (w === null || w.error) return w;
    const r = fromWall(w, z);
    if (r.note === 'gap') r.note = `${p2(w.h)}:${p2(w.mi)} MT is skipped by the clock change; moved forward.`;
    if (r.note === 'repeat') r.note = `${p2(w.h)}:${p2(w.mi)} MT happens twice (clocks go back); showing the first.`;
    return r;
  };

  const render = () => {
    const r = read();
    if (r === null) source = null;
    for (const [k, el] of Object.entries(inputs)) el.setAttribute('aria-invalid', String(k === source && !!r?.error));
    if (r?.error) {
      for (const k of Object.keys(inputs)) {
        if (k !== source) inputs[k].value = '';
        $(`#mjdc-${k}-sub`).textContent = '';
      }
      $('#mjdc-note').textContent = r.error;
      return;
    }
    const ms = r ? r.ms : Date.now();
    const mjd = msToMjd(ms), fu = fields(ms, zones.utc), fm = fields(ms, zones.mt);
    const values = { mjd: fmtMjd(mjd), utc: wall(fu), mt: wall(fm) };
    // Leave alone the field being typed in, and in live mode the one with the cursor.
    for (const [k, el] of Object.entries(inputs)) {
      if (k !== source && !(source === null && document.activeElement === el)) el.value = values[k];
    }
    $('#mjdc-mjd-sub').textContent = `JD ${mjdToJd(mjd).toFixed(5)}`;
    $('#mjdc-utc-sub').textContent = `${date(fu)} · day ${dayOfYear(fu)}`;
    $('#mjdc-mt-sub').textContent = `${date(fm)} · ${zones.mt.abbr(ms)}`;
    $('#mjdc-note').textContent = r ? r.note : 'Now';
  };

  for (const [k, el] of Object.entries(inputs)) {
    el.addEventListener('input', () => { source = k; render(); });
    el.addEventListener('focus', () => el.select());
    // In live mode a field left empty is filled in again.
    el.addEventListener('blur', () => { if (!source) render(); });
  }
  $('#mjdc-now').addEventListener('click', () => { source = null; render(); });

  const tick = () => {
    if (!source) render();
    setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  };
  tick();
}
