'use strict';
// R003B S2 test instruments. Pure arithmetic is a source model, never native evidence.
const OPTICS=['sunhalo','sundogs','sunpillar','godray'];
const BASELINE='12d713e05001de9e703a3ec14ef8fbdb5ba27145';
const round1=n=>Number(n.toFixed(1));
function finite(n,label){if(!Number.isFinite(n))throw new TypeError(label+' must be finite');return n;}
function cubicProgress(time,duration,easing='ease'){
 finite(time,'time');finite(duration,'duration');
 if(duration<=0)return 1;
 const x=Math.max(0,Math.min(1,time/duration));if(easing==='linear')return x;
 const points={ease:[.25,.1,.25,1],'ease-in-out':[.42,0,.58,1]}[easing];
 if(!points)throw new Error('unsupported model easing: '+easing);
 const curve=(t,a,b)=>3*(1-t)**2*t*a+3*(1-t)*t*t*b+t*t*t;
 let lo=0,hi=1;for(let n=0;n<55;n++){const mid=(lo+hi)/2;if(curve(mid,points[0],points[2])<x)lo=mid;else hi=mid;}
 return curve((lo+hi)/2,points[1],points[3]);
}
function timingOnly({jump,time,reduced=false}){
 finite(jump,'jump');return jump*((reduced?1:cubicProgress(time,1100,'linear'))-cubicProgress(time,2400,'ease'));
}
function exactTargets({x=20,y,paddingWidth=323,paddingHeight=528,representation='percentage'}){
 [x,y,paddingWidth,paddingHeight].forEach((n,i)=>finite(n,'target '+i));
 const body={x:round1(x),y:round1(y)};
 const optics=representation==='px'?{...body}:representation==='percentage'?{x:round1(x/325*100)/100*paddingWidth,y:round1(y/530*100)/100*paddingHeight}:null;
 if(!optics)throw new Error('unknown anchor representation');
 return {body,optics,static:{x:optics.x-body.x,y:optics.y-body.y}};
}
function exactModel({start,end,time,reduced=false,representation='percentage',anchorDuration=representation==='px'?2400:1100,anchorEasing=representation==='px'?'ease':'linear',bodyDuration=2400,bodyEasing='ease',snap=false}){
 const a=exactTargets({...start,representation}),b=exactTargets({...end,representation});
 const bp=snap?1:cubicProgress(time,bodyDuration,bodyEasing),op=snap||reduced&&representation==='percentage'?1:cubicProgress(time,anchorDuration,anchorEasing);
 const body={},optics={},error={};for(const axis of ['x','y']){body[axis]=a.body[axis]+bp*(b.body[axis]-a.body[axis]);optics[axis]=a.optics[axis]+op*(b.optics[axis]-a.optics[axis]);error[axis]=optics[axis]-body[axis];}
 return {body,optics,error,norm:Math.hypot(error.x,error.y),timingOnly:timingOnly({jump:b.body.y-a.body.y,time,reduced}),start:a,end:b};
}
function cssRules(html){
 const css=html.slice(html.indexOf('<style>')+7,html.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g,'');
 const rules=[];
 function parse(text,media=null){let i=0;while(i<text.length){const b=text.indexOf('{',i);if(b<0)break;let depth=1,end=b+1;while(end<text.length&&depth){if(text[end]==='{')depth++;if(text[end]==='}')depth--;end++;}if(depth)throw new Error('unterminated authored CSS');const selector=text.slice(i,b).trim(),body=text.slice(b+1,end-1);if(selector.startsWith('@media'))parse(body,selector);else if(!selector.startsWith('@'))rules.push({selector,body,media});i=end;}}
 parse(css);return rules;
}
function transitionDefinition(html,{reduced=false,snap=false}={}){
 let card='',body='',corner='',snapCard=false,snapBody=false;
 for(const r of cssRules(html)){
  if(r.media?.includes('no-preference')&&reduced||r.media?.includes(':reduce')&&!reduced)continue;
  const match=r.body.match(/(?:^|;)\s*transition\s*:\s*([^;]+)/);if(!match)continue;
  if(r.selector==='.c')card=match[1];
  if(r.selector==='.atmo .sunbody')body=match[1];
  if(r.selector==='.atmo .suncorner')corner=match[1];
  if(snap&&r.selector.includes('.c.'+snap)){
   if(r.selector.split(',').some(s=>s.trim()==='.c.'+snap))snapCard=match[1].startsWith('none')&&match[1].includes('!important');
   if(r.selector.includes('.atmo *')||r.selector.includes('.c.'+snap+' *'))snapBody=match[1].startsWith('none')&&match[1].includes('!important');
  }
 }
 if(snapCard)card='none';if(snapBody)body=corner='none';
 function item(value,key){if(value.startsWith('none'))return {duration:0,easing:'linear'};const x=value.split(',').map(s=>s.trim()).find(s=>s.startsWith(key+' '));if(!x)return {duration:0,easing:'linear'};const m=x.match(/\s(\d*\.?\d+)(ms|s)\s+(ease-in-out|linear|ease)(?:\s|$)/);if(!m)throw new Error('unmodelled transition '+x);return {duration:+m[1]*(m[2]==='s'?1000:1),easing:m[3]};}
 return {body:item(body,'transform'),corner:item(corner,'transform'),x:item(card,'--sunvx'),y:item(card,'--sunvy')};
}
function sourceModel(html,options){
 const defs=transitionDefinition(html,options),p=options.representation??anchorRepresentation(html);
 return exactModel({...options,representation:p,bodyDuration:defs.body.duration,bodyEasing:defs.body.easing,anchorDuration:defs.y.duration,anchorEasing:defs.y.easing,snap:!!options.snap});
}
function anchorRepresentation(html){
 // Execute the actual authored writer. Source spelling is not evidence of its output units.
 const vm=require('node:vm'),begin=html.indexOf('function paintSolarPresentation('),end=html.indexOf('\nfunction nativeLunarPresentation(',begin);
 if(begin<0||end<=begin)throw new Error('solar writer boundary unavailable');
 const values={},style={setProperty:(k,v)=>{values[k]=String(v);},removeProperty:k=>{delete values[k];}},box={getBoundingClientRect:()=>({top:0,width:323,height:528})},line={getBoundingClientRect:()=>({top:120,width:295,height:0})};
 const context={clamp:x=>Math.max(0,Math.min(1,x)),simNow:()=>0,$:s=>s==='.atmo'?box:s==='.arc .horizon'?line:null,c:{style},A:{solarElevationDeg:0,sunCoreRGB:'rgb(255,240,220)',sunMidRGB:'rgb(240,220,180)',sunCloudT:1,heat:0}};
 vm.runInNewContext(html.slice(begin,end)+'\npaintSolarPresentation(c,A,false);',context,{timeout:1000});
 if(values['--sunvx']===values['--sunx2']&&values['--sunvy']===values['--sunlift']&&/px$/.test(values['--sunvx'])&&/px$/.test(values['--sunvy']))return 'px';
 if(/%$/.test(values['--sunvx'])&&/%$/.test(values['--sunvy']))return 'percentage';
 throw new Error('solar anchor output does not match either declared positional model');
}
const readablePoint=value=>Number.isFinite(value?.x)&&Number.isFinite(value?.y);
// Global binding, independent readable units and whole-trace coverage are
// different evidence. Missing later data never retracts an admitted earlier unit.
function traceAdmission(trace){
 const globalProblems=[];if(trace?.schema!=='r003b-s2-trace/1')globalProblems.push('missing trace schema');if(trace?.clock!=='native-performance-and-rAF')globalProblems.push('frame timing clock is not native performance/rAF');
 const problems=globalProblems.slice(),units=[],bound=!globalProblems.length;if(!bound)return {bound,globalProblems,problems,units};
 const frames=Array.isArray(trace.frames)?trace.frames:[];if(frames.length<3)problems.push('missing native frames');let last=-Infinity,displayed=0;
 for(const [index,frame]of frames.entries()){
  const f=frame??{},timed=Number.isFinite(f.t)&&f.t>last;if(timed)last=f.t;else problems.push('nonmonotonic or missing frame time');
  const body=readablePoint(f.body)?f.body:null;if(!body)problems.push('unreadable body');const optics={};
  for(const key of OPTICS){const o=f.optics?.[key];if(!readablePoint(o)||!Number.isFinite(o.opacity)||typeof o.displayed!=='boolean')problems.push('missing optic '+key);else{optics[key]=o;if(o.displayed)displayed++;}}
  units.push({index,frame:f,timed,body,optics});
 }
 if(!displayed)problems.push('no displayed optic');if(trace.completed!==true)problems.push('incomplete capture');
 return {bound,globalProblems,problems:[...new Set(problems)],units};
}
function traceProblems(trace){return traceAdmission(trace).problems;}
function assessRegistration(trace,{dynamic=.5,settled=.25}={}){
 const admitted=traceAdmission(trace);if(!admitted.bound)return {verdict:'NOT RUN',reason:admitted.globalProblems.join('; ')};
 let max=0,settledMax=0,settledFrames=0,observations=0;
 for(const u of admitted.units){if(!u.timed||!u.body)continue;for(const o of Object.values(u.optics)){if(!o.displayed)continue;const d=Math.hypot(o.x-u.body.x,o.y-u.body.y);observations++;max=Math.max(max,d);if(u.frame.settled===true){settledMax=Math.max(settledMax,d);settledFrames++;}}}
 const metrics={max,settledMax,observations,limits:{dynamic,settled},coverageProblems:admitted.problems};
 if(max>dynamic||settledMax>settled)return {verdict:'FAIL',reason:'absolute two-axis bound exceeded in an independently readable observation; no control/static subtraction',...metrics};
 if(admitted.problems.length||!settledFrames)return {verdict:'NOT RUN',reason:admitted.problems.join('; ')||'missing settled native observation',...metrics};
 const cadence=captureCadence(trace.frames);return {verdict:cadence.verdict==='PASS'?'PASS':'INCONCLUSIVE',reason:cadence.verdict==='PASS'?'absolute two-axis centres; no control/static subtraction':'sample gap leaves rendered-frame coverage unproved',...metrics,cadence};
}
function quantile(a,p){if(!a.length)return null;const s=a.slice().sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(p*s.length))];}
function captureCadence(frames,{minFps=30,maxGapMs=1000/30+1}={}){
 if(!Array.isArray(frames)||frames.length<3)return {verdict:'NOT RUN',reason:'missing timestamped capture frames'};
 const times=frames.map(x=>typeof x==='number'?x:x.t),gaps=times.slice(1).map((x,i)=>x-times[i]);
 if(gaps.some(x=>!Number.isFinite(x)||x<=0))return {verdict:'FAIL',reason:'duplicate, nonmonotonic or missing capture timestamps'};
 const fps=1000*(times.length-1)/(times.at(-1)-times[0]),maxGap=Math.max(...gaps);
 return {verdict:fps>=minFps&&maxGap<=maxGapMs?'PASS':'INCONCLUSIVE',fps,maxGapMs:maxGap,p95GapMs:quantile(gaps,.95),frames:times.length,reason:'actual frame timestamps; encoder nominal FPS is not acquisition evidence'};
}
function compareBodyTraces(baseline,candidate,{limit=.25,alignment='sampler'}={}){
 const admissions=[traceAdmission(baseline),traceAdmission(candidate)];if(admissions.some(a=>!a.bound))return {verdict:'NOT RUN',reason:admissions.flatMap(a=>a.globalProblems).join('; ')};const errors=admissions.flatMap(a=>a.problems);
 let baseOrigin=0,candidateOrigin=0;
 if(alignment==='target-adoption'){
  const events=[baseline,candidate].map(trace=>trace.stimulus?.targetAdoption);
  if(events.some(e=>e?.type!=='body-target-write'||e.clock!=='native-performance'||!Number.isFinite(e.t)||!['--sunlift','--sunx2'].includes(e.property)||!e.beforeTargets||!e.targets))return {verdict:'NOT RUN',reason:'actual native body target-write events are required; motion onset is not an alignment surrogate'};
  for(const key of ['--sunlift','--sunx2'])if(events.some(e=>!Number.isFinite(parseFloat(e.targets[key]))||!Number.isFinite(parseFloat(e.beforeTargets[key])))||events[0].targets[key]!==events[1].targets[key]||events[0].beforeTargets[key]!==events[1].beforeTargets[key])return {verdict:'NOT RUN',reason:'body comparison requires the same observed old/new target values'};
  [baseOrigin,candidateOrigin]=events.map(e=>e.t);
 }else if(alignment!=='sampler')throw new Error('unknown body alignment');
 const observations=(admission,origin)=>{const values=[];let previous=-Infinity;for(const u of admission.units){if(!u.timed||!u.body)continue;const time=alignment==='target-adoption'?u.frame.t-origin:u.frame.elapsedMs;if(!Number.isFinite(time)||time<=previous){errors.push('missing or nonmonotonic body comparison time');continue;}previous=time;values.push({time,body:u.body});}return values;};
 let maximum=0,count=0,gap=false;const b=observations(admissions[0],baseOrigin),candidates=observations(admissions[1],candidateOrigin);
 for(const c of candidates){const exact=b.find(f=>Math.abs(f.time-c.time)<=1e-7);let expected=exact?.body;if(!expected){const i=b.findIndex(f=>f.time>c.time);if(i<1)continue;const l=b[i-1],r=b[i],span=r.time-l.time;if(span>100){gap=true;continue;}const u=(c.time-l.time)/span;expected={x:l.body.x+(r.body.x-l.body.x)*u,y:l.body.y+(r.body.y-l.body.y)*u};}maximum=Math.max(maximum,Math.hypot(c.body.x-expected.x,c.body.y-expected.y));count++;}
 const metrics={maxDifference:maximum,limit,comparedFrames:count,alignment,origins:{baseline:baseOrigin,candidate:candidateOrigin},coverageProblems:[...new Set(errors)]};
 if(maximum>limit)return {verdict:'FAIL',reason:'independently admitted body observation pair exceeds the unchanged0.25px bound',...metrics};
 if(errors.length)return {verdict:'NOT RUN',reason:[...new Set(errors)].join('; '),...metrics};
 if(count<3&&!gap)return {verdict:'NOT RUN',reason:'no common elapsed-time range',...metrics};
 const cadence=[captureCadence(baseline.frames),captureCadence(candidate.frames)],limited=gap||cadence.some(c=>c.verdict!=='PASS');
 return {verdict:limited?'INCONCLUSIVE':'PASS',...metrics,cadence,reason:gap?'body interpolation gap >100ms is not an independently measured body discrepancy':limited?'native cadence leaves body trajectory coverage unproved':alignment==='target-adoption'?'aligned only to independently observed body target writes; no response-onset fit or position subtraction':'sampler-aligned synthetic stimulus; linear interpolation between real baseline samples'};
}
// This function is deliberately serialisable for frame.evaluate. It is test-only.
function readCentresInPage(){
 const card=document.querySelector('.c'),body=document.querySelector('.sunbody');if(!card||!body)throw new Error('missing body/card');
 const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,width:r.width,height:r.height};};
 const optics={};for(const key of ['sunhalo','sundogs','sunpillar','godray']){const e=document.querySelector('.'+key);if(!e)throw new Error('missing optic '+key);let effective=1,visible=true;for(let n=e;n&&n.nodeType===1;n=n.parentElement){const s=getComputedStyle(n);effective*=Number(s.opacity);if(s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse')visible=false;}const s=getComputedStyle(e);optics[key]={...rect(e),opacity:Number(s.opacity),effectiveOpacity:effective,display:s.display,visibility:s.visibility,displayed:visible&&effective>0};}
 const style=getComputedStyle(card),targets={};for(const k of ['--sunx2','--sunlift','--sunvx','--sunvy','--sunhalo','--sundogs','--sunpillar','--ray'])targets[k]=card.style.getPropertyValue(k);
 const frame=window.realSkyFrame?.(),registration=frame?.raster?.displayPresentation?.solarRegistration;let aureole=null;
 if(frame&&registration){window.__r003bFrameIds??=new WeakMap();window.__r003bNextFrameId??=1;if(!window.__r003bFrameIds.has(frame))window.__r003bFrameIds.set(frame,window.__r003bNextFrameId++);const altitude=frame.raster.physicalState?.sun?.altDeg,u=Math.min(1,Math.max(0,(altitude-10)/10));aureole={frameId:window.__r003bFrameIds.get(frame),utcMs:frame.utcMs,active:registration.active,altitude,blend:u*u*(3-2*u)*(registration.presence??0),anchor:registration.display};}
 return {t:performance.now(),body:rect(body),corner:rect(document.querySelector('.suncorner')),optics,targets,classes:card.className,reduced:matchMedia('(prefers-reduced-motion:reduce)').matches,motionfull:card.classList.contains('motionfull'),card:rect(card),computed:{sunvx:style.getPropertyValue('--sunvx'),sunvy:style.getPropertyValue('--sunvy')},aureole,hidden:['.atmo>.sun','.sunhaze','.anticrep'].map(sel=>({selector:sel,display:getComputedStyle(document.querySelector(sel)).display}))};
}
async function collectGateC(subject,{mutant=null}={}){
 if(mutant){if(mutant!=='centre-screen')throw new Error('unknown Gate C mutant');await subject.frame.evaluate(()=>{const c=document.querySelector('.c');c.classList.add('fast');c.style.setProperty('--sunvx','161.5px');c.style.setProperty('--sunvy','264px');void c.offsetWidth;});}
 const result=await subject.frame.evaluate(readCentresInPage);return {...result,identity:subject.identity,mutant};
}
function requiredOpticsForScene(scene){
 const forced={halo:'sunhalo',sundogs:'sundogs',pillar:'sunpillar'}[scene?.optic];if(forced)return [forced];
 if(scene?.natural==='cirrus'||scene?.id==='natural-cirrus')return ['sunhalo'];
 if(scene?.natural==='crepuscular'||scene?.id==='crepuscular')return ['godray'];
 throw new Error('Gate C scene has no declared physical stimulus');
}
function assessGateC({baseline,control,candidate,mutant,requiredOptics}){
 const roles={baseline,control,candidate,mutant},missing=[],failures=[],limits=[],perOptic={};
 if(!Array.isArray(requiredOptics)||!requiredOptics.length||new Set(requiredOptics).size!==requiredOptics.length||requiredOptics.some(k=>!OPTICS.includes(k)))return {verdict:'NOT RUN',reason:'requires named physical stimulus optics'};
 const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y),appearance=o=>o&&['opacity','effectiveOpacity'].every(k=>Number.isFinite(o[k])&&o[k]>=0&&o[k]<=1)&&typeof o.displayed==='boolean'&&typeof o.display==='string'&&o.display.length>0&&typeof o.visibility==='string'&&o.visibility.length>0;
 for(const [role,value]of Object.entries(roles))if(!value||!point(value.body))missing.push(role+' body');
 let max=0,mutantMax=0,visible=0;
 for(const key of OPTICS){
  const b=baseline?.optics?.[key],k=control?.optics?.[key],c=candidate?.optics?.[key],m=mutant?.optics?.[key];
  const observed={baseline:b,control:k,candidate:c,mutant:m};
  for(const [role,o]of Object.entries(observed))if(!point(o)||!appearance(o))missing.push(role+' '+key+' complete appearance/centre');
  // An observed violation is retained even if another observation is unavailable.
  if(c?.displayed===true&&point(c)&&point(candidate?.body)){visible++;const distance=Math.hypot(c.x-candidate.body.x,c.y-candidate.body.y);max=Math.max(max,distance);if(distance>.25)failures.push(key+' settled alignment exceeds0.25px');}
  if([b,k,c].some(o=>!appearance(o)||!point(o)))continue;
  const state=o=>[o.display,o.visibility,o.displayed],stable=state(b).every((x,i)=>x===state(k)[i]);
  if(!stable)limits.push(key+' repeated baseline display/visibility is unstable');
  else if(state(b).some((x,i)=>x!==state(c)[i]))failures.push(key+' display/visibility changed');
  const opacity={};for(const field of ['opacity','effectiveOpacity']){const difference=Math.abs(c[field]-b[field]),envelope=Math.abs(k[field]-b[field]);opacity[field]={difference,controlEnvelope:envelope};if(difference>envelope+1e-6)failures.push(key+' '+field+' changed beyond its own control envelope');}
  const mutantObserved=appearance(m)&&point(m)&&point(mutant?.body),mutantDistance=mutantObserved&&m.displayed?Math.hypot(m.x-mutant.body.x,m.y-mutant.body.y):null;if(mutantDistance!==null)mutantMax=Math.max(mutantMax,mutantDistance);
  if(requiredOptics.includes(key)){
   if(!b.displayed||!k.displayed||!c.displayed)limits.push(key+' required physical stimulus was not observed in all ordinary roles');
   else if(mutantObserved&&(!m.displayed||mutantDistance<=.5))failures.push(key+' visible centre-screen discriminator was not rejected');
  }
  perOptic[key]={baselineDisplayed:b.displayed,controlDisplayed:k.displayed,candidateDisplayed:c.displayed,displayControlStable:stable,opacity,mutantDistance};
 }
 const hiddenSelectors=['.atmo>.sun','.sunhaze','.anticrep'];
 for(const [role,value]of Object.entries(roles)){
  if(!Array.isArray(value?.hidden)){missing.push(role+' hidden-layer observations');continue;}
  if(value.hidden.length!==hiddenSelectors.length||new Set(value.hidden.map(h=>h?.selector)).size!==hiddenSelectors.length)missing.push(role+' complete unique hidden-layer observations');
  for(const selector of hiddenSelectors){const h=value.hidden.find(h=>h?.selector===selector);if(!h||typeof h.display!=='string')missing.push(role+' '+selector);else if(h.display!=='none')failures.push(role+' '+selector+' hidden layer became visible');}
 }
 const verdict=failures.length?'FAIL':missing.length?'NOT RUN':limits.length?'INCONCLUSIVE':'PASS';
 return {verdict,reason:failures.length?failures.join('; '):missing.length?missing.join('; '):limits.length?limits.join('; '):'per-optic appearance preserved within its own measured control; required stimulus aligned and its centre-screen discriminator rejected',failures,missing,limitations:limits,metrics:{max,mutantMax,visible,requiredOptics,perOptic}};
}
function assessSnap(trace,{candidate=false}={}){
 const admitted=traceAdmission(trace);if(!admitted.bound)return {verdict:'NOT RUN',reason:admitted.globalProblems.join('; ')};const problems=admitted.problems.slice();let maximumBody=0,maximumAnchor=0,maximumRaw=0;
 const length=(value,span)=>{if(typeof value!=='string'||!Number.isFinite(parseFloat(value)))return null;return /px\s*$/.test(value)?parseFloat(value):/%\s*$/.test(value)&&Number.isFinite(span)?parseFloat(value)*span/100:null;};
 for(const u of admitted.units){if(!u.timed)continue;const f=u.frame,card=f.card,validCard=readablePoint(card)&&Number.isFinite(card.width)&&Number.isFinite(card.height)&&card.width>2&&card.height>2;
  const b={x:length(f.targets?.['--sunx2']),y:length(f.targets?.['--sunlift'])},o={x:length(f.targets?.['--sunvx'],validCard?card.width-2:undefined),y:length(f.targets?.['--sunvy'],validCard?card.height-2:undefined)};
  const bodyTarget=readablePoint(b),anchorTarget=readablePoint(o);if(!validCard||!bodyTarget||!anchorTarget)problems.push('missing snap target/card observation');
  // Parent element positions share the card's padding origin, one border pixel in.
  const origin=validCard?{x:card.x-card.width/2+1,y:card.y-card.height/2+1}:null;
  if(u.body&&origin&&bodyTarget)maximumBody=Math.max(maximumBody,Math.hypot(u.body.x-origin.x-b.x,u.body.y-origin.y-b.y));
  for(const optic of Object.values(u.optics)){if(!optic.displayed)continue;if(origin&&anchorTarget)maximumAnchor=Math.max(maximumAnchor,Math.hypot(optic.x-origin.x-o.x,optic.y-origin.y-o.y));if(u.body)maximumRaw=Math.max(maximumRaw,Math.hypot(optic.x-u.body.x,optic.y-u.body.y));}
 }
 const metrics={maximumBody,maximumAnchor,maximumRaw,coverageProblems:[...new Set(problems)]};
 if(maximumBody>.25||maximumAnchor>.25||candidate&&maximumRaw>.25)return {verdict:'FAIL',reason:'independently admitted snap observation exceeds its unchanged0.25px bound; baseline static percentage displacement retained',...metrics};
 if(problems.length)return {verdict:'NOT RUN',reason:[...new Set(problems)].join('; '),...metrics};
 const cadence=captureCadence(trace.frames);return {verdict:cadence.verdict==='PASS'?'PASS':'INCONCLUSIVE',reason:cadence.verdict==='PASS'?'snap timing relative to each exact target; baseline static percentage displacement retained, candidate absolute bound unchanged':'native cadence leaves snap coverage unproved',...metrics,cadence};
}
function assessFrozenControl(trace,{candidate=false}={}){
 const admitted=traceAdmission(trace);if(!admitted.bound)return {verdict:'NOT RUN',reason:admitted.globalProblems.join('; ')};const before=trace.stimulus?.before?.targets,problems=admitted.problems.slice(),snap=assessSnap(trace,{candidate});let targetExcursion=0;
 for(const key of ['--sunlift','--sunx2']){const initial=parseFloat(before?.[key]);if(!Number.isFinite(initial)){problems.push('frozen control has no observed initial '+key);continue;}for(const u of admitted.units){if(!u.timed)continue;const value=parseFloat(u.frame.targets?.[key]);if(!Number.isFinite(value)){problems.push('frozen control is missing a per-frame '+key);continue;}targetExcursion=Math.max(targetExcursion,Math.abs(value-initial));}}
 const verdict=targetExcursion>1e-6||snap.verdict==='FAIL'?'FAIL':problems.length?'NOT RUN':snap.verdict;
 return {...snap,verdict,targetExcursion,coverageProblems:[...new Set([...problems,...snap.coverageProblems??[]])],reason:targetExcursion>1e-6?'frozen simTime target changed during the return':snap.verdict==='FAIL'?snap.reason:problems.length?[...new Set(problems)].join('; '):snap.reason+'; every frozen target remained fixed',baselineRawStatic:candidate?null:snap.maximumRaw};
}
function attributeStaticOptics({baseline,control,candidate,reverted,regions={}}){
 const images=[baseline,control,candidate,reverted];if(images.some(x=>!x||!x.data||x.width!==baseline?.width||x.height!==baseline?.height||x.data.length!==baseline?.data.length))return {verdict:'NOT RUN',reason:'four equal-shape decoded captures required'};
 const names=Object.keys(regions),counts=Object.fromEntries(names.map(n=>[n,{changed:0,attributed:0,unattributed:0}]));let changed=0,attributed=0,unattributed=0;const excess=[];
 for(let p=0;p<baseline.width*baseline.height;p++){let delta=0,envelope=0,residual=0;for(let c=0;c<4;c++){const i=p*4+c;delta=Math.max(delta,Math.abs(candidate.data[i]-baseline.data[i]));envelope=Math.max(envelope,Math.abs(control.data[i]-baseline.data[i]));residual=Math.max(residual,Math.abs(reverted.data[i]-baseline.data[i]));}if(delta<=envelope)continue;changed++;const explained=residual<=envelope;if(explained)attributed++;else unattributed++;const owned=names.filter(n=>regions[n][p]);for(const n of owned){counts[n].changed++;counts[n][explained?'attributed':'unattributed']++;}excess.push({x:p%baseline.width,y:Math.floor(p/baseline.width),delta,controlEnvelope:envelope,revertedResidual:residual,attribution:explained?'only anchor representation restored in candidate':'UNATTRIBUTED',regions:owned});}
 return {verdict:unattributed?'FAIL':'PASS',reason:'per-pixel same-tree envelope and actual anchor-reverted composite, no universal0.7px allowance',changed,attributed,unattributed,regions:counts,excess};
}
module.exports={BASELINE,OPTICS,round1,cubicProgress,timingOnly,exactTargets,exactModel,cssRules,transitionDefinition,anchorRepresentation,sourceModel,readablePoint,traceAdmission,traceProblems,assessRegistration,assessSnap,assessFrozenControl,attributeStaticOptics,captureCadence,compareBodyTraces,quantile,readCentresInPage,collectGateC,requiredOpticsForScene,assessGateC};
