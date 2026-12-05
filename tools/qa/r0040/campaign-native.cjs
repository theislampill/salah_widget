'use strict';
// Executable owner-side worker. Importing this module never starts a browser.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const iso=require('../r0041/iso.cjs');
const {planCells,engines,conditions,blocks,OBSERVATION_METHOD}=require('./campaign-plan.cjs');
const {installFixture}=require('./native-fixtures.cjs');
const {observeFrames,snapshot,pointSceneReady,readFallGeometry}=require('./native-observation.cjs');
const {installMarker}=require('./marker.cjs');
const media=require('./display-acquisition.cjs');
const {createNodeAttemptClock}=require('./original-clock.cjs');
const {leanComparison}=require('./lean-comparison.cjs');
const {bindingFor,createMonotoneOutcome}=require('./failure-journal.cjs');
const performanceInstrument=require('./performance.cjs');
const {expectedResearchCensus,selectHeaviest,verifyPredeclaredDeclaration}=require('./performance-selection.cjs');
const {bindPointPlaywright,validateObservationConfig}=require('./observation-playwright.cjs');
const ROOT=path.resolve(__dirname,'../../..');
const MAIN='2b5c7dd8c2610744680f4dbc80b6ed794641faa1';
// Exact 2026-12-02 receiving baseline, verified by the Pages readback for 2b5c7dd8.
// This literal is the main baseline product, not the candidate product hash.
const MAIN_PRODUCT_SHA256='327d3f60996a662b8d6f772904a9a557e8199e3d8b4418c6d1abe1da5bd0a182';
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const json=value=>JSON.stringify(value,null,2)+'\n';
const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
function need(ok,message){if(!ok){const e=Error(message);e.code='NATIVE_PRECONDITION';throw e;}}
function writeOnce(folder,name,value){fs.writeFileSync(path.join(folder,name),typeof value==='string'||Buffer.isBuffer(value)?value:json(value),{flag:'wx'});}
function pinned(input,digest,root,max=1024*1024){
  need(typeof input==='string'&&/^[0-9a-f]{64}$/i.test(digest||''),'explicit file and SHA-256 required');
  const file=path.resolve(root,input),st=fs.lstatSync(file);need(st.isFile()&&!st.isSymbolicLink()&&st.size<=max,'bounded regular pinned file required');
  const bytes=fs.readFileSync(file);need(hash(bytes)===digest.toLowerCase(),'pinned file digest mismatch: '+path.basename(file));
  return {file,bytes};
}
function fixtureOptions(cell){
  const f=cell.fixture,condition=conditions[f.condition];need(condition&&blocks[f.block],'unknown declared fixture');
  const utc=cell.type==='expiry'?'2026-11-15T09:14:10Z':f.utc??blocks[f.block].utc;
  const at=Date.parse(utc),prayers={};
  for(const offset of [-1,0,1]){const day=new Date(at+10800000+offset*86400000),key=[day.getUTCDate(),day.getUTCMonth()+1,day.getUTCFullYear()].map((v,i)=>i<2?String(v).padStart(2,'0'):v).join('-');prayers[key]=iso.prayerFixture(key);}
  const local=new Date(at+10800000),prayerDay=[local.getUTCDate(),local.getUTCMonth()+1,local.getUTCFullYear()].map((v,i)=>i<2?String(v).padStart(2,'0'):v).join('-');
  return {utc,expiry:cell.type==='expiry',providerFailure:!!f.providerFailure,horizon:!!f.horizon,crossingUtc:f.crossingUtc,
    amount:Object.hasOwn(f,'amount')?f.amount:condition.amount,code:f.code??condition.code,
    wind:f.wind,direction:f.direction,gust:Object.hasOwn(f,'gust')?f.gust:f.wind,prayers,prayerDay};
}

// The received marker stays byte-identical. Its free rAF identifier is bound
// lexically to the original callback, never the product-pose hold wrapper.
const installOriginalMarker=Function('options',
  'const requestAnimationFrame=window.__r40OriginalRaf; if(typeof requestAnimationFrame!=="function")throw Error("original rAF unavailable"); return ('+installMarker.toString()+')(options);');
// Order is guaranteed within this one init script. The fixture preserves the
// original callback, then the probe wraps application callbacks only.
const installMeasuredFixture=Function('options',
  'const cancelOriginal=window.cancelAnimationFrame.bind(window); ('+installFixture.toString()+')(options.fixture); ('+
  performanceInstrument.installPerformanceProbe.toString()+')({...options.performance,cancelOriginal});');
function armPerformanceProbe(options){window.__r40Performance.arm(options);}
function performanceEnded(){return Number.isFinite(window.__r40Performance?.clock?.end);}
function readPerformanceHeader(interval){return window.__r40Performance.seal(interval);}
function readPerformanceChunk(options){return window.__r40Performance.chunk(options);}
function restorePerformanceProbe(){return window.__r40Performance?.restore()??{status:'NOT INSTALLED'};}
function markerCallbacksReady(){
  const history=window.captureMarker?.history;
  return Array.isArray(history)&&history.length>=2&&history[0][0]===0&&history[1][0]===1
    &&Number.isFinite(history[0][1])&&Number.isFinite(history[1][1])&&history[1][1]>history[0][1];
}

