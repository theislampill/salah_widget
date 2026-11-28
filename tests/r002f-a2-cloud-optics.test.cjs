'use strict';
// Isolated authored-source command/column witness. This is NOT a pixel or browser test.
// The protected behavior is complete-raster opacity on the existing lease clock,
// retaining the same physical puff commands and raw columns at the same live pose.
const assert=require('node:assert/strict');
const test=require('node:test');
const crypto=require('node:crypto');
const {fixture,sourceValid}=require('./weather-no-timetable-fixture.cjs');
const edge=900001, at=(h,t)=>h.at(edge+t), copy=x=>JSON.parse(JSON.stringify(x));
const digest=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');

function record(h){
 const ctx=h.select('.cloudcanvas').ctx, originalClear=ctx.clearRect;
 let commands=[],arc=null,stack=[];
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 Object.assign(ctx,{
  clearRect(...args){originalClear(...args);commands=[];},
  createRadialGradient(...args){return {args,stops:[],addColorStop(...stop){this.stops.push(stop);}};},
  beginPath(){arc=null;},arc(...args){arc=args;},
  fill(){commands.push({kind:'puff',arc:copy(arc),gradient:copy(ctx.fillStyle),alpha:ctx.globalAlpha,operation:ctx.globalCompositeOperation});},
  fillRect(...rect){commands.push({kind:'rect',rect,fill:ctx.fillStyle,alpha:ctx.globalAlpha,operation:ctx.globalCompositeOperation});},
  save(){stack.push({globalAlpha:ctx.globalAlpha,globalCompositeOperation:ctx.globalCompositeOperation,fillStyle:ctx.fillStyle});},
  restore(){Object.assign(ctx,stack.pop());},
 });
 return ()=>({commands:copy(commands),columns:copy(h.run('Array.from(_colDens)')),pose:copy(h.run('({..._cloudMotion})'))});
}
async function origin(reduced=true){
 const h=await fixture({reduced,hash:'&qa=1&a2=1'}),read=record(h);
 at(h,-101);h.run('window.__priorModel=model();applyTheme(window.__priorModel);paintClouds(simNow()/1000);tieRainToClouds()');
 at(h,100);h.paint();
 return {h,read};
}
function theme(h){h.run('applyTheme(window.__priorModel);paintClouds(simNow()/1000);tieRainToClouds()');}
function physicalReference(h,read){
 // Same source painter, exact just-rendered pose and lighting, no motion advancement.
 // The intervention is confined to the diagnostic VM and restored before returning.
 h.run(`window.__probeWindow=_a2CloudWindow;window.__probeCover=[cloudState.covLow,cloudState.covMid,cloudState.covHigh];
  window.__probeRasterView=typeof _a2CloudRasterView==='undefined'?null:_a2CloudRasterView;
  [cloudState.covLow,cloudState.covMid,cloudState.covHigh]=_a2CloudWindow.decay.cover;
  _a2CloudWindow=null;drawCloudRaster(simNow()/1000,false);`);
 const reference=read();
 h.run('_a2CloudWindow=window.__probeWindow;[cloudState.covLow,cloudState.covMid,cloudState.covHigh]=window.__probeCover;if(typeof _a2CloudRasterView!=="undefined")_a2CloudRasterView=window.__probeRasterView;');
 return reference;
}
function comparePhysical(h,read,weight){
 const actual=read(),reference=physicalReference(h,read);
 const puffs=actual.commands.filter(x=>x.kind==='puff');
 assert.equal(digest(puffs),digest(reference.commands),'display lease must preserve the physical puff commands at the same current pose');
 assert.equal(digest(actual.columns),digest(reference.columns),'display lease must preserve raw physical rain columns');
 assert.deepEqual(actual.pose,reference.pose,'foreground comparison cannot advance motion');
 const masks=actual.commands.filter(x=>x.kind==='rect');
 assert.equal(masks.length,1,'one completed-raster optical multiply');
 assert.equal(masks[0].operation,'destination-in');
 const alpha=masks[0].alpha*Number(/rgba\([^,]+,[^,]+,[^,]+,([\d.e+-]+)\)/.exec(masks[0].fill)?.[1]??1);
 assert.ok(Math.abs(alpha-weight)<1e-12,`optical alpha ${alpha} follows original lease ${weight}`);
 assert.equal(h.select('.cloudcanvas').ctx.globalCompositeOperation,'source-over','composite operation is restored');
 assert.equal(h.select('.cloudcanvas').ctx.globalAlpha,1,'global alpha is restored');
 return {puffs:puffs.length,mask:alpha,columns:digest(actual.columns)};
}
for(const reduced of [false,true]){
 test('pending decline is complete-raster alpha with physical geometry/columns retained, reduced='+reduced,async()=>{
  const {h,read}=await origin(reduced);
  let priorPose=null;
  for(const t of [3800,3900,4100,4200,4250,4999]){
   at(h,t);theme(h);
   comparePhysical(h,read,(5000-t)/1500);
   const pose=read().pose;
   if(priorPose&&t===3900){
    if(reduced)assert.deepEqual(pose.phase,priorPose.phase);
    else assert.notDeepEqual(pose.phase,priorPose.phase,'ordinary motion is not frozen');
   }
   priorPose=pose;
   assert.equal(h.read().precip,'off');assert.equal(h.read().header.conditionState,'unavailable');
  }
  at(h,5000);h.paint();
  assert.deepEqual(read().commands,[],'original cutoff clears all outgoing pixels');
  assert.equal(Math.max(...read().columns),0);
  assert.equal(h.read().publication.state,'withdrawn-unavailable');
 });
}
test('early genuine failure uses its already existing shortened deadline',async()=>{
 const {h,read}=await origin(true);
 at(h,3000);h.ctx.fetch=async()=>({ok:false,status:503});await h.run('_wxRetry.weather=null;fetchWeather()');
 at(h,3750);theme(h);comparePhysical(h,read,.5);
 assert.equal(h.run('_a2CloudWindow.deadline-_a2WeatherBasis.rt-(_a2WeatherBasis.expiresAt-_a2WeatherBasis.wall)'),4500);
 at(h,4500);h.paint();assert.deepEqual(read().commands,[]);
});
test('hidden/scene/mode/uncorrelated-clock revocation never reuses the physical outgoing deck',async()=>{
 for(const alteration of ['document.hidden=true','_runtimeGeneration++','_clockPreview=true','window.__savedWall=Date.now();window.__unused=0']){
  const {h,read}=await origin(true);at(h,3900);theme(h);
  if(alteration.startsWith('window.'))h.clock.wall+=5000;else h.run(alteration);
  h.paint();
  assert.deepEqual(read().commands,[],alteration);
  assert.equal(Math.max(...read().columns),0);
 }
});
async function admit(h,kind,t){
 at(h,t);h.run('_wxRetry.weather=null;weatherTrack=null');
 const overrides=kind==='equal'?{}:kind==='clear'?{weather_code:0,precipitation:0,rain:0,cloud_cover:0,cloud_cover_low:0,cloud_cover_mid:0,cloud_cover_high:0}:
  {weather_code:3,precipitation:0,rain:0,cloud_cover:60,cloud_cover_low:38,cloud_cover_mid:29,cloud_cover_high:16};
 await h.refresh({time:new Date(sourceValid+900000+10800000).toISOString().slice(0,16),...overrides});
}
const puffs=row=>row.commands.filter(x=>x.kind==='puff');
const alpha=row=>row.commands.find(x=>x.kind==='rect')?.alpha??1;
const rasterWeight=h=>h.run('typeof cloudRasterDisplayWeight==="function"?cloudRasterDisplayWeight():null');
// The frozen painter consumed logical cover directly; the proposed painter
// records its physical cover only after completing the raster.
const completedCover=h=>copy(h.run('typeof _a2CloudRasterView!=="undefined"&&_a2CloudRasterView?_a2CloudRasterView.cover:[cloudState.covLow,cloudState.covMid,cloudState.covHigh]'));
const geometry=row=>puffs(row).map(({arc,gradient,alpha,operation})=>({arc,args:gradient.args,alpha,operation,
 stops:gradient.stops.map(([stop,color])=>[stop,Number(/rgba\([^,]+,[^,]+,[^,]+,([\d.e+-]+)\)/.exec(color)?.[1])])}));

