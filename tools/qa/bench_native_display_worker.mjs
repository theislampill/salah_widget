/** Node-only numerical/RPC timing. Not a browser frame-rate certification.
 * Run: node tools/qa/bench_native_display_worker.mjs [samples-per-phase]
 * Both phases use the actual registered catalogue in a real worker thread.
 */
import fs from 'node:fs';
import os from 'node:os';
import {Worker} from 'node:worker_threads';
import {performance} from 'node:perf_hooks';
import {NativeDisplayClient} from '../../real-sky/native-display-client.mjs';
import {NativeSkyEngine} from '../../real-sky/native-engine.mjs';
import {nativeJob} from '../../real-sky/native-contract.mjs';

const samples=process.argv[2]===undefined?24:Number(process.argv[2]);
if(!Number.isSafeInteger(samples)||samples<4||samples>120)throw new RangeError('samples-per-phase must be 4..120');
const read=p=>fs.readFileSync(new URL('../../vendor/real-sky/'+p,import.meta.url),'utf8');
const pack={catalogueText:read('data/bright-stars.json'),manifestText:read('data/registered-starlight/runtime-manifest.json'),assetTexts:{128:read('data/registered-starlight/V-nside128.json')}};
const physical=new NativeSkyEngine(pack),rows=[];
const stats=values=>{const v=[...values].sort((a,b)=>a-b),at=p=>v.length?v[Math.min(v.length-1,Math.ceil(p*v.length)-1)]:null;return {count:v.length,medianMs:at(.5),p95Ms:at(.95),maxMs:v.at(-1)??null,totalMs:v.reduce((a,b)=>a+b,0)};};
for(const [scene,utc] of [['day','2026-10-07T16:00:00Z'],['twilight','2026-10-07T23:25:00Z'],['night','2026-10-08T02:00:00Z']]){
 const snapshot={utcMs:Date.parse(utc),lat:28.5383,lon:-81.3792,heightM:0,generation:1,sceneIdentity:'display-cost-'+scene,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{vis:20000,temp:24,src:'current'},units:'c',lp:0,reducedMotion:false,timeScale:1};
 const fromJob=nativeJob(snapshot,true),toJob=nativeJob({...snapshot,weather:{vis:5000,temp:20,src:'current'}},true);
 const from=await physical.render(fromJob),to=await physical.render(toJob),postCosts=[],receiveCosts=[],endpointsSent=[];
 const client=new NativeDisplayClient(pack,{workerFactory:()=>{
  const code=`const {parentPort,workerData}=require('node:worker_threads');(async()=>{const {installNativeDisplayWorker}=await import(workerData.url);const scope={postMessage:(m,t)=>parentPort.postMessage(m,t),addEventListener(){}};installNativeDisplayWorker(scope);parentPort.on('message',data=>scope.onmessage({data}));})();`;
  const thread=new Worker(code,{eval:true,workerData:{url:new URL('../../real-sky/native-display-worker.mjs',import.meta.url).href}});
  const adapter={postMessage:(m,t)=>{const start=performance.now();thread.postMessage(m,t);if(m.kind==='prepare'){postCosts.push(performance.now()-start);endpointsSent.push(!!m.endpoints);}},terminate:()=>thread.terminate()};
  thread.on('message',data=>{const start=performance.now();adapter.onmessage?.({data});if(data.kind==='result')receiveCosts.push(performance.now()-start);});
  thread.on('error',error=>adapter.onerror?.({message:error.message,preventDefault(){}}));thread.on('messageerror',error=>adapter.onmessageerror?.(error));return adapter;
 }});
 const flat=(frame,request)=>({utcMs:request.observer.utcMs,exposure:frame.raster.effectiveExposure,gasLinear:frame.raster.skyBackgroundLinear??frame.raster.backgroundLinear,diffuseLinear:frame.raster.diffusePhysicalLinear});
 client.setEndpoints({epoch:1,revision:1,from:flat(from,fromJob),to:flat(to,toJob)});
 let floor=-Infinity,heartbeat=performance.now(),largestHeartbeatGapMs=0,heartbeatCount=0;
 const timer=setInterval(()=>{const now=performance.now();largestHeartbeatGapMs=Math.max(largestHeartbeatGapMs,now-heartbeat);heartbeat=now;heartbeatCount++;},2);
 try{
  for(const phase of ['hold','ease']){
   const requestCosts=[],roundTrips=[],sampleCosts=[],cachedCosts=[],outputBytes=[],began=performance.now();
   for(let i=0;i<samples;i++){
    const offset=(phase==='hold'?0:samples*50)+i*50,weight=phase==='hold'?0:(i+1)/samples;
    const opticalWeight=phase==='hold'?0:Math.min(1,(Math.floor(i*50/250)*250+250)/(samples*50));
    const visualAtmosphere={...toJob.options.atmosphere,aerosolTau550:fromJob.options.atmosphere.aerosolTau550+(toJob.options.atmosphere.aerosolTau550-fromJob.options.atmosphere.aerosolTau550)*opticalWeight};
    const request={epoch:1,revision:1,job:{...toJob,observer:{...toJob.observer,utcMs:snapshot.utcMs+offset}},weight,isChanging:phase==='ease',visualAtmosphere,stellarAfterUtcMs:floor};
    const start=performance.now(),pending=client.request(request);requestCosts.push(performance.now()-start);const answer=await pending;roundTrips.push(performance.now()-start);
    if(answer.status!=='ready')throw new Error('Display preparation '+answer.status);
    const r=answer.result;floor=r.stellarUtcMs;
    (r.timings.sampled?sampleCosts:cachedCosts).push(r.timings.totalMs);
    const seen=new Set();let bytes=0;for(const value of Object.values(r.raster))if(ArrayBuffer.isView(value)&&!seen.has(value.buffer)){seen.add(value.buffer);bytes+=value.byteLength;}outputBytes.push(bytes);
   }
   rows.push({scene,phase,frames:samples,acceptedStepMs:50,mainRequest:stats(requestCosts),workerSampleAndCompose:stats(sampleCosts),workerCachedCompose:stats(cachedCosts),roundTrip:stats(roundTrips),elapsedMs:performance.now()-began,maxReachableOutputArrayBytes:Math.max(...outputBytes)});
  }
 }finally{clearInterval(timer);client.dispose();}
 rows.push({scene,transport:{postMessage:stats(postCosts),resultHandler:stats(receiveCosts),endpointPackets:endpointsSent.filter(Boolean).length,totalPackets:endpointsSent.length,heartbeatCount,largestHeartbeatGapMs}});
}
physical.dispose();
process.stdout.write(JSON.stringify({scope:'Node numerical and worker RPC costs; accepted UTC advances by controlled 50 ms steps, not browser paints. No DOM, compositor, foreground capture or device FPS claim.',node:process.version,cpu:os.cpus()[0]?.model,samplesPerPhase:samples,rows},null,2)+'\n');
