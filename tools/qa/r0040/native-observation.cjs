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
  const inputs=options?.includePointInputs?weatherDecision().record:null;
  return {t:performance.now(),fixtureWallMs:Date.now(),sunEl:q.sunEl,moon:q.moonTruth,weather:q.wxTruth,cache:q.cache,
    ...(options?.includeCamera?{camera}:{}),
    ...(options?.includePointInputs?{pointInputs:{wind:inputs?.wind??null,direction:inputs?.windDir??null}}:{}),
    geometry:['.c','.h','.buckle','.panel','.times','.arc','.d'].map(measure),
    precip:c.dataset.precip,light:c.dataset.rainLight,slant:parseFloat(getComputedStyle(c).getPropertyValue('--rain-slant')),
    drops,visible:drops.filter(d=>d.display!=='none'&&d.visibility!=='hidden'&&d.opacity>0).length};
}

function pointSceneReady(){
  const card=document.querySelector('.c');
  return innerWidth===392&&innerHeight===610&&devicePixelRatio===1&&
    card?.dataset.precip==='on'&&card.dataset.rainLight==='day'&&card.dataset.rainProfile==='ready';
}

async function readFallGeometry(preferredDropIndex=null){
  const drops=[...document.querySelectorAll('.wfx .drop')];
  if(preferredDropIndex!==null&&(!globalThis.__r40PointDrop||drops[preferredDropIndex]!==globalThis.__r40PointDrop))
    throw Error('ordinal observation no longer owns the original drop element');
  const candidates=preferredDropIndex===null?drops.map((_drop,index)=>index):[preferredDropIndex];
  for(const dropIndex of candidates){
    const drop=drops[dropIndex];
    if(!drop)continue;
    const style=getComputedStyle(drop);
    if(drop.style.display!==''||style.display!=='block'||style.visibility!=='visible'||style.animationName!=='fall')continue;
    const matches=drop.getAnimations().filter(a=>a.animationName==='fall'&&a.effect?.target===drop);
    if(matches.length!==1)throw Error('one owned fall animation is required');
    const animation=matches[0],{delay,duration}=animation.effect.getTiming();
    if(!Number.isFinite(delay)||!Number.isFinite(duration)||duration<=0||animation.playState!=='running')
      throw Error('invalid or inactive fall animation timing');
    const originalTime=animation.currentTime;
    const iteration=Math.max(0,Math.ceil(-delay/duration));
    const clip=drop.closest('.wfx').getBoundingClientRect();
    try{
      animation.pause();
      await animation.ready;
      const samples=[0.25,0.55].map(phase=>{
        animation.currentTime=delay+(iteration+phase)*duration;
        if(!drop.isConnected||drop!==animation.effect.target||drop.style.display!=='')
          throw Error('owned drop changed while sampling its positions');
        const timing=animation.effect.getComputedTiming(),style=getComputedStyle(drop),rect=drop.getBoundingClientRect();
        if(style.display!=='block'||style.visibility!=='visible'||!(Number(style.opacity)>0)||style.transform==='none')
          throw Error('fall pose is not visible');
        const matrix=new DOMMatrix(style.transform);
        if(!matrix.is2D||rect.width<=0||rect.height<=0)throw Error('visible two-dimensional drop geometry required');
        const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
        if(cx<=clip.left||cx>=clip.right||cy<=clip.top||cy>=clip.bottom)return null;
        return {progress:timing.progress,iteration:timing.currentIteration,x:matrix.e,y:matrix.f,cx,cy};
      });
      if(samples.every(Boolean)){
        globalThis.__r40PointDrop=drop;
        return {dropIndex,samples};
      }
    }finally{
      animation.currentTime=originalTime;
      animation.play();
    }
  }
  throw Error('no unmasked drop with both observed positions inside the rain layer');
}
module.exports={observeFrames,snapshot,pointSceneReady,readFallGeometry};