for(const kind of ['changed','clear'])for(const reduced of [false,true]){
 test('pending to current '+kind+' keeps the optical/geometry endpoint at admission, reduced='+reduced,async()=>{
  const {h,read}=await origin(reduced);at(h,3800);theme(h);at(h,4200);theme(h);
  const before=read();
  await admit(h,kind,4200);theme(h);const after=read();
  assert.equal(digest(geometry(after)),digest(geometry(before)),'admission at the same instant cannot exchange cloud shape or per-puff opacity');
  assert.equal(alpha(after),alpha(before),'admission preserves the original outgoing weight');
  assert.equal(digest(after.columns),digest(before.columns),'physical columns match the same geometry at admission');
  at(h,4600);theme(h);const middle=read();
  assert.ok(Math.abs(alpha(middle)-(.2666666666666667+.5))<1e-12,'old and incoming clocks share their original cutoff');
  at(h,5000);theme(h);const final=read();
  assert.equal(final.commands.filter(x=>x.kind==='rect').length,0,'no outgoing optical contribution survives cutoff');
  assert.equal(puffs(final).length>0,kind==='changed');
  assert.equal(h.read().publication.state,'eligible-published');
 });
}
for(const reduced of [false,true]){
 test('equivalent admission rebases current raw geometry and fences its first full raster, reduced='+reduced,async()=>{
  const {h,read}=await origin(reduced);at(h,4200);theme(h);const before=read();
  await admit(h,'equal',4200);h.run('applyTheme(window.__priorModel)');
  assert.equal(h.run('!!_a2CloudRasterPending'),true,'current optical return waits for its full unweighted raw raster');
  h.run('window.__preCurrent=cloudPublicationReceipt()');
  assert.equal(h.run('cloudPublicationCurrent(window.__preCurrent)'),false,'the new receipt is not yet capture-current');
  h.run('captureCloudPublication()');const after=read();
  assert.equal(digest(puffs(after)),digest(puffs(before)),'the eligible equivalent raw geometry is the previous actual geometry');
  assert.equal(digest(after.columns),digest(before.columns),'raw support is unchanged at equal admission');
  assert.equal(alpha(after),1,'the current raw raster is full; preview alone owns the return optical deficit');
  assert.equal(h.run('cloudPublicationCurrent(window.__preCurrent)'),true);
  assert.equal(rasterWeight(h),1,'captured scalar belongs to the completed current raster');
  assert.deepEqual(after.pose,before.pose,'foreground completion does not advance motion');
 });
}
test('a changed report before pending decline preserves the original physical renderer',async()=>{
 const {h,read}=await origin(true);await admit(h,'changed',3000);theme(h);at(h,3750);theme(h);
 const actual=read(),logical=copy(h.run('[cloudState.covLow,cloudState.covMid,cloudState.covHigh]'));
 assert.equal(alpha(actual),1);
 h.run('window.__keepCloudWindow=_a2CloudWindow;_a2CloudWindow=null;drawCloudRaster(simNow()/1000,false)');
 const direct=read();h.run('_a2CloudWindow=window.__keepCloudWindow');
 assert.equal(digest(puffs(actual)),digest(puffs(direct)));
 assert.equal(digest(actual.columns),digest(direct.columns));
 assert.deepEqual(logical,copy(h.run('[cloudState.covLow,cloudState.covMid,cloudState.covHigh]')));
});
test('an early equal report before optical decline adds no current-raster fence',async()=>{
 const {h}=await origin(true);await admit(h,'equal',3000);h.run('applyTheme(window.__priorModel)');
 assert.equal(h.run('!!_a2CloudRasterPending'),false);
});
test('completed raster weight stays with its old draw while theme state advances',async()=>{
 const {h}=await origin(true);at(h,3800);theme(h);
 assert.equal(rasterWeight(h),.8);
 at(h,3900);h.run('applyTheme(window.__priorModel)');
 assert.ok(Math.abs(h.read().cov[0]-.6746666666666667)<1e-12);
 assert.equal(rasterWeight(h),.8,'live numerical coverage is not the captured raster weight');
 h.run('captureCloudPublication()');
 assert.equal(rasterWeight(h),.8,'a reader does not manufacture a later opacity for an unchanged raster');
 h.paint();assert.ok(Math.abs(rasterWeight(h)-11/15)<1e-12);
});
test('a throwing first equivalent raster clears the old weight and cannot expose the new receipt',async()=>{
 const {h,read}=await origin(true);at(h,4200);theme(h);await admit(h,'equal',4200);h.run('applyTheme(window.__priorModel)');
 const ctx=h.select('.cloudcanvas').ctx,fill=ctx.fill;let calls=0;
 ctx.fill=function(...args){fill.apply(this,args);if(++calls===3)throw Error('controlled current optical draw failure');};
 assert.throws(()=>h.run('captureCloudPublication()'),/controlled current optical draw failure/);
 assert.equal(rasterWeight(h),null);
 assert.equal(h.run('cloudPublicationCurrent(cloudPublicationReceipt())'),false);
 assert.deepEqual(read().commands,[]);assert.equal(Math.max(...read().columns),0);
 ctx.fill=fill;h.run('captureCloudPublication()');
 assert.equal(rasterWeight(h),1);
 assert.equal(h.run('cloudPublicationCurrent(cloudPublicationReceipt())'),true);
});
test('current changed lighting remains independent of geometry and optical continuity',async()=>{
 const {h,read}=await origin(true);at(h,4200);theme(h);const before=read();
 h.ctx.window.SalahNativeSkyHost.cloudLighting=()=>({sun:{altDeg:30,azDeg:90},utcMs:h.clock.wall,sample:()=>({dx:1,dy:-1,facing:1})});
 await admit(h,'changed',4200);theme(h);const after=read();
 assert.equal(digest(geometry(after)),digest(geometry(before)));
 assert.equal(alpha(after),alpha(before));
 assert.equal(digest(after.columns),digest(before.columns));
 assert.notEqual(digest(puffs(after)),digest(puffs(before)),'current physical lighting is allowed to change cloud colour');
});
test('a current clear cutoff has no retained scalar or column support from the expired deck',async()=>{
 const {h,read}=await origin(true);at(h,4200);theme(h);await admit(h,'clear',4200);theme(h);at(h,5000);theme(h);
 assert.equal(rasterWeight(h),0);assert.deepEqual(read().commands,[]);
 assert.equal(Math.max(...read().columns),0);assert.equal(h.read().publication.state,'eligible-published');
});
test('equivalent recovery during early 503 release uses actual outgoing geometry and a new current raster',async()=>{
 const {h,read}=await origin(true);at(h,3000);h.ctx.fetch=async()=>({ok:false,status:503});await h.run('_wxRetry.weather=null;fetchWeather()');
 at(h,3750);theme(h);const before=read();assert.equal(alpha(before),.5);
 await admit(h,'equal',3750);h.run('applyTheme(window.__priorModel)');assert.equal(h.run('!!_a2CloudRasterPending'),true);
 h.run('captureCloudPublication()');const after=read();
 assert.equal(digest(puffs(after)),digest(puffs(before)));assert.equal(alpha(after),1);
 assert.equal(h.run('cloudPublicationCurrent(cloudPublicationReceipt())'),true);
 assert.equal(h.run('weatherRenewalPresentation().deadline-weatherRenewalPresentation().admittedAt'),1500);
});
for(const replacement of ['clear','changed']){
 test('supersession of an undrawn equivalent return cannot borrow the former raw geometry, '+replacement,async()=>{
  const {h,read}=await origin(true);at(h,4200);theme(h);await admit(h,'equal',4200);h.run('applyTheme(window.__priorModel);window.__supersededReceipt=cloudPublicationReceipt()');
  assert.equal(h.run('!!_a2CloudRasterPending'),true);
  await admit(h,replacement,4210);h.run('applyTheme(window.__priorModel);captureCloudPublication()');
  assert.equal(h.run('cloudPublicationCurrent(window.__supersededReceipt)'),false);
  assert.equal(h.run('cloudPublicationCurrent(cloudPublicationReceipt())'),true);
  const expected=replacement==='clear'?[0,0,0]:[.38,.29,.16];
  assert.deepEqual(h.read().cov,expected);
  assert.equal(puffs(read()).length>0,replacement==='changed');
 });
}
test('equivalent admission at 4750 preserves the original logical 8 percent coverage update',async()=>{
 const {h,read}=await origin(true);const original=h.read().cov;
 at(h,4749);theme(h);const prior=h.read().cov,physical=completedCover(h),before=read();
 await admit(h,'equal',4750);theme(h);const next=h.read().cov;
 for(let k=0;k<3;k++){
  assert.ok(prior[k]<next[k]&&next[k]<original[k],'accepted logical coverage bounds remain unchanged');
  assert.ok(Math.abs(next[k]-(prior[k]+.08*(original[k]-prior[k])))<1e-12,'the ordinary logical gain remains exactly .08');
 }
 const nextPhysical=completedCover(h);
 assert.deepEqual(nextPhysical,physical,'physical geometry remains continuous while logical cover eases');
 assert.equal(digest(puffs(read())),digest(puffs(before)),'equal current admission retains the exact completed puff commands at the same pose');
 assert.equal(digest(read().columns),digest(before.columns),'raw columns retain the same physical deck');
 assert.equal(h.run('_a2DisplayedCloud'),null);
});
test('a current changed report carries residual physical geometry through the ordinary gain',async()=>{
 const {h}=await origin(true);at(h,4749);theme(h);await admit(h,'equal',4750);theme(h);
 const physical=completedCover(h),logical=h.read().cov;
 assert.ok(logical[0]<physical[0],'the control exercises distinct logical and physical coverage');
 await admit(h,'changed',4800);theme(h);
 const nextPhysical=completedCover(h),nextLogical=h.read().cov,target=[.38,.29,.16];
 for(let k=0;k<3;k++){
  assert.ok(Math.abs(nextLogical[k]-(logical[k]+.08*(target[k]-logical[k])))<1e-12);
  assert.ok(Math.abs(nextPhysical[k]-(physical[k]+.08*(target[k]-physical[k])))<1e-12,'current physical shape follows the existing gain rather than dropping its offset');
 }
});
test('a later pending decline seeds the actual completed physical geometry after a correlated frame gap',async()=>{
 const {h}=await origin(true);at(h,4749);theme(h);await admit(h,'equal',4750);theme(h);
 const physical=completedCover(h);
 assert.ok(h.read().cov[0]<physical[0]);
 h.at(1800001+3800);theme(h);
 assert.deepEqual(completedCover(h),physical,'a new decay cannot use lagging logical coverage as physical geometry');
 assert.equal(rasterWeight(h),.8);
});
for(const withdrawal of ['mode','scene','generation','clock'])test('genuine '+withdrawal+' withdrawal clears residual geometry before a fresh current source establishes',async()=>{
 const {h}=await origin(true);at(h,4749);theme(h);await admit(h,'equal',4750);theme(h);
 assert.ok(h.read().cov[0]<completedCover(h)[0]);
 if(withdrawal==='clock')h.clock.wall+=900000;
 else h.run(withdrawal==='mode'?'_clockPreview=true':withdrawal==='scene'?'lat+=1':'_runtimeGeneration++');
 h.run('captureCloudPublication()');
 assert.equal(rasterWeight(h),null);assert.equal(h.read().density,0);
 assert.equal(h.run('_a2CloudGeometryCover'),null,'genuine authority withdrawal clears the retained physical cover');
 h.run('_clockPreview=false');await admit(h,'changed',4800);theme(h);
 assert.deepEqual(completedCover(h),[.38,.29,.16]);
});

