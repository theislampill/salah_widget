'use strict';
// Source/VM qualification only. Native CSS presentation is a separate Windows campaign.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const os=require('node:os'),crypto=require('node:crypto');
const q=require('../tools/qa/r003b_s2_registration.cjs'),{prepareRollback}=require('../tools/qa/r003b_s2_rollback.cjs');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'src/native/index.html'),'utf8');
const parent='7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3';
const baseline=execFileSync('git',['show',parent+':src/native/index.html'],{cwd:root,encoding:'utf8',maxBuffer:4*1024*1024});
function writer(html){
 const begin=html.indexOf('function paintSolarPresentation('),end=html.indexOf('\nfunction nativeLunarPresentation(',begin);
 assert.ok(begin>=0&&end>begin,'actual authored solar writer found');
 return html.slice(begin,end);
}
const compiled=new Map();
function run(html,{e=20,horizon=156,kind='measured',reduced=false,heat=.3,cloudT=.65}={}){
 const values={},events=[],box={top:19,width:323,height:528};
 const atmo={getBoundingClientRect:()=>box};
 const line={getBoundingClientRect:()=>({top:19+horizon,width:295,height:0})};
 const arc={getBoundingClientRect:()=>({top:19+horizon-104,width:295,height:180})};
 const nodes={'.atmo':atmo,'.arc .horizon':kind==='measured'?line:null,'.arc':kind==='arc'?arc:null};
 const style={setProperty(k,v){values[k]=String(v);events.push(['set',k,String(v)]);},removeProperty(k){delete values[k];events.push(['remove',k]);}};
 let ctx=compiled.get(html);
 if(!ctx){ctx={Math,Number,clamp:x=>Math.max(0,Math.min(1,x)),simNow:()=>1733041800000};ctx.$=s=>ctx.nodes[s]??null;vm.createContext(ctx);vm.runInContext(writer(html)+'\nthis.paint=paintSolarPresentation',ctx);compiled.set(html,ctx);}
 ctx.nodes=nodes;
 ctx.paint({style},{solarElevationDeg:e,sunCoreRGB:'rgb(250,236,214)',sunMidRGB:'rgb(230,204,180)',sunProfile:[{radius:0,colour:'rgb(250,236,214)'},{radius:.96,colour:'rgb(230,204,180)'}],sunCloudT:cloudT,heat},reduced);
 return {values,events};
}
function alignment(html){
 for(const e of [-2,-1.5,-.01,0,.5,5.5,10,19.5,20,39.9,40,60])for(const horizon of [104,156,215.96,216,247.35])for(const kind of ['measured','arc','fallback']){
  const {values:v}=run(html,{e,horizon,kind});
  assert.equal(v['--sunvx'],v['--sunx2'],`x anchor uses rounded body px, e=${e}, h=${horizon}, ${kind}`);
  assert.equal(v['--sunvy'],v['--sunlift'],`y anchor uses rounded body px, e=${e}, h=${horizon}, ${kind}`);
 }
}
test('S2-06 each solar anchor equals the exact rounded body pixel authority',()=>alignment(source));
test('S2-06 all non-anchor writes and removals stay byte-identical across the filed elevation/horizon sweep',()=>{
 for(let n=-8;n<=240;n++)for(const horizon of [104,156,216,247.35])for(const kind of ['measured','arc','fallback'])for(const reduced of [false,true])for(const [heat,cloudT] of [[0,1],[.3,.65],[1,.05]]){
  const args={e:n/4,horizon,kind,reduced,heat,cloudT};
  const keep=x=>x.events.filter(([,k])=>k!=='--sunvx'&&k!=='--sunvy');
  assert.deepEqual(keep(run(source,args)),keep(run(baseline,args)),JSON.stringify(args));
 }
});
test('S2-06 literal target fixtures preserve low Sun, apex, measured line and no-timetable arc geometry',()=>{
 for(const [e,horizon,kind,want] of [[0,156,'measured','156.0px'],[20,156,'arc','98.0px'],[40,156,'measured','40.0px'],[-2,216,'fallback','216.0px'],[10,247.35,'measured','195.5px']]){
  const v=run(source,{e,horizon,kind}).values;
  assert.equal(v['--sunlift'],want);assert.equal(v['--sunx2'],'20.0px');
 }
});
test('S2-06 percentage and changed-rounding defects are rejected by semantic position assertions',()=>{
 assert.throws(()=>alignment(baseline),/rounded body px/,'unmodified parent must be RED');
 const broken=source.replace('sunLiftPx.toFixed(1)','sunLiftPx.toFixed(0)');
 const args={e:10,horizon:247.35};
 const keep=x=>x.events.filter(([,k])=>k!=='--sunvx'&&k!=='--sunvy');
 assert.throws(()=>assert.deepEqual(keep(run(broken,args)),keep(run(baseline,args))),assert.AssertionError,'changed rounding is killed by the same preserved-write assertion');
});
test('typed anchor initial values resolve to the unchanged body fallback24px/14px before first publication',()=>{
 function initial(html,name,size){const match=html.match(new RegExp('@property '+name+'\\{[^}]*initial-value:([^}]+)'));assert.ok(match);const value=match[1].trim();return parseFloat(value)*(value.endsWith('%')?size/100:1);}
 assert.equal(initial(source,'--sunvx',323),24);assert.equal(initial(source,'--sunvy',528),14);
 assert.notEqual(initial(baseline,'--sunvx',323),24);assert.notEqual(initial(baseline,'--sunvy',528),14);
});
test('S2 product change adds no clock or scheduling calls and leaves body declarations and markup intact',()=>{
 const tokenCounts=s=>Object.fromEntries(['requestAnimationFrame','setTimeout','setInterval','Date.now','performance.now'].map(t=>[t,s.split(t).length]));
 assert.deepEqual(tokenCounts(source),tokenCounts(baseline));
 const diff=execFileSync('git',['diff',parent,'--','src/native/index.html'],{cwd:root,encoding:'utf8'});
 assert.equal(diff.split('\n').filter(line=>line.startsWith('+')&&!line.startsWith('+++')).some(line=>/requestAnimationFrame|setTimeout|setInterval|Date\.now|performance\.now/.test(line)),false,'authored diff adds no clock/scheduling reference');
 const rule=(s,selector)=>s.slice(s.indexOf(selector+'{'),s.indexOf('}',s.indexOf(selector+'{'))+1);
 for(const selector of ['.atmo .sunbody','.atmo .suncorner','.atmo .suncorner .disc,.atmo .sunbody .disc','.c.fast,.c.fast *','.c.sky-initializing,.c.sky-initializing .sky *,.c.sky-initializing .atmo *,.c.sky-initializing .wfx *,.c.sky-initializing .climate *,.c.sky-initializing .scrim'])assert.equal(rule(source,selector),rule(baseline,selector));
 const markup=s=>s.slice(s.indexOf('</style>'),s.indexOf('<script>',s.indexOf('</style>')));
 assert.equal(markup(source),markup(baseline),'B preserves blend groups, cloud mask, stacking order and hidden-selector structure');
});

