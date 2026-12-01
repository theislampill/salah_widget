import {NativeDisplayEngine} from './native-display-engine.mjs';

/** The generator calls this once in the dedicated display worker. Reusing the
 * authored handler in an actual worker_threads realm tests the production RPC,
 * rather than a synchronous substitute or a copied test implementation. */
export function installNativeDisplayWorker(scope){
 let engine=null,sentSample=null;
 scope.onmessage=event=>{
  const m=event.data;
  try{
   if(m?.kind==='boot'){
    if(engine)throw new Error('Native display worker already booted');
    engine=new NativeDisplayEngine(m.pack);scope.postMessage({kind:'ready'});return;
   }
   if(m?.kind!=='prepare'||!engine)throw new Error('Native display worker is not ready');
   if(m.endpoints)engine.setEndpoints(m.endpoints);
   const result=engine.prepare(m.request),r=result.raster,transfer=[],seen=new Set();
   // Cached stars and endpoint diffuse belong to the worker. Transfer a star
   // copy once per actual sample; the client reuses its own immutable copy on
   // later gas steps. The target's diffuse already belongs to the client too.
   const stellarChanged=sentSample!==result.stellarSampleId;
   const raster={...r,stellarLinear:stellarChanged?new Float64Array(r.stellarLinear):null,diffusePhysicalLinear:null};
   for(const value of Object.values(raster))if(ArrayBuffer.isView(value)&&!seen.has(value.buffer)){seen.add(value.buffer);transfer.push(value.buffer);}
   scope.postMessage({kind:'result',id:m.id,result:{...result,raster},stellarChanged,hasDiffuse:r.diffusePhysicalLinear!==null},transfer);
   sentSample=result.stellarSampleId;
  }catch(error){scope.postMessage({kind:'error',id:m?.id,error:String(error?.message??error)});}
 };
 scope.addEventListener?.('unhandledrejection',event=>scope.postMessage({kind:'fatal',error:String(event.reason)}));
}
