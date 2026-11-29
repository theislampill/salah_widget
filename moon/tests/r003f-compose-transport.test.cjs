'use strict';
// R003F: the actual Moon-owned presenter handle must transport an optional
// caller-owned value without claiming to validate or consume its fields.
// SALAH_MOON_SOURCE_DIR selects original/corrected authored source. The optional
// SALAH_MOON_HOST_FIXTURE locates the unchanged host rig during isolated review.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto');
const src=process.env.SALAH_MOON_SOURCE_DIR||path.join(__dirname,'../src');
const native=fs.readFileSync(path.join(src,'moon-native.mjs'),'utf8');
const start=native.indexOf(' const detail=(inner=>'),end=native.indexOf('\n let registered=null;',start);
assert(start>=0&&end>start,'actual presenter handle extraction boundary');
const handleSource=native.slice(start,end);

// An inner consumer is unavoidable at this boundary: current moon-detail has
// no third-argument schema. Observe what the real wrapper delivers to it.
function handle({present,compose}={}){
 const events=[],calls=[];let disposals=0,adoptions=0,presents=0;
 const result=Symbol('inner result'),inner={
  available:true,state:{visible:true,skyOwner:'refined-sky'},
  adopt(value){adoptions++;this.adopted=value;events.push('adopt');return value;},
  clear(){events.push('clear');},dispose(){disposals++;events.push('dispose');},
  compose(...args){events.push('inner-compose');calls.push({args,receiver:this,adopted:this.adopted});return compose?compose(...args):result;}
 };
 const api=vm.runInNewContext(handleSource+'\ndetail;',{
  startMoonDetail:()=>inner,
  presentForCompose(){presents++;events.push('present');if(present)present(inner);}
 });
 return {api,inner,events,calls,result,get disposals(){return disposals},get adoptions(){return adoptions},get presents(){return presents}};
}

test('R3F-CT-01 two-argument calls preserve argument count, references, receiver and return value',()=>{
 const h=handle(),frame=Object.freeze({}),encode=()=>{};
 assert.equal(h.api.compose(frame,encode),h.result);
 assert.deepEqual(h.events,['present','inner-compose']);assert.equal(h.calls.length,1);
 assert.equal(h.calls[0].args.length,2);assert.equal(h.calls[0].args[0],frame);assert.equal(h.calls[0].args[1],encode);assert.equal(h.calls[0].receiver,h.inner);
});

test('R3F-CT-02 opaque object identity reaches the inner consumer without inspection, cloning or freezing',()=>{
 let inspected=0;
 const target=Object.create(null),receipt=new Proxy(target,{
  get(){inspected++;throw Error('receipt read');},ownKeys(){inspected++;throw Error('receipt enumerated');},
  getOwnPropertyDescriptor(){inspected++;throw Error('receipt reflected');},preventExtensions(){inspected++;throw Error('receipt frozen');}
 });
 const h=handle(),frame={},encode=()=>{};
 assert.equal(h.api.compose(frame,encode,receipt),h.result);
 assert.equal(h.calls[0].args.length,3,'optional argument was dropped');
 assert.equal(h.calls[0].args[2],receipt);assert.equal(h.calls[0].args[0],frame);assert.equal(h.calls[0].args[1],encode);
 assert.equal(inspected,0);target.callerOwned=1;assert.equal(target.callerOwned,1);
});

test('R3F-CT-03 a Symbol is forwarded by identity without imposing an object schema',()=>{
 const h=handle(),receipt=Symbol('opaque caller receipt');
 h.api.compose({},()=>{},receipt);assert.equal(h.calls[0].args.length,3);assert.equal(h.calls[0].args[2],receipt);
});

test('R3F-CT-04 omitted third argument stays omitted; explicit undefined and null stay present',()=>{
 const h=handle(),frame={},encode=()=>{};
 h.api.compose(frame,encode);h.api.compose(frame,encode,undefined);h.api.compose(frame,encode,null);
 assert.deepEqual(h.calls.map(c=>c.args.length),[2,3,3]);assert.equal(h.calls[1].args[2],undefined);assert.equal(h.calls[2].args[2],null);
});

