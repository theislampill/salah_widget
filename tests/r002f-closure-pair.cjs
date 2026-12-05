'use strict';
// Actual authored pair/foreground owners under controlled clocks and transports.
// These observations are offline operator/publication evidence, not browser pixels.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const ROOT=path.resolve(__dirname,'..'),UTC=1700000000000;
let loaded;
async function modules(){return loaded??=(async()=>{
 const paths=['native-displayed-state.mjs','native-contract.mjs','native-composition.mjs','native-cloud-transfer.mjs','native-host.mjs','native-star-preview.mjs','native-encoding.mjs','native-scintillation.mjs'];
 return Object.assign({},...await Promise.all(paths.map(p=>loadModule('real-sky/'+p))));
})();}
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
function replaceOnce(source,before,after){
 if(source.split(before).length!==2){const error=new Error('source mutation anchor must match exactly once');error.code='R002F_MUTATION_ANCHOR';throw error;}
 return source.replace(before,after);
}
function sourceAt(file){let source=fs.readFileSync(path.join(ROOT,file),'utf8');const name=process.env.R002F_PAIR_MUTANT,mutation=MUTANTS[name];
 if(mutation?.file===file){
  const beforeSha256=sha(source),changed=replaceOnce(source,mutation.before,mutation.after);
  if(changed===source){const error=new Error('source mutation must change actual bytes');error.code='R002F_MUTATION_NO_EFFECT';throw error;}
  console.log('R002F_MUTATION_APPLIED '+JSON.stringify({mutation:name,file,beforeSha256,afterSha256:sha(changed),matchedOccurrences:1}));
  source=changed;
 }
 return source;
}
async function loadModule(file){const plain=fs.readFileSync(path.join(ROOT,file),'utf8'),source=sourceAt(file);
 if(source===plain)return import(pathToFileURL(path.join(ROOT,file)).href);
 const linked=source.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(pathToFileURL(path.resolve(ROOT,path.dirname(file),p)).href));
 return import('data:text/javascript;base64,'+Buffer.from(linked).toString('base64'));
}
function section(source,start,end){assert.equal(source.split(start).length,2,'unique start '+start);assert.equal(source.split(end).length,2,'unique end '+end);const at=source.indexOf(start),to=source.indexOf(end,at);assert(to>at);return source.slice(at,to);}
const state=at=>({utcMs:UTC+at,generation:1,sceneIdentity:'pair-A',lat:21.42,lon:39.83,heightM:0,
 camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{vis:20000,temp:24,src:'model'},units:'c',timeScale:1,paused:false,reducedMotion:false});
async function fixture(Owner,initialOverrides={}){
 const M=await modules(),sample=Object.freeze({scene:'pair-A',serial:1,values:Object.freeze([.3,.2,.1,1,2,3,4,5,6,7,8,9,.5,.6])}),receipt={id:'weather-A'};
 let receiptCurrent=true,visualCurrent=true;const acknowledgments=[];
 const host={cloudsCurrent:r=>receiptCurrent&&r===receipt,cloudVisualCurrent:(s,{clear=false}={})=>clear&&s==null||s===sample&&visualCurrent,
  publishCloudVisual:(s,now,options)=>{acknowledgments.push({sample:s,now,options});return s;}};
 const atState=at=>({...state(at),...initialOverrides});
 const display=new (Owner??M.NativeDisplayedSky)({SalahNativeSkyHost:host}),initial=atState(0),job=M.nativeJob(initial,true);
 const gas=Float64Array.of(.001,.001,.001),stars=Float64Array.of(.002,.002,.002),frame={job,raster:{width:1,height:1,effectiveExposure:24,
  linear:Float64Array.of(.003,.003,.003),skyBackgroundLinear:gas,backgroundLinear:gas,stellarLinear:stars}};
 const rgba=Uint8ClampedArray.of(40,100,180,128),resource={mask:'url("data:image/png;base64,already-decoded-A")',image:{}},cloudStats={maxCloudAlpha:128/255,meanCloudAlpha:128/255};
 const pair={cloudRGBA:rgba,resource,cloudAuthority:receipt,cloudVisual:sample,cloudStats,capturedAt:0};
 const shown=display.offer('preview',frame,job,initial,0);assert(display.commit('preview',shown,job,pair,initial,0));
 function commit(pair,at,held=true){const current=atState(at),shown=display.offer('preview',frame,job,current,at);return display.commit('preview',shown,job,pair,current,at,{held});}
 function fresh(at){return display.pairForCapture({cloudRGBA:rgba.slice(),cloudAuthority:receipt,cloudVisual:sample,native:cloudStats},atState(at),at);}
 return {M,display,frame,job,rgba,resource,pair,sample,receipt,acknowledgments,commit,fresh,atState,
  revoke(){receiptCurrent=false;},revokeVisual(){visualCurrent=false;}};
}

async function withdrawalCase(Owner){
 const f=await fixture(Owner);try{
  const first=f.display.pair(state(100),100);assert.equal(first.deadline,5000,'held pair retains its original capture deadline');assert(f.commit(first,100));
  for(const [at,expected] of [[2000,1],[2750,.84375],[3500,.5],[4250,.15625]]){
   const pair=f.display.pair(state(at),at);
   assert.equal(pair.gain,expected,'paired contribution withdraws continuously inside its original deadline');
   assert.equal(pair.resource,f.resource,'withdrawal retains one decoded base resource');
   assert.equal(pair.cloudRGBA,f.rgba,'withdrawal never attenuates or copies its immutable base bytes');
   assert(f.commit(pair,at));assert.equal(f.display.state.pairGain,expected);
  }
  const clear=f.display.pair(state(5000),5000);assert.equal(clear.resource,f.M.nativeClearSolarMask);assert.equal(clear.cloudRGBA.length,0);
  assert(f.commit(clear,5000));assert.equal(f.display.state.pairGain,0);
  assert.deepEqual([...f.sample.values],[.3,.2,.1,1,2,3,4,5,6,7,8,9,.5,.6],'native layer scalars are never multiplied by alpha contribution');
 }finally{f.display.dispose();}
}
test('R002F pair withdrawal uses intermediate matched contributions and exact original deadline',()=>withdrawalCase());
test('R002F fresh recovery begins at last successful displayed gain and does not restart',async()=>{
 const f=await fixture();try{
  assert(f.commit(f.display.pair(state(3500),3500),3500));
  const first=f.fresh(3600);assert.equal(first.gain,.5,'fresh resource cannot snap a half-withdrawn pair to full');assert(f.commit(first,3600,false));
  const middle=f.fresh(5100);assert.equal(middle.gain,.75,'recovery progresses from the committed contribution');assert(f.commit(middle,5100,false));
  const done=f.fresh(6600);assert.equal(done.gain,1,'fresh captures do not restart recovery');assert(f.commit(done,6600,false));
 }finally{f.display.dispose();}
});
test('R002F refined foreground applies a separate float contribution without altering base alpha',async()=>{
 const {nativeForeground,nativeCloudChannel}=await modules(),base=Float64Array.of(.002,.003,.004),rgba=Uint8ClampedArray.of(40,100,180,128),copy=rgba.slice();
 const actual=nativeForeground(base,{cloudRGBA:rgba,exposure:24,cloudGain:.5});
 for(let i=0;i<3;i++)assert.equal(actual.linear[i],nativeCloudChannel(base[i],rgba[i],.5*128/255,24),'refined operator consumes the displayed contribution');
 assert.deepEqual(rgba,copy);assert.equal(actual.diagnostics.maxCloudAlpha,.5*128/255);
});
test('R002F preview foreground applies the same float contribution before output quantization',async()=>{
 const {nativeCloudDisplayFrame}=await modules(),base=Uint8ClampedArray.of(0,0,0,255),cloud=Uint8ClampedArray.of(255,255,255,255);
 assert.deepEqual([...nativeCloudDisplayFrame(base,cloud,null,.5)],[188,188,188,255],'half-coverage white cloud over black uses linear-light byte quantization');
 assert.deepEqual([...cloud],[255,255,255,255]);
});

