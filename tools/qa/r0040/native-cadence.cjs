'use strict';

const assert=require('node:assert/strict');

function score(cadence, timing, capture, ms) {
  const {preRollMs,armedAt,targetStart,start,deadline,end} = capture.pageClock;
  if (![preRollMs,armedAt,targetStart,start,deadline,end].every(Number.isFinite)) throw new Error('no browser-clock endpoint');
  const history = capture.markerHistory;
  assert(history.every(([id,t,utc],i) => id === i && Number.isFinite(t) && Number.isFinite(utc) &&
    (i === 0 || t > history[i-1][1])), 'marker history out of order');
  assert(preRollMs>0 && Math.abs(targetStart-armedAt-preRollMs)<.001 && start-targetStart<=25,
    'declared start did not arm and cover the scheduled page window');
  assert.equal(history.find(([,t])=>t>=targetStart)?.[1],start,'first scheduled marker must begin the interval');
  assert.equal(history.find(([,t]) => t >= deadline)?.[1], end);
  const series = timing.timeSeries;
  assert(series.every((sample,i) => Number.isInteger(sample.marker) && Number.isFinite(sample.pts) &&
    (i === 0 || (sample.pts > series[i-1].pts && sample.marker >= series[i-1].marker))),
    'window PTS must increase and native markers may not run backwards');
  assert(series.every(sample=>history[sample.marker]?.[1]===sample.pageRafMs),
    'capture marker is not on the recorded browser clock');
  // Native readback supplies original ticks. Subtract before conversion so a clock
  // origin cannot change an inclusive boundary through floating-point cancellation.
  const exactClock = timing.timeBase !== undefined || series.some(sample=>sample.ptsTicks !== undefined);
  let nativeDeltaMs = (a,b) => b.pts*1000-a.pts*1000;
  if (exactClock) {
    assert(Array.isArray(timing.timeBase) && timing.timeBase.length===2 &&
      timing.timeBase.every(value=>typeof value==='string' && /^[1-9]\d*$/.test(value)),
      'positive rational native PTS time base is required');
    const [numerator,denominator] = timing.timeBase.map(BigInt);
    assert(series.every((sample,i)=>typeof sample.ptsTicks==='string' && /^-?\d+$/.test(sample.ptsTicks) &&
      (i===0 || BigInt(sample.ptsTicks)>BigInt(series[i-1].ptsTicks))),
      'exact native PTS ticks must be complete and increase');
    nativeDeltaMs = (a,b) => Number((BigInt(b.ptsTicks)-BigInt(a.ptsTicks))*numerator*1000n)/Number(denominator);
  }
  const selected = history.filter(([,t]) => t >= start && t < deadline);
  const frames = new Map(selected.map(([id],i) => [id,i+1]));
  const pre = series.findLast(sample => sample.pageRafMs < start);
  const post = series.find(sample => sample.pageRafMs >= deadline);
  const images = series.filter(sample => frames.has(sample.marker));
  const result = cadence(selected.map(([,t],i) => ({frame:i+1,t})),
    images.map(sample => ({frame:frames.get(sample.marker)})),ms,{start,deadline,end});
  const displayMaxGapMs = images.length < 2 ? null : Math.max(...images.slice(1).map((sample,i) =>
    nativeDeltaMs(images[i],sample)));
  const displayFps = images.length < 2 ? null : (images.length-1)*1000/nativeDeltaMs(images[0],images.at(-1));

  const first = images[0], last = images.at(-1);
  const bracketed = !!pre && !!post && !!first && !!last && post.pageRafMs === end &&
    pre.pts < first.pts && last.pts < post.pts &&
    nativeDeltaMs(pre,first)<=25 && nativeDeltaMs(last,post)<=25;
  const clockSpanDeltaMs = first && last
    ? nativeDeltaMs(first,last)-(last.pageRafMs-first.pageRafMs) : null;
  // Align the clock origins once; endpoint agreement cannot exclude interior time distortion.
  const clockDeltas = images.map(sample => ({marker:sample.marker,
    deltaMs:nativeDeltaMs(first,sample)-(sample.pageRafMs-first.pageRafMs)}));
  const largestClockDelta = clockDeltas.reduce((largest,sample) =>
    !largest || Math.abs(sample.deltaMs)>Math.abs(largest.deltaMs) ? sample : largest,null);
  const clockMaxAbsDeltaMs = largestClockDelta ? Math.abs(largestClockDelta.deltaMs) : null;
  const clockMaxDeltaMarker = largestClockDelta?.marker ?? null;
  const displayEligible = bracketed && displayMaxGapMs <= 25 &&
    displayFps >= 60 && Math.abs(clockSpanDeltaMs) <= 25 && clockMaxAbsDeltaMs <= 25;
  return {application:result,bracketed,displayFps,displayMaxGapMs,clockSpanDeltaMs,
    clockMaxAbsDeltaMs,clockMaxDeltaMarker,
    clockTimeBasis:exactClock ? 'native-pts-ticks' : 'numeric-seconds',
    eligible:result.eligible && displayEligible,
    evaluationMarkers:images.map(sample => sample.marker), preMarker:pre?.marker,postMarker:post?.marker};
}

module.exports={score};
