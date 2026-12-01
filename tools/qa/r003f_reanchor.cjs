'use strict';
// F-P0 is a source/history receipt. It deliberately makes no native-pixel claim.
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {parseArgs}=require('node:util');
const DEFAULTS=Object.freeze({
 main:'7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3',
 parent:'2bdc6f231f7d6afefb4e8e60eb3aa4235121a75a',
 before:'93f7c2624ccd236a91e4df6cd805133f26358c22',
 after:'a196351b401c73094f07f19fb1f6096942904f14',
 flat:'890d5bdbc1244ad90e1113a86d60b25214daa7b0',
 scaled:'dbc0387bb16741e8cb32851489daee3d7f20fa11',
});
const N='src/native/index.html',C='moon/src/moon-calendar.mjs',D='moon/src/moon-detail.mjs',H='moon/src/moon-native.mjs';
// Exact semantic anchors are unique within each named source; moved line numbers
// are output, not authority to match a different body with the same function name.
const ANCHORS=Object.freeze([
 ['B1-snapshot',N,'function nativeLunarSnapshot(date,lat,lon,SIM){'],
 ['B1-up',N,'const up=clamp((alt+2)/6)'],
 ['B1-light-owner',N,'function nativeLunarPresentation(moon,solarElevation,surfaceFailed){'],
 ['B1-light-up',N,'moonUp=clamp((moon.alt+2)/6)'],
 ['B1-darkness-phase',N,'darkness=clamp(-(solarElevation+3)/9),phaseVis=clamp((mFrac-0.02)/0.05)'],
 ['B1-presentability-binding',N,'moonObject=surfaceFailed?0:moonUp*darkness*phaseVis'],
 ['B1-presentability',N,'function moonSurfacePresentable(){'],
 ['B1-calendar',C,'function calendarProxy(material,coverage,refined){'],
 ['B1-integral',C,'ceiling+=Y[k]*.020*c*a;total+=Y[k]*v;'],
 ['B1-gain',C,'const gain=total>0?Math.min(1,ceiling/total):0;'],
 ['B1-output',C,'for(let i=0;i<out.length;i++)out[i]=refined[i]*gain;'],
 ['B1-v5','moon/src/surface_v5.mjs','function tone(y,p){return -Math.expm1(-p.exposure*(y+p.lift*y/(y+p.knee)));}'],
 ['B1-native-result',C,'function nativeCalendarResult(engine,result){'],
 ['B1-worker','moon/src/moon-worker.mjs','const r={...result,...nativeCalendarResult(engine,result)};'],
 ['B1-initial','moon/src/moon-initial.mjs','const calendarLinear=calendarProxy(material,coverage,linear),'],
 ['B1-byte-blend',C,'function blendCalendarBytes(upper,lower,up){'],
 ['B1-sync-texture',H,'function syncTexture(s){'],
 ['B1-reference',H,"const up=profileMode==='reference'?1:Math.max(0,Math.min(1,s.up));"],
 ['B1-detail-blend',D,'sp[k]=g.up*sp[k]+(1-g.up)*token[k];'],
 ['B1-foreground-join',D,'function joinLunarPixel({gas,direct,premult,coverage:a,opacity,cloud,exposure}){'],
 ['B1-one-x','real-sky/native-composition.mjs','capture(rows=530){'],
 ['B1-diagnostic',H,"calendarProxy:'refined phase/relief scaled to at most the former .020×material mean luminance; zero physical moonlight'"],
 ['B1-native-diagnostic',N,'moonTruth:(()=>{ const mp=moonNow(),'],
 ['B3-token-description','docs/moon/INTEGRATION.md','.020 × material token, not invented physical Earth/Sun energy.'],
 ['B3-test','moon/tests/kernel.test.cjs','const oldEnergy=3*.020*.25*3.5;'],
 ['B3-historical-observation','docs/moon/QUALIFICATION.md','below-horizon calendar disc remains an opaque ashen presence with zero declared'],
 ['B3-gate-D','AGENTS.md','below-horizon moon shows a faint **ashen opaque calendar disc with NO moonlight**'],
 ['B4-header-height',N,'height:25px;box-sizing:border-box;margin:0 0 12px;'],
 ['B4-strap-height-width',N,'.e,.wt{box-sizing:border-box;height:18px;max-width:128px;'],
 ['B4-strap-layout',N,'.wt{justify-self:start;grid-column:3;'],
 ['B4-backdrop',N,'-webkit-backdrop-filter:blur(8px) saturate(1.2);backdrop-filter:blur(8px) saturate(1.2);'],
 ['B4-one-reader','real-sky/native-composition.mjs','const ready=!!(!detail&&card?.classList.contains(\'moon-ready\')'],
 ['B5-buckle',N,'.buckle{position:relative;z-index:3;justify-self:center;grid-column:2;width:25px;height:25px;'],
 ['B5-gradient',N,'background:radial-gradient(circle at 50% 32%,rgba(255,255,255,.37),rgba(150,170,210,.13) 60%,rgba(255,255,255,.06));'],
].map(([id,file,needle])=>Object.freeze({id,file,needle})));
const PROTECTED=Object.freeze([C,D,'moon/src/moon-initial.mjs','moon/tests/kernel.test.cjs']);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function git(repo,args){const r=spawnSync('git',['-C',repo,...args],{encoding:'utf8',maxBuffer:16*1024*1024});if(r.status!==0)throw Error('required Git object unavailable or command failed: '+args[0]);return r.stdout;}
function resolveAnchor(text,spec,claimedLine=null){
 const lines=text.split('\n'),matches=[];for(let n=0;n<lines.length;n++)if(lines[n].includes(spec.needle))matches.push(n+1);
 const record={id:spec.id,file:spec.file,needle:spec.needle,matches,line:matches.length===1?matches[0]:null};
 if(matches.length!==1)return{...record,verdict:'FAIL',reason:matches.length?'anchor is ambiguous':'anchor body is missing'};
 if(claimedLine!==null&&claimedLine!==matches[0])return{...record,claimedLine,verdict:'FAIL',reason:'stale claimed line does not identify the required body'};
 return{...record,verdict:'PASS'};
}
function compareHistory(before,after){
 const changedProtectedFiles=PROTECTED.filter(file=>typeof before[file]!=='string'||before[file]!==after[file]);
 const ramps=['up=clamp((alt+2)/6)','moonUp=clamp((moon.alt+2)/6)'];
 const rampsUnchanged=ramps.every(value=>before[N]?.includes(value)&&after[N]?.includes(value));
 const presentabilityBindingPresent=after[N]?.includes('moonSurfacePresentable')&&after[N]?.includes('surfaceFailed?0:moonUp*darkness*phaseVis');
 return{verdict:changedProtectedFiles.length||!rampsUnchanged||!presentabilityBindingPresent?'FAIL':'PASS',changedProtectedFiles,rampsUnchanged,presentabilityBindingPresent,
  scope:'explicit R0033 before/after object comparison, not a claim about all intervening history or native behavior'};
}
function audit(repo,refs=DEFAULTS){
 for(const key of Object.keys(DEFAULTS))if(!/^[a-f0-9]{40}$/.test(refs[key]??''))throw Error('full immutable commit required: '+key);
 const cache=new Map();const read=(ref,file)=>{const key=ref+':'+file;if(!cache.has(key))cache.set(key,git(repo,['show',key]));return cache.get(key);};
 const blob=(ref,file)=>git(repo,['rev-parse',ref+':'+file]).trim();
 const subjects=['main','parent'].map(role=>({role,commit:refs[role],tree:git(repo,['rev-parse',refs[role]+'^{tree}']).trim()}));
 const anchors=[];
 for(const subject of subjects)for(const spec of ANCHORS){const bytes=read(subject.commit,spec.file);const resolved=resolveAnchor(bytes,spec);anchors.push({...resolved,role:subject.role,commit:subject.commit,blob:blob(subject.commit,spec.file),sourceSha256:hash(bytes),url:'https://github.com/theislampill/salah_widget/blob/'+subject.commit+'/'+spec.file+(resolved.line?'#L'+resolved.line:'')});}
 const first=anchors.find(a=>a.id==='B1-up'&&a.role==='parent');
 const stale=resolveAnchor(read(refs.parent,first.file),ANCHORS.find(a=>a.id==='B1-up'),first.line+1);
 const staleAnchorControl={verdict:stale.verdict==='FAIL'&&stale.line===first.line?'PASS':'FAIL',seededClaimedLine:first.line+1,actualLine:first.line,detectorVerdict:stale.verdict,reason:stale.reason};
 const files=[...PROTECTED,N,H],old=Object.fromEntries(files.map(f=>[f,read(refs.before,f)])),next=Object.fromEntries(files.map(f=>[f,read(refs.after,f)]));
 const history={...compareHistory(old,next),before:refs.before,after:refs.after,
  unchanged:PROTECTED.map(file=>({file,beforeBlob:blob(refs.before,file),afterBlob:blob(refs.after,file),beforeSha256:hash(old[file]),afterSha256:hash(next[file])})),
  changedSourceFiles:git(repo,['diff','--name-only',refs.before,refs.after,'--',...files]).trim().split('\n').filter(Boolean),
  failureHandlingPresent:next[H].includes("fallback('texture publication failure')")&&next[H].includes("failed(error,'contract')"),
  diffSha256:hash(git(repo,['diff','--no-ext-diff',refs.before,refs.after,'--',...files])),
 };
 if(!history.failureHandlingPresent)history.verdict='FAIL';
 const flat=read(refs.flat,C),scaled=read(refs.scaled,C);
 const genealogy={flat:{commit:refs.flat,blob:blob(refs.flat,C),sourceSha256:hash(flat),formulaPresent:flat.includes('out[3*i+k]=.020*c*a;')},scaled:{commit:refs.scaled,blob:blob(refs.scaled,C),sourceSha256:hash(scaled),formulaPresent:scaled.includes('const gain=total>0?Math.min(1,ceiling/total):0;')&&scaled.includes('out[i]=refined[i]*gain;')}};
 genealogy.verdict=genealogy.flat.formulaPresent&&genealogy.scaled.formulaPresent?'PASS':'FAIL';
 const failures=[...anchors.filter(a=>a.verdict!=='PASS').map(a=>a.role+'/'+a.id),...(history.verdict==='PASS'?[]:['R0033-history']),...(genealogy.verdict==='PASS'?[]:['genealogy']),...(staleAnchorControl.verdict==='PASS'?[]:['stale-anchor-control'])];
 return{schemaVersion:'r003f-reanchor-v1',rowId:'F-P0',verdict:failures.length?'FAIL':'PASS',subjects,anchors,history,genealogy,staleAnchorControl,failures,
  limits:['Source/history evidence only; all P1 browser and owner gates remain separate.','No issue comments were used.','B.4/B.5 observational numbers and hypotheses remain unverified provenance, not source anchors or fresh observations.']};
}
function main(argv=process.argv.slice(2)){
 const options=Object.fromEntries(['repo','main','parent','before','after','flat','scaled','out'].map(k=>[k,{type:'string'}]));
 const {values}=parseArgs({args:argv,options});const refs={...DEFAULTS};for(const key of Object.keys(refs))if(values[key])refs[key]=values[key];
 const result=audit(path.resolve(values.repo??path.join(__dirname,'../..')),refs);
 if(values.out)fs.writeFileSync(values.out,JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({row:result.rowId,verdict:result.verdict,anchors:result.anchors.length,failures:result.failures}));process.exitCode=result.verdict==='PASS'?0:1;
}
if(require.main===module){try{main();}catch(error){console.error(error.message);process.exitCode=2;}}
module.exports={DEFAULTS,ANCHORS,resolveAnchor,compareHistory,audit,main};
