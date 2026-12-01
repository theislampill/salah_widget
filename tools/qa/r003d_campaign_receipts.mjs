// Immutable physical evidence for one acquisition attempt.
import {createHash,randomUUID} from 'node:crypto';
import path from 'node:path';
import {lstat,readFile,rename,rm,writeFile} from 'node:fs/promises';

export const seal=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function identity({cell,binding,manifestSha,outDir}){
  return {schema:'r003d-attempt/2',cell,binding,manifestSha,attempt:path.basename(outDir)};
}
// Publish a fully written file without ever replacing a prior event.
export async function publish(file,object){
  const temp=file+'.'+randomUUID()+'.tmp';
  await writeFile(temp,JSON.stringify(object,null,2)+'\n',{flag:'wx'});
  try{
    // A campaign lock and one sequential writer per attempt own every final
    // pathname; no hard-link support is needed on the operator's volume.
    const exists=await lstat(file).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
    if(exists)throw Error('immutable evidence already exists');
    await rename(temp,file);
  }finally{await rm(temp,{force:true});}
}
export function envelope(input,data){
  const id=identity(input),payload={...data,identity:id};
  return {id:id.cell.id,rows:id.cell.rows,binding:id.binding,attempt:id.attempt,payload,seal:seal(payload)};
}
export function checkEnvelope(record,id){
  if(!record||record.id!==id.cell.id||record.binding!==id.binding||record.attempt!==id.attempt||
    seal(record.rows)!==seal(id.cell.rows)||seal(record.payload?.identity)!==seal(id)||record.seal!==seal(record.payload))
    throw Error('stale, wrong-cell or truncated receipt');
}
export async function retainObservation(input,reason,observed){
  const record=envelope(input,{status:'OBSERVED FAILURE',reason,observed});
  await publish(path.join(input.outDir,'failure-'+randomUUID()+'.json'),record);
}
export async function workerReceipt(input,payload){
  const record=envelope(input,payload);
  await publish(path.join(input.outDir,'worker.json'),record);
  return record;
}
export async function readJson(file){return JSON.parse(await readFile(file,'utf8'));}


export function requireMeasurements(cell,p){
  const finite=Number.isFinite;
  const insist=(ok,label)=>{if(!ok)throw Error('missing or inconsistent '+label);};
  const rect=r=>r&&[r.x,r.y,r.width,r.height].every(finite)&&r.width>0&&r.height>0;
  const g=p.environment.geometry;
  insist([g.card,g.canvas,g.rows,...Object.values(p.environment.clips)].every(rect) &&
    (g.renderer===null||typeof g.renderer==='string')&&typeof g.computedFilter==='string','geometry evidence');
  const m=p.measurements;
  if(['scene','glass','control','diagnose'].includes(cell.kind)){
    const finiteMetric=z=>z&&finite(z.contour?.lowPassErrorRms)&&finite(z.structure?.peakRatio);
    const diff=z=>z&&Number.isInteger(z.width)&&Number.isInteger(z.height)&&z.width>0&&z.height>0&&[z.meanAbs,z.rms,z.maximum].every(finite);
    for(const frame of Object.values(m.frames)){
      insist(diff(frame.repeat),'E0 rerun measurement');
      for(const [v,sample] of Object.entries(frame.variants)){
        insist(finiteMetric(sample.backing)&&[sample.backing.maxAbsDelta,sample.backing.meanDeltaFromE0,sample.backing.meanErrorFromFractional].every(finite),'backing measurement');
        insist(diff(sample.glass)&&sample.glassStatus===(sample.glass.meanAbs<=.03?'INCONCLUSIVE':'MEASURED'),'glass classification');
        for(const state of ['on','off'])for(const region of ['source','rows']){
          const d=sample.delta?.[state+'-'+region];
          insist(diff(d)&&finiteMetric(d.presented)&&d.presented.width===d.width&&d.presented.height===d.height,'compositor measurement');
        }
        if(['E1','E2'].includes(v))insist(sample.phase?.windows?.length===3&&sample.phase.windows.every(w=>
          w.trials?.length===25&&w.trials.every(t=>finite(t.offset)&&(t.correlation===null||finite(t.correlation)))),'local phase measurement');
      }
    }
  }
  if(cell.kind==='cloud-sequence'){
    const cloud=m.cloud;
    insist(cloud?.source==='prepaint backing RGBA'&&cloud.frames.length===60,'cloud sequence scope');
    for(const [index,{frameInfo:f,samples}] of cloud.frames.entries()){
      insist(f.frameIndex===index&&f.width===325&&f.height===530&&/^[0-9a-f]{64}$/.test(f.cloudSha256)&&
        Number.isFinite(Date.parse(f.utc))&&(!index||Date.parse(f.utc)-Date.parse(cloud.frames[index-1].frameInfo.utc)===1000),'cloud frame identity');
      for(const v of ['E0','E1','E2']){
        const sample=samples[v];
        insist(sample.index===index&&finite(sample.scheduled)&&finite(sample.next)&&sample.next>sample.scheduled&&
          (!index||(sample.scheduled>=cloud.frames[index-1].samples[v].next && sample.transition?.frameIndex===index &&
           sample.transition.drivenFraction===sample.transition.drivenPixels/(325*530))),'cloud sequence sample');
      }
    }
  }
  if(cell.kind==='sequence'){
    insist(m.sequenceSource==='prepaint backing RGBA','temporal measurement identity');
    const pixels=325*530;
    for(const [v,frames] of Object.entries(m.sequence)){
      insist(frames[0]?.transition===null,'initial sequence state');
      for(const f of frames.slice(1)){
        const t=f.transition;
        insist(t?.frameIndex===f.index&&[t.drivenPixels,t.e0ChangedPixels,t.variantChangedPixels].every(n=>Number.isInteger(n)&&n>=0&&n<=pixels)&&
          t.drivenFraction===t.drivenPixels/pixels&&t.e0Repeat===(t.e0ChangedPixels===0)&&t.variantRepeat===(t.variantChangedPixels===0),'transition pixel counts');
      }
      if(['E1','E2'].includes(v))insist(m.candidateToggleStatus?.[v]===(frames.slice(1).some(f=>f.transition.drivenFraction>.005)?
        'BACKING RGBA ABOVE NUMERIC BOUND':'BACKING RGBA WITHIN NUMERIC BOUND; COMPOSITOR AND PANEL PENDING'),'temporal classification');
    }
  }
}