test('R3F-CT-05 existing presentation and adoption complete before the inner compose',()=>{
 const surface=Object.freeze({}),h=handle({present:inner=>inner.adopt(surface)});
 h.api.compose({},()=>{});
 assert.deepEqual(h.events,['present','adopt','inner-compose']);assert.equal(h.calls[0].adopted,surface);
});

for(const withReceipt of [false,true])test(`R3F-CT-06 throwing inner consumer preserves exact thrown value (${withReceipt?'third argument':'two arguments'})`,()=>{
 const thrown=Object.freeze({}),receipt=Symbol('receipt'),h=handle({compose(){throw thrown;}}),args=[{},()=>{}];
 if(withReceipt)args.push(receipt);
 assert.throws(()=>h.api.compose(...args),e=>e===thrown);
 assert.deepEqual(h.events,['present','inner-compose']);assert.equal(h.calls.length,1);assert.equal(h.calls[0].args.length,args.length);
 if(withReceipt)assert.equal(h.calls[0].args[2],receipt);
});

test('R3F-CT-07 a throwing presenter still prevents inner composition and propagates unchanged',()=>{
 const thrown=Symbol('presenter failure'),h=handle({present(){throw thrown;}});
 assert.throws(()=>h.api.compose({},()=>{},Symbol('receipt')),e=>e===thrown);
 assert.deepEqual(h.events,['present']);assert.equal(h.calls.length,0);
});

test('R3F-CT-08 retirement still skips presentation, refuses adoption, disposes once and delegates inner compose',()=>{
 const h=handle(),frame={},encode=()=>{};
 h.api.dispose();h.api.dispose();assert.equal(h.disposals,1);assert.equal(h.api.adopt({}),false);assert.equal(h.adoptions,0);assert.equal(h.api.available,false);
 h.events.length=0;
 assert.equal(h.api.compose(frame,encode),h.result);
 assert.equal(h.presents,0);assert.deepEqual(h.events,['inner-compose']);assert.equal(h.calls[0].args.length,2);
 // Existing retirement delegates to the disposed inner owner. Transporting an
 // opaque value does not authorize that owner to present or publish anything.
 const receipt=Symbol('retired-call receipt');h.api.compose(frame,encode,receipt);
 assert.equal(h.presents,0);assert.equal(h.calls[1].args.length,3);assert.equal(h.calls[1].args[2],receipt);
});

// Reuse the actual host rig unchanged, following the repository's R0036/R0041
// tests. The rig executes the full actual moon-native and moon-precision source;
// worker, DOM, clocks and the inner detail renderer remain its reviewed doubles.
const fixturePath=process.env.SALAH_MOON_HOST_FIXTURE||path.join(__dirname,'host.test.cjs');
const hostText=fs.readFileSync(fixturePath,'utf8'),rigStart=hostText.indexOf('function rig('),rigEnd=hostText.indexOf('\n}\n',rigStart)+3;
assert(rigStart>=0&&rigEnd>rigStart,'actual host rig extraction boundary');
const rig=new Function('require','__dirname','process','fs','vm','path','crypto','src',hostText.slice(rigStart,rigEnd)+'\nreturn rig;')(require,path.dirname(fixturePath),process,fs,vm,path,crypto,src);