test('R002F paired mask is source-over of one immutable decoded resource without alpha rounding',async()=>{
 const M=await modules(),resource={mask:'url("data:image/png;base64,decoded")',image:{}},before={...resource};
 for(const w of [0,1/255,.125,.5,.875,254/255,1]){
  const css=M.nativeSolarMaskAtGain(resource,w);
  if(w===1)assert.equal(css,resource.mask,'ordinary mask bytes remain exact');
  else if(w===0)assert.equal(css,M.nativeClearSolarMask.mask,'zero is exactly clear');
  else{
   const match=/^linear-gradient\(rgba\(255,255,255,([^)]*)\),rgba\(255,255,255,\1\)\),(.+)$/.exec(css);assert(match,'one uniform gradient and one decoded base mask');
   assert.equal(match[2],resource.mask);const uniform=Number(match[1]);assert.equal(uniform,1-w,'mask gradient complement matches the selected contribution');
   for(const alpha of [0,1,127,128,254,255]){
    const T=(255-alpha)/255,composed=uniform+T*(1-uniform);
    assert(Math.abs(composed-(1-w*alpha/255))<2e-16,'CSS source-over and cloud-alpha operator are the same contribution');
   }
  }
  assert.deepEqual(resource,before,'no wrapper, re-encoding or resource ancestry');
 }
 for(const w of [-1,NaN,Infinity,1.1])assert.throws(()=>M.nativeSolarMaskAtGain(resource,w),/contribution/);
});
test('R002F repeated holds and failed recovery intentions never renew age or acknowledge unpainted scalars',async()=>{
 const f=await fixture();try{
  assert(f.commit(f.display.pair(state(3500),3500),3500));const acknowledged=f.acknowledgments.length;
  for(const at of [3600,4000,4500])assert.equal(f.fresh(at).gain,.5,'unpublished fresh reads cannot start recovery');
  assert.equal(f.display.pairRecovery,null);assert.equal(f.acknowledgments.length,acknowledged);assert.equal(f.display.pairRecord.capturedAt,0);
  const old=f.display.pair(state(4500),4500);assert.equal(old.deadline,5000);assert(old.gain<.1);assert(f.commit(old,4500));
  assert.equal(f.display.pairRecord.capturedAt,0);assert.equal(f.display.state.pairDeadline,5000);
  const expired=f.display.pair(state(5000),5000);assert.equal(expired.gain,0);assert(f.commit(expired,5000));
  const fresh=f.fresh(6500);assert.equal(fresh,null,'different original nonclear alpha needs a newly decoded resource after clear');
  const contribution=f.display.contribution(state(6500),6500),next={...f.pair,capturedAt:6500,gain:contribution.gain,contribution};
  assert.equal(next.gain,0);assert(f.commit(next,6500,false));
  assert.equal(f.display.pairRecovery.startedAt,6500);assert.equal(f.display.pairRecord.capturedAt,6500);
  assert.equal(f.acknowledgments.at(-1).sample,f.sample);assert.equal(f.acknowledgments.at(-1).options.presentationGain,0);
  const halfway=f.fresh(8000);assert.equal(halfway.gain,.5);assert(f.commit(halfway,8000,false));
  assert.equal(f.display.pairRecord.resource,f.resource);assert(!('parent' in f.display.pairRecord.resource));
 }finally{f.display.dispose();}
});
test('R002F ordinary held decode bridges preserve recovery while real withdrawal restarts from displayed gain',async()=>{
 const f=await fixture();try{
  assert(f.commit(f.display.pair(state(3500),3500),3500));assert(f.commit(f.fresh(3600),3600,false));
  const recovery=f.fresh(4600);assert(recovery.gain>.5&&recovery.gain<1);assert(f.commit(recovery,4600,false));
  const held=f.display.pair(state(4700),4700);assert.equal(held.gain,recovery.gain);assert(f.commit(held,4700));
  assert.equal(f.display.pairRecovery?.startedAt,3600,'same-gain finite decode bridge preserves the committed recovery phase');
  assert.equal(f.display.pairRecord.capturedAt,4600);assert.equal(f.display.state.pairDeadline,9600,'held bridge retains original capture deadline');
  const fresh=f.fresh(4800);assert(fresh.gain>held.gain,'fresh progress survives an ordinary held bridge');assert(f.commit(fresh,4800,false));
  assert.equal(f.display.pairRecovery.startedAt,3600);
  const forged={...fresh,contribution:undefined,gain:1,capturedAt:4801};assert.equal(f.commit(forged,4801,false),false,'a scalar acknowledgment cannot bypass the contribution receipt');
  assert.equal(f.display.pairRecord.gain,fresh.gain);
  const withdrawing=f.display.pair(state(8500),8500);assert(withdrawing.gain<fresh.gain);assert(f.commit(withdrawing,8500));
  assert.equal(f.display.pairRecovery,null,'actual deadline withdrawal ends the superseded recovery phase');
  assert.equal(f.display.pairRecord.capturedAt,4800);assert.equal(f.display.state.pairDeadline,9800);
  const restarted=f.fresh(8600);assert.equal(restarted.gain,withdrawing.gain,'recovery after actual withdrawal starts at the last painted gain');
  assert(f.commit(restarted,8600,false));assert.equal(f.display.pairRecovery.startedAt,8600);
 }finally{f.display.dispose();}
});
test('R002F finite decoded captures progress across repeated held bridges after forced clear',async()=>{
 const f=await fixture();try{
  assert(f.commit(f.display.pair(state(5000),5000),5000));assert.equal(f.display.state.pairGain,0);
  const firstContribution=f.display.contribution(state(5100),5100),first={...f.pair,capturedAt:5100,gain:firstContribution.gain,contribution:firstContribution};
  assert.equal(first.gain,0);assert(f.commit(first,5100,false));
  const bridge=f.display.pair(state(5200),5200);assert(f.commit(bridge,5200));assert.equal(f.display.state.pairGain,0);
  assert.equal(f.display.pairRecord.capturedAt,5100);assert.equal(f.display.state.pairDeadline,10100);
  const second=f.fresh(5400);assert(second,'finite decoded successor remains admissible after a held bridge');
  assert(Math.abs(second.gain-.028)<2e-16,'finite decoded successors make nonzero progress through held bridges');assert(f.commit(second,5400,false));
  const nextBridge=f.display.pair(state(5500),5500);assert(f.commit(nextBridge,5500));assert.equal(f.display.state.pairGain,second.gain);
  const third=f.fresh(5800);assert(third);assert(Math.abs(third.gain-.13792592592592592)<2e-16,'repeated finite-decode bridges do not restart the original recovery');
  assert(f.commit(third,5800,false));assert.equal(f.display.pairRecovery.startedAt,5100);
 }finally{f.display.dispose();}
});
test('R002F naturally transparent decode bridges preserve recovery and explicit clear intents reset it',async()=>{
 const f=await fixture();try{
  const host=f.display.window.SalahNativeSkyHost,originalCurrent=host.cloudVisualCurrent,originalPublish=host.publishCloudVisual;
  const clearVisual=Object.freeze({...f.sample,serial:2,values:Object.freeze(f.sample.values.map((v,i)=>i<3?0:v))});
  host.cloudVisualCurrent=(sample,options)=>sample===clearVisual||originalCurrent(sample,options);
  host.publishCloudVisual=(sample,at,options)=>{originalPublish(sample,at,options);return options.clear&&!sample?clearVisual:sample;};
  const transparent=at=>f.display.pairForCapture({cloudRGBA:Uint8ClampedArray.of(0,0,0,0),cloudAuthority:f.receipt,cloudVisual:clearVisual,
   native:{maxCloudAlpha:0,meanCloudAlpha:0}},state(at),at);
  const expired=f.display.pair(state(5000),5000);assert.equal(expired.contribution.mode,'clear');assert.equal(expired.cloudVisual,undefined);
  assert(f.commit(expired,5000));assert.equal(f.display.pairRecord.cloudVisual,clearVisual,'clear callback may return an acknowledged synthetic visual');
  assert.equal(f.display.pairRecovery,null,'explicit fallback stays reset after its scalar callback');
  const origin=transparent(5100);assert.equal(origin.resource,f.M.nativeClearSolarMask);assert.equal(origin.gain,0);assert(f.commit(origin,5100,false));
  const bridge=f.display.pair(state(5200),5200);assert.equal(bridge.cloudVisual,clearVisual);assert.equal(bridge.contribution.mode,'withdrawing');assert.equal(bridge.gain,0);assert(f.commit(bridge,5200));
  assert.equal(f.display.pairRecovery?.startedAt,5100,'naturally transparent held bridge preserves its committed recovery phase');
  assert.equal(f.display.pairRecord.capturedAt,5100);assert.equal(f.display.state.pairDeadline,10100,'transparent bridge cannot renew original capture deadline');
  const pending=f.display.contribution(state(5300),5300),pendingPair={...f.pair,capturedAt:5300,gain:pending.gain,contribution:pending};
  assert.equal(pending.gain,.012740740740740742);assert(f.commit(f.display.pair(state(5400),5400),5400));assert(f.commit(f.display.pair(state(5500),5500),5500));
  const acknowledged=f.acknowledgments.length;assert.equal(f.commit(pendingPair,5501,false),false);assert.equal(f.acknowledgments.length,acknowledged);
  const rebound=f.display.contribution(state(5600),5600);assert.notEqual(rebound,pending);assert.equal(rebound.at,5300);assert.equal(rebound.gain,pending.gain);
  const fresh={...pendingPair,contribution:rebound};assert(f.commit(fresh,5600,false));assert.equal(f.display.pairRecord.capturedAt,5300);
  assert.equal(f.display.pairRecovery.startedAt,5400,'late completion excludes unpublished time after transparent bridges');
  const obsolete=f.fresh(5700);assert(obsolete);assert(obsolete.gain>pending.gain);
  const secondExpiry=f.display.pair(state(10300),10300);assert.equal(secondExpiry.expired,true);assert.equal(secondExpiry.contribution.mode,'clear');assert.equal(secondExpiry.cloudVisual,undefined);
  assert(f.commit(secondExpiry,10300));assert.equal(f.display.pairRecord.cloudVisual,clearVisual);assert.equal(f.display.pairRecovery,null,'genuine explicit clear ends recovery even when scalar acknowledgment returns a visual');
  assert.equal(f.commit(obsolete,10301,false),false,'expired predecessor recovery intent cannot be revived');
  const newOrigin=transparent(10400);assert(f.commit(newOrigin,10400,false));assert.equal(f.display.pairRecovery.startedAt,10400);
  assert(f.commit(f.display.pair(state(10500),10500),10500));assert.equal(f.display.pairRecovery.startedAt,10400);
  for(const at of [15400,15500]){const fallback=f.display.pair(state(at),at);assert.equal(fallback.expired,true);assert.equal(fallback.contribution.mode,'clear');assert.equal(fallback.cloudVisual,undefined);assert(f.commit(fallback,at));
   assert.equal(f.display.pairRecord.cloudVisual,clearVisual);assert.equal(f.display.pairRecovery,null,'repeated genuine expired clears cannot become recovery bridges');}
 }finally{f.display.dispose();}
});

