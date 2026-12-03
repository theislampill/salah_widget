'use strict';
// Browser functions; acquisition consumes original rAF timestamps, not fixture Date.
function observeFrames({expiry=false,afterExpiryMutant=false}) {
  const rows=[],claims=[],pairs=[];let stopped=false,claimFrame=null,pair=null,positiveDone=false,afterDone=false;
  const originalRaf=window.__r40OriginalRaf||requestAnimationFrame.bind(window);
  let hidden=[];
  function hideDrops(){hidden=Array.from(document.querySelectorAll('.drop')).map(e=>({e,value:e.style.getPropertyValue('visibility'),priority:e.style.getPropertyPriority('visibility')}));
    for(const {e} of hidden)e.style.setProperty('visibility','hidden','important');}
  function restoreDrops(){for(const {e,value,priority} of hidden){if(value)e.style.setProperty('visibility',value,priority);else e.style.removeProperty('visibility');}hidden=[];}
  const mutant=document.createElement('style');mutant.textContent='.c[data-rain-light][data-precip] .wfx .drop{display:block!important;visibility:visible!important;opacity:1!important;background:#ffffff!important}';
  function beginPair(phase,id){
    window.__r40HoldProduct=true;
    const animations=document.querySelector('.c').getAnimations({subtree:true});
    const running=animations.filter(a=>a.playState==='running');for(const a of running)a.pause();
    pair={id:phase,phase,frames:{present:id},running,step:0,pose:{method:'held-product-pose',
      verified:typeof window.__r40ReleaseProduct==='function'&&animations.every(a=>a.playState!=='running'),evidence:'observer-pose-'+id}};
  }
  const read=()=>{
    const q=window.qaState(),card=document.querySelector('.c');
    return {t:performance.now(),fixtureWallMs:Date.now(),authority:!!q.wxTruth?.visualPermissions?.rain,
      sourceAgeMs:q.wxTruth?.current?.sourceAgeMs??null,precip:card.dataset.precip,light:card.dataset.rainLight,
      label:document.querySelector('#wi')?.title||'',amountState:q.wxTruth?.rainPresentation?.amountState??null};
  };
  const interval=setInterval(()=>{if(!stopped)claims.push(read());},50);
  function tick(t){
    if(stopped)return;
    const id=window.captureMarker.history.at(-1)?.[0];const r=read();
    r.id=id;r.t=t;r.domDrawCandidates=Array.from(document.querySelectorAll('.drop')).filter(e=>{const s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity>0;}).length;
    r.pixels=null; // Actual pixel observations come from sealed FFV1, never this DOM census.
    if(expiry&&claimFrame===null&&positiveDone&&!r.authority){claimFrame=id;if(afterExpiryMutant)document.head.append(mutant);}
    if(pair){
      pair.step++;
      if(pair.step===1){hideDrops();pair.frames.hidden=id;}
      else if(pair.step===2){restoreDrops();pair.frames.restored=id;}
      else {
        const {running,step,...record}=pair;pairs.push(record);for(const a of running)a.play();pair=null;
        window.__r40HoldProduct=false;window.__r40ReleaseProduct?.();
      }
    }else if(expiry&&window.captureMarker.clock.start!==null&&!positiveDone&&r.authority&&r.domDrawCandidates>0){
      positiveDone=true;beginPair('before-expiry',id);
    }else if(expiry&&claimFrame!==null&&!afterDone){afterDone=true;beginPair('after-expiry',id);}
    rows.push(r);originalRaf(tick);
  }
  originalRaf(tick);
  window.__r40Observation={rows,claims,pairs,read,stop(){stopped=true;clearInterval(interval);restoreDrops();mutant.remove();if(pair){for(const a of pair.running)a.play();pair=null;}window.__r40HoldProduct=false;window.__r40ReleaseProduct?.();},
    snapshot(){return {clock:'original-page-performance',pageTimeOriginMs:performance.timeOrigin,claimFrame,frames:rows,claims,pairs,
      mediaVerified:false,pixelReviewComplete:false,fixtureClock:window.__r40FixtureClock};}};
}
function snapshot(options) {
  const q=window.qaState(),c=document.querySelector('.c');
  const measure=selector=>{const e=document.querySelector(selector);if(!e)return null;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {selector,box:[r.x,r.y,r.width,r.height],glass:s.backdropFilter||s.webkitBackdropFilter||'none'};};
  const drops=Array.from(document.querySelectorAll('.drop')).map((e,i)=>{const s=getComputedStyle(e),m=new DOMMatrix(s.transform==='none'?undefined:s.transform),r=e.getBoundingClientRect();return {i,display:s.display,visibility:s.visibility,opacity:+s.opacity,animation:s.animationName,duration:s.animationDuration,
    width:s.width,height:s.height,x:m.e,y:m.f,axisDeg:Math.atan2(m.c,m.d)*180/Math.PI,box:[r.x,r.y,r.width,r.height]};});
  const camera=options?.includeCamera?window.SalahNativeSkyHost?.capture?.(false)?.camera??null:undefined;
  return {t:performance.now(),fixtureWallMs:Date.now(),sunEl:q.sunEl,moon:q.moonTruth,weather:q.wxTruth,cache:q.cache,
    ...(options?.includeCamera?{camera}:{}),
    geometry:['.c','.h','.buckle','.panel','.times','.arc','.d'].map(measure),
    precip:c.dataset.precip,light:c.dataset.rainLight,slant:parseFloat(getComputedStyle(c).getPropertyValue('--rain-slant')),
    drops,visible:drops.filter(d=>d.display!=='none'&&d.visibility!=='hidden'&&d.opacity>0).length};
}
module.exports={observeFrames,snapshot};
