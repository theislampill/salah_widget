/** Optical observations and literal verdicts; no human or owner acceptance. */
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,isAbsolute,sep} from 'node:path';
import {inspectPair,measureContrast,assessWithdrawal,decodePng,encodePng,sha256} from './r003c_optical_protocol.mjs';
async function json(path){return JSON.parse(await readFile(path,'utf8'));}
function safeArtifact(base,path){if(typeof path!=='string'||isAbsolute(path))throw Error('Artifact path must be relative');const p=resolve(base,path);if(!p.startsWith(resolve(base)+sep))throw Error('Artifact escapes cell directory');return p;}
export async function adjudicate(raw,cell,dir){
  const result={...raw,complete:false,protocolQualified:false};
  if(raw.status!=='PASS')return {...result,status:raw.status==='NOT_RUN'?'NOT RUN':raw.status};
  const o=raw.observations??{},samples=o.samples??[];
  if(o.acquisitionOnly!==true)throw Error('Adapter lacks explicit acquisition semantics');
  if(!raw.cleanup?.complete||!raw.network||['unexpected','proxyArrivals','failures'].some(k=>!Array.isArray(raw.network[k])||raw.network[k].length))return {...result,status:'INCONCLUSIVE',reason:'isolation or cleanup evidence missing/failed'};
  if(cell.kind==='fixture-control'){const c=o.controlVerdict;if(!c?.realised||!c.observedRejection||c.usablePair!==false)return {...result,status:'FAIL',reason:'fixture rejection control failed'};return {...result,complete:true,protocolQualified:true,measurement:{fixtureControl:c}};}
  if(cell.kind==='withdrawal'){
    const observations=[];for(const t of o.traces??[]){const trace=t.trace??(Array.isArray(t.frames)?t:await json(safeArtifact(dir,t.path)));observations.push({variant:t.variant,...assessWithdrawal(trace,{action:cell.action,control:t.variant==='resetRevert'})});}
    if(!observations.length)return {...result,status:'NOT RUN',reason:'withdrawal trace missing'};
    if(cell.action==='no-timetable'&&!observations.some(t=>t.variant==='resetRevert'))return {...result,status:'NOT RUN',reason:'required reset-revert trace missing'};
    const required=['A1',...(cell.action==='no-timetable'?['resetRevert']:[])];
    if(required.some(v=>observations.filter(t=>t.variant===v).length!==1))return {...result,status:'NOT RUN',reason:'withdrawal population incomplete or duplicated',measurement:{withdrawal:observations}};
    const controlBad=observations.find(t=>t.variant==='resetRevert'&&t.status!=='PASS'),invalid=observations.find(t=>!['PASS','FAIL'].includes(t.status));
    const protocolQualified=!controlBad&&!invalid,bad=observations.find(t=>t.status!=='PASS');return {...result,complete:protocolQualified,protocolQualified,status:bad?.status??'PASS',reason:bad?.reason??'literal trace and control observed',measurement:{withdrawal:observations}};
  }
  if(cell.kind==='motion'){
    const traces=o.traces??[];if(!traces.length)return {...result,status:'NOT RUN',reason:'motion frames missing'};
    const incomplete=!['B','A1'].every(v=>traces.filter(t=>t.variant===v).length===1)||traces.some(t=>!t.complete||!Array.isArray(t.frames)||t.frames.length<2||!t.path||t.clock!=='real');return {...result,complete:!incomplete,protocolQualified:!incomplete,status:incomplete?'NOT RUN':'PASS',reason:incomplete?'motion capture incomplete':'motion acquired — visible motion and combined-scene judgment pending',measurement:{motion:traces.map(t=>({variant:t.variant,path:t.path,frames:t.frames.length,summary:t.summary})),verdict:'NOT OBSERVED — viewer required'}};
  }
  const byVariant=v=>samples.filter(s=>s.variant===v),bs=byVariant('B'),a=byVariant('A1')[0];
  if(bs.length!==2||byVariant('A1').length!==1)throw Error('Missing A1/B/B paired samples');
  if(samples.some(s=>s.admission?.ok!==true)||o.matching?.ok!==true)return {...result,status:'INCONCLUSIVE',reason:'pair admission or phase matching failed'};
  const buffer=async(s,key='card')=>readFile(safeArtifact(dir,s.paths[key]));
  const regions={fan:{x:0,y:380,width:325,height:150},...(a.regions??o.regions??{})};
  const [bp,rp,ap]=await Promise.all([buffer(bs[0]),buffer(bs[1]),buffer(a)]),metrics=inspectPair(bp,rp,ap,{dpr:cell.dpr,regions});
  const [bi,ri,ai]=[bp,rp,ap].map(decodePng),mask=Buffer.alloc(bi.data.length);
  for(let i=0;i<mask.length;i+=4){let delta=0,envelope=0;for(let k=0;k<3;k++){delta=Math.max(delta,Math.abs(ai.data[i+k]-bi.data[i+k]));envelope=Math.max(envelope,Math.abs(ri.data[i+k]-bi.data[i+k]));}mask[i]=delta?255:0;mask[i+1]=delta&&delta<=envelope?255:0;mask[i+2]=!delta&&envelope?255:0;mask[i+3]=255;}
  const maskBytes=encodePng({...bi,data:mask}),maskPath='changed-pixels.png';await writeFile(safeArtifact(dir,maskPath),maskBytes,{flag:'wx'});
  result.artifacts=[...(result.artifacts??[]),{path:maskPath,sha256:sha256(maskBytes),bytes:maskBytes.length,kind:'pixel-change-map'}];
  const measurement={pixels:metrics,changeMap:{path:maskPath,legend:{red:'candidate change exceeds B/B envelope',yellow:'candidate change within measured B/B envelope',blue:'B/B change only',black:'identical'}},controls:{},contrast:[],perceptibility:'PANEL NOT OBSERVED'};
  measurement.changeLocation={firstChangedCssY:metrics.whole.firstChangedCssY,firstAboveEnvelopeCssY:metrics.whole.firstAboveEnvelopeCssY,bodyApproximateBoundaryCssY:406,review:'S3-06 approximate confinement must be judged from the recorded map; no tolerance silently adopted'};
  measurement.alphaApproximation={peakGradientAlpha:.12,bodyApproximateMaskUpperBound:.41,formula:'observed scalar * .12 * approximately .41, before blur; derived, not measured effective opacity',A1BeforeBlur:a.fan?.scalar*.12*.41};
  const reasons=[],protocolErrors=[];
  const expectedForced=cell.mode==='forced';
  for(const s of [...bs,a]){const gate=s.fan?.scalar;if(!Number.isFinite(gate)||expectedForced&&Math.abs(gate-.64)>1e-6||!expectedForced&&(gate<0||gate>.2000000001))reasons.push('computed gate level is outside its filed range');}
  if(bs.some(s=>s.fan?.display!=='none')||a.fan?.display==='none')protocolErrors.push('hidden B / exposed A1 presentation not realised');
  if(!expectedForced&&(['clear','overcast'].includes(cell.weather)||cell.time==='23:00')&&[...bs,a].some(s=>s.fan.scalar!==0))reasons.push('natural null has a nonzero scalar');
  if(cell.time==='18:45'&&cell.weather==='broken'&&!expectedForced&&!(a.fan.scalar>0))reasons.push('low-Sun positive gate witness not realised');
  if(cell.mode==='natural'&&(['clear','overcast'].includes(cell.weather)||cell.time==='23:00')&&metrics.whole.aboveEnvelopePixels)reasons.push('natural null changed above B/B envelope');
  const getText=s=>s.texts??s.contrast?.texts??s.regions?.texts;
  const bg=s=>s.paths.background??s.paths.textHidden??s.paths.contrastBackground;
  if(!['header','footer',...Array.from({length:6},(_,i)=>'row'+(i+1))].every(k=>regions[k]&&getText(a)?.some(t=>t.region===k)))protocolErrors.push('required header/footer/six-row regions or text are missing');
  const contrastFor=async sample=>{
    const ts=getText(sample),c=sample.contrast;
    if(!bg(sample)||!sample.paths.foreground||!ts?.length||c?.phaseRestored!==true||c?.boxesRestored!==true||c?.cleanup?.complete!==true)throw Error('paired browser-composited contrast or restoration evidence missing');
    for(const t of ts){
      if(t.isolatedOwner!==true||t.placementVerified!==true||t.restorationVerified!==true||!t.sampleRect||t.swatch?.geometryVerified!==true)throw Error('isolated text-owner placement/restoration not demonstrated');
      for(const src of [t.backgroundSource,t.foregroundSource])if(!src||!result.artifacts.some(a=>a.path===src.path&&a.sha256===src.sha256))throw Error('contrast source frame is not bound');
    }
    return measureContrast(await readFile(safeArtifact(dir,bg(sample))),ts,cell.dpr,await buffer(sample,'foreground'));
  };
  try{
    const ar=await contrastFor(a),br=await contrastFor(bs[0]);
    if(ar.length!==br.length||new Set(ar.map(r=>r.id)).size!==ar.length)throw Error('contrast text population differs or duplicates');
    measurement.contrast=ar.map(row=>{const baseline=br.find(x=>x.id===row.id);if(!baseline)throw Error('Missing baseline text region '+row.id);const region=getText(a).find(t=>t.id===row.id)?.region??row.id,prayer=/^row[1-6](?:-|$)/.test(region);return {...row,region,prayer,baseline:baseline.minimum,belowTarget:row.minimum<4.5,regressed:prayer&&(baseline.minimum<4.5?row.minimum<baseline.minimum:row.minimum<4.5)};});
    if(measurement.contrast.some(r=>r.regressed))reasons.push('A local prayer text contrast criterion failed');
  }catch(error){protocolErrors.push(String(error.message??error));}
  if(cell.controls){
    const positive=byVariant('alpha1')[0],opacity=byVariant('opacity1')[0];
    if(!positive||!opacity)protocolErrors.push('capture or contrast discriminator missing');
    else{
      const m=inspectPair(await buffer(bs[0]),await buffer(bs[1]),await buffer(positive),{dpr:cell.dpr,regions});measurement.controls.alpha1={metrics:m,measurablyDetected:m.regions.fan.aboveEnvelopePixels>0,panelDetected:'NOT OBSERVED'};
      if(!measurement.controls.alpha1.measurablyDetected)protocolErrors.push('alpha1 positive control not measurably detected');
      try{const cr=await contrastFor(opacity);measurement.controls.opacity1={contrast:cr,measurablyDetected:cr.some(r=>{const baseline=measurement.contrast.find(x=>x.id===r.id)?.baseline;return Number.isFinite(baseline)&&Math.abs(r.minimum-baseline)>1e-9;})};if(!measurement.controls.opacity1.measurablyDetected)protocolErrors.push('opacity1 contrast discriminator not detected');}
      catch(error){protocolErrors.push('opacity1: '+String(error.message??error));}
      measurement.controls.identical=inspectPair(await buffer(bs[0]),await buffer(bs[0]),await buffer(bs[0]),{dpr:cell.dpr,regions});
    }
  }
  const protocolQualified=protocolErrors.length===0;
  return {...result,status:protocolQualified?(reasons.length?'FAIL':'PASS'):'INCONCLUSIVE',complete:protocolQualified,protocolQualified,reason:[...protocolErrors,...reasons].join('; ')||'measurement acquired; physical, visual and owner judgments pending',measurement:{...measurement,candidateFindings:reasons,protocolErrors}};
}
