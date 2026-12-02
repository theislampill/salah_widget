/** One evidence boundary for execution, resume, reports and viewing. Cache files have no authority. */
import {mkdir,readdir,readFile,writeFile,rename,realpath,stat,copyFile} from 'node:fs/promises';
import {resolve,join,sep,isAbsolute,relative} from 'node:path';
import {randomBytes} from 'node:crypto';
import {sha256,stableJson,makeManifest,buildBlindTrials} from './r003c_optical_protocol.mjs';
import {hashFile} from './r003c_optical_build.mjs';

export async function readJson(file){return JSON.parse(await readFile(file,'utf8'));}
export async function atomicJson(file,value){const temp=file+'.tmp-'+randomBytes(6).toString('hex');await writeFile(temp,JSON.stringify(value,null,2)+'\n',{flag:'wx'});await rename(temp,file);}
export function validateManifest(m){
  if(!m||m.schema!=='r003c-optical-campaign/1'||stableJson(makeManifest(m.identity))!==stableJson(m))throw Error('Manifest is not the complete frozen campaign');
  return m;
}
export function artifactPath(base,path){if(typeof path!=='string'||!path||isAbsolute(path)||path.includes('\\'))throw Error('Invalid relative artifact path');const p=resolve(base,path);if(!p.startsWith(resolve(base)+sep))throw Error('Artifact escapes its attempt');return p;}
async function checkedArtifact(base,a){
  if(!/^[a-f0-9]{64}$/.test(a?.sha256??''))throw Error('Artifact digest missing');
  const file=artifactPath(base,a.path),[actualBase,actualFile]=await Promise.all([realpath(base),realpath(file)]);
  if(!actualFile.startsWith(actualBase+sep))throw Error('Artifact symlink escapes its attempt');
  const info=await stat(actualFile);if(!info.isFile()||a.bytes!==info.size)throw Error('Artifact byte count mismatch');
  if(await hashFile(actualFile)!==a.sha256)throw Error('Artifact digest mismatch');return actualFile;
}
const variants=c=>c.kind==='pair'?['B','A1',...(c.controls?['alpha1','opacity1']:[])]:c.kind==='fixture-control'?['B']:c.kind==='withdrawal'?['A1',...(c.action==='no-timetable'?['resetRevert']:[])]:['B','A1'];
function sealed(value){const {receiptSha256,...body}=value;return receiptSha256===sha256(stableJson(body));}
export async function admitReceipt(result,{cell,manifest,attemptDir,sequence}){
  try{
    if(!sealed(result))throw Error('Receipt seal missing or edited');
    if(result.cellId!==cell.id||result.manifestSha256!==manifest.manifestSha256||result.attemptSequence!==sequence||stableJson(result.rowIds)!==stableJson(cell.rowIds))throw Error('Receipt subject/cell mismatch');
    if(!['PASS','FAIL','INCONCLUSIVE','NOT RUN'].includes(result.status))throw Error('Unknown receipt status');
    if(result.complete!==true||result.protocolQualified!==true||!['PASS','FAIL'].includes(result.status))throw Error('Acquisition/protocol not qualified');
    if(result.cleanup?.complete!==true||result.processOwner?.cleanup?.complete!==true)throw Error('Resource ownership incomplete');
    const o=result.observations,n=result.network;
    if(o?.acquisitionOnly!==true||!o.engine?.version||o.engine.name!==cell.engine||!n||['unexpected','proxyArrivals','failures'].some(k=>!Array.isArray(n[k])||n[k].length))throw Error('Native acquisition/isolation missing');
    if(o.binding?.fixture?.fontSha256!==manifest.identity.fontSha256||o.binding?.fixture?.sha256!==cell.fixtureSha256)throw Error('Fixture/font binding mismatch');
    for(const v of variants(cell))if(!manifest.identity.buildIdentities?.[v]||o.binding?.builds?.[v]?.identitySha256!==manifest.identity.buildIdentities[v])throw Error('Build subject mismatch: '+v);
    if(!Array.isArray(result.artifacts)||!result.artifacts.length)throw Error('No bound evidence artifacts');
    const seen=new Set();for(const a of result.artifacts){if(seen.has(a.path))throw Error('Duplicate artifact identity');seen.add(a.path);await checkedArtifact(attemptDir,a);}
    for(const s of o.samples??[]){
      for(const p of Object.values(s.paths??{}))if(!seen.has(p))throw Error('Sample refers to an unbound artifact');
      for(const t of s.texts??[])for(const source of [t.backgroundSource,t.foregroundSource].filter(Boolean))if(!result.artifacts.some(a=>a.path===source.path&&a.sha256===source.sha256))throw Error('Text refers to an unbound source artifact');
    }
    for(const t of o.traces??[])for(const p of [t.path,t.jsonlPath].filter(Boolean))if(!seen.has(p))throw Error('Trace refers to an unbound artifact');
    return {usable:true,resumePass:result.status==='PASS',candidateStatus:result.status,reason:'complete protocol-qualified evidence, including any candidate failure'};
  }catch(error){return {usable:false,resumePass:false,candidateStatus:result?.status??'NOT RUN',reason:String(error.message??error)};}
}
export async function beginAttempt(out,cell,manifest){
  validateManifest(manifest);const root=join(out,'cells',cell.id),parent=join(root,'attempts');await mkdir(parent,{recursive:true});
  const known=(await readdir(parent)).filter(n=>/^\d{6}$/.test(n)).map(Number);let sequence=Math.max(0,...known)+1,dir;
  for(;;){if(sequence>999999)throw Error('Attempt sequence exhausted');dir=join(parent,String(sequence).padStart(6,'0'));try{await mkdir(dir);break;}catch(e){if(e.code!=='EEXIST')throw e;sequence++;}}
  const started={schema:'r003c-attempt-start/1',cellId:cell.id,rowIds:cell.rowIds,manifestSha256:manifest.manifestSha256,sequence,startedAt:new Date().toISOString()};
  await writeFile(join(dir,'started.json'),JSON.stringify(started,null,2)+'\n',{flag:'wx'});
  return {root,dir,sequence,relativeDir:'attempts/'+String(sequence).padStart(6,'0'),started};
}
export async function finishAttempt(attempt,result,cell,manifest){
  let body={...result,cellId:cell.id,rowIds:cell.rowIds,manifestSha256:manifest.manifestSha256,attemptSequence:attempt.sequence,attemptDir:attempt.relativeDir};
  delete body.receiptSha256;body.receiptSha256=sha256(stableJson(body));
  if(['PASS','FAIL'].includes(body.status)&&body.protocolQualified){const admission=await admitReceipt(body,{cell,manifest,attemptDir:attempt.dir,sequence:attempt.sequence});if(!admission.usable){body={...body,status:'INCONCLUSIVE',complete:false,protocolQualified:false,reason:'Evidence admission failed: '+admission.reason,priorCandidateStatus:body.status};delete body.receiptSha256;body.receiptSha256=sha256(stableJson(body));}}
  await writeFile(join(attempt.dir,'result.json'),JSON.stringify(body,null,2)+'\n',{flag:'wx'});
  await atomicJson(join(attempt.root,'result.json'),body); // convenience cache only; no consumer trusts it
  return body;
}
export async function readCellEvidence(out,cell,manifest){
  const root=join(out,'cells',cell.id),parent=join(root,'attempts');let names=[];
  try{names=await readdir(parent,{withFileTypes:true});}catch(e){if(e.code!=='ENOENT')throw e;}
  const attempts=[];
  for(const name of names.filter(n=>n.isDirectory()).map(n=>n.name).sort()){
    const dir=join(parent,name),sequence=/^\d{6}$/.test(name)?Number(name):null;
    let start,result,reason;
    try{start=await readJson(join(dir,'started.json'));}catch{reason='interrupted or malformed attempt: start receipt missing';}
    if(!sequence||start&&(start.sequence!==sequence||start.cellId!==cell.id||start.manifestSha256!==manifest.manifestSha256))reason='stale or malformed attempt start';
    try{result=await readJson(join(dir,'result.json'));}catch{reason??='interrupted attempt has no terminal receipt';}
    if(!reason&&result&&!sealed(result))reason='terminal receipt seal is invalid';
    if(!reason&&result&&(result.cellId!==cell.id||result.manifestSha256!==manifest.manifestSha256||result.attemptSequence!==sequence||stableJson(result.rowIds)!==stableJson(cell.rowIds)))reason='terminal receipt subject mismatch';
    const admission=reason?{usable:false,resumePass:false,reason}:await admitReceipt(result,{cell,manifest,attemptDir:dir,sequence});
    let observed=result?{...result}:{};
    if(reason)observed={...observed,originalStatus:result?.status??null,status:'NOT RUN',complete:false,protocolQualified:false,reason};
    else if(result?.status==='PASS'&&!admission.usable)observed={...observed,originalStatus:result.status,status:'INCONCLUSIVE',complete:false,protocolQualified:false,reason:admission.reason};
    attempts.push({...observed,cellId:cell.id,rowIds:cell.rowIds,attemptDir:'attempts/'+name,attemptSequence:sequence,admission,absoluteAttemptDir:dir});
  }
  // Unrecognised directories are never ignored; they make the newest state uncertain.
  attempts.sort((a,b)=>(a.attemptSequence??Infinity)-(b.attemptSequence??Infinity));
  return {cell,attempts,latest:attempts.at(-1)??null};
}
export async function readCampaignEvidence(out,manifest){validateManifest(manifest);const attempts=[];for(const cell of manifest.cells){const r=await readCellEvidence(out,cell,manifest);attempts.push(...r.attempts.map(({absoluteAttemptDir,...rest})=>rest));}return attempts;}
export async function admittedViewingCells(out,manifest){
  validateManifest(manifest);const admitted=[];
  for(const cell of manifest.cells.filter(c=>c.kind==='pair'&&c.rowIds.includes('S3-05b'))){const r=await readCellEvidence(out,cell,manifest);if(!r.latest?.admission.usable)throw Error('Viewing evidence is not current/admissible for '+cell.id+': '+(r.latest?.admission.reason??'NOT RUN'));admitted.push({cell,result:r.latest,dir:r.latest.absoluteAttemptDir});}
  return admitted;
}
export async function createPanelPacket(out,manifest){
  const admitted=await admittedViewingCells(out,manifest),sourceReceipts=Object.fromEntries(admitted.map(x=>[x.cell.id,x.result.receiptSha256]));
  const exhibits=admitted.map(({cell,result,dir})=>{
    const samples=result.observations.samples,a=samples.find(s=>s.variant==='A1'),b=samples.find(s=>s.variant==='B'),positive=samples.find(s=>s.variant==='alpha1');
    if(!a?.paths.card||!b?.paths.card||cell.controls&&!positive?.paths.card)throw Error('Viewing sample missing');
    return {id:cell.id,stratum:[cell.engine,cell.dpr,cell.entry].join('-'),a:artifactPath(dir,a.paths.card),b:artifactPath(dir,b.paths.card),positive:cell.controls?artifactPath(dir,positive.paths.card):null};
  });
  const parent=join(out,'panels');await mkdir(parent,{recursive:true});const known=(await readdir(parent)).filter(n=>/^\d{6}$/.test(n)).map(Number);let sequence=Math.max(0,...known)+1,dir,packId;
  for(;;){if(sequence>999999)throw Error('Panel sequence exhausted');packId=String(sequence).padStart(6,'0');dir=join(parent,packId);try{await mkdir(dir);break;}catch(e){if(e.code!=='EEXIST')throw e;sequence++;}}
  const seed=randomBytes(32).toString('hex'),pack=buildBlindTrials(exhibits,seed),publicDir=join(dir,'public');await mkdir(join(publicDir,'images'),{recursive:true});const artifacts=[];
  for(const t of pack.private.trials){
    for(const [key,side] of [['left','L'],['right','R']]){
      const p='images/'+t.id+'-'+side+'.png',dest=join(publicDir,p);await copyFile(t[key],dest,1);
      const expected=admitted.find(x=>x.cell.id===t.cellId).result.artifacts.find(a=>artifactPath(admitted.find(x=>x.cell.id===t.cellId).dir,a.path)===t[key]);
      if(!expected||await hashFile(dest)!==expected.sha256)throw Error('Source artifact changed during panel copy');
      artifacts.push({path:p,sha256:expected.sha256,bytes:expected.bytes});t[key+'Sha256']=expected.sha256;t[key]=relative(out,t[key]).split(sep).join('/');
    }
  }
  const rows=pack.public.trials.map(t=>`<section><h2>${t.number}. ${t.id}</h2><img src="${t.left}" alt="Left"><img src="${t.right}" alt="Right"><div class="crop"><img src="${t.left}" alt="Left fan crop"></div><div class="crop"><img src="${t.right}" alt="Right fan crop"></div><p>Record same / different / uncertain, location, confidence and concern before reveal.</p></section>`).join('');
  const html='<!doctype html><meta charset="utf-8"><title>R003C blind comparison</title><style>body{background:#777;color:white;font:16px system-ui;max-width:900px;margin:2em auto}section{margin:3em 0;break-inside:avoid}img{width:325px;height:530px;image-rendering:auto;margin:10px}.crop{display:inline-block;width:325px;height:150px;overflow:hidden;margin:10px}.crop img{margin:0;transform:translateY(-380px)}</style><h1>R003C blind comparison</h1><p>Keep display zoom at 100%. The facilitator keeps the key private until all responses are frozen. At least five judges; exposures sequential.</p>'+rows;
  await writeFile(join(publicDir,'index.html'),html,{flag:'wx'});artifacts.push({path:'index.html',sha256:sha256(html),bytes:Buffer.byteLength(html)});
  const key={...pack.private,seed,packId,manifestSha256:manifest.manifestSha256,sourceReceipts};
  const body={...pack.public,packId,manifestSha256:manifest.manifestSha256,keyCommitment:sha256(stableJson(key)),artifacts},pub={...body,packetSha256:sha256(stableJson(body))};
  await writeFile(join(dir,'private-key.json'),JSON.stringify(key,null,2)+'\n',{flag:'wx'});
  await writeFile(join(publicDir,'packet.json'),JSON.stringify(pub,null,2)+'\n',{flag:'wx'});
  const template={schema:'r003c-panel-responses/1',packId,manifestSha256:manifest.manifestSha256,packetSha256:pub.packetSha256,judges:[]};
  await writeFile(join(dir,'responses-template.json'),JSON.stringify(template,null,2)+'\n',{flag:'wx'});
  await validatePanelPacket(out,manifest,packId);
  return {packId,trials:pub.trials.length,packetSha256:pub.packetSha256,public:`panels/${packId}/public/index.html`,private:`panels/${packId}/private-key.json`,responses:`panels/${packId}/responses-template.json`,scope:'immutable packet; qualified negative candidate evidence retained; owner exhibits exclude positive controls'};
}
export async function validatePanelPacket(out,manifest,packId){
  validateManifest(manifest);if(!/^\d{6}$/.test(packId??''))throw Error('Invalid panel pack identity');const dir=join(out,'panels',packId),key=await readJson(join(dir,'private-key.json')),pub=await readJson(join(dir,'public','packet.json'));
  const {packetSha256,...publicBody}=pub;if(packetSha256!==sha256(stableJson(publicBody))||key.manifestSha256!==manifest.manifestSha256||pub.manifestSha256!==manifest.manifestSha256||pub.packId!==packId||key.packId!==packId||pub.keyCommitment!==sha256(stableJson(key)))throw Error('Panel packet/key/manifest binding mismatch');
  const current=await admittedViewingCells(out,manifest),source=Object.fromEntries(current.map(x=>[x.cell.id,x.result.receiptSha256]));
  if(stableJson(source)!==stableJson(key.sourceReceipts))throw Error('Panel evidence was superseded by a newer attempt');
  if(!Array.isArray(pub.artifacts)||!pub.artifacts.length||!Array.isArray(pub.trials)||!pub.trials.length)throw Error('Empty viewing packet');
  const paths=new Set();for(const a of pub.artifacts){if(paths.has(a.path))throw Error('Duplicate panel artifact');paths.add(a.path);await checkedArtifact(join(dir,'public'),a);}
  if(!paths.has('index.html'))throw Error('Panel viewer is not bound');
  if(pub.trials.length!==key.trials.length)throw Error('Panel trial population differs');
  for(const t of pub.trials){const k=key.trials.find(x=>x.id===t.id);if(!k||!pub.artifacts.some(a=>a.path===t.left&&a.sha256===k.leftSha256)||!pub.artifacts.some(a=>a.path===t.right&&a.sha256===k.rightSha256))throw Error('Panel trial/image binding differs');}
  return {key,public:pub,dir,packetSha256};
}
export async function validatePanelResponsesPacket(out,manifest,response){
  if(response?.schema!=='r003c-panel-responses/1'||!Array.isArray(response.judges))throw Error('A bound panel response packet is required');
  const packet=await validatePanelPacket(out,manifest,response.packId);
  if(response.manifestSha256!==manifest.manifestSha256||response.packetSha256!==packet.packetSha256)throw Error('Responses belong to another viewing packet');return packet;
}