test('R002F held commits reissue a pending recovery step without spending failed time or admitting stale receipts',async()=>{
 const f=await fixture();try{
  assert(f.commit(f.display.pair(state(3500),3500),3500));assert(f.commit(f.fresh(3600),3600,false));
  const pending=f.fresh(3700);assert.equal(pending.gain,.5016296296296296);const oldReceipt=pending.contribution;
  for(const at of [3800,3900])assert(f.commit(f.display.pair(state(at),at),at));
  const acknowledged=f.acknowledgments.length;
  assert.equal(f.display.pairAdmissible(pending,state(3901),3901),false,'held publication invalidates the old contribution receipt');
  assert.equal(f.commit(pending,3901,false),false);assert.equal(f.acknowledgments.length,acknowledged);
  const late=f.fresh(7200);assert(late,'same-epoch pending step is rebound to the current publication serial');
  assert.notEqual(late.contribution,oldReceipt);assert.equal(late.contribution.at,3700,'rebinding preserves original uncommitted preparation time');
  assert.equal(late.gain,pending.gain,'serial rebinding cannot spend time while the step was not published');
  assert.equal(f.display.pairAdmissible(pending,state(7200),7200),false);assert.equal(f.display.state.pairGain,.5);
  assert(f.commit(late,7200,false));assert.equal(f.display.pairRecovery.startedAt,7100,'failed time remains excluded after intervening held publications');
  const following=f.fresh(7300);assert(following.gain>late.gain&&following.gain<.51);assert(f.commit(following,7300,false));
 }finally{f.display.dispose();}
});
test('R002F recovery latches an unpublished step and resumes without spending failed time',async()=>{
 const f=await fixture();try{
  assert(f.commit(f.display.pair(state(3500),3500),3500));assert(f.commit(f.fresh(3600),3600,false));
  const first=f.fresh(3700);assert.equal(first.gain,.5016296296296296);assert.equal(f.display.state.pairGain,.5);
  const late=f.fresh(7200);assert.equal(late.gain,first.gain,'an unpublished recovery step cannot jump to full strength');
  assert(f.commit(late,7200,false));assert.equal(f.display.pairRecovery.startedAt,7100,'only time spent unpublished shifts the existing phase');
  const following=f.fresh(7300);assert(following.gain>late.gain&&following.gain<.51);assert(f.commit(following,7300,false));
  const done=f.fresh(10100);assert.equal(done.gain,1);assert(f.commit(done,10100,false));
 }finally{f.display.dispose();}
});
test('R002F hidden recovery invalidates pending gain and retains the original withdrawal deadline',async()=>{
 for(const hidden of [1000,6000]){
  const f=await fixture();try{
   assert(f.commit(f.display.pair(state(3500),3500),3500));assert(f.commit(f.fresh(3600),3600,false));const pending=f.fresh(3700);
   f.display.pause({...state(3800),paused:true},3800);f.display.resume(state(3800+hidden),3800+hidden);
   assert.equal(f.display.pairAdmissible(pending,state(3800+hidden),3800+hidden),false,'pre-pause receipt cannot enter the resumed epoch');
   if(hidden===1000){const fresh=f.fresh(4800);assert(fresh,'fresh resumed capture is not blocked by an old contribution token');assert.equal(fresh.gain,.5,'hidden time cannot spend recovery progress');assert(f.commit(fresh,4800,false));}
   else{const expired=f.display.pair(state(9800),9800);assert.equal(expired.gain,0);assert.equal(expired.resource,f.M.nativeClearSolarMask);assert(f.commit(expired,9800));}
  }finally{f.display.dispose();}
 }
});
test('R002F reduced motion and scene lifecycle preserve exact clear/deadline and stale receipt rejection',async()=>{
 for(const change of ['reduced','paused','scene','generation','backwards','dispose']){
  const f=await fixture();try{
   const pending=f.display.pair(state(3500),3500);assert.equal(pending.gain,.5);
   if(change==='reduced'){
    const s={...state(4500),reducedMotion:true},pair=f.display.pair(s,4500);assert.equal(pair.gain,0,'changed motion policy invalidates the original scene identity');
    assert.equal(f.display.pair({...s,utcMs:UTC+5000},5000).gain,0);continue;
   }
   if(change==='dispose')f.display.dispose();
   else if(change==='paused')f.display.pause({...state(3501),paused:true},3501);
   else f.display.observe({...state(change==='backwards'?0:3501),...(change==='scene'?{sceneIdentity:'B'}:change==='generation'?{generation:2}:{})},3501);
   assert.equal(f.display.pairAdmissible(pending,state(3502),3502,{held:true}),false,change+' invalidates the prepared contribution');
  }finally{f.display.dispose();}
 }
 const m0=await fixture(undefined,{reducedMotion:true});try{
  assert.equal(m0.display.pair(m0.atState(4500),4500).gain,1,'steady reduced motion retains its existing no-ease policy');
  assert.equal(m0.display.pair(m0.atState(5000),5000).gain,0);
 }finally{m0.display.dispose();}
});

