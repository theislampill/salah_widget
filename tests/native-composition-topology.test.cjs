// These controls execute the actual generated programs in an explicit Node VM
// fixture. They prove provider installation/topology, not browser or host pixels.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const sha=data=>crypto.createHash('sha256').update(data).digest('hex');
const marker='<script id="native-first-paint-code" data-sha256="';

function firstPaint(relative){
 const fd=fs.openSync(path.join(root,relative),'r'),chunk=Buffer.alloc(65536);
 let retained=Buffer.alloc(0),started=false;
 try{
  for(;;){
   const count=fs.readSync(fd,chunk,0,chunk.length,null);
   assert.ok(count>0,'complete first-paint script is present in '+relative);
   retained=Buffer.concat([retained,chunk.subarray(0,count)]);
   if(!started){
    const at=retained.indexOf(marker);
    if(at<0){retained=retained.subarray(Math.max(0,retained.length-marker.length));continue;}
    retained=retained.subarray(at);started=true;
   }
   assert.ok(retained.length<4*1024*1024,'bounded actual first-paint program');
   const end=retained.indexOf('</script>');
   if(end<0)continue;
   const html=retained.subarray(0,end).toString('utf8');
   const match=/^<script id="native-first-paint-code" data-sha256="([a-f0-9]{64})">([\s\S]*)$/.exec(html);
   assert.ok(match,'exact first-paint tag');assert.equal(sha(match[2]),match[1]);
   return {source:match[2],sha256:match[1]};
  }
 }finally{fs.closeSync(fd);}
}

function fixture(){
 const frames=new Map(),listeners=new Map();let nextFrame=0;
 const document={currentScript:{src:'https://fixture.invalid/real-sky/native-sky.js'}};
 const window={document,SalahMoonInitial:Object.freeze({fixture:true}),
  addEventListener(type,callback){listeners.set(type,callback);},
  removeEventListener(type,callback){if(listeners.get(type)===callback)listeners.delete(type);}};
 document.defaultView=window;
 const context=vm.createContext({window,document,TextDecoder,URL,AbortController,
  requestAnimationFrame(callback){const id=++nextFrame;frames.set(id,callback);return id;},
  cancelAnimationFrame(id){frames.delete(id);},
  setTimeout(){throw new Error('fixture must not start an asset request/deadline');},
  clearTimeout(){},console});
 // Browser encoders return that document's typed-array realm. A Node encoder
 // injected directly would return a foreign Uint8Array and fail the real hash
 // admission's instanceof check before these topology controls can run.
 const ContextUint8Array=vm.runInContext('Uint8Array',context);
 context.TextEncoder=class {encode(value){return new ContextUint8Array(new TextEncoder().encode(value));}};
 return {window,document,context,frames,listeners};
}

test('the complete generated entries install the parent only in the first-paint program',()=>{
 const ordinary=firstPaint('index.html'),offline=firstPaint('offline.html');
 assert.equal(offline.sha256,ordinary.sha256);assert.equal(offline.source,ordinary.source);
 for(const name of ['native-composition-selection.mjs','native-composition-bridge.mjs','native-composition-bootstrap.mjs']){
  const marker='// real-sky/'+name+'\n';
  assert.equal(ordinary.source.split(marker).length-1,1,name+' occurs once in actual first-paint program');
  for(const file of ['real-sky/native-sky.js','real-sky/native-worker.js'])
   assert.equal(fs.readFileSync(path.join(root,file),'utf8').includes(marker),false,file+' has no duplicate '+name);
 }
 assert.equal(ordinary.source.includes('installNativeCompositionBootstrap(window,document);'),true);
});

test('the actual first-paint and refined IIFEs retain one frozen document provider and counter',()=>{
 const {window,document,context,frames,listeners}=fixture();
 vm.runInContext(firstPaint('index.html').source,context,{filename:'actual-index-first-paint.js',timeout:5000});
 const api=window.SalahNativeComposition;assert.ok(api,'actual generated bootstrap installs provider');
 assert.equal(api.current(),true);assert.equal(api.document,document);assert.equal(Object.isFrozen(api),true);
 const descriptor=Object.getOwnPropertyDescriptor(window,'SalahNativeComposition');
 assert.equal(descriptor.writable,false);assert.equal(descriptor.configurable,false);assert.equal(descriptor.enumerable,false);
 assert.equal(api.allocateSolarSurfaceOwner('preview'),'selected-preview-1');
 vm.runInContext(fs.readFileSync(path.join(root,'real-sky/native-sky.js'),'utf8'),context,{filename:'actual-native-sky.js',timeout:5000});
 assert.equal(window.SalahNativeComposition,api);assert.equal(api.current(),true);
 assert.equal(api.allocateSolarSurfaceOwner('refined'),'selected-refined-2');
 assert.equal(window.SalahRealSkyAssets.state.status,'idle');
 assert.equal(frames.size,1);assert.equal(listeners.size,2);
 window.SalahRealSkyAssets.dispose();
 assert.equal(frames.size,0);assert.equal(listeners.size,0);
 assert.equal(window.SalahNativeComposition,api);assert.equal(api.current(),true);
});

test('re-evaluating the actual bootstrap cannot replace or rewind the lifetime provider',()=>{
 const {window,context}=fixture(),source=firstPaint('index.html').source;
 vm.runInContext(source,context,{filename:'actual-first-paint-initial.js',timeout:5000});
 const api=window.SalahNativeComposition;assert.ok(api);
 assert.equal(api.allocateSolarSurfaceOwner('preview'),'selected-preview-1');
 vm.runInContext(source,context,{filename:'actual-first-paint-repeat.js',timeout:5000});
 assert.equal(window.SalahNativeComposition,api);assert.equal(api.current(),true);
 assert.equal(api.allocateSolarSurfaceOwner('refined'),'selected-refined-2');
});
