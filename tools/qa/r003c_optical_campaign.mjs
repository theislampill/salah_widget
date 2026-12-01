#!/usr/bin/env node
/** One R003C optical entry. Candidate verdict, acquisition validity and owner judgment stay distinct. */
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {sha256,stableJson,makeManifest,selectCells,runQueue,summarizeRows,validatePanelResponses} from './r003c_optical_protocol.mjs';
import {adjudicate} from './r003c_optical_measurement.mjs';
import {command,hashFile,prepareBuilds,loadBuilds,productIdentity} from './r003c_optical_build.mjs';
import {readJson,atomicJson,validateManifest,beginAttempt,finishAttempt,readCellEvidence,readCampaignEvidence,createPanelPacket,validatePanelResponsesPacket} from './r003c_optical_store.mjs';
import {runOwnedProcess} from './r003c_optical_process.mjs';
const here=dirname(fileURLToPath(import.meta.url)),entry=fileURLToPath(import.meta.url),require=createRequire(import.meta.url);
const flags=new Set(['plan','prepare','diagnose','run','resume','panel-pack','help']);
const values=new Set(['root','out','font','python','playwright','cell','engine','dpr','timeout-ms','cell-worker','assess-panel']);
function args(argv){
  const out={};for(let i=0;i<argv.length;i++){
    const key=argv[i].replace(/^--/,'');if(argv[i]===key||!flags.has(key)&&!values.has(key))throw Error('Unknown argument '+argv[i]);
    if(flags.has(key)){if(out[key])throw Error('Duplicate --'+key);out[key]=true;}
    else{if(!argv[i+1]||argv[i+1].startsWith('--'))throw Error('Missing --'+key+' value');const value=argv[++i];if(key==='cell'){out.cell??=[];out.cell.push(value);}else{if(out[key]!==undefined)throw Error('Duplicate --'+key);out[key]=value;}}
  }return out;
}
async function instrumentIdentity(){
  const names=['r003c_optical_campaign.mjs','r003c_optical_protocol.mjs','r003c_optical_build.mjs','r003c_optical_measurement.mjs','r003c_optical_browser.mjs','r003c_optical_store.mjs','r003c_optical_process.mjs','r003c_process_owner.py'];
  const hashes={};for(const n of names)hashes[n]=await hashFile(join(here,n));return sha256(stableJson(hashes));
}
async function identityFor(root,font){const p=await productIdentity(root);return {subjectCommit:await command('git',['rev-parse','HEAD'],{cwd:root}),tree:await command('git',['rev-parse','HEAD^{tree}'],{cwd:root}),productSha256:p.productSha256,instrumentSha256:await instrumentIdentity(),fontSha256:font?await hashFile(font):'0'.repeat(64)};}
function loadPlaywright(spec){try{return require(spec??'playwright');}catch(e){throw Error('Playwright package unavailable; pass --playwright with its installed package path. '+e.code);}}
async function nativeIdentity(pw){const engines={};for(const name of ['chromium','firefox','webkit']){try{engines[name]={executableSha256:await hashFile(pw[name].executablePath()),available:true};}catch{engines[name]={available:false};}}return {nativeExecutables:engines};}