function startStyleObservation({fallbackAltitude=false}){
  const rows=[];let stopped=false,last=-Infinity;
  const raf=window.__r40OriginalRaf;
  if(typeof raf!=='function')throw Error('original style-observation rAF unavailable');
  const read=t=>{
    const c=document.querySelector('.c'),q=window.qaState(),s=getComputedStyle(c);
    let sunAltitude=null,altitudeBasis='unavailable';
    if(!fallbackAltitude){const value=window.SalahNativeSkyHost?.cloudLighting?.()?.sun?.altDeg;
      if(Number.isFinite(value)){sunAltitude=value;altitudeBasis='native-host-unrounded';}}
    else if(typeof sunMetrics==='function'&&typeof model==='function'){
      const value=sunMetrics(model()).altDeg;if(Number.isFinite(value)){sunAltitude=value;altitudeBasis='declared-native-fallback-unrounded';}}
    const drops=Array.from(document.querySelectorAll('.drop')).slice(0,8).map((e,i)=>{
      const x=getComputedStyle(e),m=new DOMMatrix(x.transform==='none'?undefined:x.transform);
      return {i,x:m.e,y:m.f,axisDeg:Math.atan2(m.c,m.d)*180/Math.PI,display:x.display,
        visibility:x.visibility,opacity:+x.opacity,animation:x.animationName,duration:x.animationDuration};});
    const flashes=Array.from(document.querySelectorAll('.flash,.bolt')).map(e=>{const x=getComputedStyle(e);return {display:x.display,opacity:+x.opacity};});
    rows.push({t,id:window.captureMarker?.history?.at(-1)?.[0]??null,sunAltitude,altitudeBasis,
      slant:parseFloat(s.getPropertyValue('--rain-slant')),light:c.dataset.rainLight,precip:c.dataset.precip,
      authority:!!q.wxTruth?.visualPermissions?.rain,amountState:q.wxTruth?.rainPresentation?.amountState,
      admittedAmountMm:q.wxTruth?.model?.quantity?.value??null,admittedRateMmH:q.wxTruth?.rainPresentation?.rateMmH??null,
      visibleReadoutKind:'computed-style-visible-dom-drops',
      visible:Array.from(document.querySelectorAll('.drop')).filter(e=>{const x=getComputedStyle(e);return x.display!=='none'&&x.visibility!=='hidden'&&+x.opacity>0;}).length,
      flashes,drops});
  };
  function tick(t){if(stopped)return;if(t-last>=100){read(t);last=t;}if(rows.length>=10000)throw Error('style sample bound exceeded');raf(tick);}
  raf(tick);window.__r40StyleObservation={rows,stop(){stopped=true;}};
}
function readStyleRules({point=false,verifyDisplay=false}={}){
  const card=document.querySelector('.c');
  const {fx:category,precip,rainProfile, rainLight}=card?.dataset??{};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches&&!card?.classList.contains('motionfull');
  const result={category,precip,rainProfile,rainLight,reduced,inspected:0,inaccessible:[],unobserved:[],drops:[],rules:[]};
  const drops=Array.from(document.querySelectorAll('.wfx .drop')).map((element,index)=>{
    const computed=getComputedStyle(element);
    return {element,index,mask:element.style.display,slot:element.matches(':nth-child(3n+1)'),
      display:computed.display,animationDuration:computed.animationDuration,opacity:computed.opacity};
  });
  result.drops=drops.map(({mask,slot,display})=>({mask,slot,display}));
  const properties=['display','animationDuration','opacity'];
  const withdraw=[];
  const visit=(rules,sheetId)=>{
    for(const rule of rules){
      if(rule.media?.mediaText&&!matchMedia(rule.media.mediaText).matches)continue;
      // CSSStyleRule can have child rules as well as its own declarations.
      if(rule.cssRules?.length)visit(rule.cssRules,sheetId);
      const selector=rule.selectorText;
      if(!selector?.includes('.drop')||!selector.includes('[data-fx'))continue;
      const declared=properties.filter(property=>rule.style?.[property]);
      if(!declared.length)continue;
      const matched=drops.filter(drop=>drop.mask===''&&drop.element.matches(selector));
      const categories=[...selector.matchAll(/\[data-fx\s*=\s*["']?([\w-]+)["']?\s*\]/g)].map(match=>match[1]);
      if(!matched.length&&categories.includes(category))result.unobserved.push(selector);
      if(verifyDisplay&&categories.includes(category)&&matched.length&&declared.includes('display'))withdraw.push(rule.style);
      for(const property of declared)for(const drop of matched)
        result.rules.push({selector,property,declared:rule.style[property],computed:drop[property],
          ...(point?{dropIndex:drop.index,sheetId}:{})});
    }
  };
  for(const sheet of document.styleSheets){
    if(sheet.disabled||sheet.media?.mediaText&&!matchMedia(sheet.media.mediaText).matches)continue;
    try{visit(sheet.cssRules,sheet.ownerNode?.id??null);result.inspected++;}catch(error){result.inaccessible.push(String(error.name||error));}
  }
  if(verifyDisplay&&withdraw.length){
    const declarations=withdraw.map(style=>({style,value:style.getPropertyValue('display'),priority:style.getPropertyPriority('display')}));
    try{
      for(const {style} of declarations)style.removeProperty('display');
      result.withdrawnDisplay=drops.map(({element})=>getComputedStyle(element).display);
    }finally{
      for(const {style,value,priority} of declarations)style.setProperty('display',value,priority);
    }
    result.restoredDisplay=drops.map(({element})=>getComputedStyle(element).display);
  }
  return result;
}
function applyMutants(options){
  const card=document.querySelector('.c'),before=parseFloat(getComputedStyle(card).getPropertyValue('--rain-slant')),applied=[];
  const declarations=new Map();
  if(options.leanSignFlip){if(!Number.isFinite(before)||before===0)throw Error('sign mutant requires a nonzero positive control');
    declarations.set('--rain-slant',String(-before)+'px');
    declarations.set('--rain-angle',String(-Math.atan2(-before,142)*180/Math.PI)+'deg');applied.push('leanSignFlip');}
  if(options.ordinalOnly){if(!Number.isFinite(options.ordinalTargetDeg)||!Number.isFinite(before)||before===0)throw Error('ordinal mutant requires a projected target and nonzero control');
    const displacement=Math.sign(before)*142*Math.tan((options.ordinalTargetDeg-7)*Math.PI/180);
    declarations.set('--rain-slant',displacement+'px');
    declarations.set('--rain-angle',String(-Math.atan2(displacement,142)*180/Math.PI)+'deg');applied.push('ordinalOnly');}
  if(options.rotationOff){declarations.set('--rain-angle','0deg');applied.push('rotationOff');}
  const style=document.createElement('style');style.id='r0040-explicit-mutant';
  style.textContent='.c{'+Array.from(declarations,([key,value])=>key+':'+value+'!important').join(';')+'}';
  document.head.append(style);
  return {applied,originalSlant:before,kind:'explicit-native-control-intervention'};
}
function seedIneffectiveDuration(category){
  if(!['drizzle','thunder'].includes(category))throw Error('unexpected categorical control');
  const style=document.createElement('style');
  style.id='r0040-ineffective-duration-control';
  style.textContent='.c[data-fx="'+category+'"] .wfx .drop{animation-duration:1ms}';
  document.head.append(style);
}
function configureCandidate({api,values}){
  const owner=window[api.global];if(!owner||typeof owner[api.configure]!=='function'||typeof owner[api.inspect]!=='function')throw Error('declared candidate API unavailable');
  return Promise.resolve(owner[api.configure](values)).then(()=>owner[api.inspect]());
}
function readCandidateReceipt(api){return window[api.global][api.inspect]();}
function armMarker(){window.captureMarker.arm();}
function readFrameLog(){return {geometry:window.captureMarker.geometry,markerHistory:window.captureMarker.history,pageClock:window.captureMarker.clock};}
function readWorkerObservation(){return {styleSamples:window.__r40StyleObservation?.rows||[],provider:window.__r40Provider||[],
  observation:window.__r40Observation?.snapshot()||null,fixtureClock:window.__r40FixtureClock};}
function finishObservation(){window.__r40Observation?.stop();window.__r40StyleObservation?.stop();window.captureMarker?.finish();}
function horizonIntervention({fallbackAltitude,crossingUtc}){
  if(fallbackAltitude){window.SalahNativeCloudLighting=null;
    if(window.SalahNativeSkyHost?.cloudLighting?.()!=null)throw Error('native physical altitude was not withdrawn by the declared fallback intervention');}
  if(typeof window.__r40SetHorizonUtc!=='function')throw Error('declared one-use horizon fixture unavailable');
  window.__r40SetHorizonUtc(Date.parse(crossingUtc)-7500);
  return {kind:'declared-horizon-fixture',fallbackAltitude,t:performance.now(),fixture:window.__r40FixtureClock};
}
async function isolationProbe(){
  return new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    let settled=false;
    const timer=setTimeout(()=>{if(settled)return;settled=true;try{xhr.abort();}catch{}reject(Error('blocked destination did not terminate'));},3000);
    xhr.onload=()=>{if(settled)return;settled=true;clearTimeout(timer);reject(Error('foreign isolation control unexpectedly loaded'));};
    xhr.onerror=()=>{if(settled)return;settled=true;clearTimeout(timer);resolve({refused:true});};
    xhr.open('GET','https://r0040-isolation.invalid/control.png',true);
    xhr.send();
  });
}

function magnitudeComparison(f,initial){
  const rate=initial.weather?.rainPresentation?.rateMmH,camera=initial.camera;
  if(!Number.isFinite(rate)||rate<=0||!Number.isFinite(initial.slant)||!Number.isFinite(camera?.altDeg)
      ||Math.abs(camera.altDeg)>=90||camera.rollDeg!==0||!Number.isFinite(camera.azDeg)||(camera.azDeg-f.az)%360!==0)return null;
  return leanComparison({rateMmH:rate,windMS:f.wind,windFromDeg:f.direction,cameraAzDeg:camera.azDeg,
    cameraAltitudeDeg:camera.altDeg,k:1,observedSlantPx:initial.slant});
}

function measuredPointAngle(geometry){
  if(!Number.isSafeInteger(geometry?.dropIndex)||geometry.dropIndex<0||
     !Array.isArray(geometry.samples)||geometry.samples.length!==2)return null;
  const [a,b]=geometry.samples;
  if(!geometry.samples.every(p=>p&&[p.x,p.y,p.cx,p.cy,p.progress].every(Number.isFinite))||
    !Number.isSafeInteger(a.iteration)||a.iteration<0||a.iteration!==b.iteration||
    Math.abs(a.progress-0.25)>0.001||Math.abs(b.progress-0.55)>0.001)return null;
  const dx=b.cx-a.cx,dy=b.cy-a.cy,transformDx=b.x-a.x,transformDy=b.y-a.y;
  // The pinned fall keyframes span -10 to 132 CSS px with linear easing.
  const expectedDy=142*(b.progress-a.progress);
  if(Math.abs(transformDy-expectedDy)>0.05||Math.abs(dx-transformDx)>0.05||Math.abs(dy-transformDy)>0.05)return null;
  return {dropIndex:geometry.dropIndex,dx,dy,signedAngleDeg:Math.atan2(dx,dy)*180/Math.PI};
}

function pointOrdinalControl(cell){
  return cell.type==='lean'&&cell.fixture.condition==='heavy'&&cell.fixture.wind===10;
}

function assessPointObservation(cell,packet){
  const row=cell.acceptanceRows[0];
  const result=(status,reason,observations)=>({status,reason,rowResults:[{row,status,reason,observations}]});
  if(cell.type==='styles'){
    const healthy=assessCell(cell,{styleRules:packet.styleRules}).rowResults[0];
    if(healthy.status!=='PASS')return result(healthy.status,healthy.reason,healthy.observations);
    const {drops,rules}=healthy.observations,{withdrawnDisplay,restoredDisplay}=packet.styleRules;
    const witnessed=drops.every((drop,index)=>drop.expected!=='block'||rules.some(rule=>rule.dropIndex===index&&
      rule.property==='display'&&rule.declared==='block'&&rule.effective));
    if(!witnessed||withdrawnDisplay?.length!==drops.length||restoredDisplay?.length!==drops.length)
      return result('NOT RUN','requires observed categorical display declarations and their withdrawal/restoration',healthy.observations);
    if(!drops.every((drop,index)=>withdrawnDisplay[index]==='none'&&restoredDisplay[index]===drop.display))
      return result('FAIL','categorical display withdrawal or restoration did not change the required slots',healthy.observations);
    if(!packet.styleNegative)return result('NOT RUN','ineffective declaration was not sampled',healthy.observations);
    const negative=assessCell(cell,{styleRules:packet.styleNegative}).rowResults[0];
    if(negative.status==='NOT RUN')return result('NOT RUN',negative.reason,negative.observations);
    const seeded=r=>r.sheetId==='r0040-ineffective-duration-control';
    const ineffective=negative.observations?.rules?.filter(r=>seeded(r)&&r.property==='animationDuration'&&
      (r.declared==='1ms'||r.declared==='0.001s')&&r.effective===false)??[];
    const withoutSeed=assessCell(cell,{styleRules:{...packet.styleNegative,rules:packet.styleNegative.rules.filter(r=>!seeded(r))}});
    const observed={healthy:healthy.observations,withdrawnDisplay,restoredDisplay,negative:negative.observations,ineffective};
    if(negative.status!=='FAIL'||!ineffective.length||withoutSeed.status!=='PASS')
      return result('FAIL','the seeded ineffective duration did not cause the required computed-style failure',observed);
    return result('PASS','categorical display and declarations agree; ineffective duration control fails',observed);
  }
  const comparison=packet.initial&&magnitudeComparison(cell.fixture,packet.initial);
  const geometry=measuredPointAngle(packet.geometry);
  const expectedRate=conditions[cell.fixture.condition].rate;
  if(!comparison?.projected.applicable||!Number.isFinite(comparison.projected.targetDeg)||
     packet.initial.camera.altDeg!==45||packet.initial.camera.fovYDeg!==90||
     !geometry||packet.initial.weather?.visualPermissions?.rain!==true||
     packet.initial.weather.rainPresentation.rateMmH!==expectedRate)
    return result('NOT RUN','requires an admitted rate, actual camera and two agreeing positions on the same visible drop');
  const target=comparison.projected.targetDeg;
  const observed={geometry,projectedTargetDeg:target,historicalFlatTargetDeg:comparison.filed.targetDeg};
  const within=(angle,value)=>Math.abs(Math.abs(angle)-value)<=3;
  if(!within(geometry.signedAngleDeg,target))
    return result('FAIL','measured browser geometry misses the selected projection by more than 3 degrees',observed);
  if(pointOrdinalControl(cell)){
    const negative=measuredPointAngle(packet.negative);
    if(!negative)return result('NOT RUN','ordinal control requires two observed browser positions',observed);
    observed.ordinal={geometry:negative,targetDeg:target-7};
    if(negative.dropIndex!==geometry.dropIndex||within(negative.signedAngleDeg,target)||
       !within(negative.signedAngleDeg,target-7))
      return result('FAIL','ordinal control did not produce and discriminate the seeded lower angle on the same drop',observed);
  }
  return result('PASS','measured browser geometry agrees with the selected projection within 3 degrees',observed);
}

async function collectPointObservation(cell,initial,page,bounded){
  if(cell.type==='styles'){
    const styleRules=await bounded(()=>page.evaluate(readStyleRules,{point:true,verifyDisplay:true}),'measured categorical CSS');
    let styleNegative;
    if(assessCell(cell,{styleRules}).status==='PASS'){
      await bounded(()=>page.evaluate(seedIneffectiveDuration,styleRules.category),'seed ineffective categorical duration');
      styleNegative=await bounded(()=>page.evaluate(readStyleRules,{point:true}),'measure ineffective categorical duration');
    }
    return {initial,styleRules,styleNegative};
  }
  const geometry=await bounded(()=>page.evaluate(readFallGeometry,null),'measure two fall positions');
  const target=magnitudeComparison(cell.fixture,initial)?.projected.targetDeg;
  let negative,control;
  const measured=measuredPointAngle(geometry);
  if(pointOrdinalControl(cell)&&measured&&Number.isFinite(target)&&Math.abs(Math.abs(measured.signedAngleDeg)-target)<=3){
    control=await bounded(()=>page.evaluate(applyMutants,{ordinalOnly:true,ordinalTargetDeg:target}),'seed ordinal-only angle');
    negative=await bounded(()=>page.evaluate(readFallGeometry,geometry.dropIndex),'measure ordinal-only fall positions');
  }
  return {initial,geometry,negative,control};
}

function assessCell(cell,data,baseline=null){
  const initial=data.initial||{},final=data.final||initial,styles=data.styleSamples||[],f=cell.fixture;
  const rows=new Map(cell.acceptanceRows.map(row=>[row,{row,status:'REVIEW REQUIRED',reason:'actual media retained; complete acceptance evidence not yet adjudicated'}]));
  const set=(row,ok,reason,detail)=>{if(rows.has(row))rows.set(row,{row,status:ok===null?'NOT RUN':ok?'PASS':'FAIL',reason,...(detail?{observations:detail}:{})});};
  let directStatus=null,mutation=null;
  if(cell.type==='lean'){
    if(rows.has('R40-D4')){const expected=Math.sin((f.az-f.direction)*Math.PI/180)*f.wind;
      const sign=x=>Math.abs(x)<0.001?0:Math.sign(x);
      set('R40-D4',Number.isFinite(initial.slant)&&sign(initial.slant)===sign(expected),'observed native CSS displacement vs filed camera sign',{observed:initial.slant,expectedSign:sign(expected)});}
    if(rows.has('R40-D5')){
      const comparison=magnitudeComparison(f,initial);
      set('R40-D5',comparison?.projected.withinTolerance??null,
        'selected projected ±3° target requires the actual zero-roll camera, admitted rate and CSS displacement; historical filed comparator is separate',comparison);
    }
  }
  if(cell.type==='orientation'){
    const separations=[];
    for(let i=1;i<styles.length;i++)for(const b of styles[i].drops||[]){const a=(styles[i-1].drops||[]).find(x=>x.i===b.i);
      if(a&&[a.x,a.y,b.x,b.y,b.axisDeg].every(Number.isFinite)&&b.y>a.y){const velocity=Math.atan2(b.x-a.x,b.y-a.y)*180/Math.PI;
        separations.push(Math.acos(Math.min(1,Math.abs(Math.cos((b.axisDeg-velocity)*Math.PI/180))))*180/Math.PI);}}
    set('R40-D7',separations.length?separations.every(x=>x<=5):null,'native computed axis versus actual inter-sample translation; ≤5°',{samples:separations.length,maximumDifferenceDeg:separations.length?Math.max(...separations):null});
  }
  if(cell.type==='styles'){
    const probe=data.styleRules;
    const category=f.code===51?'drizzle':f.code===95?'thunder':null;
    const drops=probe?.drops??[];
    const observed=category!==null&&probe?.category===category&&probe.precip==='on'&&probe.rainProfile==='ready'
      &&probe.rainLight==='day'&&probe.reduced===false&&probe.inspected>0&&probe.inaccessible?.length===0
      &&probe.unobserved?.length===0&&Array.isArray(probe.rules)&&drops.length>0
      &&drops.every(d=>['','none'].includes(d.mask)&&typeof d.slot==='boolean'&&typeof d.display==='string')
      &&drops.some(d=>d.mask==='none')&&drops.some(d=>d.mask===''&&d.slot)&&drops.some(d=>d.mask===''&&!d.slot);
    if(!observed)set('R40-D8',null,'requires the filed day category, a ready profile, readable styles and both masked and unmasked controls',probe);
    else{
      const seconds=value=>String(value).split(',').map(v=>v.trim().endsWith('ms')?parseFloat(v)/1000:parseFloat(v));
      const rules=probe.rules.map(rule=>{
        const actual=rule.property==='animationDuration'?seconds(rule.computed):rule.computed;
        const expected=rule.property==='animationDuration'?seconds(rule.declared):rule.declared;
        const effective=Array.isArray(expected)?expected.every(Number.isFinite)&&canonical(actual)===canonical(expected):actual===expected;
        return {...rule,effective};
      });
      const cases=drops.map(d=>({...d,expected:d.mask==='none'||category==='drizzle'&&!d.slot?'none':'block'}));
      set('R40-D8',cases.every(d=>d.display===d.expected)&&rules.every(r=>r.effective),
        'actual categorical display and matched declarations agree with the filed drizzle and thunder rules',{category,drops:cases,rules});
    }
  }
  if(cell.type==='amount'){
    const amount=Object.hasOwn(f,'amount')?f.amount:conditions[f.condition].amount;
    const weather=initial.weather,expected=amount===null?'unavailable':amount===0?'zero':'positive';
    const nonprecip=(f.code??conditions[f.condition].code)===3,expectedRain=amount>0&&!nonprecip;
    const quantity=weather?.model?.quantity;
    const label=data.labels?.title||'';
    const correctLabel=amount===null&&!nonprecip?(f.lane==='sim'?/^SIM weather preview: Rain — amount unavailable; not observed(?:;|$)/:/^Model estimate: rain — amount unavailable; not observed(?:;|$)/).test(label):true;
    const pass=!!weather&&weather.rainPresentation?.amountState===expected&&weather.visualPermissions?.rain===expectedRain&&weather.observedPresent===false
      &&(amount===null?quantity===null:quantity?.value===amount)&&correctLabel&&(!nonprecip||weather.model?.state==='unknown');
    set('R40-D11',pass,'actual admitted amount, lane label and authority remain distinct',{expectedAmountState:expected,expectedRain,label,weather});
    if(!pass)set('R40-T1',false,'amount/authority or wording contradiction');
  }
  if(cell.type==='motion'){
    const wet=conditions[f.condition].rate>0;
    const visible=styles.some(s=>s.visible>0),flashing=styles.some(s=>(s.flashes||[]).some(x=>x.display!=='none'&&x.opacity>0));
    const changed=styles.some((s,i)=>i&&s.drops?.some(d=>(styles[i-1].drops||[]).some(a=>a.i===d.i&&(a.x!==d.x||a.y!==d.y))));
    const ok=styles.length>=2&&(f.full?(!wet||visible&&changed):!visible&&!flashing);
    if(!ok)set('R40-D9',false,'native reduced/full-motion control failed',{visible,flashing,changed});
    else rows.set('R40-D9',{row:'R40-D9',status:'REVIEW REQUIRED',reason:'computed reduced/full-motion controls passed; actual still/clip appearance remains to be reviewed',observations:{visible,flashing,changed}});
  }
  if(cell.type==='night'){
    if(!(Number.isFinite(initial.sunEl)&&initial.sunEl<0))directStatus='NOT RUN';
    else if(initial.light!=='none'||initial.visible!==0||styles.some(s=>s.light!=='none'||s.visible>0))set('R40-D10',false,'below-horizon native particle withholding failed');
    else rows.set('R40-D10',{row:'R40-D10',status:'REVIEW REQUIRED',reason:'actual below-horizon label-only state observed; full native appearance review remains pending'});
  }
  if(cell.type==='gust'){
    const values=styles.map(s=>s.slant).filter(Number.isFinite);
    if(!values.length)set('R40-D6',null,'no actual 30-second native lean trace');
    else {const spread=Math.max(...values)-Math.min(...values),observations={declaredGust:Object.hasOwn(f,'gust')?f.gust:f.wind,
      min:Math.min(...values),max:Math.max(...values),crossCellComparisonPending:true};
      if(spread>0.001)set('R40-D6',false,'G-11c unused-gust control unexpectedly changed native lean',observations);
      else rows.set('R40-D6',{row:'R40-D6',status:'REVIEW REQUIRED',reason:'native lean trace is stable; exact paired gust-cell comparison remains pending',observations});}
  }
  if(cell.type==='horizon'){
    const clock=data.pageClock,basis=f.fallbackAltitude?'declared-native-fallback-unrounded':'native-host-unrounded';
    const windowValid=Number.isFinite(clock?.start)&&Number.isFinite(clock?.end)&&clock.end>clock.start;
    const actual=windowValid?styles.filter(s=>Number.isFinite(s.t)&&s.t>=clock.start&&s.t<=clock.end):[];
    const completeAltitude=actual.length>=2&&actual.every(s=>Number.isFinite(s.sunAltitude)&&s.altitudeBasis===basis);
    const before=actual.some(s=>s.sunAltitude<0),after=actual.some(s=>s.sunAltitude>0);
    const first=actual[0],last=actual.at(-1),direction=f.horizon==='sunrise'?first?.sunAltitude<0&&last?.sunAltitude>0:first?.sunAltitude>0&&last?.sunAltitude<0;
    const quantitySupported=actual.length>0&&actual.every(s=>s.authority===true&&s.amountState==='positive'
      &&Number.isFinite(s.admittedAmountMm)&&s.admittedAmountMm>0&&Number.isFinite(s.admittedRateMmH)&&s.admittedRateMmH>0);
    const sunlitReadout=actual.some(s=>s.sunAltitude>0&&s.light==='day'&&Number.isSafeInteger(s.visible)&&s.visible>0);
    const observations={first,last,window:clock||null,altitudeBasis:basis,quantitySupported,sunlitReadout,
      visibleReadoutKind:'computed-style-visible-dom-drops',pixelEvidence:false,
      belowHorizonReadoutContradictions:actual.filter(s=>s.sunAltitude<0&&(s.light!=='none'||s.visible>0))};
    if(!completeAltitude||!before||!after||!direction||!quantitySupported||!sunlitReadout){
      directStatus='NOT RUN';for(const row of rows.keys())set(row,null,
        !completeAltitude||!before||!after||!direction?'declared horizon crossing was not actually observed inside the original capture window on the required unrounded altitude basis':
          !quantitySupported?'actual quantitative weather permission was not continuously present through the horizon probe':'positive sunlit computed-draw control was not observed inside the horizon probe',observations);
    }else for(const row of rows.keys())rows.set(row,{row,status:'REVIEW REQUIRED',reason:'supported actual horizon crossing and sunlit DOM readout retained; pixels, abrupt-switch/continuity and visual scope require review',observations});
  }
  if(cell.type==='expiry'){
    const observation=data.observation,pair=data.pairedPixels;
    const actualFailure=(data.provider||[]).some(r=>r.status===503);
    if(f.providerFailure&&!actualFailure){directStatus='NOT RUN';set('R40-T2',null,'declared provider failure was not actually observed');}
    else if(!observation||observation.clock!=='original-page-performance'||!Number.isSafeInteger(observation.claimFrame)||!pair){directStatus='NOT RUN';set('R40-T2',null,'complete original-clock claim and qualified paired pixels are required');}
    else if(!pair.pairs?.some(p=>p.phase==='before-expiry'&&p.changedPixels>0)){
      directStatus='NOT RUN';set('R40-T2',null,'positive-before pixel control is absent; no after-expiry mutant verdict');}
    else if(!pair.pixelAssertionsPass)set('R40-T2',false,'sampled actual pixels failed the zero-after assertion',pair);
    else rows.set('R40-T2',{row:'R40-T2',status:'REVIEW REQUIRED',reason:'paired actual pixels passed; all unsampled post-claim frames still require full-clip pixel review',observations:{claimFrame:observation.claimFrame,pair}});
  }
  if(rows.has('R40-G1')&&baseline?.geometry){const equal=canonical(initial.geometry)===canonical(baseline.geometry)&&canonical(final.geometry)===canonical(baseline.geometry);
    set('R40-G1',equal,'actual DOM boxes/glass compared with independently pinned main baseline');}
  // A static hash or a same-run image is not a full-card dry comparison.
  if(rows.has('R40-G2'))rows.set('R40-G2',{row:'R40-G2',status:'REVIEW REQUIRED',reason:'full-card paired main comparison is not inferred from source or DOM equality'});
  const kind=f.afterExpiryMutant?'afterExpiryMutant':f.rotationOff?'rotationOff':f.leanSignFlip?'leanSignFlip':f.ordinalOnly?'ordinalOnly':null;
  const failed=[...rows.values()].some(r=>r.status==='FAIL');
  if(kind&&directStatus!=='NOT RUN'){
    const target={afterExpiryMutant:'R40-T2',rotationOff:'R40-D7',leanSignFlip:'R40-D4',ordinalOnly:'R40-D5'}[kind];
    const killed=rows.get(target)?.status==='FAIL'&&(kind!=='afterExpiryMutant'||data.pairedPixels?.pairs?.some(p=>p.phase==='after-expiry'&&p.changedPixels>0));
    mutation={name:kind,targetRow:target,killed:!!killed};
    if(killed){for(const [row,r] of rows)rows.set(row,{...r,status:'NOT RUN',reason:'negative control killed; this mutated cell does not prove unmodified-product acceptance',controlFailure:r});directStatus='PASS';}
    else directStatus='FAIL';
  }
  return {status:directStatus||(failed?'FAIL':[...rows.values()].some(r=>r.status==='NOT RUN')?'NOT RUN':[...rows.values()].every(r=>r.status==='PASS')?'PASS':'REVIEW REQUIRED'),
    reason:mutation?(mutation.killed?'explicit negative control killed':'explicit negative control survived'):'bounded native observations; unproved acceptance remains open',
    rowResults:[...rows.values()],...(mutation?{mutation}:{})};
}

function sourceBinding(request,root){
  const {cell,config}=request;
  if(cell.type!=='research'){
    const source=pinned('offline.html',request.identity.productSha256,root,256*1024*1024);
    return {source,entry:'offline.html',sourceSha256:hash(source.bytes),presentation:'retained',metadata:{cellId:cell.id}};
  }
  const research=config.research;need(research,'hashed external research design and candidates are required');
  const designFile=pinned(research.designFile,research.designSha256,root),design=JSON.parse(designFile.bytes);
  need(design.schema==='r0040-research-design-v1'&&Array.isArray(design.expectedCells),'unsupported external research design');
  need(/^[a-f0-9]{64}$/.test(request.planSha256||'')&&design.planSha256===request.planSha256,'research design differs from the exact frozen campaign plan');
  need(['commit','tree','productSha256','authoredSha256','instrumentSha256'].every(key=>design.candidate?.[key]===request.identity?.[key]),
    'research design candidate source identity mismatch');
  const expected=design.expectedCells.find(c=>c.id===cell.id);need(expected,'research cell absent from frozen design');
  const presentation=cell.fixture.presentation;
  need(expected.engine===cell.engine&&expected.block===cell.fixture.block&&expected.condition===cell.fixture.condition
    &&expected.presentation===presentation,'research design cell differs from the requested fixture');
  const candidate=research.candidates?.[presentation];need(candidate,'missing requested candidate family; no retained substitution');
  need(candidate.sha256===expected.sourceSha256,'candidate source is not the design source');
  const source=pinned(candidate.entry,candidate.sha256,root,256*1024*1024);
  const parameterInput=research.parameterFiles?.[cell.id];need(parameterInput&&parameterInput.sha256===expected.parameterSha256,'explicit design-pinned per-cell parameter file required');
  const parameters=pinned(parameterInput.path,parameterInput.sha256,root),values=JSON.parse(parameters.bytes);
  need(values.schema==='r0040-cell-parameters-v1'&&values.cellId===cell.id&&values.sourceSha256===expected.sourceSha256
    &&values.values&&typeof values.values==='object'&&!Array.isArray(values.values),'parameter file identity mismatch');
  need(canonical(values.values.fixture)===canonical(cell.fixture),'parameter fixture differs from the exact planned cell');
  need(Buffer.byteLength(JSON.stringify(values.values))<=65536,'candidate parameter message exceeds the instrument bound');
  if(presentation==='retained')need(canonical(Object.keys(values.values))===canonical(['fixture']),'retained comparator has no hidden research parameter API');
  else need(candidate.api&&['global','configure','inspect'].every(k=>typeof candidate.api[k]==='string'&&/^[A-Za-z_$][\w$]*$/.test(candidate.api[k])),'declared candidate configure/inspect API required');
  const protocol=pinned(research.protocolFile,research.protocolSha256,root);
  need(design.protocolSha256===research.protocolSha256,'design/protocol digest mismatch');
  return {source,entry:candidate.entry,sourceSha256:candidate.sha256,presentation,api:candidate.api,
    design,designBytes:designFile.bytes,protocolBytes:protocol.bytes,parameters:parameters.bytes,values:values.values,
    metadata:{...expected,cellId:cell.id,designSha256:research.designSha256,protocolSha256:research.protocolSha256}};
}
function performanceSource(request,root,sourceOnly){
  const {cell,config,identity}=request,p=config.performance;
  need(p?.schema==='r0040-performance-config-v1'&&p.metricSha256===performanceInstrument.METRIC_SHA256,
    'explicit current performance metric config is required');
  const census=expectedResearchCensus({engineOrder:p.engineOrder,engine:cell.engine,presentation:cell.fixture.presentation});
  need(request.planSha256===hash(JSON.stringify(planCells({campaign:cell.type==='performance'?'performance':'research',engines:p.engineOrder}))),
    'performance engine order differs from the exact requested campaign plan');
  const candidate=Object.fromEntries(['commit','tree','productSha256','authoredSha256','instrumentSha256'].map(k=>[k,identity[k]]));
  const measurementConfigSha256=hash(canonical({capture:config.capture,engines:config.engines,research:config.research}));
  let executionCell=cell,selection=null,selectionInput=null;
  if(cell.type==='performance'){
    const input=p.selections?.[cell.engine]?.[cell.fixture.presentation];need(input,'explicit performance source-cell selection required');
    const expected={candidate,measurementConfigSha256,engineOrder:p.engineOrder,engine:cell.engine,presentation:cell.fixture.presentation,
      sourceSha256:config.research?.candidates?.[cell.fixture.presentation]?.sha256,metricSha256:performanceInstrument.METRIC_SHA256};
    if(input.kind==='predeclared-not-empirical'){
      need(input.declaration,'pinned performance declaration required');
      selectionInput=pinned(input.declaration.path,input.declaration.sha256,root);
      selection=verifyPredeclaredDeclaration({declaration:JSON.parse(selectionInput.bytes),expected});
    }else if(input.kind==='empirical-callback-census'){
      need(input.census&&typeof input.rawRoot==='string','pinned complete census and raw root required');
      selectionInput=pinned(input.census.path,input.census.sha256,root,4*1024*1024);
      selection=selectHeaviest({rawRoot:path.resolve(root,input.rawRoot),census:JSON.parse(selectionInput.bytes),expected:{...expected,
        configSha256:input.censusConfigSha256,evidenceScope:sourceOnly?'source-control':'native-page-observation',
        parameterSha256ByCell:Object.fromEntries(census.cells.map(c=>[c.id,config.research?.parameterFiles?.[c.id]?.sha256]))}});
    }else need(false,'unknown performance selection kind; no guessed heaviest substitution');
    executionCell=census.cells.find(c=>c.id===selection.sourceCellId);need(executionCell,'selected research cell is outside the exact engine/presentation plan');
  }
  const source=sourceBinding({...request,cell:executionCell,planSha256:census.researchPlanSha256},root);
  const binding={schema:'r0040-performance-binding-v1',candidate,configSha256:identity.configSha256,measurementConfigSha256,
    planSha256:request.planSha256,researchPlanSha256:census.researchPlanSha256,cellId:cell.id,sourceCellId:executionCell.id,
    engine:cell.engine,presentation:cell.fixture.presentation,attemptId:request.attemptId,sourceSha256:source.sourceSha256,
    parameterSha256:hash(source.parameters),fixtureSha256:hash(canonical(executionCell.fixture)),requestedRate:cell.type==='performance'?cell.fixture.cpuRate:1,
    metricSha256:performanceInstrument.METRIC_SHA256,durationMs:cell.durationSeconds*1000};
  if(selection){binding.selectionSha256=hash(canonical(selection));binding.selectionInputSha256=hash(selectionInput.bytes);}
  return {executionCell,source,binding,selection,selectionInput};
}
function mainBaseline(config,cell,root){
  if(!config.mainBaseline)return null;
  const input=config.mainBaseline,record=JSON.parse(pinned(input.path,input.sha256,root).bytes);
  need(record.schema==='r0040-native-main-baseline-v1'&&record.sourceCommit===MAIN&&record.productSha256===MAIN_PRODUCT_SHA256,
    'main baseline must bind the independently recorded pinned main commit and product');
  const row=record.entries?.find(r=>r.cellId===cell.id&&r.engine===cell.engine);
  if(!row)return null;
  need(row.dpr===1&&row.fixtureSha256===hash(canonical(cell.fixture))&&Array.isArray(row.geometry),'baseline fixture/geometry mismatch');
  return row;
}
function validateRequest(request,root,platform){
  need(request?.schema==='r0040-worker-request-v1'&&request.cell&&request.identity,'worker request identity required');
  bindingFor(request);
  const cell=request.cell;need(engines.includes(cell.engine),'bundled Playwright engine must be explicit');
  const point=cell.observationMethod===OBSERVATION_METHOD;
  const campaign=point?'observation':['isolation','marker','lossless'].includes(cell.type)?'instrument':['research','performance'].includes(cell.type)?cell.type:'phase1';
  const expected=planCells({campaign,engines:[cell.engine],cell:cell.id})[0];
  need(canonical(expected)===canonical(cell),'requested cell differs from the current exact plan');
  const config=request.config,expectedSchema=point?'r0040-native-observation-config-v1':'r0040-native-config-v1';
  need(config?.schema===expectedSchema,expectedSchema+' is required');
  if(!point)need(config.capture&&typeof config.capture==='object'&&!Array.isArray(config.capture)&&
    Object.keys(config.capture).every(key=>['fps','ffmpeg','ffprobe','python','toolTimeoutMs'].includes(key)),
    'capture config contains an unsupported option or output redirection');
  const raw=config&&request.configSource;need(raw&&raw.sha256===request.identity.configSha256,'raw config source pin required');
  const value=JSON.parse(pinned(raw.path,raw.sha256,root).bytes);
  need(canonical(value)===canonical(config),'parsed config differs from its pinned original bytes');
  need(platform==='win32','native owner campaign requires Windows; source controls do not qualify another venue');
  if(point){
    validateObservationConfig(config);
    return {cell,config,campaign};
  }
  const calibration=config.engines?.[cell.engine];need(calibration?.desktopRect&&calibration?.calibration,'actual measured per-engine desktop calibration required');
  need(calibration.desktopRect.width===392&&calibration.desktopRect.height===610,'measure the actual 392 x 610 physical viewport rectangle');
  media.buildDisplayCommand({output:path.resolve(root,'unused-capture-validation'),...config.capture,...calibration},'win32');
  return {cell,config,calibration,campaign};
}
function archiveSource(binding,attemptDir,cellId){
  const parent=path.dirname(attemptDir);
  const evidenceRoot=path.basename(parent)===cellId&&/^attempt-\d+$/.test(path.basename(attemptDir))?path.dirname(parent):attemptDir;
  const directory=path.join(evidenceRoot,'sources');fs.mkdirSync(directory,{recursive:true});
  const file=path.join(directory,binding.sourceSha256+'.html');
  if(fs.existsSync(file))pinned(file,binding.sourceSha256,evidenceRoot,256*1024*1024);
  else{try{const fd=fs.openSync(file,'wx');try{fs.writeFileSync(fd,binding.source.bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
    catch(error){if(error.code!=='EEXIST')throw error;pinned(file,binding.sourceSha256,evidenceRoot,256*1024*1024);}}
  return {evidenceRoot,descriptor:{path:path.relative(evidenceRoot,file).split(path.sep).join('/'),bytes:binding.source.bytes.length,sha256:binding.sourceSha256}};
}
function nativeLaunchOptions(engine,proxy){
  const options={headless:false,proxy};
  if(engine==='chromium')options.args=['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1 , EXCLUDE localhost',
    '--disable-background-networking','--dns-prefetch-disable','--no-pings','--disable-component-update','--disable-domain-reliability',
    '--disable-sync','--disable-features=NetworkPrediction,OptimizationHints,MediaRouter','--force-webrtc-ip-handling-policy=disable_non_proxied_udp'];
  if(engine==='firefox')options.firefoxUserPrefs={'network.proxy.allow_hijacking_localhost':true,'network.proxy.no_proxies_on':'',
    'network.dns.disablePrefetch':true,'network.predictor.enabled':false,'network.prefetch-next':false,'network.http.speculative-parallel-limit':0,
    'browser.safebrowsing.malware.enabled':false,'browser.safebrowsing.phishing.enabled':false,'app.update.enabled':false,
    'network.captive-portal-service.enabled':false,'network.connectivity-service.enabled':false,'dom.serviceWorkers.enabled':false,
    'media.peerconnection.enabled':false,'media.peerconnection.ice.proxy_only':true};
  return options;
}
async function prepareContext(context,env,fixture,performanceBinding=null,observeIsolation){
  need(typeof observeIsolation==='function','synchronous isolation observation hook required');
  await context.route('**/*',async route=>{
    const request=route.request(),url=request.url();let host='';try{host=new URL(url).hostname;}catch{}
    const local=/^(data|blob):/.test(url)||iso.isLoopHost(host);
    env.routeDecisions.push({layer:'route',host,url:url.slice(0,160),type:request.resourceType(),outcome:local?'continue-loopback':'aborted',t0:Date.now()});
    return local?route.continue():route.abort('blockedbyclient');
  });
  if(context.routeWebSocket)await context.routeWebSocket(/.*/,socket=>{
    let host='';try{host=new URL(socket.url()).hostname;}catch{}
    env.routeDecisions.push({layer:'route-ws',host,url:socket.url(),outcome:'closed',t0:Date.now()});socket.close({code:1008,reason:'R0040 isolation'});
  });
  // This is deliberately the only init script and the only provider fetch shim.
  await context.addInitScript(performanceBinding?installMeasuredFixture:installFixture,
    performanceBinding?{fixture,performance:{binding:performanceBinding}}:fixture);
  context.on('request',r=>{let host='';try{host=new URL(r.url()).hostname;}catch{}env.observed.push({layer:'browser',host,url:r.url().slice(0,200),type:r.resourceType(),outcome:'issued',t0:Date.now()});});
  context.on('requestfinished',r=>{let host='';try{host=new URL(r.url()).hostname;}catch{}
    if(!iso.isLoopHost(host)&&!/^(data|blob):/.test(r.url())){
      const observed={layer:'browser',host,url:r.url().slice(0,200),outcome:'finished-UNEXPECTED',t0:Date.now()};env.observed.push(observed);
      observeIsolation({stage:'requestfinished',error:Error('ISOLATION FAILURE: non-loopback request finished at the browser layer'),observed});
    }});
  context.on('requestfailed',r=>{let host='';try{host=new URL(r.url()).hostname;}catch{}env.observed.push({layer:'browser',host,url:r.url().slice(0,200),outcome:'failed:'+(r.failure()?.errorText||''),t0:Date.now()});});
}
function entryUrl(env,cell,fixture){
  const f=cell.fixture,params=new URLSearchParams({lat:'24.47',lon:'39.61',tz:'Asia/Riyadh',method:'4',label:'R0040 synthetic fixture',qa:'1',skyAz:String(f.az),lp:String(f.lp??0)});
  if(f.full)params.set('motion','full');
  if(f.lane==='sim'){params.set('simWx',String(fixture.code));params.set('simCloud','95');params.set('simWind',String(fixture.wind));
    params.set('simWindDir',String(fixture.direction));params.set('simPrecip',fixture.amount===null?'unavailable':String(fixture.amount));}
  return env.origins.url('127.0.0.1','/__r0040_entry.html')+'#'+params;
}
function readyPredicate(options){
  if(typeof window.qaState!=='function'||!document.querySelector('.c'))return false;
  const q=window.qaState();
  return q.cache?.prayerLoaded===true&&q.wxTruth?.rawCode===options.code
    &&q.wxTruth?.rainPresentation?.amountState===(options.amount===null?'unavailable':options.amount===0?'zero':'positive');
}
function readLabels(){const e=document.querySelector('#wi');return {title:e?.title||'',aria:e?.getAttribute('aria-label')||''};}
function captureEnded(){return window.captureMarker?.clock?.end!==null&&Number.isFinite(window.captureMarker?.clock?.end);}
function readCompletedMarkerInterval(durationMs){
  const marker=window.captureMarker,clock=marker?.clock,history=marker?.history||[];
  const start=history.find(row=>row[1]===clock?.start),end=history.find(row=>row[1]===clock?.end);
  return {schema:'r0040-completed-marker-interval-v1',clock:'original-page-performance',pageTimeOriginMs:performance.timeOrigin,
    start:clock?.start,end:clock?.end,deadline:clock?.deadline,durationMs,startFrameId:start?.[0],endFrameId:end?.[0]};
}
function completedMarkerInterval(value,durationMs){
  need(value?.schema==='r0040-completed-marker-interval-v1'&&value.clock==='original-page-performance'
    &&Number.isFinite(value.pageTimeOriginMs)&&value.pageTimeOriginMs>0
    &&[value.start,value.end,value.deadline].every(Number.isFinite)&&value.start>=0
    &&value.durationMs===durationMs&&value.deadline===value.start+durationMs&&value.end>=value.deadline
    &&Number.isSafeInteger(value.startFrameId)&&value.startFrameId>=0&&Number.isSafeInteger(value.endFrameId)&&value.endFrameId>value.startFrameId,
    'complete original marker interval and its actual start/closing frames are required for timing');
  return {start:value.start,end:value.end};
}
// Observation and disposal are distinct operations. This function synchronously
// calls finish/records its isolation observation BEFORE it returns a completion
// promise. Every environment owner, including late acquisitions, uses this same
// boundary. Awaiting server closure cannot postpone the first-failure journal.
function beginEnvironmentClose(env,observeIsolation){
  need(typeof observeIsolation==='function','synchronous isolation observation hook required');
  const servers=[...(env.origins?.servers||[]),env.proxy?.server].filter(Boolean);
  const closed=servers.map(server=>new Promise((resolve,reject)=>{
    if(server.listening)server.once('close',resolve);
    else server.getConnections((error,count)=>error?reject(error):count===0?resolve():reject(Error('server still owns connections')));
  }));
  let summary,failure;
  try{summary=env.finish();}catch(error){failure=error;}
  if(summary&&Number.isFinite(summary.allowedExternal)&&summary.allowedExternal>0)
    failure||=Error('ISOLATION FAILURE: '+summary.allowedExternal+' non-loopback request(s) observed in the final summary');
  try{observeIsolation({stage:'environment-finish',summary,error:failure});}
  catch(error){failure||=error;} // A journal-write refusal must not skip owned disposal.
  for(const server of servers)try{if(server.listening)server.close();server.closeAllConnections?.();}catch(error){failure||=error;}
  const completion=Promise.all(closed).then(()=>{if(failure)throw failure;return summary;});
  // The owner may first await browser/context disposal. Handle rejection now,
  // while preserving the same rejecting promise for its later cleanup receipt.
  completion.catch(()=>{});return completion;
}

async function runNativeWorker(request,options={}){
  const root=options.root||ROOT,attemptDir=options.attemptDir,overrides=options.dependencies||{};
  need(typeof attemptDir==='string'&&fs.statSync(attemptDir).isDirectory(),'existing owned attempt directory required');
  const sourceOnly=Object.keys(overrides).length>0||root!==ROOT;
  const campaignDriver=require('./campaign.cjs');
  const deps={platform:process.platform,createEnv:iso.createEnv,loadPlaywright:iso.loadPlaywright,createNodeAttemptClock,
    startDisplayCapture:media.startDisplayCapture,verifyLosslessCapture:media.verifyLosslessCapture,
    compareVerifiedPixelPairs:media.compareVerifiedPixelPairs,sourceIdentity:campaignDriver.sourceIdentity,
    verifyObservationLease:campaignDriver.verifyObservationLease,bindPointPlaywright,...overrides};
  const report={schema:'r0040-native-worker-v1',status:'NOT RUN',scope:sourceOnly?'source-control':'native-not-obtained',
    nativeQualified:false,humanQualified:false,ownerAccepted:false,acquisitionStatus:'not-started',
    cellId:request?.cell?.id||null,engine:request?.cell?.engine||null,rowResults:(request?.cell?.acceptanceRows||[]).map(row=>({row,status:'NOT RUN',reason:'no native observation yet'}))};
  const outcome=createMonotoneOutcome(report,{request,attemptDir});
  const notRun=reason=>outcome.transition({status:'NOT RUN',reason,
    rowResults:(request?.cell?.acceptanceRows||[]).map(row=>({row,status:'NOT RUN',reason}))});
  const observeIsolation=({stage,summary,error,observed,rowResults})=>{
    if(summary)report.isolation=summary;
    const known=error&&/^ISOLATION FAILURE\b/.test(String(error.message||error))?String(error.message||error):
      summary&&Number.isFinite(summary.allowedExternal)&&summary.allowedExternal>0?'ISOLATION FAILURE: non-loopback request escaped isolation':null;
    if(!known)return false;
    report.isolationObservation={stage,reason:known,...(observed?{observed}:{})};
    outcome.observeFailure({kind:'isolation',phase:stage,reason:known,rowResults:rowResults||report.rowResults,
      observation:{...(error?{error:String(error.message||error)}:{}),...(summary?{summary}:{}),...(observed?{observed}:{})}});
    return true;
  };
  const disposeEnvironment=value=>beginEnvironmentClose(value,observeIsolation);
  let env,browser,context,page,capture,captureSealed=false,clock,validated,closing=false,measurement,cpuThrottle,performanceInstalled=false;
  const pendingAcquisitions=new Set();
  const errors=[],cleanup={};
  const failExpired=message=>{const e=Error(message);e.code='CELL_TIMEOUT';return e;};
  const remaining=()=>{const sample=clock.read();need(sample&&typeof sample.withinWindow==='boolean','original attempt clock sample unavailable');
    if(!sample.withinWindow||options.signal?.aborted)throw failExpired(options.signal?.aborted?'owned worker interrupted':'original attempt budget expired');
    const ms=Math.floor(clock.original.deadlineMonotonicMs-sample.upperMonotonicMs);if(ms<=0)throw failExpired('original attempt budget expired');return ms;};
  const bounded=async(operation,label)=>{
    const ms=remaining();let timer,abort;
    try{return await Promise.race([Promise.resolve().then(operation),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(failExpired(label+' exceeded the original attempt deadline')),ms);
      abort=()=>reject(failExpired('owned worker interrupted during '+label));options.signal?.addEventListener('abort',abort,{once:true});
    })]);}finally{clearTimeout(timer);if(abort)options.signal?.removeEventListener('abort',abort);}
  };
  // A timed-out launch may resolve later. Its actual returned resource still
  // belongs to this attempt and is disposed, never adopted by another attempt.
  const acquire=(label,operation,dispose)=>bounded(async()=>{
    pendingAcquisitions.add(label);
    try{const value=await operation();if(closing){await dispose(value);throw failExpired('late '+label+' disposed after interruption');}return value;}
    finally{pendingAcquisitions.delete(label);}
  },label);
  const cpuFailure=({phase,error,receipt})=>{
    report.cpuThrottle=JSON.parse(JSON.stringify(receipt||cpuThrottle?.receipt||{}));
    const reason='performance instrument CPU '+phase+' failed: '+String(error.message||error);
    outcome.observeFailure({kind:'cpu-instrument',phase,reason,rowResults:(request?.cell?.acceptanceRows||[]).map(row=>({row,
      status:row==='R40-P2'?'FAIL':'NOT RUN',reason:row==='R40-P2'?reason:'instrument cleanup failure; no additional product finding'})),
      observation:{error:String(error.message||error),receipt:report.cpuThrottle}});
  };
  try{
    validated=validateRequest(request,root,deps.platform);
    const {cell,config,calibration}=validated;
    const point=validated.campaign==='observation';
    clock=deps.createNodeAttemptClock({runId:cell.id+':'+path.basename(attemptDir),budgetSeconds:cell.budgetSeconds});
    report.originalClock=clock.original;remaining();
    const current=deps.sourceIdentity(request.configSource.path);
    for(const key of ['commit','tree','productSha256','authoredSha256','instrumentSha256','configSha256'])
      need(current[key]===request.identity[key],'candidate source identity changed: '+key);
    if(point)deps.verifyObservationLease(request,root,attemptDir);
    if(cell.type==='performance'){
      report.cpuThrottle=performanceInstrument.cpuCapability(cell.engine,cell.fixture.cpuRate);
      need(report.cpuThrottle.supported,report.cpuThrottle.reason);
    }
    measurement=['research','performance'].includes(cell.type)?performanceSource(request,root,sourceOnly):null;
    const executionCell=measurement?.executionCell||cell;
    const binding=measurement?.source||sourceBinding(request,root),baseline=mainBaseline(config,cell,root),fixture=fixtureOptions(executionCell);
    const archived=archiveSource(binding,attemptDir,cell.id);
    const relative=file=>path.relative(archived.evidenceRoot,file).split(path.sep).join('/');
    if(binding.parameters)writeOnce(attemptDir,'parameters.json',binding.parameters);
    if(binding.designBytes)writeOnce(attemptDir,'design.json',binding.designBytes);
    if(binding.protocolBytes)writeOnce(attemptDir,'protocol.json',binding.protocolBytes);
    if(measurement?.selectionInput)writeOnce(attemptDir,'performance-selection-input.json',measurement.selectionInput.bytes);
    if(measurement?.selection)writeOnce(attemptDir,'performance-selection.json',measurement.selection);
    writeOnce(attemptDir,'fixture.json',fixture);
    report.source=archived.descriptor;report.artifactPathBase='campaign-root';
    if(binding.parameters)report.parameters={path:relative(path.join(attemptDir,'parameters.json')),bytes:binding.parameters.length,sha256:hash(binding.parameters)};
    if(measurement)report.performance={binding:measurement.binding,selection:measurement.selection,
      executionFixture:executionCell.fixture,sourceCellId:executionCell.id,metricScope:'application rAF callback elapsed time only',
      observationLoad:cell.type==='research'?'co-observed with marker/style/display acquisition':'timing-only follow-on; no display recorder',
      fullFrameCostMeasured:false,p2Qualified:false};
    const collectPerformance=async(interval,expectedPageTimeOriginMs=null)=>{
      const header=await bounded(()=>page.evaluate(readPerformanceHeader,interval),'seal original performance samples');
      need(header&&Number.isSafeInteger(header.frameCount)&&header.frameCount>=0&&header.frameCount<=65536
        &&Number.isSafeInteger(header.callbackCount)&&header.callbackCount>=0&&header.callbackCount<=262144,'bounded performance census header required');
      if(expectedPageTimeOriginMs!==null)need(header.pageTimeOriginMs===expectedPageTimeOriginMs,'timing and original marker page origins differ');
      const raw={...header,frames:[],callbacks:[],evidenceScope:sourceOnly?'source-control':'native-page-observation',
        nativeQualified:false,humanQualified:false,ownerAccepted:false,cpuThrottle:JSON.parse(JSON.stringify(report.cpuThrottle)),
        observationLoad:report.performance.observationLoad};
      for(const [kind,count] of [['frames',header.frameCount],['callbacks',header.callbackCount]])for(let offset=0;offset<count;offset+=128){
        const chunk=await bounded(()=>page.evaluate(readPerformanceChunk,{kind,offset,count:128}),'bounded performance '+kind+' chunk');
        need(Array.isArray(chunk)&&chunk.length===Math.min(128,count-offset)&&Buffer.byteLength(JSON.stringify(chunk))<=65536,
          'missing or oversized performance sample chunk');raw[kind].push(...chunk);
      }
      writeOnce(attemptDir,'performance-raw.json',raw);
      report.performance.raw={path:relative(path.join(attemptDir,'performance-raw.json')),sha256:hash(json(raw)),bytes:Buffer.byteLength(json(raw))};
      const summary=performanceInstrument.summarizePerformance(raw,{expectedBinding:measurement.binding,interval:interval??header.interval});
      writeOnce(attemptDir,'performance-summary.json',summary);
      report.performance.summary={path:relative(path.join(attemptDir,'performance-summary.json')),sha256:hash(json(summary)),bytes:Buffer.byteLength(json(summary))};
      return summary;
    };
    report.clockDomains={budget:'original-node-attempt',measurement:'original-page-performance',numericalEpochsJoined:false};
    const pointToolchain=point?await bounded(()=>deps.bindPointPlaywright(config,cell.engine),'exact Playwright toolchain binding'):null;
    if(point)report.pointToolchain=pointToolchain.receipt;
    env=await acquire('loopback setup',()=>deps.createEnv({root,extra:{'/__r0040_entry.html':()=>({type:'text/html; charset=utf-8',body:binding.source.bytes})}}),disposeEnvironment);
    const proxy={server:'http://127.0.0.1:'+env.proxy.port,bypass:'<-loopback>'};
    const pw=pointToolchain?.playwright??deps.loadPlaywright();need(pw[cell.engine]?.launch,'bundled requested browser unavailable');
    if(point)pointToolchain.verifyExecutable();
    browser=await acquire(point?'headless bundled browser launch':'headed bundled browser launch',
      ()=>pw[cell.engine].launch({...nativeLaunchOptions(cell.engine,proxy),headless:point,timeout:Math.min(30000,remaining()),
        ...(point?{executablePath:pointToolchain.receipt.executable}:{})}),value=>value.close());
    const browserInfo=()=>({engine:cell.engine,version:browser.version(),headed:!point,viewport:{width:392,height:610},dpr:1});
    if(point){
      report.browser=browserInfo();
      need(report.browser.version===pointToolchain.receipt.browserVersion,'reported browser version differs from the pinned executable');
    }
    context=await acquire('owned context',()=>browser.newContext({viewport:{width:392,height:610},deviceScaleFactor:1,timezoneId:'Asia/Riyadh',
      locale:'en-US',reducedMotion:executionCell.fixture.reduced?'reduce':'no-preference',serviceWorkers:'block',proxy}),value=>value.close());
    await bounded(()=>prepareContext(context,env,fixture,measurement?.binding,observeIsolation),'routes and single fixture installation');
    page=await bounded(()=>context.newPage(),'first page');page.on('pageerror',error=>errors.push(String(error.message||error)));
    performanceInstalled=!!measurement;
    if(!point)report.browser=browserInfo();
    if(cell.type==='performance'){
      cpuThrottle=performanceInstrument.createCpuThrottle({engine:cell.engine,rate:cell.fixture.cpuRate,context,page,onFailure:cpuFailure});
      cpuThrottle.receipt.binding=measurement.binding;cpuThrottle.receipt.browser=report.browser;
      await bounded(()=>cpuThrottle.apply(),'actual CPU protocol and calibration before navigation');
      report.cpuThrottle=JSON.parse(JSON.stringify(cpuThrottle.receipt));writeOnce(attemptDir,'cpu-throttle-applied.json',report.cpuThrottle);
    }else if(measurement)report.cpuThrottle={schema:'r0040-cpu-throttle-v1',engine:cell.engine,requestedRate:1,appliedRate:1,
      method:'fresh-owned-browser-default-1x',status:'APPLIED',binding:measurement.binding,browser:report.browser,
      targetScope:'owned page main-thread; workers/GPU/physical device not established',
      calibration:{status:'NOT PERFORMED',reason:'baseline research census uses fresh owned default 1x; paired calibration is a performance-stage observation'}};
    await bounded(()=>page.goto(entryUrl(env,executionCell,fixture),{waitUntil:'domcontentloaded',timeout:Math.min(30000,remaining())}),'loopback navigation');
    if(binding.api){const receipt=await bounded(()=>page.evaluate(configureCandidate,{api:binding.api,values:binding.values}),'candidate configuration');
      need(receipt&&canonical(receipt.values)===canonical(binding.values),'candidate API did not report the exact applied parameter values');report.candidateReceipt=receipt;}
    await bounded(()=>page.waitForFunction(readyPredicate,{code:fixture.code,amount:fixture.amount},{timeout:Math.min(20000,remaining()),polling:100}),'actual QA fixture precondition');
    const snapshotOptions={includeCamera:cell.acceptanceRows.includes('R40-D5'),...(point?{includePointInputs:true}:{})};
    let initial=await bounded(()=>page.evaluate(snapshot,snapshotOptions),'initial native snapshot');
    need(initial.cache?.prayerLoaded===true&&initial.weather&&initial.geometry?.some(g=>g?.selector==='.c'&&g.box[2]===325&&g.box[3]===530),'actual native QA/card precondition absent');
    need(initial.weather.rawCode===fixture.code&&initial.weather.modelPrecipMm===fixture.amount,'actual admitted provider fixture differs from declared input');
    if(cell.type==='expiry')need(initial.weather.visualPermissions?.rain===true&&initial.visible>0&&initial.cache.weatherSourceAgeSec>=850&&initial.cache.weatherSourceAgeSec<900,'expiry positive source-age/authority/visible control missing before the original boundary');
    if(cell.fixture.leanSignFlip||cell.fixture.ordinalOnly||cell.fixture.rotationOff){
      const comparison=cell.fixture.ordinalOnly?magnitudeComparison(cell.fixture,initial):null;
      report.control=await bounded(()=>page.evaluate(applyMutants,{...cell.fixture,ordinalTargetDeg:comparison?.projected.targetDeg}),'explicit mutant');
      initial=await bounded(()=>page.evaluate(snapshot,snapshotOptions),'mutated native snapshot');
    }
    if(cell.type==='isolation')await bounded(()=>page.evaluate(isolationProbe),'foreign-destination refusal control');
    const durationMs=cell.durationSeconds*1000;
    if(!point)need(remaining()>durationMs+2000,'insufficient original budget for this complete capture; no restart');
    if(point){
      await bounded(()=>page.evaluate(isolationProbe),'point-observation foreign-destination refusal control');
      const isolated=env.summary();
      observeIsolation({stage:'instrument-assessment',summary:isolated});
      need(isolated.allowedExternal===0&&isolated.externalAttempts>0,'point observation lacks a verified blocked route');
      await bounded(()=>page.waitForFunction(pointSceneReady,null,{timeout:Math.min(10000,remaining()),polling:100}),
        'visible DPR-1 wet daylight fixture with cloud profile');
      deps.verifyObservationLease(request,root,attemptDir);
      initial=await bounded(()=>page.evaluate(snapshot,snapshotOptions),'point observation fixture snapshot');
      need(initial.weather?.lane==='live'&&initial.weather.rawCode===fixture.code&&initial.weather.modelPrecipMm===fixture.amount&&
        initial.pointInputs?.wind===fixture.wind&&initial.pointInputs?.direction===fixture.direction,
        'point observation requires the exact live-lane provider fixture');
      const data=await collectPointObservation(cell,initial,page,bounded);
      need(errors.length===0,'native runtime errors: '+errors.join('; '));
      pointToolchain.verifyExecutable();
      deps.verifyObservationLease(request,root,attemptDir);
      report.scope=sourceOnly?'source-control':'native-dom-point-observation';
      report.acquisitionStatus='point-observation-complete';
      const raw={method:OBSERVATION_METHOD,binding:bindingFor(request),source:report.source,browser:report.browser,toolchain:pointToolchain.receipt,
        fixture,isolation:env.summary(),evidenceScope:report.scope,recordedMedia:false,physicalDisplayQualified:false,playbackQualified:false,
        humanQualified:false,motionQualified:false,data};
      writeOnce(attemptDir,'point-observation.json',raw);
      report.pointObservation={method:OBSERVATION_METHOD,path:relative(path.join(attemptDir,'point-observation.json')),
        sha256:hash(json(raw)),bytes:Buffer.byteLength(json(raw))};
      outcome.recordAssessment(assessPointObservation(cell,data));
    }else if(cell.type==='performance'){
      await bounded(()=>page.evaluate(armPerformanceProbe,{durationMs,preRollMs:1000}),'original-rAF performance window arm');
      await bounded(()=>page.waitForFunction(performanceEnded,null,{timeout:remaining(),polling:100}),'complete original performance interval');
      await collectPerformance(null);
      const final=await bounded(()=>page.evaluate(snapshot),'final performance QA snapshot');
      const candidateReceipt=binding.api?await bounded(()=>page.evaluate(readCandidateReceipt,binding.api),'final performance candidate parameter receipt'):null;
      if(binding.api)need(candidateReceipt&&canonical(candidateReceipt.values)===canonical(binding.values),'performance candidate parameters changed during acquisition');
      writeOnce(attemptDir,'performance-qa.json',{initial,final,candidateReceipt,executionFixture:executionCell.fixture});
      need(errors.length===0,'native runtime errors: '+errors.join('; '));
      report.acquisitionStatus='complete';report.scope=sourceOnly?'source-control':'native-performance-observation';
      outcome.transition({status:'REVIEW REQUIRED',reason:'scoped callback timing acquired; total-frame metric, heaviest full-frame proof, owner G-9 adoption and device run remain open',
        rowResults:[{row:'R40-P2',status:'REVIEW REQUIRED',reason:'mean/p95 callback elapsed time is a bounded diagnostic; no total-frame P2 verdict'}]});
    }else{
    const token='R0040-'+crypto.randomUUID();
    await bounded(()=>page.evaluate(installOriginalMarker,{token,preRollMs:1000,durationMs}),'original-rAF marker');
    await bounded(()=>page.waitForFunction(markerCallbacksReady,null,{timeout:Math.min(5000,remaining()),polling:100}),
      'two original marker callbacks before recorder launch');
    await bounded(()=>page.evaluate(observeFrames,{expiry:cell.type==='expiry',afterExpiryMutant:!!cell.fixture.afterExpiryMutant}),'original-clock observation');
    await bounded(()=>page.evaluate(startStyleObservation,{fallbackAltitude:!!cell.fixture.fallbackAltitude}),'native style observation');
    const captureDir=path.join(attemptDir,'capture');
    capture=await acquire('external display recorder',()=>deps.startDisplayCapture({...config.capture,...calibration,output:captureDir,
      timeoutMs:Math.min(600000,remaining()),startupTimeoutMs:Math.min(10000,remaining()),toolTimeoutMs:Math.min(config.capture.toolTimeoutMs??30000,remaining())}),value=>value.cancel('late recorder disposed after interruption'));
    await bounded(()=>capture.ready,'recorder first frame');
    if(cell.type==='horizon')report.horizonIntervention=await bounded(()=>page.evaluate(horizonIntervention,cell.fixture),'declared horizon anchor');
    await bounded(()=>page.evaluate(armMarker),'marker arm');
    await bounded(()=>page.waitForFunction(captureEnded,null,{timeout:remaining(),polling:100}),'complete original capture interval');
    // Timing has its own completed original-clock boundary. Retain it before
    // recorder stop, raw sealing, crop or any L1 gate can refuse the media. The
    // full display log is still read only after the recorder actually closes.
    let timingInterval=null;
    if(measurement){
      const completed=await bounded(()=>page.evaluate(readCompletedMarkerInterval,durationMs),'completed original marker interval');
      timingInterval=completedMarkerInterval(completed,durationMs);
      writeOnce(attemptDir,'performance-interval.json',completed);
      await collectPerformance(timingInterval,completed.pageTimeOriginMs);
    }
    const metadata={...binding.metadata,engine:cell.engine,productSha256:request.identity.productSha256,sourceSha256:binding.sourceSha256,
      presentation:binding.presentation,fixture:cell.fixture,sourceIdentity:request.identity,originalAttemptClock:clock.original};
    let originalDisplayCapture;
    const sealed=await bounded(()=>capture.stop({durationMs,metadata,readDisplayCapture:async()=>{
      originalDisplayCapture=await page.evaluate(readFrameLog);
      if(timingInterval)need(canonical({start:originalDisplayCapture?.pageClock?.start,end:originalDisplayCapture?.pageClock?.end})===canonical(timingInterval),
        'complete media interval differs from the independently retained timing interval');
      return originalDisplayCapture;
    }}),'recorder stop and first-generation seal');
    captureSealed=true;
    writeOnce(attemptDir,'media-pin.json',{schema:'r0040-worker-media-pin-v1',artifactPathBase:'campaign-root',manifest:{path:relative(path.join(captureDir,'manifest.json')),sha256:sealed.manifestSha256,
      bytes:fs.statSync(path.join(captureDir,'manifest.json')).size},source:report.source,parameters:report.parameters||null});
    const observed=await bounded(()=>page.evaluate(readWorkerObservation),'post-stop original observation');
    const final=await bounded(()=>page.evaluate(snapshot),'final native snapshot');
    const labels=await bounded(()=>page.evaluate(readLabels),'actual accessible labels');
    const styleRules=cell.type==='styles'?await bounded(()=>page.evaluate(readStyleRules),'applicable style rules'):null;
    await bounded(()=>page.evaluate(finishObservation),'remove observation intervention');
    const verification=await bounded(()=>deps.verifyLosslessCapture({folder:captureDir,expectedManifestSha256:sealed.manifestSha256,...config.capture}),'independent media verification');
    need(verification.cadence?.eligible===true&&(verification.verdict==='PASS_MEDIA_INTEGRITY'||sourceOnly&&verification.verdict==='PASS_SYNTHETIC_CONTROL'),'external lossless media is not eligible');
    writeOnce(attemptDir,'verification.json',verification);
    report.manifest={path:relative(path.join(captureDir,'manifest.json')),sha256:sealed.manifestSha256,bytes:fs.statSync(path.join(captureDir,'manifest.json')).size};
    report.verification={path:relative(path.join(attemptDir,'verification.json')),sha256:hash(json(verification)),bytes:Buffer.byteLength(json(verification))};
    const data={...observed,initial,final,labels,styleRules,pageClock:originalDisplayCapture?.pageClock};
    if(cell.type==='expiry'){
      const packet=data.observation,claim=packet?.frames?.find(row=>row.id===packet.claimFrame);
      need(claim&&packet.pairs?.some(p=>p.phase==='before-expiry')&&packet.pairs.some(p=>p.phase==='after-expiry'),'expiry claim and both actual paired samples are incomplete');
      const requestPairs={schema:'salah-r0040-pixel-pairs/1',pageTimeOriginMs:packet.pageTimeOriginMs,expiryRafMs:claim.t,pairs:packet.pairs};
      writeOnce(attemptDir,'pixel-pair-request.json',JSON.stringify(requestPairs));
      data.pairedPixels=await bounded(()=>deps.compareVerifiedPixelPairs({folder:captureDir,expectedManifestSha256:sealed.manifestSha256,request:requestPairs,...config.capture}),'paired actual pixel readback');
      packet.mediaVerified=true;packet.pixelReviewComplete=false;writeOnce(attemptDir,'paired-pixels.json',data.pairedPixels);
    }
    writeOnce(attemptDir,'native-observations.json',data);
    need(errors.length===0,'native runtime errors: '+errors.join('; '));
    report.browser={engine:cell.engine,version:browser.version(),headed:true,viewport:{width:392,height:610},dpr:1};
    report.acquisitionStatus='complete';report.scope=sourceOnly?'source-control':cell.type==='research'?'native-research-acquisition':'native-'+validated.campaign+'-observation';
    if(validated.campaign==='instrument'){
      observeIsolation({stage:'instrument-assessment',summary:env.summary(),
        rowResults:cell.acceptanceRows.map(row=>({row,status:'FAIL',reason:'owned isolation allowed an external request'}))});
      if(cell.type==='isolation')need(env.summary().externalAttempts>0,'isolation control did not observe its blocked destination');
      outcome.transition({status:'PASS',reason:'bounded native instrument cell acquired and independently verified',
        rowResults:cell.acceptanceRows.map(row=>({row,status:row==='R40-X1'?'PASS':'REVIEW REQUIRED',reason:row==='R40-X1'?'this native capture is lossless and frame-exact':'single instrument cell does not complete the full acceptance row'}))});
    }else outcome.recordAssessment(assessCell(cell,data,baseline));
    }
    report.lastOriginalClockSample=clock.read();need(report.lastOriginalClockSample.withinWindow,'original attempt window ended before completion');
  }catch(error){
    const reason=String(error.message||error);report.error={code:error.code||'NATIVE_WORKER',message:reason};notRun(reason);
    if(error.verification)try{writeOnce(attemptDir,'verification-refusal.json',error.verification);}catch{}
  }finally{
    closing=true;
    // Observe finish-time failures before ANY capture, protocol, context or
    // browser cleanup await. Server completion is a separate owned obligation.
    const serverClosing=env?disposeEnvironment(env):null;
    const close=async(name,operation,onFailure=null)=>{let timer;try{await Promise.race([Promise.resolve().then(operation),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('cleanup timeout')),5000);})]);cleanup[name]='closed';}
      catch(error){cleanup[name]=String(error.message||error);(report.cleanupFailures||=[]).push({resource:name,reason:cleanup[name]});
        if(onFailure)try{onFailure(error);}catch(journalError){report.failureRetentionError=String(journalError.message||journalError);}
        notRun('owned cleanup incomplete: '+name+': '+cleanup[name]);}
      finally{clearTimeout(timer);}};
    if(capture&&!captureSealed)await close('capture',()=>capture.cancel('worker did not obtain complete native media'));
    if(cpuThrottle){await close('cpuThrottle',()=>cpuThrottle.restore(),error=>cpuFailure({phase:'restoration/release completion',error,receipt:cpuThrottle.receipt}));
      report.cpuThrottle=JSON.parse(JSON.stringify(cpuThrottle.receipt));
      try{writeOnce(attemptDir,'cpu-throttle-final.json',report.cpuThrottle);}catch(error){notRun('CPU final receipt could not be retained: '+error.message);}}
    if(performanceInstalled&&page)await close('performanceProbe',async()=>{report.performanceRestoration=await page.evaluate(restorePerformanceProbe);
      need(report.performanceRestoration?.status==='RESTORED','owned performance wrapper was not restored');});
    if(context)await close('context',()=>context.close());
    if(browser)await close('browser',async()=>{await browser.close();need(!browser.isConnected||!browser.isConnected(),'owned browser remains connected');});
    if(serverClosing)await close('server',()=>serverClosing);
    if(pendingAcquisitions.size)cleanup.pendingAcquisitions=[...pendingAcquisitions];
    if(clock){report.finalOriginalClockSample=clock.read();
      if(!report.finalOriginalClockSample.withinWindow||options.signal?.aborted)
        notRun('original attempt window ended or was interrupted before terminal completion');}
    report.cleanup=cleanup;report.runtimeErrors=errors;
    writeOnce(attemptDir,'terminal.json',report);
  }
  return report;
}

