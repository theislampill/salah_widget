'use strict';
// P1 scenes (issue 140 §G.0). Hash, instant and weather fixture per cell; plans group cells per row.
const BASE = '#lat=28.54&lon=-81.38&label=Orlando&method=2&tz=America%2FNew_York&seed=1&qa=1';
const NIGHT = Date.parse('2026-11-15T09:42:00Z');   // 04:42 EST; Sun about -27 deg (astronomical), native prayer-anchored about -17 deg
const TWILIGHT = Date.parse('2026-11-15T11:05:00Z'); // 06:05 EST; physical Sun about -9.8 deg (see RECIPES §twilight caveat)
const WX = {
  day: {code: 0, cloud: 0, isDay: 1, visibility: 24000, rh: 30},
  clear: { code: 0, cloud: 0, isDay: 0, visibility: 24000, rh: 30 },
  partly: { code: 2, cloud: 50, isDay: 0, visibility: 24000, rh: 40 },
  overcast: { code: 3, cloud: 100, isDay: 0, visibility: 20000, rh: 70 },
  fog: { code: 45, cloud: 100, isDay: 0, visibility: 400, rh: 98 },
  haze: { code: 0, cloud: 0, isDay: 0, visibility: 5000, rh: 90 },
};
const PHASES = [0.01, 0.04, 0.08, 0.15, 0.314, 0.5, 0.75, 0.85, 0.99];
const moon = (f, wax, alt = -20, H = 150) => `&simMoon=${f}&simWax=${wax}&simMoonAlt=${alt}&simMoonH=${H}`;
function cell(id, { f = null, wax = 1, alt = -20, H = 150, wx = 'clear', instant = NIGHT, owner = false } = {}) {
  return {id, f: owner ? null : f, wax: owner ? null : wax, alt: owner ? null : alt, H: owner ? null : H,
    wxName: wx, wx: WX[wx], instant, owner, hash: BASE + (owner ? '' : moon(f, wax, alt, H))};
}

function observedMoon(cell, state) {
  const current = state.moon?.currentGeometry;
  return {alt: cell.alt ?? current?.altitudeDeg, f: cell.f ?? current?.phaseFraction,
    H: cell.H ?? state.nativeHourAngle, wax: cell.wax ?? Number(state.moon?.waxing)};
}

function g0Cell(cell, state) {
  const {alt, H, wax} = observedMoon(cell, state);
  if (![alt, H].every(Number.isFinite) || ![0, 1].includes(wax)) return null;
  return {...cell, alt, H, f: 0.01, wax, hash: moonHash(cell.hash,
    {simMoon: 0.01, simWax: wax, simMoonAlt: alt, simMoonH: H})};
}

function moonHash(hash, changes) {
  const params = new URLSearchParams(hash.slice(1));
  for (const [name, value] of Object.entries(changes)) params.set(name, value);
  return '#' + params;
}