async function spawnCell(request,requestPath,{signal,python}){
  await atomicJson(requestPath,request);
  const owner=await runOwnedProcess({argv:[process.execPath,'--no-use-env-proxy',entry,'--cell-worker',requestPath],cwd:request.root,logPath:join(request.outDir,'worker.log'),receiptPath:join(request.outDir,'process-owner.json'),timeoutMs:request.timeoutMs+10000,signal,python});
  let result;try{result=await readJson(join(request.outDir,'worker-result.json'));}catch{result={status:'NOT RUN',complete:false,protocolQualified:false,reason:'worker has no terminal acquisition receipt'};}
  result.processOwner=owner;
  if(owner.exitCode!==0||owner.cleanup?.complete!==true){result={...result,status:'NOT RUN',complete:false,protocolQualified:false,reason:'worker exit or owned process cleanup did not qualify',priorCandidateStatus:result.status};}
  return result;
}
async function worker(requestPath){
  const request=await readJson(requestPath),controller=new AbortController();process.once('SIGTERM',()=>controller.abort());
  const {runCell}=await import('./r003c_optical_browser.mjs');let raw;
  try{
    raw=await runCell({cell:request.cell,builds:request.builds,outDir:request.outDir,fontPath:request.font,timeoutMs:request.timeoutMs,signal:controller.signal,playwright:loadPlaywright(request.playwright)});
    await atomicJson(join(request.outDir,'raw.json'),raw);
    await atomicJson(join(request.outDir,'worker-result.json'),await adjudicate(raw,request.cell,request.outDir));
  }catch(error){await atomicJson(join(request.outDir,'worker-result.json'),{status:'NOT RUN',complete:false,protocolQualified:false,reason:String(error.message??error),observations:raw?.observations,cleanup:raw?.cleanup});}
}
async function main(){
  const opt=args(process.argv.slice(2));
  if(opt.help||!Object.keys(opt).length){console.log('R003C: --plan | --prepare | --diagnose | --run [--cell ID] [--resume] | --panel-pack | --assess-panel RESPONSES.json; --out DIR --root REPO --font FONT.ttf --playwright PACKAGE --python python --engine all|chromium|firefox|webkit --dpr all|1|2 --timeout-ms 180000');return;}
  if(opt['cell-worker']){await worker(opt['cell-worker']);return;}
  const modes=['plan','prepare','diagnose','run','panel-pack','assess-panel'].filter(k=>opt[k]);if(modes.length!==1)throw Error('Choose exactly one campaign mode');if(!opt.out)throw Error('--out is required');
  const root=resolve(opt.root??join(here,'../..')),out=resolve(opt.out),font=opt.font?resolve(opt.font):null,python=opt.python??'python';await mkdir(out,{recursive:true});
  if(opt['assess-panel']){
    const manifest=validateManifest(await readJson(join(out,'manifest.json'))),bytes=await readFile(resolve(opt['assess-panel'])),response=JSON.parse(bytes);
    const packet=await validatePanelResponsesPacket(out,manifest,response),verdict=validatePanelResponses(packet.key,response.judges);
    const result={...verdict,packId:response.packId,manifestSha256:manifest.manifestSha256,packetSha256:packet.packetSha256,responseSha256:sha256(bytes)};
    const dir=join(packet.dir,'assessments');await mkdir(dir,{recursive:true});const name=randomBytes(12).toString('hex')+'.json';await writeFile(join(dir,name),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
    console.log(JSON.stringify({...result,receipt:'panels/'+response.packId+'/assessments/'+name}));if(result.status!=='PASS')process.exitCode=2;return;
  }
  if(opt['panel-pack']){console.log(JSON.stringify(await createPanelPacket(out,validateManifest(await readJson(join(out,'manifest.json'))))));return;}
  if(opt.prepare){await prepareBuilds({root,out,python});console.log(JSON.stringify({status:'PREPARED',builds:5,native:'NOT RUN',out:'builds.json'}));return;}
  const identity=await identityFor(root,font);
  if(opt.plan){const m=makeManifest(identity);await atomicJson(join(out,'plan.json'),m);console.log(JSON.stringify({status:'PLAN ONLY',cells:m.cells.length,diagnosticCells:selectCells(m,{diagnose:true}).length,engines:3,dprs:[1,2],entries:2,browser:'NOT RUN',font:font?'bound':'UNBOUND; required before native execution'}));return;}
  if(!font)throw Error('--font is required for a pinned local font');
  const timeoutMs=opt['timeout-ms']?Number(opt['timeout-ms']):180000;if(!Number.isFinite(timeoutMs)||timeoutMs<1000||timeoutMs>900000)throw Error('timeout must be 1000..900000ms');
  if(await command('git',['status','--porcelain','--untracked-files=no'],{cwd:root}))throw Error('Native execution requires a clean committed candidate');
  const pw=loadPlaywright(opt.playwright),builds=await loadBuilds(out);
  for(const b of Object.values(builds))if(b.identity.subjectCommit!==identity.subjectCommit||b.identity.tree!==identity.tree||b.identity.productSha256!==identity.productSha256)throw Error('Prepared subjects belong to another commit/product');
  const manifest=makeManifest({...identity,...await nativeIdentity(pw),buildIdentities:Object.fromEntries(Object.entries(builds).map(([v,b])=>[v,b.identity.identitySha256]))});
  try{await writeFile(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;const old=validateManifest(await readJson(join(out,'manifest.json')));if(old.manifestSha256!==manifest.manifestSha256)throw Error('Stale manifest: use a fresh output and exact prepared subject');}
  const selected=selectCells(manifest,{cell:opt.cell,engine:opt.engine??'all',dpr:opt.dpr??'all',diagnose:!!opt.diagnose});
  if(opt.run&&!opt.cell){for(const c of selectCells(manifest,{diagnose:true})){const evidence=await readCellEvidence(out,c,manifest);if(!evidence.latest?.admission.usable)throw Error('Complete protocol-qualified --diagnose before the full run; unresolved '+c.id);}}
  const pending=[];for(const c of selected){const evidence=await readCellEvidence(out,c,manifest);if(opt.resume&&evidence.latest?.admission.resumePass)continue;pending.push(c);}
  const attempts=new Map(),controller=new AbortController();process.once('SIGINT',()=>controller.abort());process.once('SIGTERM',()=>controller.abort());
  await runQueue(pending,async(cell,{signal})=>{
    const attempt=await beginAttempt(out,cell,manifest);attempts.set(cell.id,attempt);
    let result;try{result=await spawnCell({root,cell,builds,outDir:attempt.dir,font,playwright:opt.playwright,timeoutMs},join(attempt.dir,'request-private.json'),{signal,python});}catch(error){result={status:'NOT RUN',complete:false,protocolQualified:false,reason:String(error.message??error)};}
    const normalized={...result,engineVersion:result.observations?.engine?.version??null};
    if(normalized.status==='NOT_RUN'||/timed?\s*out|timeout|interrupt/i.test(normalized.reason??'')||(normalized.observations?.samples??[]).some(s=>/timed?\s*out|timeout|interrupt/i.test(s.error?.message??''))){normalized.status='NOT RUN';normalized.complete=false;normalized.protocolQualified=false;}
    return normalized;
  },{timeoutMs:timeoutMs+40000,cleanupTimeoutMs:20000,signal:controller.signal,onResult:async result=>{
    const attempt=attempts.get(result.cellId),cell=manifest.cells.find(c=>c.id===result.cellId);const r=attempt?await finishAttempt(attempt,result,cell,manifest):result;
    console.log(JSON.stringify({cell:r.cellId,status:r.status,protocolQualified:r.protocolQualified===true,reason:r.reason}));
  }});
  const report=summarizeRows(manifest,await readCampaignEvidence(out,manifest));report.interrupted=controller.signal.aborted;await atomicJson(join(out,'report.json'),report);
  const latest=[];for(const c of selected)latest.push((await readCellEvidence(out,c,manifest)).latest);
  const protocolQualified=latest.every(r=>r?.admission.usable===true),candidateFailures=latest.filter(r=>r?.status==='FAIL').length;
  console.log(JSON.stringify({report:'report.json',selected:selected.length,executed:pending.length,interrupted:controller.signal.aborted,protocolQualified,candidateFailures,rows:report.rows}));
  // Exit0 in diagnose means the instrument protocol qualified. Candidate FAIL
  // remains FAIL in the receipt/report and does not prevent useful full acquisition.
  if(controller.signal.aborted||!protocolQualified||(!opt.diagnose&&candidateFailures))process.exitCode=2;
}
if(process.argv[1]&&resolve(process.argv[1])===entry)main().catch(error=>{console.error(JSON.stringify({status:'NOT RUN',reason:String(error.message??error)}));process.exitCode=2;});
