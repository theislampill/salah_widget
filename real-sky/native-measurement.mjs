// Optional synchronous span census for the native campaign, using the page's performance clock.
const nativeMeasurementSchema = 'r0035-native-measurement/v1';
const nativeMeasurementPhases = [
 'compose', 'publishComposition', 'capture', 'prepareSolarMask',
 'previewCompose', 'scintillation', 'toDataURL',
];

function nativeMeasurementCounts(){
 return Object.fromEntries(nativeMeasurementPhases.map(phase=>[phase,0]));
}

export function createNativeMeasurement({now=()=>performance.now(),capacity=32768}={}){
 if(!Number.isSafeInteger(capacity)||capacity<1)throw Error('invalid native measurement capacity');
 let state='idle',windowId=0,startMs=null,endMs=null,started=0,completed=0,lostEvents=0,invalidEvents=0;
 let counts=nativeMeasurementCounts(),events=[],open=[];
 function clock(){
  try{
   const value=now();
   if(Number.isFinite(value)&&value>=0)return value;
  }catch{
   // A broken diagnostic clock cannot interrupt the renderer.
  }
  invalidEvents++;
  return null;
 }
 function read(){
  return {schema:nativeMeasurementSchema,state,windowId,startMs,endMs,started,completed,lostEvents,invalidEvents,
   openSpans:open.length,counts:{...counts},events:events.map(event=>({...event}))};
 }
 function start(){
  if(state==='recording')throw Error('native measurement window already recording');
  windowId++;state='recording';endMs=null;
  started=0;completed=0;lostEvents=0;invalidEvents=0;
  counts=nativeMeasurementCounts();events=[];open=[];
  startMs=clock();
  return windowId;
 }
 function finish(){
  if(state!=='recording')throw Error('no native measurement window to finish');
  endMs=clock();state='finished';
  return read();
 }
 function begin(phase){
  if(state!=='recording')return null;
  if(!Object.hasOwn(counts,phase)){
   invalidEvents++;
   return null;
  }
  const span={id:++started,phase,startMs:clock(),parentId:open.at(-1)?.id??null};
  counts[phase]++;
  open.push(span);
  return span;
 }
 function end(span){
  if(span==null)return;
  if(state!=='recording'||open.at(-1)!==span){
   invalidEvents++;
   return;
  }
  const time=clock();
  open.pop();completed++;
  if(time!==null&&span.startMs!==null&&time<span.startMs)invalidEvents++;
  if(events.length>=capacity)lostEvents++;
  else events.push({...span,endMs:time});
 }
 function invalidate(){invalidEvents++;}
 return Object.freeze({start,read,finish,begin,end,invalidate});
}

function attachNativeMeasurement(){
 const key=Symbol.for('salah.native.measurement');
 if(globalThis[key])return globalThis[key];
 const tap=createNativeMeasurement(),{start,read,finish}=tap;
 globalThis.SalahNativeMeasurement=Object.freeze({start,read,finish});
 globalThis[key]=tap;
 return tap;
}
export const nativeMeasurement=globalThis.__salahNativeMeasurementEnabled===true?attachNativeMeasurement():null;
export function beginNativeMeasurement(phase){
 try{return nativeMeasurement?.begin(phase)??null;}
 catch{nativeMeasurement.invalidate();return null;}
}
export function endNativeMeasurement(span){
 try{nativeMeasurement?.end(span);}
 catch{nativeMeasurement.invalidate();}
}

export function summarizeNativeMeasurement(record,{expectedWindowId}={}){
 function requireRecord(valid,detail){if(!valid)throw Error('invalid native measurement: '+detail);}
 requireRecord(record?.schema===nativeMeasurementSchema&&record.state==='finished','unsealed window');
 requireRecord(Number.isSafeInteger(record.windowId)&&record.windowId>0&&
  (expectedWindowId===undefined||record.windowId===expectedWindowId),'window identity');
 const {startMs,endMs,events,counts}=record;
 requireRecord(Number.isFinite(startMs)&&startMs>=0&&Number.isFinite(endMs)&&endMs>startMs,'window bounds');
 requireRecord(record.lostEvents===0&&record.invalidEvents===0&&record.openSpans===0,'lost, invalid or open spans');
 requireRecord(Array.isArray(events)&&events.length===record.started&&events.length===record.completed,'missing spans');
 requireRecord(counts&&Object.keys(counts).length===nativeMeasurementPhases.length,'phase inventory');
 const ordered=[...events].sort((a,b)=>(a?.id??0)-(b?.id??0)),lastEnd=new Map();
 const phases=Object.fromEntries(nativeMeasurementPhases.map(phase=>[phase,[]]));
 let busyMs=0,previousStart=startMs;
 for(let i=0;i<ordered.length;i++){
  const event=ordered[i];
  requireRecord(event?.id===i+1&&Object.hasOwn(phases,event.phase),'span identity or phase');
  const {parentId,startMs:began,endMs:ended}=event;
  requireRecord(Number.isFinite(began)&&Number.isFinite(ended)&&began>=previousStart&&ended>=began&&ended<=endMs,'span bounds');
  if(parentId!==null){
   requireRecord(Number.isSafeInteger(parentId)&&parentId>=1&&parentId<event.id,'span parent');
   requireRecord(ended<=ordered[parentId-1].endMs,'nested span outlives its parent');
  }
  requireRecord(!lastEnd.has(parentId)||began>=lastEnd.get(parentId),'overlapping synchronous siblings');
  lastEnd.set(parentId,ended);
  previousStart=began;
  if(parentId===null)busyMs+=ended-began;
  phases[event.phase].push(ended-began);
 }
 requireRecord(nativeMeasurementPhases.every(phase=>counts[phase]===phases[phase].length),'phase count mismatch');
 requireRecord(phases.compose.length>0,'no observed refined compose calls');
 for(const phase of nativeMeasurementPhases){
  const durations=phases[phase].sort((a,b)=>a-b),count=durations.length;
  phases[phase]={count,p50Ms:durations[Math.ceil(count*.50)-1]??null,
   p95Ms:durations[Math.ceil(count*.95)-1]??null,maxMs:durations.at(-1)??null};
 }
 const durationMs=endMs-startMs;
 return {durationMs,busyMs,busyFraction:busyMs/durationMs,phases};
}