for(const stage of ['completed-raster multiply','puff'])test('ordinary '+stage+' failure is cleared and fenced before a later render stage captures',async()=>{
 const {h,read}=await origin(true);at(h,3800);theme(h);
 const ctx=h.select('.cloudcanvas').ctx,method=stage==='puff'?'fill':'fillRect',original=ctx[method];
 let attempts=0;
 ctx[method]=function(...args){if(++attempts===(stage==='puff'?3:1))throw Error('controlled ordinary '+stage+' failure');return original.apply(this,args);};
 at(h,3900);
 // The production loop contains a cloud-stage exception and still reaches its
 // later sky-preview stage. The fence must already exist at this boundary.
 h.run('runRenderStage("clouds",()=>paintClouds(simNow()/1000))');
 assert.equal(attempts,stage==='puff'?3:1,'the specified native stage was actually interrupted');
 assert.equal(read().commands.length,0,'failed ordinary drawing retains no partial puffs');
 assert.equal(Math.max(...read().columns),0,'failed drawing retains no physical rain support');
 assert.equal(h.run('!!_a2CloudRasterPending'),true);
 assert.equal(h.run('cloudPublicationCurrent(cloudPublicationReceipt())'),false);
 assert.equal(rasterWeight(h),null);
 ctx[method]=()=>{throw Error('controlled retry remains incomplete');};
 assert.throws(()=>h.run('captureCloudPublication()'),/controlled retry remains incomplete/);
 assert.equal(h.run('cloudPublicationCurrent(cloudPublicationReceipt())'),false);
 assert.deepEqual(read().commands,[]);
 ctx[method]=original;
 const pose=read().pose;at(h,4100);h.run('captureCloudPublication()');
 assert.equal(h.run('cloudPublicationCurrent(cloudPublicationReceipt())'),true);
 assert.equal(h.run('!!_a2CloudRasterPending'),false);
 assert.ok(Math.abs(rasterWeight(h)-.6)<1e-12,'retry uses the unchanged original decline clock');
 assert.deepEqual(read().pose,pose,'foreground retry cannot advance native motion');
 at(h,5000);h.paint();assert.deepEqual(read().commands,[]);
});
test('ordinary missing-pose return is fenced until the existing ordinary painter completes',async()=>{
 const {h,read}=await origin(true);at(h,3800);theme(h);at(h,3900);
 h.run('window.__ordinaryAdvance=advanceCloudMotion;_cloudMotion.key=null;advanceCloudMotion=()=>false;paintClouds(simNow()/1000)');
 assert.deepEqual(read().commands,[]);assert.equal(Math.max(...read().columns),0);
 assert.equal(h.run('!!_a2CloudRasterPending'),true,'false draw result cannot certify a cloud raster');
 assert.equal(h.run('cloudPublicationCurrent(cloudPublicationReceipt())'),false);
 assert.throws(()=>h.run('captureCloudPublication()'),/Current cloud raster cannot be captured/);
 h.run('advanceCloudMotion=window.__ordinaryAdvance');at(h,4100);h.paint();
 assert.equal(h.run('cloudPublicationCurrent(cloudPublicationReceipt())'),true);
 assert.ok(Math.abs(rasterWeight(h)-.6)<1e-12);
});
test('an ordinary failed appearance draw cannot retry after the original cutoff',async()=>{
 const {h,read}=await origin(true);at(h,3800);theme(h);
 let attempts=0;h.select('.cloudcanvas').ctx.fillRect=()=>{attempts++;throw Error('controlled expired optical draw');};
 at(h,3900);h.run('runRenderStage("clouds",()=>paintClouds(simNow()/1000));window.__failedAppearance=cloudPublicationReceipt()');
 assert.equal(h.run('!!_a2CloudRasterPending'),true);
 at(h,5000);h.run('captureCloudPublication()');
 assert.equal(attempts,1,'expired old appearance is never repainted by capture');
 assert.equal(h.read().publication.state,'withdrawn-unavailable');
 assert.equal(h.run('cloudPublicationCurrent(window.__failedAppearance)'),false);
 assert.equal(h.run('!!_a2CloudRasterPending'),false);
 assert.deepEqual(read().commands,[]);assert.equal(Math.max(...read().columns),0);
});
function opticalDrops(h){
 const drops=['3%','23%','60%'].map(left=>{
  const attrs=new Map();return {style:{left,removeProperty(key){delete this[key];}},
   setAttribute(key,value){attrs.set(key,value);},removeAttribute(key){attrs.delete(key);},hasAttribute(key){return attrs.has(key);}};
 });
 const query=h.ctx.document.querySelectorAll;
 h.ctx.document.querySelectorAll=q=>q==='.wfx .drop'||q==='.wfx .drop,.wfx .flake'?drops:query(q);
 return drops;
}
test('native fallback uses completed raster alpha for optical support without changing current rain or raw columns',async()=>{
 const {h,read}=await origin(true),drops=opticalDrops(h),ctx=h.select('.cloudcanvas').ctx;
 const bytes=new Uint8ClampedArray(144*232*4);ctx.getImageData=()=>({data:bytes.slice()});
 h.ctx.window.SalahNativeSkyHost.cloudLighting=()=>({sun:{altDeg:30,azDeg:90},utcMs:h.clock.wall,sample:()=>({dx:1,dy:-1,facing:1})});
 at(h,3800);theme(h);at(h,4999);h.run('_wxRetry.weather=null;weatherTrack=null');
 await h.refresh({time:new Date(sourceValid+900000+10800000).toISOString().slice(0,16),weather_code:61,precipitation:3,rain:3});theme(h);
 assert.ok(Math.abs(rasterWeight(h)-1/1500)<1e-12);
 assert.equal(h.read().precip,'on');assert.ok(Math.max(...read().columns)>0);
 assert.equal(h.run('cloudState.physicalLight.sun.altDeg'),30);
 assert.deepEqual(drops.map(d=>d.hasAttribute('data-a2-native-optical-rain-hidden')),[true,true,true]);
 const columns=digest(read().columns);bytes[(10*144+4)*4+3]=1;h.paint();
 assert.deepEqual(drops.map(d=>d.hasAttribute('data-a2-native-optical-rain-hidden')),[false,true,true]);
 assert.equal(digest(read().columns),columns,'the optical projection does not rewrite physical columns');
 at(h,5000);theme(h);
 assert.deepEqual(drops.map(d=>d.hasAttribute('data-a2-native-optical-rain-hidden')),[false,false,false]);
 assert.equal(h.read().precip,'on');
});
test('native optical support is withheld on failed draw and refined support changes require its current owner',async()=>{
 const {h}=await origin(true),drops=opticalDrops(h);at(h,3800);theme(h);
 h.select('.cloudcanvas').ctx.fillRect=()=>{throw Error('controlled native support interruption');};
 at(h,3900);h.run('runRenderStage("clouds",()=>paintClouds(simNow()/1000))');
 assert.deepEqual(drops.map(d=>d.hasAttribute('data-a2-native-optical-rain-hidden')),[true,true,true]);
 h.run('window.__oldRefined={};window.SalahRealSky=window.__oldRefined');
 assert.equal(h.run('typeof projectCloudOpticalSupport==="function"&&projectCloudOpticalSupport(window.__oldRefined,[])'),true);
 assert.deepEqual(drops.map(d=>d.hasAttribute('data-a2-refined-optical-rain-hidden')),[true,true,true]);
 h.run('window.__newRefined={};window.SalahRealSky=window.__newRefined');
 assert.equal(h.run('projectCloudOpticalSupport(window.__oldRefined,null)'),false,'old disposal cannot release a new refined owner projection');
 assert.deepEqual(drops.map(d=>d.hasAttribute('data-a2-refined-optical-rain-hidden')),[true,true,true]);
 assert.equal(h.run('projectCloudOpticalSupport(window.__newRefined,null)'),true);
 assert.deepEqual(drops.map(d=>d.hasAttribute('data-a2-refined-optical-rain-hidden')),[false,false,false]);
});

