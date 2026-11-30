// Time zone converter section: a time in one zone, shown in another (Mountain Time by
// default). Zones and times are read by js/tz.js. An empty time means now, and ticks.
// The two zone fields are remembered in this browser.
import { TZ_CONVERTER } from './config.js';
import { resolveZone, parseWhen, fromWall, fields, fmtOffset, suggestions } from './tz.js';

const KEY = 'tzconv:v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const save = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* ignore */ } };

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = (n) => String(n).padStart(2, '0');
const city = (id) => id.split('/').pop().replace(/_/g, ' ');

/** Short label: what was typed (as resolved), plus the zone's city when that differs. */
function label(z) {
  if (!z.id.includes('/')) return z.name;
  const c = city(z.id);
  return z.name === z.id || z.name.toLowerCase() === c.toLowerCase() ? c : `${z.name} · ${c}`;
}

function hours(min) {
  const a = Math.abs(min);
  return `${Math.floor(a / 60)}${a % 60 ? `:${p2(a % 60)}` : ''} h`;
}

export function initTzConv(root) {
  const $ = (s) => root.querySelector(s);
  const when = $('#tzc-when'), from = $('#tzc-from'), to = $('#tzc-to');
  const saved = load();
  from.value = saved.from ?? TZ_CONVERTER.from;
  to.value = saved.to ?? TZ_CONVERTER.to;
  $('#tzc-zones').innerHTML = suggestions().map((s) => `<option value="${s.replace(/"/g, '&quot;')}">`).join('');

  const show = (side, z, ms, live) => {
    const f = fields(ms, z), off = z.offset(ms), ab = z.abbr(ms);
    $(`#tzc-${side}-label`).title = z.id;
    $(`#tzc-${side}-time`).textContent = `${p2(f.h)}:${p2(f.mi)}${live || f.s ? `:${p2(f.s)}` : ''}`;
    $(`#tzc-${side}-sub`).textContent =
      `${WD[f.wd]} ${MO[f.mo - 1]} ${f.d}${f.y !== new Date().getUTCFullYear() ? ` ${f.y}` : ''}` +
      `${ab && ab !== 'UTC' ? ` · ${ab}` : ''} · UTC${off ? fmtOffset(off) : ''}`;
    return f;
  };
  const clear = (side) => {
    $(`#tzc-${side}-time`).textContent = '--:--';
    $(`#tzc-${side}-sub`).textContent = '';
  };

  const render = () => {
    const zf = resolveZone(from.value), zt = resolveZone(to.value);
    from.setAttribute('aria-invalid', String(!zf));
    to.setAttribute('aria-invalid', String(!zt));
    const problems = [];
    if (!zf) problems.push(`Unknown zone “${from.value.trim()}”`);
    if (!zt) problems.push(`Unknown zone “${to.value.trim()}”`);
    let ms = Date.now(), live = true, note = '';
    if (zf) {
      const today = fields(ms, zf);
      const w = parseWhen(when.value, today);
      when.setAttribute('aria-invalid', String(!!w?.error));
      if (w?.error) problems.push(w.error);
      else if (w) {
        ({ ms, note } = fromWall(w, zf));
        live = false;
        if (note === 'gap') note = `${p2(w.h)}:${p2(w.mi)} is skipped by the clock change in ${label(zf)}; moved forward.`;
        if (note === 'repeat') note = `${p2(w.h)}:${p2(w.mi)} happens twice in ${label(zf)} (clocks go back); showing the first.`;
      }
    }
    $('#tzc-from-label').textContent = zf ? label(zf) : 'From';
    $('#tzc-to-label').textContent = zt ? label(zt) : 'To';
    const ok = !problems.length;
    const ff = ok ? show('from', zf, ms, live) : (clear('from'), null);
    const ft = ok ? show('to', zt, ms, live) : (clear('to'), null);
    let text = problems.join(' · ');
    if (ff && ft) {
      const d = zt.offset(ms) - zf.offset(ms);
      const rel = d === 0 ? `${label(zt)} has the same time as ${label(zf)}`
        : `${label(zt)} is ${hours(d)} ${d > 0 ? 'ahead of' : 'behind'} ${label(zf)}`;
      const df = Date.UTC(ff.y, ff.mo - 1, ff.d), dt = Date.UTC(ft.y, ft.mo - 1, ft.d);
      const day = dt > df ? ' · the next day' : dt < df ? ' · the previous day' : '';
      text = `${rel}${day}${note ? ` · ${note}` : ''}`;
    }
    $('#tzc-note').textContent = text;
    if (zf && zt) save({ from: from.value.trim(), to: to.value.trim() });
  };

  [when, from, to].forEach((el) => el.addEventListener('input', render));
  $('#tzc-now').addEventListener('click', () => { when.value = ''; render(); when.focus(); });
  $('#tzc-swap').addEventListener('click', () => { [from.value, to.value] = [to.value, from.value]; render(); });
  // Select the zone on focus, so typing replaces it and the suggestions list is unfiltered.
  [from, to].forEach((el) => el.addEventListener('focus', () => el.select()));

  const tick = () => {
    if (!when.value.trim() || when.value.trim().toLowerCase() === 'now') render();
    setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  };
  render();
  tick();
}