test('candidate source drives both axes with the unchanged body ease in normal and reduced modes',()=>{
 assert.equal(q.anchorRepresentation(source),'px');assert.equal(q.anchorRepresentation(baseline),'percentage');
 for(const reduced of [false,true]){const d=q.transitionDefinition(source,{reduced});assert.deepEqual(d.body,{duration:2400,easing:'ease'});assert.deepEqual(d.corner,d.body);assert.deepEqual(d.x,d.body);assert.deepEqual(d.y,d.body);
 for(let time=0;time<=2800;time+=1000/60){const m=q.sourceModel(source,{start:{x:20,y:120},end:{x:30,y:140},time,reduced});assert.ok(m.norm<=.25,'source model absolute anchor equality');}}
});
test('snap scope applies to the card anchor and both body groups, and a scope removal is rejected',()=>{
 for(const snap of ['fast','sky-initializing']){const d=q.transitionDefinition(source,{snap});for(const v of Object.values(d))assert.equal(v.duration,0);}
 const changed=source.replace('.c.fast,.c.fast *{transition:none!important}','.c.fast *{transition:none!important}');
 assert.notEqual(q.transitionDefinition(changed,{snap:'fast'}).x.duration,0,'removing card scope leaves the anchor moving');
});
test('complete rollback includes original CSS and anchor writes, refuses wrong candidate hash and existing output',()=>{
 const repo=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(repo,'src/native/index.html')),hash=crypto.createHash('sha256').update(source).digest('hex'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'r003b-s2-rollback-')),out=path.join(dir,'source.html');
 try{assert.throws(()=>prepareRollback({repo,out,expectedCandidateSha256:'0'.repeat(64)}),/hash mismatch/);const receipt=prepareRollback({repo,out,expectedCandidateSha256:hash}),baseline=execFileSync('git',['-C',repo,'show',q.BASELINE+':src/native/index.html'],{maxBuffer:4*1024*1024});assert.deepEqual(fs.readFileSync(out),baseline);assert.equal(receipt.bytes,baseline.length);assert.throws(()=>prepareRollback({repo,out,expectedCandidateSha256:hash}),/EEXIST/);}finally{fs.rmSync(dir,{recursive:true,force:true});}
});