// PENDING_BOOT control: current authored producers, no native paint after expiry.
test('PENDING_BOOT new held receipt must acquire a completed scalar before successful foreground capture',async()=>{
 const h=await fixture({reduced:true,hash:'&qa=1&a2=1'}),read=record(h);
 at(h,-101);h.run('window.__priorModel=model();applyTheme(window.__priorModel);paintClouds(simNow()/1000)');
 const before=read();assert.equal(rasterWeight(h),1);
 at(h,100);h.run('window.__receivedHeld=captureCloudPublication()');
 assert.equal(h.run('window.__receivedHeld.state'),'appearance-only');
 assert.equal(h.read().header.conditionState,'unavailable');
 assert.equal(rasterWeight(h),1,'successful held foreground capture needs a completed raster tied to its new receipt');
 assert.equal(h.run('_a2CloudRasterView.receipt===window.__receivedHeld'),true);
 assert.deepEqual(read().pose,before.pose,'receipt completion cannot advance motion');
 assert.equal(digest(puffs(read())),digest(puffs(before)),'same held geometry/lighting commands');
 assert.equal(digest(read().columns),digest(before.columns),'same physical columns');
});


test('PENDING_BOOT completed new held receipt is read again without an extra raster or later opacity',async()=>{
 const h=await fixture({reduced:true,hash:'&qa=1&a2=1'});at(h,-101);h.run('applyTheme(model());paintClouds(simNow()/1000)');
 at(h,100);h.run('captureCloudPublication()');const before=h.read().raster.clears;
 assert.equal(rasterWeight(h),1);at(h,3800);h.run('captureCloudPublication()');
 assert.equal(h.read().raster.clears,before,'a valid completed receipt is not repainted by an unchanged read');
 assert.equal(rasterWeight(h),1,'this correction does not invent a later native decline while its ordinary painter is stopped');
 assert.equal(h.run('_a2CloudWindow.decay'),null,'pending native-loop decay remains a distinct unqualified path');
});