function parseArgs(argv){
  let request;
  for(let i=0;i<argv.length;i++){
    const match=/^--request(?:=(.*))?$/.exec(argv[i]);need(match&&!request,'exactly one --request FILE is required');
    request=match[1]===undefined?argv[++i]:match[1];need(request&&!request.startsWith('--'),'request filename required');
  }
  need(request,'--request FILE is required');return path.resolve(request);
}
if(require.main===module)(async()=>{
  const file=parseArgs(process.argv.slice(2)),bytes=fs.readFileSync(file);need(bytes.length<=2*1024*1024,'bounded worker request required');
  const controller=new AbortController(),stop=()=>controller.abort();process.once('SIGINT',stop);process.once('SIGTERM',stop);
  try{const result=await runNativeWorker(JSON.parse(bytes),{attemptDir:path.dirname(file),signal:controller.signal});
    process.stdout.write(JSON.stringify({cellId:result.cellId,status:result.status,scope:result.scope,nativeQualified:false,humanQualified:false})+'\n');process.exitCode=result.status==='PASS'||result.status==='REVIEW REQUIRED'?0:2;}
  finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
})().catch(error=>{process.stderr.write('R0040 native worker: '+error.message+'\n');process.exitCode=2;});
module.exports={fixtureOptions,entryUrl,installOriginalMarker,markerCallbacksReady,startStyleObservation,readStyleRules,applyMutants,assessCell,assessPointObservation,sourceBinding,
  performanceSource,validateRequest,parseArgs,prepareContext,runNativeWorker};