function physicalCell(parent, comparisonScope, state) {
  const {H} = observedMoon(parent, state ?? {});
  if (!Number.isFinite(H)) return null;
  const id = parent.owner ? 'owner-alt20' : `physical-${comparisonScope}-${parent.id}`;
  return {...parent, id, alt: 20, H, comparisonScope, hash: moonHash(parent.hash, {simMoonAlt: 20, simMoonH: H})};
}
const both = (f, opts = {}) => [cell(`f${f}-wax-a${opts.alt ?? -20}-${opts.wx || 'clear'}`, { f, wax: 1, ...opts }), cell(`f${f}-wan-a${opts.alt ?? -20}-${opts.wx || 'clear'}`, { f, wax: 0, ...opts })];
const TR_ALTS = [-30, -6, -4, -3, -2, -1.5, -1, -0.5, 0, 1, 2, 3, 4, 6, 10];
const DB2_ALTS = [-2.05, -2.0, -1.95, -1.5];
const PLANS = {
  'leg-half-full': [0.5, 0.75, 0.85, 0.99].flatMap(f => both(f)),
  'leg-crescent': [0.04, 0.08, 0.15, 0.314].flatMap(f => both(f)),
  owner: [cell('owner-ephemeris', { owner: true })],
  'leg-weather': ['clear', 'partly', 'overcast', 'fog', 'haze'].flatMap(w => [0.314, 0.99].map(f => cell(`f${f}-wax-a-20-${w}`, { f, wax: 1, wx: w }))
    .concat([cell(`f0.85-wan-a-20-${w}`, { f: 0.85, wax: 0, wx: w })]))
    .concat([0.314, 0.99].map(f => cell(`f${f}-wax-a-20-twilight`, { f, wax: 1, instant: TWILIGHT }))).concat([cell('f0.85-wan-a-20-twilight', { f: 0.85, wax: 0, instant: TWILIGHT })]),
  'd-all': PHASES.flatMap(f => both(f)),
  tr1: [0.08, 0.314, 0.5, 0.85, 0.99].flatMap(f => TR_ALTS.map(alt => cell(`tr-f${f}-${f === 0.5 || f === 0.85 ? 'wan' : 'wax'}-a${alt}`, { f, wax: f === 0.5 || f === 0.85 ? 0 : 1, alt }))),
  db2: [0.08, 0.314, 0.5, 0.85, 0.99].flatMap(f => DB2_ALTS.map(alt => cell(`db2-f${f}-a${alt}`, { f, wax: f === 0.5 || f === 0.85 ? 0 : 1, alt }))),
  ineligible: [
    cell('ineligible-new', {f: 0.01, alt: 20}),
    cell('ineligible-phase-boundary', {f: 0.02, alt: 20}),
    cell('ineligible-day', {f: 0.85, alt: 20, wx: 'day', instant: Date.parse('2026-11-15T17:00:00Z')}),
    {...cell('ineligible-surface', {f: 0.85, alt: 20}), control: 'surface-unavailable'}
  ],
  'owner-physical-control': [cell('owner-alt20', {owner: true})],
  // F-OUT-2: partly cloudy + clear full, with test-copy styles (see run-cells --style)
  out2: [cell('out2-f0.85-wan-partly', { f: 0.85, wax: 0, wx: 'partly' }), cell('out2-f0.99-wax-clear', { f: 0.99, wax: 1 }),
    cell('out2-f0.85-wan-partly-Hmin', { f: 0.85, wax: 0, wx: 'partly', H: -180 }), cell('out2-f0.85-wan-partly-Hmax', { f: 0.85, wax: 0, wx: 'partly', H: 180 }),
    cell('out2-f0.99-wax-clear-Hmin', { f: 0.99, wax: 1, H: -180 }), cell('out2-f0.99-wax-clear-Hmax', { f: 0.99, wax: 1, H: 180 })],
  // F-OUT-3: buckle rim cells (gibbous ~ the historical gibbous-B1 cell, thin, full, owner)
  out3: [cell('out3-f0.85-wan', { f: 0.85, wax: 0 }), cell('out3-f0.08-wax', { f: 0.08, wax: 1 }), cell('out3-f0.99-wax', { f: 0.99, wax: 1 }), cell('out3-owner', { owner: true })],
};
const physical = [...PLANS['d-all'], ...PLANS['leg-weather']].map(parent => physicalCell(parent, 'stills'))
  .concat(PLANS.tr1.filter(parent => parent.alt === TR_ALTS[0]).map(parent => physicalCell(parent, 'tr1')));
PLANS.physical = [...new Map(physical.map(scene => [scene.id, scene])).values()];
const STYLES = {
  shipped: '',
  nofilter: '.e,.wt{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}',
  widetext: '.wt{max-width:128px!important}.wt::after{content:"Synthetic cloudy conditions";white-space:nowrap}',
  moonaway: '.moon,.moon-mask-geometry{translate:-60px 60px!important}',
  hidden: '.moon,.moon-detail-canvas{visibility:hidden!important}'
};
STYLES['nofilter-moonaway'] = STYLES.nofilter + STYLES.moonaway;
module.exports = {BASE, NIGHT, TWILIGHT, WX, PHASES, TR_ALTS, DB2_ALTS, PLANS, STYLES, cell, moon, observedMoon, g0Cell, physicalCell};