// Reuse the existing deterministic DOM/canvas transports, but run the current
// authored publication body and pixel operators. Each extraction is uniquely
// bounded. These fixtures supply no browser, CSS raster or visual acceptance.
async function refined(options={}){
 const M=await modules(),source=sourceAt('real-sky/native-host.mjs'),fixtureSource=fs.readFileSync(path.join(ROOT,'tests/real-sky/native-host-composition.test.mjs'),'utf8');
 const make=vm.runInNewContext(section(fixtureSource,'function fixture(rows,','// R002F-A2/B2')+'\nfixture;',{
  ...M,assert,vm,Uint8ClampedArray,Float64Array,source,compose:section(source,' function presentable(','\n function accept(')});
 const h=make(183,{reducedMotion:false,...options});h.s.canvas.width=325;h.masks=[];h.s.card.style.setProperty=(name,value)=>h.masks.push([name,value]);
 const capture=h.s.foreground.capture;h.s.foreground.capture=(...args)=>{const value=capture(...args);let sum=0,max=0;for(let i=3;i<value.cloudRGBA.length;i+=4){sum+=value.cloudRGBA[i];max=Math.max(max,value.cloudRGBA[i]);}
  value.native={...value.native,maxCloudAlpha:max/255,meanCloudAlpha:sum/(255*325*530)};return value;};
 return h;
}
const flush=async()=>{for(let i=0;i<6;i++)await Promise.resolve();};
async function heldRefined({at=3501,detail=null}={}){
 const M=await modules(),images=[];class Image{constructor(){images.push(this);}decode(){return new Promise((resolve,reject)=>Object.assign(this,{resolve,reject}));}}
 const publication=new M.NativeSolarMaskPublication(()=>new Image()),h=await refined({publication});
 assert.equal(h.draws.length,0);images[0].resolve();await flush();assert.equal(h.draws.length,1);
 const base=h.s.display.pairRecord,original=h.pixels.slice();h.capture.cloudRGBA[3]++;h.s.now=100;h.s.state.utcMs=100;h.rerun();assert.equal(images.length,2);
 h.s.now=at;h.s.state.utcMs=at;if(detail)h.s.window.SalahMoonDetail=detail;h.rerun();
 return Object.assign(h,{publication,images,base,original});
}
async function publisherCase(){
 const detail=[];const h=await heldRefined({detail:{compose(frame,encode,clouds){detail.push(clouds);}}}),s=h.s;
 assert.equal(h.errors.length,0);assert.equal(s.display.state.pairGain,.5,'actual refined publisher commits the half contribution');
 assert.equal(s.display.pairRecord.resource,h.base.resource);assert.equal(s.display.pairRecord.capturedAt,h.base.capturedAt);assert.equal(h.images.length,2,'withdrawing an existing pair causes no new decode');
 assert.match(h.masks.at(-1)[1],/^linear-gradient\(rgba\(255,255,255,0.5\)/);assert(h.masks.at(-1)[1].endsWith(h.base.resource.mask));
 assert.equal(detail.at(-1).gain,.5,'Moon receives the same selected-pair contribution');assert.equal(detail.at(-1).rgba,s.previousPresentation.cloudRGBA);
 assert.equal(s.previousPresentation.cloudGain,.5);assert.equal(s.status.last.composition.maxCloudAlpha,h.base.cloudStats.maxCloudAlpha*.5);
 assert.equal(s.status.last.composition.baseMaxCloudAlpha,h.base.cloudStats.maxCloudAlpha);assert.notDeepEqual(h.pixels,h.original);
 const drawn=h.draws.length;s.now=4251;s.state.utcMs=4251;h.rerun();assert.equal(s.display.state.pairGain,.15625);assert(h.draws.length>drawn);
 s.now=5001;s.state.utcMs=5001;h.rerun();assert.equal(s.display.state.pairGain,0);assert.equal(s.display.pairRecord.resource,(await modules()).nativeClearSolarMask);
 assert.equal(h.masks.at(-1)[1],(await modules()).nativeClearSolarMask.mask);
 // The delayed 6.5-second decode recovers the new BASE sample at the zero
 // actually committed above, rather than restoring old or full-strength pixels.
 s.now=6501;s.state.utcMs=6501;h.images[1].resolve();await flush();assert.equal(s.display.state.pairGain,0);
 assert.equal(s.display.pairRecord.resource,h.publication.displayed);assert.notEqual(s.display.pairRecord.resource,h.base.resource);
 const skipped=s.status.presentationSkips;h.rerun();assert.equal(s.status.presentationSkips,skipped+1,'identical same-clock candidate takes the actual skip');
 assert.equal(s.status.last.composition.maxCloudAlpha,0,'skip preserves effective alpha separately from the raw base capture');
 assert(s.status.last.composition.baseMaxCloudAlpha>0);assert.equal(s.status.last.composition.meanCloudAlpha,0);
 s.now=8001;s.state.utcMs=8001;h.rerun();assert.equal(s.display.state.pairGain,.5);s.now=9501;s.state.utcMs=9501;h.rerun();assert.equal(s.display.state.pairGain,1);
 assert.equal(h.images.length,2,'recovery reuses the flat decoded resource');h.publication.dispose();s.display.dispose();
}
test('R002F actual refined publisher keeps cloud Sun Moon diagnostics and long-decode recovery paired',publisherCase);
test('R002F rejected and permanently unresolved decodes do not extend the old pair',async()=>{
 for(const reject of [false,true]){
  const h=await heldRefined();const deadline=h.s.display.state.pairDeadline;
  if(reject){h.s.now=4001;h.s.state.utcMs=4001;h.images[1].reject(Error('controlled rejection'));await flush();assert.equal(h.s.display.state.pairDeadline,deadline);}
  h.s.now=5001;h.s.state.utcMs=5001;h.rerun();assert.equal(h.s.display.state.pairGain,0);assert.equal(h.s.display.pairRecord.resource,(await modules()).nativeClearSolarMask);
  assert.equal(deadline,5001);h.publication.dispose();h.s.display.dispose();
 }
});
test('R002F fallible publication and final deadline guard commit only actually written gain',async()=>{
 const h=await heldRefined(),s=h.s;assert.equal(s.display.state.pairGain,.5);const at=s.display.pairRecord.gainAt,writes=h.draws.length;
 s.window.SalahMoonDetail={compose(){throw Error('controlled lunar failure');}};s.now=4251;s.state.utcMs=4251;h.rerun();
 assert.equal(s.display.state.pairGain,.5);assert.equal(s.display.pairRecord.gainAt,at);assert.equal(h.draws.length,writes);
 s.window.SalahMoonDetail={compose(){}};const put=s.ctx.putImageData;s.ctx.putImageData=()=>{throw Error('controlled upload failure');};h.rerun();
 assert.equal(s.display.state.pairGain,.5);assert.equal(s.display.pairRecord.gainAt,at);
 s.ctx.putImageData=put;let once=true;s.window.SalahMoonDetail={compose(){if(once){once=false;s.now=5001;s.state.utcMs=5001;}}};h.rerun();
 assert.equal(s.display.state.pairGain,0,'crossing the original deadline during detail cannot write the prepared nonclear pair');
 assert.equal(s.display.pairRecord.resource,(await modules()).nativeClearSolarMask);assert.equal(s.display.pairRecovery,null);
 h.publication.dispose();s.display.dispose();
});
test('R002F actual post-start Moon and upload failures preserve recovery progress until paired publication',async()=>{
 for(const failure of ['Moon','upload']){
  const h=await heldRefined(),s=h.s;s.now=3601;s.state.utcMs=3601;h.images[1].resolve();await flush();assert.equal(s.display.state.pairGain,.5);
  const put=s.ctx.putImageData;if(failure==='Moon')s.window.SalahMoonDetail={compose(){throw Error('recovery Moon failure');}};
  else s.ctx.putImageData=()=>{throw Error('recovery upload failure');};
  s.now=3701;s.state.utcMs=3701;h.rerun();const pending=s.display.pairRecovery.pending;assert.equal(pending.gain,.5016296296296296);assert.equal(s.display.state.pairGain,.5);
  s.now=7001;s.state.utcMs=7001;h.rerun();assert.equal(s.display.state.pairGain,.5);assert.equal(s.display.pairRecovery.pending,pending);
  s.ctx.putImageData=put;s.window.SalahMoonDetail={compose(){}};s.now=7201;s.state.utcMs=7201;h.rerun();assert.equal(s.display.state.pairGain,pending.gain);
  assert.equal(s.display.pairRecovery.startedAt,7101);s.now=7301;s.state.utcMs=7301;h.rerun();assert(s.display.state.pairGain>pending.gain&&s.display.state.pairGain<.51);
  s.now=10101;s.state.utcMs=10101;h.rerun();assert.equal(s.display.state.pairGain,1);h.publication.dispose();s.display.dispose();
 }
});
test('R002F pending decode callbacks cannot restore a disposed or replaced pair owner',async()=>{
 for(const action of ['dispose','scene','generation','paused']){
  const h=await heldRefined(),s=h.s,writes=h.draws.length;
  if(action==='dispose'){h.publication.dispose();s.disposed=true;s.display.dispose();}
  else if(action==='paused')s.state.paused=true;
  else if(action==='scene')s.state.sceneIdentity='other';else s.state.generation++;
  h.images[1].resolve();await flush();assert.equal(h.draws.length,writes,action+' late decode cannot publish');
  if(action==='dispose'){assert.equal(h.publication.displayed===null,true);assert.equal(h.publication.decoded===null,true,'disposed decode cache stays released');assert.equal(h.publication.pending===null,true);}
  h.publication.dispose();s.display.dispose();
 }
});

async function preview(){
 const M=await modules(),fixtureSource=fs.readFileSync(path.join(ROOT,'tests/real-sky/native-preview-host.test.mjs'),'utf8');
 const source=sourceAt('real-sky/native-preview-host.mjs').replace(/^import .*;\r?\n/gm,'').replace('export function startNativeSkyPreview','function startNativeSkyPreview');
 const cloud=new Uint8ClampedArray(325*530*4);cloud.set([40,100,180,128]);
 const fixture=section(fixtureSource,'function host({','\nfunction initialHead(')
  .replace('cloudRGBA:new Uint8ClampedArray(rgba.length),moonRGBA:new Uint8ClampedArray(rgba.length),native:{}','cloudRGBA:testCloud.slice(),moonRGBA:new Uint8ClampedArray(rgba.length),native:{maxCloudAlpha:testCloud[3]/255,meanCloudAlpha:testCloud[3]/255/(325*530)}')
  .replace('nativeCloudDisplayFrame:x=>x,','nativeCloudDisplayFrame,');
 assert(fixture.includes('testCloud.slice()'));assert(!fixture.includes('nativeCloudDisplayFrame:x=>x'));
 const acceptedSnapshot=(value={})=>({...state(0),utcMs:0,...value}),acceptedJob=value=>M.nativeJob(acceptedSnapshot(value),true);
 const make=vm.runInNewContext(fixture+'\nhost;',{
  ...M,NativeScintillationLayer:undefined,NativeScintillationDriver:undefined,
  source,refinedClear:section(sourceAt('real-sky/native-host.mjs'),' function clear(',' // Identity/age fences'),
  testCloud:cloud,acceptedSnapshot,acceptedJob,assert,vm,structuredClone,Uint8ClampedArray,Float64Array});
 const h=make({foregroundMs:0,skyMs:1,timeScale:1,deferMask:true}),masks=[],detail=[];
 const card=h.s.document.querySelector('.c');card.style.setProperty=(name,value)=>masks.push([name,value]);
 h.s.window.SalahMoonDetail.compose=(frame,encode,clouds)=>detail.push(clouds);
 return Object.assign(h,{cloud,masks,detail});
}
test('R002F actual preview publisher and recovery share the selected cloud Sun Moon gain',async()=>{
 const h=await preview();await h.finishMask();const display=h.s.window.SalahSkyDisplay,base=display.pairRecord,deadline=base.capturedAt+5000;
 assert.equal(display.state.pairGain,1);const original=h.visiblePixels.slice();h.cloud[3]++;h.changeMask();h.present(200,200);assert.equal(h.pendingCount,1);
 h.present(deadline-1500,deadline-1500);assert.equal(display.state.pairGain,.5,JSON.stringify({display:display.state,preview:h.state}));assert.notDeepEqual(h.visiblePixels,original);
 assert.equal(h.detail.at(-1).gain,.5);assert.equal(h.state.composition.cloudGain,.5);assert.equal(h.state.composition.maxCloudAlpha,base.cloudStats.maxCloudAlpha*.5);
 assert.match(h.masks.at(-1)[1],/^linear-gradient\(rgba\(255,255,255,0.5\)/);assert(h.masks.at(-1)[1].endsWith(base.resource.mask));
 h.present(deadline,deadline);assert.equal(display.state.pairGain,0);assert.equal(h.masks.at(-1)[1],(await modules()).nativeClearSolarMask.mask);
 await h.finishMask(deadline+1500);assert.equal(display.state.pairGain,0,'late preview decode starts at actually published clear contribution');
 h.present(deadline+3000,deadline+3000);assert.equal(display.state.pairGain,.5);h.present(deadline+4500,deadline+4500);assert.equal(display.state.pairGain,1);
 h.s.window.SalahSkyPreview.dispose();display.dispose();
});

async function moonCase(){
 const M=await modules(),fixtureSource=fs.readFileSync(path.join(ROOT,'tests/real-sky/moon-projection-cache.test.mjs'),'utf8');
 const helpers=section(fixtureSource,'function surface(','\nassert.equal(sha(original)');
 const {instance,surface,frame}=vm.runInNewContext(helpers+'\n({instance,surface,frame});',{
  assert,vm,Buffer,performance,Float64Array,Uint8Array,Uint8ClampedArray,sha,nativeCloudChannel:M.nativeCloudChannel,validateNativeRGBA:M.validateNativeRGBA,encodeNativeDisplay:M.encodeNativeDisplay});
 const h=instance(sourceAt('moon/src/moon-detail.mjs')),material=surface(),materialBytes=Buffer.from(material.linear.buffer).toString('hex'),f=frame();h.adopt(material);
 // This fixture's readback is uniform, equivalent to a uniform source plane at
 // any device projection. The actual selected-cloud branch uploads that plane,
 // resamples through its transport and joins it in the actual lunar compositor.
 h.s.cloud=[80,100,130,128];const rgba=new Uint8ClampedArray(325*530*4);for(let i=0;i<rgba.length;i+=4)rgba.set(h.s.cloud,i);
 const outputs=[];for(const gain of [1,.5,0,.5,1]){
  const renders=h.api.state.renders,samples=h.s.calls;h.api.compose(f,M.encodeNativeDisplay,{rgba,width:325,height:530,rows:530,gain});
  assert.equal(h.api.state.renders,renders+1,'changed gain invalidates the output even with the same frame and alpha');
  if(outputs.length)assert.equal(h.s.calls,samples,'presentation gain does not recompute the protected material projection');
  outputs.push(Buffer.from(h.s.publishes.at(-1).bytes));
 }
 assert.notDeepEqual(outputs[0],outputs[1],'selected Moon cloud gain changes actual composed pixels');assert.notDeepEqual(outputs[1],outputs[2]);assert.deepEqual(outputs[1],outputs[3]);assert.deepEqual(outputs[0],outputs[4]);
 for(let i=0;i<outputs[0].length;i+=4){assert.equal(outputs[0][i+3],outputs[1][i+3]);assert.equal(outputs[0][i+3],outputs[2][i+3]);}
 assert.equal(Buffer.from(material.linear.buffer).toString('hex'),materialBytes,'lunar material is immutable');assert.deepEqual([...rgba.subarray(0,4)],h.s.cloud);
 const renders=h.api.state.renders;h.api.compose(f,M.encodeNativeDisplay,{rgba,width:325,height:530,rows:530,gain:1});assert.equal(h.api.state.renders,renders,'ordinary same-input skip remains');h.api.dispose();
}
test('R002F actual Moon selected-cloud adapter responds to gain without altering material or projection',moonCase);

async function patchCase(lane){
 const M=await modules(),width=325,height=530,rows=183,N=width*height,gas=new Float64Array(N*3).fill(.001),stars=new Float64Array(N*3),diffuse=new Float64Array(N*3).fill(.0001),linear=new Float64Array(N*3),cloud=new Uint8ClampedArray(width*rows*4),moon=new Uint8ClampedArray(cloud.length),mask=new Float64Array(width*rows).fill(1);
 const source={id:'hyg:pair-A',name:'pair-A',vmag:1,altDeg:30,x:100.5,y:60.5};
 for(let y=50;y<=70;y++)for(let x=90;x<=110;x++){const p=y*width+x,v=.02*Math.exp(-((x-100)**2+(y-60)**2)/2);for(let k=0;k<3;k++)stars[3*p+k]=v;}
 for(let i=0;i<linear.length;i++)linear[i]=gas[i]+stars[i]+diffuse[i];for(let i=0;i<cloud.length;i+=4)cloud.set([20,35,50,128],i);
 const raster={width,height,effectiveExposure:24,linear,skyBackgroundLinear:gas,stellarLinear:stars,diffusePhysicalLinear:diffuse};
 const frame={raster,sources:[source]},shown={frame,maskKey:'pair-patch',mask,rows,cloudRGBA:cloud,moonRGBA:moon,cloudGain:.5};
 let value;
 if(lane==='preview'){
  const background=M.encodeNativeDisplay(gas,24),joined=M.encodeNativeDisplay(linear,24);
  value={raster,atmosphereRGBA:background,rgba:joined,sources:[source]};M.registerNativeStarPreview(value);shown.value=value;
 }
 // Extract and execute the ACTUAL host's driver installation. Its context
 // builds the real sparse operator; the actual layer must become active and
 // upload pixels before the unmodulated restore is compared with this frame.
 const product=sourceAt('real-sky/'+(lane==='refined'?'native-host.mjs':'native-preview-host.mjs'));
 const start=lane==='refined'?' const scintillation=physical&&':' const scintillation=typeof';
 const end=lane==='refined'?' // Presentation sampling is':' // The retained final-rAF observer';
 let install=section(product,start,end);if(lane==='preview')install=replaceOnce(install,'let shownPreview=null,patchCanvas=null;','let shownPreview=provided,patchCanvas=null;');
 const writes=[],pixels=new Uint8ClampedArray(N*4),card={classList:{contains:name=>name==='real-sky-composed'&&lane==='refined'}},canvas={width,height,style:{visibility:'visible'}};
 const context={...M,physical:true,provided:shown,previousPresentation:shown,paintedFrame:frame,frame,calendarGeometry:()=>({key:'pair-patch',mask:()=>mask}),
  status:{},lastCompose:0,repaintFull:false,lastPaint:0,baseBytes:value?.rgba,card,canvas,document:{createElement(){return {width:0,height:0,getContext(){return {putImageData(image){this.image=image;context.patchImage=image;}};}};}},
  ImageData:class{constructor(a,b,c){this.data=typeof a==='number'?new Uint8ClampedArray(a*b*4):a;this.width=typeof a==='number'?a:b;this.height=typeof a==='number'?b:c;}},
  ctx:{drawImage(cv,...args){const image=context.patchImage;if(!image)return;let sx=0,sy=0,w=image.width,h=image.height,dx=args[0],dy=args[1];if(args.length===8)[sx,sy,w,h,dx,dy]=args;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const at=4*((sy+y)*image.width+sx+x);if(image.data[at+3])pixels.set(image.data.subarray(at,at+4),4*((dy+y)*width+dx+x));}writes.push(1);}},
  performance:{now:()=>0}};
 vm.createContext(context);vm.runInContext(install+'\nthis.driver=scintillationDriver;this.layer=scintillation;',context);
 context.layer.geometry=()=>({glass:[],disc:null});context.layer.clock={now:()=>0};const live=at=>({...state(at),overlay:false});
 for(let at=0;at<=600;at+=75){context.driver.tick(live(at),at);if(at%150===0)context.driver.published(live(at),at);}
 assert.equal(context.layer.state.active,true,lane+' layer is actually active '+JSON.stringify({state:context.layer.state,host:context.status}));assert(writes.length>0,lane+' writes actual patch pixels');assert(context.layer.plan.indices.length>0);
 context.driver.published({...live(650),reducedMotion:true},650);assert.equal(context.layer.state.active,false,'closing the gate runs the actual restore');
 const expected=lane==='refined'?M.encodeNativeDisplay(M.nativeForeground(M.nativeCalendarRegion(raster,mask,rows),{cloudRGBA:cloud,moonRGBA:moon,atmosphereLinear:gas.subarray(0,width*rows*3),exposure:24,cloudGain:.5}).linear,24):
  M.nativeCloudDisplayFrame(M.nativeStarPreviewRegion(value,mask,rows),cloud,moon,.5);
 for(const p of context.layer.plan.indices){for(let k=0;k<4;k++)assert.equal(pixels[4*p+k],expected[4*p+k],lane+' active patch and restore keep the committed cloud contribution');}
}
test('R002F active refined scintillation and gate restore retain the actual cloud gain',()=>patchCase('refined'));
test('R002F active preview scintillation and gate restore retain the actual cloud gain',()=>patchCase('preview'));

const MUTANTS={
 'transparent-clear-recovery-reset':{file:'real-sky/native-displayed-state.mjs',before:"contribution.mode==='clear'||contribution.gain<previousGain",after:"isNativeClearSolarMask(pair.resource)||contribution.gain<previousGain",case:'R002F naturally transparent decode bridges preserve recovery and explicit clear intents reset it',discriminator:'naturally transparent held bridge preserves its committed recovery phase'},
 'held-recovery-starvation':{file:'real-sky/native-displayed-state.mjs',before:'if(contribution.gain===1||held&&(contribution.mode===\'clear\'||contribution.gain<previousGain))this.pairRecovery=null;',after:'if(held||contribution.gain===1)this.pairRecovery=null;',case:'R002F finite decoded captures progress across repeated held bridges after forced clear',discriminator:'finite decoded successors make nonzero progress through held bridges'},
 'stale-pending-serial':{file:'real-sky/native-displayed-state.mjs',before:'const rebound=Object.freeze({...pending,serial:this.pairSerial});',after:'const rebound=pending;',case:'R002F held commits reissue a pending recovery step without spending failed time or admitting stale receipts',discriminator:'same-epoch pending step is rebound to the current publication serial'},
 'continued-recovery-after-withdrawal':{file:'real-sky/native-displayed-state.mjs',before:'contribution.mode===\'clear\'||contribution.gain<previousGain',after:'contribution.mode===\'clear\'||false',case:'R002F ordinary held decode bridges preserve recovery while real withdrawal restarts from displayed gain',discriminator:'actual deadline withdrawal ends the superseded recovery phase'},
 'full-held-pair':{file:'real-sky/native-displayed-state.mjs',before:'gain=Math.min(this.pairRecord?.gain??1,1-nativeSkyEase((now-(deadline-displayEaseMs))/displayEaseMs));',after:'gain=this.pairRecord?.gain??1;',case:'R002F pair withdrawal uses intermediate matched contributions and exact original deadline',discriminator:"paired contribution withdraws continuously inside its original deadline"},
 'renewed-deadline':{file:'real-sky/native-displayed-state.mjs',before:'const deadline=Math.min(this.pairRecord.deadline??Infinity,this.pairHeldAt+NATIVE_DISPLAY_PAIR_MS,(this.pairRecord.capturedAt??this.pairHeldAt)+NATIVE_DISPLAY_PAIR_MS);',after:'const deadline=now+NATIVE_DISPLAY_PAIR_MS;',case:'R002F pair withdrawal uses intermediate matched contributions and exact original deadline',discriminator:"held pair retains its original capture deadline"},
 'fresh-full-gain':{file:'real-sky/native-displayed-state.mjs',before:'gain=this.pairRecord.gain;mode=\'recovering\';',after:'gain=1;mode=\'recovering\';',case:'R002F fresh recovery begins at last successful displayed gain and does not restart',discriminator:"fresh resource cannot snap a half-withdrawn pair to full"},
 'unlatched-recovery':{file:'real-sky/native-displayed-state.mjs',before:'if(recovery.pending){',after:'if(false){',case:'R002F recovery latches an unpublished step and resumes without spending failed time',discriminator:"an unpublished recovery step cannot jump to full strength"},
 'hidden-old-intent':{file:'real-sky/native-displayed-state.mjs',before:'this.gasProgress=null;this.gasSerial++;this.gasOperator.clear();\n  this.pairRecovery=null;\n  this.epoch++;this.revision++;this.ready=null;',after:'this.gasProgress=null;this.gasSerial++;this.gasOperator.clear();\n  this.epoch++;this.revision++;this.ready=null;',case:'R002F hidden recovery invalidates pending gain and retains the original withdrawal deadline',discriminator:"fresh resumed capture is not blocked by an old contribution token"},
 'reduced-motion-ease':{file:'real-sky/native-displayed-state.mjs',before:'else if(nativeSkyEaseAllowed(state)){\n   if(held){',after:'else {\n   if(held){',case:'R002F reduced motion and scene lifecycle preserve exact clear/deadline and stale receipt rejection',discriminator:"steady reduced motion retains its existing no-ease policy"},
 'unpaired-mask':{file:'real-sky/native-composition.mjs',before:'const clear=1-gain,colour=',after:'const clear=0,colour=',case:'R002F paired mask is source-over of one immutable decoded resource without alpha rounding',discriminator:"mask gradient complement matches the selected contribution"},
 'refined-full-alpha':{file:'real-sky/native-composition.mjs',before:'ca=baseAlpha*cloudGain;',after:'ca=baseAlpha;',case:'R002F refined foreground applies a separate float contribution without altering base alpha',discriminator:"refined operator consumes the displayed contribution"},
 'preview-full-alpha':{file:'real-sky/native-cloud-transfer.mjs',before:'const a=cloud[i+3]/255*cloudGain,ma=',after:'const a=cloud[i+3]/255,ma=',case:'R002F preview foreground applies the same float contribution before output quantization',discriminator:"half-coverage white cloud over black uses linear-light byte quantization"},
 'Moon-full-alpha':{file:'moon/src/moon-detail.mjs',before:'alpha=cloudRGBA[ci+3]/255*cloudGain;',after:'alpha=cloudRGBA[ci+3]/255;',case:'R002F actual Moon selected-cloud adapter responds to gain without altering material or projection',discriminator:"selected Moon cloud gain changes actual composed pixels"},
 'Moon-skip-gain':{file:'moon/src/moon-detail.mjs',before:'last.key===key&&last.cloudGain===cloudGain&&',after:'last.key===key&&',case:'R002F actual Moon selected-cloud adapter responds to gain without altering material or projection',discriminator:"changed gain invalidates the output even with the same frame and alpha"},
 'refined-patch-full-alpha':{file:'real-sky/native-host.mjs',before:'moonRGBA:shown.moonRGBA,cloudGain:shown.cloudGain}',after:'moonRGBA:shown.moonRGBA}',case:'R002F active refined scintillation and gate restore retain the actual cloud gain',discriminator:"refined active patch and restore keep the committed cloud contribution"},
 'preview-patch-full-alpha':{file:'real-sky/native-preview-host.mjs',before:'pixels:nativeStarPreviewScintillationPixels(shown.value,shown)',after:'pixels:nativeStarPreviewScintillationPixels(shown.value,{...shown,cloudGain:1})',case:'R002F active preview scintillation and gate restore retain the actual cloud gain',discriminator:"preview active patch and restore keep the committed cloud contribution"},
 'skip-base-as-effective':{file:'real-sky/native-host.mjs',before:'maxCloudAlpha:native.maxCloudAlpha*actual.cloudGain,meanCloudAlpha:native.meanCloudAlpha*actual.cloudGain,lastComposeMs:',after:'maxCloudAlpha:native.maxCloudAlpha,meanCloudAlpha:native.meanCloudAlpha,lastComposeMs:',case:'R002F actual refined publisher keeps cloud Sun Moon diagnostics and long-decode recovery paired',discriminator:"skip preserves effective alpha separately from the raw base capture"},
 'omitted-final-pair-guard':{file:'real-sky/native-host.mjs',before:'if(!display.pairAdmissible(pair,published,now,{held}))return composeOverDisplayedPair(published,{force:true});',after:'/* omitted final pair guard */',case:'R002F fallible publication and final deadline guard commit only actually written gain',discriminator:"crossing the original deadline during detail cannot write the prepared nonclear pair"},
 'disposed-decode-resurrection':{file:'real-sky/native-composition.mjs',before:'finish(candidate,revision,commit,onError,context){\n  if(this.disposed||revision!==this.revision)return;',after:'finish(candidate,revision,commit,onError,context){',case:'R002F pending decode callbacks cannot restore a disposed or replaced pair owner',discriminator:"disposed decode cache stays released"}
};
if(process.env.R002F_PAIR_MUTANT)assert(Object.hasOwn(MUTANTS,process.env.R002F_PAIR_MUTANT),'known source mutation');
else for(const [name,mutation] of Object.entries(MUTANTS))test('R002F behavioral mutant is rejected: '+name,()=>{
 const pattern='^'+mutation.case.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$';
 const argv=['--test','--test-reporter=tap','--test-name-pattern',pattern,__filename];
 // This is a separately executed child receipt, not a recursive node:test
 // worker. Inheriting that internal worker marker suppresses every child case.
 const env={...process.env,R002F_PAIR_MUTANT:name};delete env.NODE_TEST_CONTEXT;
 const child=spawnSync(process.execPath,argv,{cwd:ROOT,env,encoding:'utf8',timeout:15000,maxBuffer:4*1024*1024});
 const applied=[...(child.stdout??'').matchAll(/^# R002F_MUTATION_APPLIED (.+)$/gm)].map(match=>JSON.parse(match[1]));
 const failure=/(?:^|\n)\s+error: ([\s\S]*?)\n\s+code: 'ERR_ASSERTION'/.exec(child.stdout??'');
 const receipt={mutation:name,file:mutation.file,case:mutation.case,discriminator:mutation.discriminator,applied,exit:child.status,signal:child.signal,stdoutSha256:sha(child.stdout??''),stderrSha256:sha(child.stderr??'')};
 if(process.env.R002F_PAIR_MUTANT_DIR){fs.mkdirSync(process.env.R002F_PAIR_MUTANT_DIR,{recursive:true});fs.writeFileSync(path.join(process.env.R002F_PAIR_MUTANT_DIR,name+'.log'),(child.stdout??'')+(child.stderr??''));fs.writeFileSync(path.join(process.env.R002F_PAIR_MUTANT_DIR,name+'.json'),JSON.stringify(receipt,null,2)+'\n');}
 assert.equal(child.error,undefined,child.error?.message);assert.equal(child.signal,null);assert.equal(child.status,1,JSON.stringify(receipt));
 assert(applied.length>0,'source mutation actually applied before behavioral execution');
 const original=fs.readFileSync(path.join(ROOT,mutation.file),'utf8'),mutated=replaceOnce(original,mutation.before,mutation.after);
 for(const record of applied){assert.equal(record.mutation,name);assert.equal(record.file,mutation.file);assert.equal(record.matchedOccurrences,1);assert.equal(record.beforeSha256,sha(original));assert.equal(record.afterSha256,sha(mutated));assert.notEqual(record.afterSha256,record.beforeSha256);}
 assert.doesNotMatch((child.stdout??'')+(child.stderr??''),/R002F_MUTATION_ANCHOR|R002F_MUTATION_NO_EFFECT|unique source mutation/,'source-binding or no-effect failure is not a behavioral kill');
 assert(failure&&failure[1].includes(mutation.discriminator),'mutation must reach its named behavioral discriminator');
 assert.match(child.stdout,/# tests 1\b/);assert.match(child.stdout,/# fail 1\b/);assert.match(child.stdout,/# pass 0\b/);
 console.log(JSON.stringify(receipt));
});