for(const withReceipt of [false,true])test(`R3F-CT-09 actual runtime resume adopts the successor before composition (${withReceipt?'third argument':'two arguments'})`,()=>{
 const r=rig({initial:true,diameter:109}),rt=r.w.SalahMoonRuntime,events=[],calls=[];
 r.w.SalahRealSky.compose=()=>events.push('sky-compose');
 Object.assign(r.state,{timeScale:1,up:1,fraction:.6,waxing:true});r.workers.at(-1).emit({kind:'ready'});rt.request();r.workers.at(-1).emit(r.response('result'));
 assert.equal(rt.observe().state.visibleSource,'refined-terrain');
 r.state.paused=true;r.doc.hidden=true;r.events.get('visibilitychange')();assert.equal(rt.observe().current,false);
 r.doc.hidden=false;r.events.get('visibilitychange')();r.state.paused=false;assert.equal(rt.observe().current,false);
 const adopt=r.detail.adopt.bind(r.detail);
 r.detail.adopt=surface=>{events.push('adopt');return adopt(surface);};
 r.detail.compose=function(...args){const observed=rt.observe();events.push('inner-compose:'+observed.state.visibleSource);calls.push({args,current:observed.current});return 47;};
 events.length=0;const receipt=Symbol('resume receipt'),frame={preview:true},encode=()=>{},args=[frame,encode];if(withReceipt)args.push(receipt);
 assert.equal(r.w.SalahMoonDetail.compose(...args),47);
 assert.deepEqual(events,['adopt','inner-compose:initial-v5'],'actual presenter ordering or re-entry changed');assert.equal(calls.length,1);assert.equal(calls[0].current,true);
 assert.equal(calls[0].args.length,args.length);assert.equal(calls[0].args[0],frame);assert.equal(calls[0].args[1],encode);if(withReceipt)assert.equal(calls[0].args[2],receipt);
});

test('R3F-CT-10 actual runtime repeated observe leaves a queued preview unadopted; production read still adopts once',()=>{
 const r=rig();r.workers[0].emit({kind:'ready'});
 const preview=r.response('preview'),capture=r.w.SalahMoonHost.capture;let reads=0;
 r.w.SalahMoonHost.capture=()=>{const value=capture();return ++reads===2?{...value,paused:true}:value;};
 r.workers[0].emit(preview);r.w.SalahMoonHost.capture=capture;
 let adoptions=0;const adopt=r.detail.adopt.bind(r.detail);r.detail.adopt=surface=>{adoptions++;return adopt(surface);};
 const rt=r.w.SalahMoonRuntime;assert.equal(r.published,0);
 for(let n=0;n<50;n++){
  const observed=rt.observe();assert.equal(observed.accepted,false);assert.equal(observed.waitingPreview,true);assert.equal(observed.current,false);assert.equal(observed.wouldPresent,true);assert.equal(observed.detailAvailable,false);assert.equal(observed.surface,null);
 }
 assert.equal(adoptions,0);assert.equal(r.published,0);assert.equal(r.detail.available,false);
 assert.ok(rt.surface());assert.equal(adoptions,1);assert.equal(r.published,1);
 for(let n=0;n<50;n++)assert.equal(rt.observe().current,true);
 assert.equal(adoptions,1);assert.equal(r.published,1);
});

// O17: the captured handle is also the cleanup route after retirement. These
// controls observe the real forwarding methods; the inner double records the
// exact call boundary and never invents ownership or cleanup semantics.
for (const retired of [false, true]) for (const method of ['observeComposition', 'withdrawComposition', 'retireComposition'])
 test('O17 '+method+' forwards exact calls without presentation on a '+(retired?'retired':'live')+' handle', () => {
 const trap = () => { throw new Error('cleanup wrapper acted'); };
 const h = handle({present: trap}), first = new Proxy({}, {get: trap, ownKeys: trap}), second = Symbol('selection'), control = Object.freeze({});
 if (retired) h.api.dispose();
 h.inner.captureComposition = trap;
 Object.defineProperty(h.inner, 'state', {get: trap});
 const seen = [], value = Object.freeze({result: method});
 h.inner[method] = function(...args) { seen.push({receiver: this, args}); return value; };
 const ordinary = method === 'observeComposition' ? [first] : method === 'withdrawComposition' ? [first, control] : [first, second, control];
 for (const args of [[], ordinary, [...ordinary, undefined]]) {
  assert.equal(h.api[method](...args), value);
  const call = seen.at(-1); assert.equal(call.receiver, h.inner); assert.equal(call.args.length, args.length);
  args.forEach((arg, i) => assert.equal(call.args[i], arg));
 }
 assert.equal(h.presents, 0); assert.equal(h.adoptions, 0);
 const thrown = Symbol(method); h.inner[method] = function(...args) {
  assert.equal(this, h.inner); assert.equal(args.length, ordinary.length); throw thrown;
 };
 assert.throws(() => h.api[method](...ordinary), e => e === thrown);
 assert.equal(h.presents, 0);
});