test('PENDING_BOOT throwing new-held receipt repair clears/fences pixels then retries the actual same pose',async()=>{
 const h=await fixture({reduced:true,hash:'&qa=1&a2=1'}),read=record(h);at(h,-101);h.run('applyTheme(model());paintClouds(simNow()/1000)');
 const original=read(),ctx=h.select('.cloudcanvas').ctx,fill=ctx.fill;let fills=0;
 ctx.fill=function(...args){fill.apply(this,args);if(++fills===3)throw Error('controlled held receipt draw failure');};
 at(h,100);assert.throws(()=>h.run('captureCloudPublication()'),/controlled held receipt draw failure/);
 assert.equal(rasterWeight(h),null);assert.equal(h.run('cloudPublicationCurrent(cloudPublicationReceipt())'),false);
 assert.deepEqual(read().commands,[]);assert.equal(Math.max(...read().columns),0);
 ctx.fill=fill;h.run('captureCloudPublication()');assert.equal(rasterWeight(h),1);
 assert.equal(h.run('cloudPublicationCurrent(cloudPublicationReceipt())'),true);
 assert.deepEqual(read().pose,original.pose);assert.equal(digest(puffs(read())),digest(puffs(original)));
 assert.equal(digest(read().columns),digest(original.columns));
});

test('PENDING_BOOT missing pose cannot certify a new receipt and original expiry ends its retry',async()=>{
 const h=await fixture({reduced:true,hash:'&qa=1&a2=1'}),read=record(h);at(h,-101);h.run('applyTheme(model());paintClouds(simNow()/1000);_cloudMotion.key=null');
 at(h,100);assert.throws(()=>h.run('captureCloudPublication()'),/Current cloud raster cannot be captured/);
 assert.equal(rasterWeight(h),null);assert.equal(h.run('!!_a2CloudRasterPending'),true);
 at(h,5000);h.run('captureCloudPublication()');assert.equal(h.run('!!_a2CloudRasterPending'),false);
 assert.equal(h.read().publication.state,'withdrawn-unavailable');assert.deepEqual(read().commands,[]);
 assert.equal(Math.max(...read().columns),0);assert.equal(h.read().header.conditionState,'unavailable');
});

