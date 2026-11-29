'use strict';

// Received shared instrument function; see R0040-shared-instrument.md for exact source.
// Browser-context function, passed directly to page.evaluate.
function installMarker({token,preRollMs,durationMs}) {
  document.title = token;
  const card = document.querySelector('.c').getBoundingClientRect();
  const marker = document.createElement('canvas');
  marker.width = 80;
  marker.height = 8;
  const x = 5, y = Math.ceil(card.bottom+8);
  if (y+marker.height > innerHeight) throw new Error('no off-card room for the marker');
  Object.assign(marker.style,{position:'fixed',left:x+'px',top:y+'px',zIndex:'2147483647',
    width:'80px',height:'8px',pointerEvents:'none'});
  document.documentElement.append(marker);
  const context = marker.getContext('2d');
  const history = [];
  const clock = {preRollMs,armedAt:null,targetStart:null,start:null,deadline:null,end:null};
  const raf = (stamp) => {
    const id = history.length;
    history.push([id,stamp,performance.timeOrigin+stamp]);
    if (clock.targetStart !== null && stamp >= clock.targetStart && clock.start === null) {
      clock.start = stamp;
      clock.deadline = stamp + durationMs;
    }
    if (clock.deadline !== null && stamp >= clock.deadline && clock.end === null) clock.end = stamp;
    context.fillStyle = '#e4009a';
    context.fillRect(0,0,8,8);
    context.fillStyle = '#00dc86';
    context.fillRect(8,0,8,8);
    for (let bit=0; bit<16; bit++) {
      context.fillStyle = id & (1<<bit) ? '#fff' : '#000';
      context.fillRect(16+bit*4,0,4,8);
    }
    if (id < 65535 && marker.isConnected) requestAnimationFrame(raf);
  };
  window.captureMarker = {
    geometry:{card:[card.x,card.y,card.width,card.height],marker:[x,y,80,8],
      dpr:devicePixelRatio,viewport:[innerWidth,innerHeight]},
    history,clock,arm() {
      if (clock.armedAt !== null) throw new Error('duplicate capture arm');
      clock.armedAt = performance.now();
      clock.targetStart = clock.armedAt+preRollMs;
    },finish() { marker.remove(); return {markerHistory:history,pageClock:clock}; },
  };
  requestAnimationFrame(raf);
  return window.captureMarker.geometry;
}

module.exports = {installMarker};
