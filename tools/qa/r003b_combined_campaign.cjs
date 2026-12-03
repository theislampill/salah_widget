'use strict';
// R003B combined registration campaign. Run only on an independently built integration commit
// containing both S1 geometry and S2 compatible easing. These recipes are not observations.
// This integration campaign remeasures the refined presentation; S1 owns its separate preview-stage cells.
const path=require('node:path');
const {runCampaign,ENGINES,sha256}=require('./r003b_campaign_common.cjs');
const MADINAH='#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&units=c&seed=1';
const CLEAR=Object.freeze({code:0,cloud:0,cloudLow:0,cloudMid:0,cloudHigh:0,temperature:25,rh:45,dewPoint:12,wind:2,visibility:24000,isDay:1});
const CIRRUS=Object.freeze({code:2,cloud:35,cloudLow:0,cloudMid:20,cloudHigh:30,temperature:-5,rh:80,dewPoint:-8,wind:2,visibility:24000,isDay:1});
const BROKEN=Object.freeze({code:2,cloud:50,cloudLow:0,cloudMid:45,cloudHigh:5,temperature:25,rh:80,dewPoint:18,wind:2,visibility:24000,isDay:1});
function scenes(){
  const result=[];
  for(const optic of ['halo','sundogs','pillar'])for(const time of ['05:50','12:30','18:55'])result.push({id:'forced-'+optic+'-'+time.replace(':',''),optic,time,hash:MADINAH+'&simTime='+time+'&simWx=0&debugOptic='+optic,weather:CLEAR,weatherId:'clear',rowIds:optic==='halo'&&time==='12:30'?['S1-07','S2-08']:['S2-08'],requiredFeatures:['sun','horizon']});
  result.push({id:'natural-cirrus',time:'07:00',hash:MADINAH+'&simTime=07:00',weather:CIRRUS,weatherId:'natural-cold-cirrus',rowIds:['S1-07','S2-08'],requiredFeatures:['sun','horizon']});
  result.push({id:'crepuscular',time:'07:00',hash:MADINAH+'&simTime=07:00&simWx=2&simCloud=50&simTemp=25&simHumid=80',weather:BROKEN,weatherId:'broken-midcloud',rowIds:['S2-08'],requiredFeatures:['sun','horizon']});
  for(const [moonPhase,fraction]of [['crescent',.08],['half',.5],['gibbous',.8],['full',1],['new',.01]])result.push({id:'moon-'+moonPhase,moonPhase,fraction,time:'22:30',hash:MADINAH+'&simTime=22:30&simWx=0&simMoon='+fraction+'&simWax=1&simMoonAlt=20&simMoonH=42',weather:{...CLEAR,isDay:0},weatherId:'clear-night',rowIds:['S1-07'],requiredFeatures:['moon','horizon']});
  return result;
}
function makeCells(){return ENGINES.flatMap((engine,engineIndex)=>scenes().map(scene=>({id:engine+'-'+scene.id,engine,dpr:1,stage:'refined',rowIds:scene.rowIds,diagnostic:scene.id==='forced-halo-1230',priority:scene.id==='forced-halo-1230'?engineIndex:scene.id==='moon-new'?10+engineIndex:30+engineIndex,timeoutMs:scene.moonPhase?240000:150000,scene,timezone:'Asia/Riyadh',instant:'2026-09-07T04:00:00Z',clockMode:'fixed'})));}
// Bounded source-scope resolver for the prepared direct-selector B grammar.
// Unknown target-affecting syntax is refused. This is not a browser CSS engine
// or evidence of rendered geometry, timing or native acceptance.
function scopeError(message){throw new Error('combined source scope: '+message);}
function quotedEnd(text,start){
  const quote=text[start];
  for(let i=start+1;i<text.length;i++){if(text[i]==='\\')i++;else if(text[i]===quote)return i+1;}
  return scopeError('unterminated quoted source');
}
function cssClean(text){
  let result='';
  for(let i=0;i<text.length;){
    if(text[i]==='"'||text[i]==="'"){const end=quotedEnd(text,i);result+=text.slice(i,end);i=end;}
    else if(text.startsWith('/*',i)){const end=text.indexOf('*/',i+2);if(end<0)scopeError('unterminated CSS comment');result+=' ';i=end+2;}
    else result+=text[i++];
  }
  return result;
}
function splitCSS(text,delimiter){
  const result=[];let start=0,depth=0;
  for(let i=0;i<text.length;i++){
    if(text[i]==='"'||text[i]==="'"){i=quotedEnd(text,i)-1;continue;}
    if(text[i]==='('||text[i]==='[')depth++;
    else if(text[i]===')'||text[i]===']'){if(--depth<0)scopeError('unbalanced CSS value');}
    else if(depth===0&&(delimiter==='space'?/\s/.test(text[i]):text[i]===delimiter)){if(text.slice(start,i).trim())result.push(text.slice(start,i).trim());else if(delimiter!=='space')result.push('');start=i+1;}
  }
  if(depth)scopeError('unbalanced CSS value');
  if(text.slice(start).trim())result.push(text.slice(start).trim());else if(delimiter!=='space')result.push('');
  return result;
}
function cssRules(text,conditions=[]){
  const css=cssClean(text),rules=[];let start=0;
  while(start<css.length){
    while(start<css.length&&/\s/.test(css[start]))start++;
    if(start===css.length)break;
    let end=start,depth=0;
    for(;end<css.length;end++){
      if(css[end]==='"'||css[end]==="'"){end=quotedEnd(css,end)-1;continue;}
      if(css[end]==='('||css[end]==='[')depth++;
      else if(css[end]===')'||css[end]===']')depth--;
      else if(depth===0&&(css[end]==='{'||css[end]===';'))break;
    }
    if(end===css.length)scopeError('unterminated CSS rule');
    const selector=css.slice(start,end).trim();
    if(css[end]===';'){
      if(!/^@charset\b/i.test(selector))scopeError('unsupported CSS statement '+selector);
      start=end+1;continue;
    }
    let close=end+1;depth=1;
    for(;close<css.length&&depth;close++){
      if(css[close]==='"'||css[close]==="'"){close=quotedEnd(css,close)-1;continue;}
      if(css[close]==='{')depth++;else if(css[close]==='}')depth--;
    }
    if(depth)scopeError('unterminated CSS block');
    const body=css.slice(end+1,close-1);
    if(/^@media\b/i.test(selector))rules.push(...cssRules(body,[...conditions,{media:selector.replace(/^@media\s*/i,'')}]));
    else if(/^@(?:property|(?:-webkit-)?keyframes|font-face|counter-style)\b/i.test(selector)){/* Not element declarations. */}
    else if(selector.startsWith('@'))rules.push(...cssRules(body,[...conditions,{unsupported:selector}]));
    else{
      const declarations=splitCSS(body,';').filter(Boolean).map(part=>{
        const at=part.indexOf(':');if(at<1)scopeError('unsupported nested CSS declaration');
        const name=part.slice(0,at).trim().toLowerCase(),raw=part.slice(at+1).trim(),important=/!\s*important\s*$/i.test(raw);
        return {name,value:raw.replace(/!\s*important\s*$/i,'').trim(),important};
      });
      rules.push({selectors:splitCSS(selector,','),declarations,conditions});
    }
    start=close;
  }
  return rules;
}
function mediaApplies(query,reduced){
  // Prepared screen/all/print and reduced-motion conditions only. A relevant
  // unknown condition cannot silently suppress a possible overriding rule.
  return splitCSS(query.toLowerCase(),',').some(part=>{
    let value=part.trim(),negated=false;
    if(/^not\s+/.test(value)){negated=true;value=value.replace(/^not\s+/,'');}
    value=value.replace(/^only\s+/,'');
    const terms=value.split(/\s+and\s+/),answers=terms.map(term=>{
      term=term.trim();if(term==='all'||term==='screen'||term==='')return true;if(term==='print')return false;
      const match=/^\(\s*prefers-reduced-motion\s*:\s*(reduce|no-preference)\s*\)$/.exec(term);
      if(match)return reduced===(match[1]==='reduce');
      return null;
    });
    if(answers.includes(null))scopeError('unsupported applicable media '+query);
    const result=answers.every(Boolean);return negated?!result:result;
  });
}
function htmlRules(html,generatedCSS){
  const rules=[];let position=0;
  // Skip comments and script raw text; preserve every actual sheet's order.
  while(position<html.length){
    const start=html.indexOf('<',position);if(start<0)break;
    if(html.startsWith('<!--',start)){const end=html.indexOf('-->',start+4);if(end<0)scopeError('unterminated HTML comment');position=end+3;continue;}
    const name=/^<\s*([a-z][\w:-]*)\b/i.exec(html.slice(start));if(!name){position=start+1;continue;}
    let end=start+name[0].length;
    for(;end<html.length;end++){if(html[end]==='"'||html[end]==="'")end=quotedEnd(html,end)-1;else if(html[end]==='>')break;}
    if(end===html.length)scopeError('unterminated HTML tag');
    const tag=name[1].toLowerCase(),attributes={};
    for(const match of html.slice(start+name[0].length,end).matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))attributes[match[1].toLowerCase()]=match[2]??match[3]??match[4]??'';
    position=end+1;
    if(tag==='script'||tag==='style'){
      const close=new RegExp('</'+tag+'\\s*>','ig');close.lastIndex=position;const closing=close.exec(html);if(!closing)scopeError('unterminated HTML '+tag);
      if(tag==='style')rules.push(...cssRules(html.slice(position,closing.index),attributes.media?[{media:attributes.media}]:[]));
      position=close.lastIndex;
    }else if(tag==='link'&&(attributes.rel||'').toLowerCase().split(/\s+/).includes('stylesheet')){
      const href=attributes.href||'';
      if(/^(?:https?:)?\/\//i.test(href))continue; // Campaign routing permits zero external responses.
      if(href.replace(/^\.\//,'')!=='real-sky/native-sky.css'||generatedCSS===undefined)scopeError('unbound local stylesheet '+href);
      rules.push(...cssRules(generatedCSS,attributes.media?[{media:attributes.media}]:[]));
    }
  }
  return rules;
}
function builderCSS(builder){
  // Tokenize Python strings/comments without executing it. Admit the literal
  // css assignment/append grammar up to G.add, checking both physical branches.
  const tokens=[];
  for(let i=0;i<builder.length;){
    if(/\s/.test(builder[i])){i++;continue;}
    if(builder[i]==='#'){const end=builder.indexOf('\n',i);i=end<0?builder.length:end+1;continue;}
    const string=/^(r|u|b|f|br|rb|fr|rf)?('{3}|"{3}|'|")/i.exec(builder.slice(i));
    if(string){
      const start=i,prefix=(string[1]||'').toLowerCase(),quote=string[2],valueStart=i+string[0].length;i=valueStart;
      while(i<builder.length&&!builder.startsWith(quote,i)){if(builder[i]==='\\')i++;i++;}
      if(i>=builder.length)scopeError('unterminated builder string');
      const raw=builder.slice(valueStart,i);i+=quote.length;tokens.push({kind:'string',raw,prefix,start,end:i});continue;
    }
    const name=/^[A-Za-z_]\w*/.exec(builder.slice(i));
    if(name){tokens.push({kind:'name',value:name[0],start:i,end:i+name[0].length});i+=name[0].length;}
    else{tokens.push({value:builder[i],start:i,end:i+1});i++;}
  }
  const decode=token=>{
    if(token.prefix&&!['r','u'].includes(token.prefix))scopeError('unsupported builder CSS string prefix');
    if(token.prefix==='r')return token.raw;
    return token.raw.replace(/\\(\r?\n|[\\'"nrt]|.)/g,(_,escape)=>{
      if(escape==='\n'||escape==='\r\n')return '';if(escape==='n')return '\n';if(escape==='r')return '\r';if(escape==='t')return '\t';
      if(['\\',"'",'"'].includes(escape))return escape;
      return scopeError('unsupported builder CSS escape');
    });
  };
  const variants=[null,null];let bound=false;
  for(let i=0;i<tokens.length;i++){
    const token=tokens[i];
    if(token.value==='G'&&tokens[i+1]?.value==='.'&&tokens[i+2]?.value==='add'&&tokens[i+3]?.value==='('&&tokens[i+4]?.kind==='string'&&decode(tokens[i+4])==='real-sky/native-sky.css'){
      if(tokens[i+5]?.value!==','||tokens[i+6]?.value!=='css'||tokens[i+7]?.value!==')')scopeError('unbound builder CSS publication');
      bound=true;break;
    }
    if(token.value!=='css'||!['=','+'].includes(tokens[i+1]?.value))continue;
    const append=tokens[i+1].value==='+';if(append&&tokens[i+2]?.value!=='=')continue;
    const prefix=builder.slice(builder.lastIndexOf('\n',token.start-1)+1,token.start).trim();
    if(prefix!==''&&!/^if\s+physical\s*:\s*$/.test(prefix))scopeError('unsupported builder CSS assignment condition');
    const valueToken=tokens[i+(append?3:2)];if(valueToken?.kind!=='string')scopeError('builder CSS requires a literal string');
    const lineEnd=builder.indexOf('\n',valueToken.end),suffix=builder.slice(valueToken.end,lineEnd<0?builder.length:lineEnd).trim();
    if(suffix&&!suffix.startsWith('#'))scopeError('unsupported builder CSS expression');
    const value=decode(valueToken),indices=prefix===''?[0,1]:[1];
    for(const index of indices){if(append&&variants[index]===null)scopeError('builder CSS append before assignment');variants[index]=append?variants[index]+value:value;}
    i+=append?3:2;
  }
  if(!bound||variants.some(value=>value===null))scopeError('missing bound builder CSS literal');
  return [...new Set(variants)];
}
const TARGETS={
  '.real-sky-canvas':{tag:'canvas',direct:['.real-sky-canvas','canvas.real-sky-canvas'],ancestors:['c']},
  '.real-sky-preview':{tag:'canvas',direct:['.real-sky-preview','canvas.real-sky-preview'],ancestors:['c']},
  '.c':{tag:'div',direct:['.c','div.c'],ancestors:[]},
  '.atmo .sunbody':{tag:'div',direct:['.sunbody','div.sunbody','.atmo .sunbody'],ancestors:['c','atmo']},
  '.atmo .suncorner':{tag:'div',direct:['.suncorner','div.suncorner','.atmo .suncorner'],ancestors:['c','atmo']}
};
function selectorWeight(selector,target){
  const spec=TARGETS[target],normalized=selector.trim().replace(/\s+/g,' ');
  if(normalized==='*')return 0;if(normalized===spec.tag)return 1;
  if(spec.direct.includes(normalized))return (normalized.match(/\./g)||[]).length*100+(/^[a-z]/i.test(normalized)?1:0);
  // Ordinary/refined normal and reduced modes exclude the explicit snap states;
  // separate S2 cells qualify those states in native browsers.
  if(/(?:^|[ >])\.c\.(?:fast|sky-initializing)(?=[ .:#>\[]|$)/.test(normalized)||normalized.includes('::'))return null;
  const compounds=normalized.split(/[ >+~]+/),last=compounds.pop(),lastClasses=[...last.matchAll(/\.([\w-]+)/g)].map(match=>match[1]),targetClass=target.split('.').at(-1);
  if(lastClasses.length&&!lastClasses.includes(targetClass))return null;
  if(lastClasses.includes(targetClass))scopeError('unsupported target-affecting selector '+selector);
  const type=/^[a-z][\w-]*/i.exec(last)?.[0];if(type&&type!==spec.tag)return null;
  const ancestorClasses=compounds.flatMap(part=>[...part.matchAll(/\.([\w-]+)/g)].map(match=>match[1]));
  if(ancestorClasses.some(name=>!spec.ancestors.includes(name)))return null;
  scopeError('unsupported target-affecting selector '+selector);
}
const GEOMETRY=['top','right','bottom','left','width','height'];
const TRANSITION=['transition-property','transition-duration','transition-timing-function','transition-delay'];
const TRANSITION_DEFAULTS={'transition-property':['all'],'transition-duration':[0],'transition-timing-function':['ease'],'transition-delay':[0]};
function timeValue(token){const match=/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(ms|s)$/i.exec(token);return match?Number(match[1])*(match[2].toLowerCase()==='s'?1000:1):null;}
function easingValue(token){
  const value=token.toLowerCase();if(/^(?:ease|linear|ease-in|ease-out|ease-in-out|step-start|step-end)$/.test(value))return value;
  const bezier=/^cubic-bezier\((.*)\)$/.exec(value);
  if(bezier){const parts=splitCSS(bezier[1],',');if(parts.length!==4||parts.some(x=>!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(x)))scopeError('unsupported transition easing');const numbers=parts.map(Number);if(numbers.some(x=>!Number.isFinite(x)))scopeError('unsupported transition easing');return numbers.every((x,i)=>x===[.25,.1,.25,1][i])?'ease':value;}
  if(/^steps\(/.test(value))return value;
  return null;
}
function transitionShorthand(value){
  if(['initial','unset','none'].includes(value.toLowerCase()))return {...TRANSITION_DEFAULTS,'transition-property':[value.toLowerCase()==='none'?'none':'all']};
  const entries=splitCSS(value,',').map(part=>{
    let property=null,easing=null;const times=[];
    for(const token of splitCSS(part,'space')){
      const time=timeValue(token),timing=easingValue(token);
      if(time!==null){times.push(time);continue;}
      if(timing!==null){if(easing!==null)scopeError('duplicate transition easing');easing=timing;continue;}
      if(property!==null||!/^[-_a-z][\w-]*$/i.test(token)||['initial','unset','inherit','revert','revert-layer','none','normal','allow-discrete'].includes(token.toLowerCase()))scopeError('unsupported transition token '+token);
      property=token.startsWith('--')?token:token.toLowerCase();
    }
    if(!part||times.length>2||times.some(time=>!Number.isFinite(time))||times[0]<0)scopeError('unsupported transition duration');
    return {property:property??'all',duration:times[0]??0,easing:easing??'ease',delay:times[1]??0};
  });
  return {'transition-property':entries.map(x=>x.property),'transition-duration':entries.map(x=>x.duration),'transition-timing-function':entries.map(x=>x.easing),'transition-delay':entries.map(x=>x.delay)};
}
function expandedDeclaration(declaration,kind){
  const {name,value}=declaration;
  if(name==='all'){
    if(!['initial','unset'].includes(value.toLowerCase()))scopeError('unsupported all reset '+value);
    return kind==='geometry'?Object.fromEntries(GEOMETRY.map(name=>[name,'auto'])):TRANSITION_DEFAULTS;
  }
  if(kind==='geometry'){
    if(name==='inset'){const parts=splitCSS(value,'space');if(parts.length<1||parts.length>4)scopeError('unsupported inset');const [a,b=a,c=a,d=b]=parts;return {top:a,right:b,bottom:c,left:d};}
    if(GEOMETRY.includes(name))return {[name]:value};
    if(/^inset-|^(?:inline|block)-size$/.test(name))scopeError('unsupported logical geometry longhand '+name);
    return {};
  }
  if(name==='transition')return transitionShorthand(value);
  if(!TRANSITION.includes(name)){if(name.startsWith('transition-'))scopeError('unsupported transition longhand '+name);return {};}
  if(['initial','unset'].includes(value.toLowerCase()))return {[name]:TRANSITION_DEFAULTS[name]};
  const values=splitCSS(value,',').map(token=>{
    if(name==='transition-property'){if(!/^[-_a-z][\w-]*$/i.test(token)||/^(initial|unset|inherit|revert|revert-layer)$/i.test(token))scopeError('unsupported transition property');return token.startsWith('--')?token:token.toLowerCase();}
    if(name==='transition-timing-function'){const easing=easingValue(token);if(easing===null)scopeError('unsupported transition easing');return easing;}
    const time=timeValue(token);if(time===null||!Number.isFinite(time)||name==='transition-duration'&&time<0)scopeError('unsupported transition time');return time;
  });
  if(name==='transition-property'&&values.includes('none')&&values.length!==1)scopeError('unsupported none transition-property list');
  return {[name]:values};
}
function effectiveDeclarations(rules,target,kind,reduced){
  const cascade={};let order=0;
  for(const rule of rules){
    const relevant=rule.declarations.filter(({name})=>name==='all'||(kind==='geometry'?(GEOMETRY.includes(name)||/^inset(?:-|$)|^(?:inline|block)-size$/.test(name)):/^transition(?:-|$)/.test(name)));
    if(!relevant.length)continue;
    const weights=rule.selectors.map(selector=>selectorWeight(selector,target)).filter(weight=>weight!==null);if(!weights.length)continue;
    if(rule.conditions.some(condition=>condition.media!==undefined&&!mediaApplies(condition.media,reduced)))continue;
    if(rule.conditions.some(condition=>condition.unsupported))scopeError('unsupported applicable CSS condition '+rule.conditions.find(condition=>condition.unsupported).unsupported);
    const weight=Math.max(...weights);
    for(const declaration of relevant){
      order++;const values=expandedDeclaration(declaration,kind);
      for(const [name,value]of Object.entries(values)){
        const old=cascade[name];
        if(!old||Number(declaration.important)>Number(old.important)||declaration.important===old.important&&(weight>old.weight||weight===old.weight&&order>old.order))cascade[name]={value,important:declaration.important,weight,order};
      }
    }
  }
  return Object.fromEntries(Object.entries(cascade).map(([name,item])=>[name,item.value]));
}
function geometryRule(rules,selector){
  return [false,true].every(reduced=>{
    const values=effectiveDeclarations(rules,selector,'geometry',reduced);
    const minusOne=value=>/^[-+]?(?:\d+\.?\d*|\.\d+)px$/i.test(value||'')&&Number(value.slice(0,-2))===-1;
    const full=value=>{const match=/^calc\(\s*(100(?:\.0*)?%|2(?:\.0*)?px)\s+\+\s+(100(?:\.0*)?%|2(?:\.0*)?px)\s*\)$/i.exec(value||'');return !!match&&match[1].endsWith('%')!==match[2].endsWith('%');};
    return GEOMETRY.slice(0,4).every(name=>minusOne(values[name]))&&full(values.width)&&full(values.height);
  });
}
function sharedAuthority(native,rules){
  const source=native.replace(/\/\*[\s\S]*?\*\//g,'');
  const value=name=>{const escaped=name.replace(/[-/\\^$*+?.()|[\]{}]/g,'\\$&');return new RegExp('setProperty\\(\\s*["\\\']'+escaped+'["\\\']\\s*,\\s*([A-Za-z_$][\\w$]*)\\s*\\)').exec(source)?.[1];};
  const lift=value('--sunlift'),x=value('--sunx2');if(!lift||!x||value('--sunvx')!==x||value('--sunvy')!==lift)return false;
  for(const reduced of [false,true])for(const [selector,properties]of [['.c',['--sunvx','--sunvy']],['.atmo .sunbody',['transform']],['.atmo .suncorner',['transform']]]){
    const resolved={...TRANSITION_DEFAULTS,...effectiveDeclarations(rules,selector,'transition',reduced)};
    for(const property of properties){
      const index=resolved['transition-property'].findLastIndex(name=>name===property||name==='all');
      if(index<0||resolved['transition-duration'][index%resolved['transition-duration'].length]!==2400||resolved['transition-timing-function'][index%resolved['transition-timing-function'].length]!=='ease'||resolved['transition-delay'][index%resolved['transition-delay'].length]!==0)return false;
    }
  }
  return true;
}
function assertCombinedScope({builder,generatedCSS,native,entryNative=native}){
  const authored=builderCSS(builder).map(value=>cssRules(value)),generated=cssRules(generatedCSS),nativeRules=htmlRules(native),entryRules=htmlRules(entryNative,generatedCSS);
  for(const selector of ['.real-sky-canvas','.real-sky-preview']){
    if(authored.some(rules=>!geometryRule(rules,selector)))throw new Error('combined subject refuses missing S1 source geometry: '+selector);
    if(!geometryRule(generated,selector))throw new Error('combined subject refuses stale generated S1 geometry: '+selector);
    if(!geometryRule(entryRules,selector))throw new Error('combined subject refuses stale served S1 entry geometry: '+selector);
  }
  if(!sharedAuthority(native,nativeRules))throw new Error('combined subject refuses missing S2 compatible-easing source authority (selected option B)');
  if(!sharedAuthority(entryNative,entryRules))throw new Error('combined subject refuses stale generated S2 entry authority');
  return {slices:['S1','S2'],s2Option:'B',sourceHashes:{builder:sha256(builder),native:sha256(native),generatedCSS:sha256(generatedCSS),entry:sha256(entryNative)},claim:'Source-scope admission only. Native rows remain unobserved until this campaign runs.'};
}
const campaign={id:'R003B-combined-registration',version:'1',driver:__filename,requiredRows:['S1-07','S2-08'],registrationFiles:['tools/qa/r003b_combined_campaign.cjs','tools/qa/r003b_campaign_common.cjs','tools/qa/r003b_s1_capture.cjs','tools/qa/r003b_s1_compare.cjs','tools/qa/r003b_s1_analysis.cjs','tools/qa/r003b_s2_registration.cjs'],async validateSubjects({candidate,readSource}){
  const names=['tools/build_native.py','real-sky/native-sky.css','src/native/index.html','index.html'];const bytes=await Promise.all(names.map(name=>readSource(candidate,name)));return assertCombinedScope({builder:bytes[0],generatedCSS:bytes[1],native:bytes[2],entryNative:bytes[3]});
}};
async function runCell({cell,openSubject,outputDir,writeJSON,recordRows,signal}){
  // Deferred requires preserve --list on a machine where Playwright has not yet been installed.
  const S1=require('./r003b_s1_capture.cjs'),compare=require('./r003b_s1_compare.cjs'),S2=require('./r003b_s2_registration.cjs');
  const registration={},gate={},captures=[],scene=cell.scene;let registrationMutant=null;
  const checkpointGate=()=>{const observed=S2.assessGateC({...gate,requiredOptics:S2.requiredOpticsForScene(scene)});if(observed.verdict==='FAIL')recordRows([{id:'S2-08',verdict:'FAIL',reason:observed.reason,metrics:observed.metrics,evidence:[]}]);};
  for(const role of ['baseline','control','candidate']){
    const subject=await openSubject(role,{hash:scene.hash,instant:cell.instant,timezone:'Asia/Riyadh',weather:scene.weather,clockMode:'fixed',initScripts:[{script:S1.initObservation,arg:{holdMs:0}}]});
    try{
      await S1.waitForStage(subject,'refined',{timeoutMs:30000,signal});
      // Native CSS transitions settle on real timers. No page.clock or performance/rAF replacement.
      await subject.frame.evaluate(()=>new Promise(resolve=>setTimeout(resolve,2700)));
      const meta={role,cell:cell.id,engine:cell.engine,scene:scene.id,weather:scene.weatherId,moonPhase:scene.moonPhase??null,variant:'base'};
      if(cell.rowIds.includes('S1-07')){
        registration[role]=await S1.collectS1Registration({subject,outputDir,stem:role+'-registration',meta,signal,recordRows,onRegistration:partial=>{if(role==='candidate')compare.observeRegistrationFailures({root:outputDir,baseline:registration.baseline,control:registration.control,candidate:partial,recordRows});},moonFrameCount:scene.moonPhase?60:0,requiredFeatures:scene.requiredFeatures,stage:'refined'});
        if(role==='candidate')compare.observeRegistrationFailures({root:outputDir,baseline:registration.baseline,control:registration.control,candidate:registration.candidate,recordRows});
        if(role==='candidate')registrationMutant=await S1.collectRegistrationMutant({subject,outputDir,stem:'candidate-offset3',meta,signal,reference:registration.candidate,recordRows});
      }
      if(cell.rowIds.includes('S2-08')){
        gate[role]=await S2.collectGateC(subject);checkpointGate();const capture=role+'-gate-c.png';await subject.page.screenshot({path:path.join(outputDir,capture),animations:'allow'});captures.push(capture);
        if(role==='candidate'){
          gate.mutant=await S2.collectGateC(subject,{mutant:'centre-screen'});checkpointGate();const mutantCapture='candidate-centre-screen.png';await subject.page.screenshot({path:path.join(outputDir,mutantCapture),animations:'allow'});captures.push(mutantCapture);
        }
      }
    }finally{await subject.close();}
  }
  const rows=[],measurements={scene};
  if(cell.rowIds.includes('S1-07')){
    const result=compare.compareRegistration({root:outputDir,...registration,mutant:registrationMutant,artifact:'s1-registration-verdict.json',recordRows});recordRows(result.rows);await writeJSON('s1-registration-verdict.json',{...result,mutant:registrationMutant,roles:registration});rows.push(...result.rows);measurements.registration=result.measurements;
  }
  if(cell.rowIds.includes('S2-08')){
    const requiredOptics=S2.requiredOpticsForScene(scene),result=S2.assessGateC({...gate,requiredOptics});
    const row={id:'S2-08',verdict:result.verdict,reason:result.reason,evidence:['s2-gate-c-verdict.json',...captures]};recordRows([row]);
    await writeJSON('s2-gate-c-verdict.json',{...result,roles:gate,scene,requiredOptics,required:'centre within0.25 CSS px; baseline/control opacity and gates; rejected centre-screen control'});rows.push(row);measurements.gateC=result.metrics??null;
  }
  await writeJSON('cell-observations.json',{scene,rows,measurements});return {rows,measurements};
}
if(require.main===module)runCampaign({campaign,cells:makeCells(),runCell,argv:process.argv.slice(2)}).then(result=>{process.exitCode=result.exitCode;}).catch(error=>{console.error(error.message);process.exitCode=2;});
module.exports={campaign,makeCells,scenes,assertCombinedScope,runCell};