// Regression derived from the independent reviewer counterexample; assertions unchanged.
test('COLD new held receipt fences a positive physical deck even when its logical coverage is below the raster threshold',async()=>{
 const h=await fixture({reduced:true,hash:'&qa=1&a2=1'}),read=record(h);
 const low={weather_code:2,precipitation:0,rain:0,cloud_cover:3,cloud_cover_low:0,cloud_cover_mid:0,cloud_cover_high:3};
 at(h,-101);h.run('_wxRetry.weather=null;weatherTrack=null');await h.refresh(low);
 h.run('window.__priorModel=model();');
 for(let i=0;i<150;i++)theme(h);
 const initial={logical:h.read().cov,physical:completedCover(h),weight:rasterWeight(h),puffs:puffs(read()).length};
 at(h,4749);theme(h);const declining={logical:h.read().cov,physical:completedCover(h),weight:rasterWeight(h),puffs:puffs(read()).length};
 at(h,4750);h.run('_wxRetry.weather=null;weatherTrack=null');
 await h.refresh({time:new Date(sourceValid+900000+10800000).toISOString().slice(0,16),...low});theme(h);
 const prior={logical:h.read().cov,physical:completedCover(h),weight:rasterWeight(h),puffs:puffs(read()).length};
 assert.ok(prior.logical.reduce((a,b)=>a+b,0)<.02);assert.ok(prior.physical.reduce((a,b)=>a+b,0)>=.02);assert.ok(prior.puffs>0);assert.equal(prior.weight,1);
 h.at(1800001+100);h.run('window.__newHeld=captureCloudPublication()');
 const after={logical:h.read().cov,physical:completedCover(h),weight:rasterWeight(h),pending:h.run('!!_a2CloudRasterPending'),receipt:h.read().publication,puffs:puffs(read()).length};
 assert.equal(rasterWeight(h),1,'a real positive physical raster needs completion for the new held receipt even when logical cover is small');
 assert.equal(h.run('_a2CloudRasterView.receipt===window.__newHeld'),true);
});


