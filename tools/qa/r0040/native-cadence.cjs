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
  const selected = history.filter(([,t]) => t >= start && t < deadline);
  const frames = new Map(selected.map(([id],i) => [id,i+1]));
  const pre = series.findLast(sample => sample.pageRafMs < start);
  const post = series.find(sample => sample.pageRafMs >= deadline);
  const images = series.filter(sample => frames.has(sample.marker));
  const result = cadence(selected.map(([,t],i) => ({frame:i+1,t})),
    images.map(sample => ({frame:frames.get(sample.marker)})),ms,{start,deadline,end});
  const times = images.map(sample => sample.pts*1000);
  const displayMaxGapMs = times.length < 2 ? null : Math.max(...times.slice(1).map((t,i) => t-times[i]));
  const displayFps = times.length < 2 ? null : (times.length-1)*1000/(times.at(-1)-times[0]);

  const first = images[0], last = images.at(-1);
  const bracketed = !!pre && !!post && !!first && !!last && post.pageRafMs === end &&
    pre.pts < first.pts && last.pts < post.pts &&
    (first.pts-pre.pts)*1000<=25 && (post.pts-last.pts)*1000<=25;
  const clockSpanDeltaMs = first && last
    ? (last.pts-first.pts)*1000-(last.pageRafMs-first.pageRafMs) : null;
  const displayEligible = bracketed && displayMaxGapMs <= 25 &&
    displayFps >= 60 && Math.abs(clockSpanDeltaMs) <= 25;
  return {application:result,bracketed,displayFps,displayMaxGapMs,clockSpanDeltaMs,
    eligible:result.eligible && displayEligible,
    evaluationMarkers:images.map(sample => sample.marker), preMarker:pre?.marker,postMarker:post?.marker};
}

module.exports={score};