test('COLD new-held reconciliation before genuine successor admission preserves original logical coverage as well as physical columns',async()=>{
 const h=await fixture({reduced:true,hash:'&qa=1&a2=1'}),read=record(h);
 at(h,-101);h.run('window.__priorModel=model();applyTheme(window.__priorModel);paintClouds(simNow()/1000)');
 const before=read(),cover=h.read().cov;at(h,100);h.run('reconcileCloudPublication()');
 await admit(h,'changed',110);theme(h);
 assert.deepEqual(h.read().cov,cover,'new metadata cannot erase the already displayed logical coverage at admission');
 assert.equal(digest(geometry(read())),digest(geometry(before)),'same original physical geometry at admission');
 assert.equal(digest(read().columns),digest(before.columns),'same actual physical columns at admission');
});

// Reconstructed after the unavailable post-C5 packet. These controls qualify the
// contained Canvas alpha/state boundary, not spatial pixels, RGB, CSS, or S1.
// The original command-only record() above deliberately remains command-only.
async function alphaBoundary(){
 const h=await fixture({reduced:true,hash:'&qa=1&a2=1'}),ctx=h.select('.cloudcanvas').ctx;
 ctx.clearRect(0,0,144,232);
 return {h,ctx,byte:()=>ctx.getImageData(0,0,1,1).data[3]};
}
test('A2 Canvas contract defaults supply opaque source-over state and an empty representative raster',async()=>{
 const {h,ctx,byte}=await alphaBoundary();
 assert.equal(ctx.globalAlpha,1);assert.equal(ctx.globalCompositeOperation,'source-over');
 assert.equal(byte(),0);assert.equal(h.raster.representativeAlpha,0);
 assert.equal(typeof ctx.save,'function');assert.equal(typeof ctx.restore,'function');assert.equal(typeof ctx.fillRect,'function');
});
test('A2 Canvas contract accepts finite globalAlpha endpoints and numeric conversion',async()=>{
 const {ctx}=await alphaBoundary();
 for(const [input,want] of [[0,0],[1,1],[.375,.375],['0.25',.25]]){ctx.globalAlpha=input;assert.equal(ctx.globalAlpha,want);}
});
test('A2 Canvas contract ignores invalid globalAlpha without corrupting the prior state',async()=>{
 const {ctx}=await alphaBoundary();ctx.globalAlpha=.375;
 for(const value of [-.001,1.001,NaN,Infinity,-Infinity,undefined]){ctx.globalAlpha=value;assert.equal(ctx.globalAlpha,.375);}
});
test('A2 Canvas contract nested save restore preserves alpha composite and fill identity',async()=>{
 const {ctx}=await alphaBoundary(),gradient=ctx.createRadialGradient(0,0,0,0,0,1);
 gradient.addColorStop(0,'rgba(0,0,0,0.5)');gradient.addColorStop(1,'rgba(0,0,0,0)');
 ctx.globalAlpha=.25;ctx.fillStyle=gradient;ctx.save();
 ctx.globalAlpha=.5;ctx.globalCompositeOperation='destination-in';ctx.fillStyle='#000';ctx.save();
 ctx.globalAlpha=.75;ctx.globalCompositeOperation='source-over';ctx.fillStyle='#fff';
 ctx.restore();assert.equal(ctx.globalAlpha,.5);assert.equal(ctx.globalCompositeOperation,'destination-in');assert.equal(ctx.fillStyle,'#000');
 ctx.restore();assert.equal(ctx.globalAlpha,.25);assert.equal(ctx.globalCompositeOperation,'source-over');assert.equal(ctx.fillStyle,gradient);
});
test('A2 Canvas contract restore changes drawing state without restoring the raster',async()=>{
 const {ctx,byte}=await alphaBoundary();ctx.fillStyle='#000';ctx.fill();ctx.save();
 ctx.globalAlpha=.5;ctx.globalCompositeOperation='destination-in';ctx.fillRect(0,0,144,232);ctx.restore();
 assert.equal(ctx.globalAlpha,1);assert.equal(ctx.globalCompositeOperation,'source-over');assert.equal(byte(),128);
 ctx.restore();assert.equal(ctx.globalAlpha,1);assert.equal(ctx.globalCompositeOperation,'source-over');assert.equal(byte(),128);
});
test('A2 Canvas contract source-over combines representative alpha without claiming spatial overlap',async()=>{
 const {h,ctx,byte}=await alphaBoundary();ctx.fillStyle='#000';ctx.globalAlpha=.5;
 ctx.fill();assert.equal(h.raster.representativeAlpha,.5);ctx.fill();
 assert.equal(h.raster.representativeAlpha,.75);assert.equal(byte(),191);assert.equal(h.raster.currentFills,2);
});
test('A2 Canvas contract transparent source-over cannot make the representative raster opaque',async()=>{
 const {h,ctx,byte}=await alphaBoundary();ctx.fillStyle='rgba(0,0,0,0.5)';ctx.fill();
 ctx.fillStyle='rgba(0,0,0,0)';ctx.fill();assert.equal(h.raster.representativeAlpha,.5);assert.equal(byte(),128);
 ctx.fillStyle='#000';ctx.globalAlpha=0;ctx.fill();assert.equal(h.raster.representativeAlpha,.5);assert.equal(byte(),128);
});
test('A2 Canvas contract destination-in uses fill alpha and globalAlpha once',async()=>{
 const {h,ctx,byte}=await alphaBoundary();ctx.fillStyle='rgba(0,0,0,0.5)';ctx.fill();
 ctx.globalCompositeOperation='destination-in';ctx.globalAlpha=.5;ctx.fillRect(0,0,144,232);
 assert.equal(h.raster.representativeAlpha,.125);assert.equal(byte(),32);
 assert.equal(h.raster.currentMasks,1);assert.equal(h.raster.lastMaskAlpha,.25);assert.equal(h.raster.beforeMaskAlpha,.5);
});
test('A2 Canvas contract repeated destination-in masks retain scalar precision until representative readback',async()=>{
 const {h,ctx,byte}=await alphaBoundary();ctx.fillStyle='#000';ctx.fill();ctx.globalCompositeOperation='destination-in';ctx.globalAlpha=.5;
 ctx.fillRect(0,0,144,232);assert.equal(byte(),128);ctx.fillRect(0,0,144,232);
 assert.equal(h.raster.representativeAlpha,.25);assert.equal(byte(),64);assert.equal(h.raster.currentMasks,2);
});
test('A2 Canvas contract clear erases the representative raster independently of drawing alpha',async()=>{
 const {h,ctx,byte}=await alphaBoundary();ctx.fillStyle='#000';ctx.fill();ctx.globalAlpha=0;ctx.globalCompositeOperation='destination-in';
 const clears=h.raster.clears;ctx.clearRect(0,0,144,232);
 assert.equal(byte(),0);assert.equal(h.raster.representativeAlpha,0);assert.equal(h.raster.currentFills,0);assert.equal(h.raster.currentMasks,0);
 assert.equal(h.raster.clears,clears+1);assert.equal(ctx.globalAlpha,0);assert.equal(ctx.globalCompositeOperation,'destination-in');
});
test('A2 Canvas contract representative readback ignores later alpha and composite state',async()=>{
 const {h,ctx,byte}=await alphaBoundary();ctx.fillStyle='#000';ctx.globalAlpha=.5;ctx.fill();
 ctx.globalAlpha=0;ctx.globalCompositeOperation='destination-in';assert.equal(byte(),128);assert.equal(byte(),128);
 assert.equal(h.raster.representativeAlpha,.5);assert.equal(ctx.globalAlpha,0);assert.equal(ctx.globalCompositeOperation,'destination-in');
});
test('A2 Canvas contract actual native painter applies one lease multiply and restores its state',async()=>{
 const h=await fixture({reduced:true,hash:'&qa=1&a2=1'}),ctx=h.select('.cloudcanvas').ctx;
 at(h,-101);h.run('window.__priorModel=model();applyTheme(window.__priorModel);paintClouds(simNow()/1000)');at(h,100);h.paint();
 for(const [t,want] of [[3800,.8],[4250,.5]]){
  at(h,t);theme(h);assert.equal(h.raster.currentMasks,1);assert.equal(h.raster.lastMaskAlpha,want);
  assert.ok(h.raster.beforeMaskAlpha>0);assert.equal(h.raster.representativeAlpha,h.raster.beforeMaskAlpha*want);
  assert.equal(ctx.globalAlpha,1);assert.equal(ctx.globalCompositeOperation,'source-over');
 }
 at(h,5000);h.paint();assert.equal(h.raster.representativeAlpha,0);assert.equal(ctx.getImageData(0,0,1,1).data[3],0);
});
test('A2 Canvas contract actual failed native multiply restores state and clears partial alpha',async()=>{
 const h=await fixture({reduced:true,hash:'&qa=1&a2=1'}),ctx=h.select('.cloudcanvas').ctx;
 at(h,-101);h.run('window.__priorModel=model();applyTheme(window.__priorModel);paintClouds(simNow()/1000)');at(h,100);h.paint();at(h,3750);theme(h);
 const save=ctx.save,fillRect=ctx.fillRect;let saved=null;
 ctx.save=function(){saved={globalAlpha:this.globalAlpha,globalCompositeOperation:this.globalCompositeOperation,fillStyle:this.fillStyle};return save.call(this);};
 ctx.fillRect=function(...args){fillRect.apply(this,args);throw Error('controlled representative alpha multiply failure');};
 at(h,3800);h.run('runRenderStage("clouds",()=>paintClouds(simNow()/1000))');
 assert.ok(saved);assert.equal(ctx.globalAlpha,saved.globalAlpha);assert.equal(ctx.globalCompositeOperation,saved.globalCompositeOperation);assert.equal(ctx.fillStyle,saved.fillStyle);
 assert.equal(h.raster.representativeAlpha,0);assert.equal(ctx.getImageData(0,0,1,1).data[3],0);
 assert.equal(rasterWeight(h),null);assert.equal(h.run('cloudPublicationCurrent(cloudPublicationReceipt())'),false);
});
