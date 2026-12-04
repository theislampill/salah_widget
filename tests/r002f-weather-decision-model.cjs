'use strict';

// NONPRODUCT, synchronous specification over admitted evidence. An input track carries the
// already-interpolated value for this scene. Present/forecast metadata carry pre-admitted,
// explicitly bounded evidence. This model neither admits provider payloads nor renders art.
const {optionalPaintSites, factualWriterSites} = require('./r002f-weather-baseline-probe.cjs');
const TTL = 900000;
const BASE = 1800000000000;
const validCodes = new Set([0,1,2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99]);
const policies = ['independent','complete-atmosphere'];
const effectWriters = ['effects.type','effects.gate','effects.rate','effects.opacity','effects.lightning','effects.origin','effects.reason','effects.provenance','effects.rainLight','effects.rainSlant','effects.rainAngle','effects.snowSlant','effects.motion'];
const sinkNames = [...factualWriterSites,...effectWriters];
const clamp = x => Math.max(0,Math.min(1,x));
const amountOrNull = n => Number.isFinite(n) && n >= 0 ? n : null;
const matches = (t,s) => !!t && t.generation===s.generation && t.lat===s.lat && t.lon===s.lon;
const inside = (now,from,end) => Number.isFinite(from) && Number.isFinite(end) && now>=from && now<end;
function freezeTree(value) {
  if(value && typeof value==='object' && !Object.isFrozen(value)){
    for(const item of Object.values(value)) freezeTree(item);
    Object.freeze(value);
  }
  return value;
}
function category(code){
  if(code===0) return 'clear';
  if(code===1 || code===2) return 'cloud';
  if(code===3) return 'overcast';
  if(code===45 || code===48) return 'fog';
  if(code<=57) return 'drizzle';
  if(code<=67 || (code>=80 && code<=82)) return 'rain';
  return code>=95?'thunder':'snow';
}
const isRain = c => ['drizzle','rain','thunder'].includes(c);
function sourceFact(stored,sample,sim){
  const none = reason => ({lane:'unavailable',record:null,reason,realEnd:null,sceneEnd:null});
  if(!sample.ready || !Number.isFinite(sample.sceneUtcMs) || !Number.isFinite(sample.realUtcMs)) return none('unresolved clock');
  const accepts = r => !!r && matches(r.target,sample) && validCodes.has(r.code);
  if(sim.explicit) return accepts(sim.explicit)
    ? {lane:'simulation',record:sim.explicit,realEnd:null,sceneEnd:null} : none('invalid explicit target');
  if(sim.preview && sim.track && matches(sim.track.target,sample)){
    const t=sim.track;
    if(!inside(sample.sceneUtcMs,t.first,t.last+1) || !accepts(t.atScene)) return none('outside admitted preview');
    return {lane:'forecast-preview',record:t.atScene,realEnd:null,sceneEnd:t.last+1};
  }
  if(!accepts(stored)) return none('no eligible current record');
  // selectedWeather deliberately retains a target-matching record when an explicit held/running
  // preview has no usable track. Its label is SIM preview; it has no live-current freshness lease.
  if(sim.preview) return {lane:'held-model-preview',record:stored,realEnd:null,sceneEnd:null};
  if(!Number.isFinite(stored.intervalSec) || stored.intervalSec<=0) return none('missing current interval');
  const until=Math.min(stored.sourceUtcMs,stored.receiptUtcMs)+TTL+1;
  return inside(sample.realUtcMs,Math.max(stored.sourceUtcMs,stored.receiptUtcMs),until)
    ? {lane:'current-model-estimate',record:stored,realEnd:until,sceneEnd:null} : none('current record future or expired');
}
function modeOf(sim){return [!!sim.explicit,sim.preview || 'live'].join('/');}
function laneOf(fixtureLane,f){return fixtureLane?'fixture':f.lane==='current-model-estimate'?'live':'preview';}
function originDecision(origin,sample,inputs,sim,f,present,fixtureLane){
  const invalid={usable:false,mask:null,end:null};
  if(!origin || !inputs.sceneKey || origin.sceneKey!==inputs.sceneKey || origin.mode!==modeOf(sim) ||
    origin.lane!==laneOf(fixtureLane,f) || origin.present!==present) return invalid;
  if(origin.record!==f.record){
    // A retained A may support B only with a qualified A→B compatibility warrant while both
    // records are independently eligible. Input record identity is stable within a decoded trace.
    const w=origin.handoff;
    if(!w || !origin.record || !f.record || !inputs.timetable || w.from!==origin.record.id || w.to!==f.record.id ||
      !matches(origin.record.target,sample) || origin.record.previewRange) return invalid;
    if(f.lane==='current-model-estimate' && !sourceFact(origin.record,sample,{}).record) return invalid;
  }else if(!f.record && (!present || origin.fixtureType!==present.type)) return invalid;
  if(!origin || !matches(origin.target,sample) || origin.revision!==origin.publishedRevision ||
    !inside(sample.realUtcMs,origin.from,origin.end)) return {usable:false,mask:null,end:null};
  // Null/weak density has the accepted ungated fallback. Dense columns are an already
  // validated mask over the fixed native particle positions. No mutation or relocation.
  const mask=origin.kind==='dense'?origin.mask:['weak','no-profile'].includes(origin.kind)?'ungated':null;
  return {usable:typeof mask==='string' && (mask==='ungated' || /^[01]+$/.test(mask) && mask.includes('1')),
    mask,end:origin.end};
}
// Progress within a certified semantic epoch is allowed. Identity includes acquisition,
// interpretation, clock-control epoch, and normalized scene/physics inputs. An input owner
// must change its revision when a physically relevant state crosses its cell boundary.
function completionKey(stored,sample,inputs,sim){
  const participating=x=>!!x && matches(x.target || sample,sample) && inside(sample.realUtcMs,x.from,x.end);
  return JSON.stringify([sample.generation,sample.lat,sample.lon,sample.zone,sample.ready,sample.clockEpoch,
    stored,inputs,sim,sourceFact(stored,sample,sim).lane,participating(sim.forecast),participating(sim.present),
    participating(sim.present?.nearby),!!sim.present?.approach && inside(sample.realUtcMs,sim.present.approach.from,sim.present.approach.arrivalTo+1)]);
}
function completionMatches(stored,sample,inputs,sim,r){
  return !!r && sample.realUtcMs>=r.realFrom && sample.sceneUtcMs>=r.sceneFrom &&
    (r.realEnd===null || sample.realUtcMs<r.realEnd) && (r.sceneEnd===null || sample.sceneUtcMs<r.sceneEnd) &&
    r.key===completionKey(stored,sample,inputs,sim);
}
function completedFor(s){
  return completionMatches(s.stored,s.sample,s.rules.inputs,s.simulation,s.rules.atmosphereReceipt);
}
function completeAtmosphere(s){
  const key=completionKey(s.stored,s.sample,s.rules.inputs,s.simulation);
  const d=decideWeatherFacts(s.stored,s.sample,{...s.rules,activation:'independent'},s.simulation);
  return {...s,rules:{...s.rules,atmosphereReceipt:{key,realFrom:s.sample.realUtcMs,sceneFrom:s.sample.sceneUtcMs,
    realEnd:d.authority.realUntilExclusive,sceneEnd:d.authority.sceneUntilExclusive}}};
}
function decideWeatherFacts(storedRecordOrNull,sample,rules,simulation={}){
  if(!policies.includes(rules.activation)) throw new RangeError('activation policy must be explicit');
  const f=sourceFact(storedRecordOrNull,sample,simulation), r=f.record;
  const now=sample.realUtcMs, sceneReady=sample.ready && Number.isFinite(sample.sceneUtcMs) && Number.isFinite(now);
  const fixture=simulation.present, forecast=simulation.forecast;
  const fixtureLane=!!fixture && !!(simulation.preview || simulation.explicit);
  const present=sceneReady && fixtureLane && fixture.policy==='synthetic-present-v1' && matches(fixture.target,sample) &&
    inside(now,fixture.from,fixture.end) ? fixture : null;
  const ahead=sceneReady && forecast && matches(forecast.target,sample) && inside(now,forecast.from,forecast.end) ? forecast : null;
  const available=!!(r || present), live=f.lane==='current-model-estimate';
  const lane=fixtureLane && available?'simulation-fixture':f.lane;
  const raw=r?category(r.code):null, amount=amountOrNull(r?.amountMm);
  const cover=r?.cloud>=85?'overcast':r?.cloud>=22?'cloud':'clear';
  let supported=raw;
  if(isRain(raw) || raw==='snow'){
    if(amount===null || amount<0.05) supported=cover;
    else if(raw==='thunder' && amount<0.8) supported='rain';
  }
  const quantity=present?.quantity;
  const interval=f.lane==='simulation'?900:f.lane==='forecast-preview'?3600:r?.intervalSec;
  const modelRate=amount!==null && Number.isFinite(interval) && interval>0?amountOrNull(amount*3600/interval):null;
  let rate=modelRate;
  if(fixtureLane) rate=!quantity?null:quantity.kind==='rate'?amountOrNull(quantity.value):
    quantity.to>quantity.from?amountOrNull(quantity.value*3600000/(quantity.to-quantity.from)):null;
  const wet=present?.state==='wet';
  const rainAllowed=(fixtureLane?wet && present.type==='rain':isRain(supported)) && rate!==null && rate>0;
  const snowAllowed=fixtureLane?wet && present.type==='snow':supported==='snow';
  const strikeAllowed=fixtureLane?wet && present.type==='rain' && present.lightning==='observed':
    f.lane==='simulation' && supported==='thunder';
  const particleType=rainAllowed?'rain':snowAllowed?'snow':'none';
  // 'columns' means the published column mask permits at least one candidate, including the
  // native ungated fallback, not a new rule requiring a density map to exist.
  const inputs=rules.inputs;
  const origin=originDecision(inputs.origin,sample,inputs,simulation,f,present,fixtureLane);
  let block=null;
  if(!available) block=f.reason;
  else if(!inputs.timetable || !inputs.scene) block='scene or timetable unavailable';
  else if(rules.activation==='complete-atmosphere' &&
    !completionMatches(storedRecordOrNull,sample,inputs,simulation,rules.atmosphereReceipt)) block='incomplete atmosphere';
  const lightning=!!strikeAllowed && !block;
  if(!block && particleType==='none') block='no quantitative or categorical particle permission';
  if(!block && particleType==='rain' && (!inputs.rainGeometryReady || !inputs.lightReady || !inputs.motionReady)) block='rain geometry, light or motion unavailable';
  if(!block && particleType==='snow' && !inputs.snowGeometryReady) block='snow geometry unavailable';
  if(!block && !origin.usable) block='no current compatible particle origin';
  if(!block && particleType==='rain' && (!inputs.daylight || inputs.reducedMotion)) block='rain light or motion gate';
  const gate=!block;
  const opacityAmount=rainAllowed?rate/4:fixtureLane?(quantity?.kind==='amount'?quantity.value:null):amount;
  const opacity=gate?(opacityAmount==null?0.72:clamp(0.42+0.6*clamp((opacityAmount-0.1)/6))):0;
  let condition=raw;
  if(fixtureLane) condition=wet && present.type==='rain'?(lightning || strikeAllowed?'thunder':'rain'):
    wet && present.type==='snow'?'snow':(isRain(raw) || raw==='snow'?cover:raw || 'clear');
  else if(isRain(raw) && amount===0) condition=cover;
  else if(!live && !(isRain(raw) && amount===null)) condition=supported;
  // When a synthetic-present lease expires the accessible description can still give the
  // model's wet/dry state and quantity, explicitly labelled as an estimate. That fallback
  // does not supply direct-present, rain, snow or lightning permissions.
  const modelFallback=fixtureLane && !present && amount!==null;
  const quantityValue=fixtureLane && !modelFallback?amountOrNull(quantity?.value):amount;
  const basis = {
    modelId:r?.id??null,modelSourceUtcMs:r?.sourceUtcMs??null,modelReceiptUtcMs:r?.receiptUtcMs??null,
    presentId:present?.id??null,presentEnd:present?.end??null,generation:sample.generation,lat:sample.lat,lon:sample.lon
  };
  const heading=available?(fixtureLane?'SIM synthetic fixture':live?'Open-Meteo current model estimate':'SIM weather preview'):'Weather unavailable';
  const amountState=quantityValue===null?'unavailable':quantityValue===0?'zero':'positive';
  const metadata = {zone:sample.zone,current:heading,condition:available?condition:null,amountState,quantity:quantityValue,
    presentEvidence:present?'qualified synthetic direct evidence':'direct present evidence unavailable',
    presentState:present?(present.state==='wet' || present.state==='dry'?'supported-'+present.state:present.state):
      amount===null?'unknown':amount>0?'model-estimated-wet':'model-estimated-dry',
    modelFallback:modelFallback?'Open-Meteo CURRENT model estimate':null,
    intervalAverageRateMmH:(!fixtureLane || modelFallback)?modelRate:null,
    quantityKind:fixtureLane && !modelFallback?(quantity?.kind??null):f.lane==='forecast-preview'?'interpolated-preview-amount':
      f.lane==='simulation'?'synthetic-preview-amount':r?'preceding-interval-amount':null,
    directLocalObservation:false,syntheticState:present?.state??null,
    nearby:present && present.nearby && inside(now,present.nearby.from,present.nearby.end)?present.nearby.label:null,
    approach:null,forecast:ahead?{id:ahead.id,from:ahead.from,end:ahead.end,amountMm:ahead.amountMm}:null,basis};
  if(metadata.nearby && present.approach && inside(now,present.approach.from,present.approach.arrivalTo+1)) metadata.approach={label:present.approach.label,arrivalFrom:present.approach.arrivalFrom,arrivalTo:present.approach.arrivalTo};
  const header={available,icon:available?condition+'@'+(inputs.headerDay?'day':'night'):'—',
    temperature:r?.temperature??null,condition:available?condition:null,provenance:heading};
  const information=JSON.stringify(metadata);
  const accessibility={title:heading+' | '+information,label:heading+' | '+information,role:'img',
    information,iconDescription:'weather-information',buckleDescription:rules.localMode?'weather-information':null};
  const precipitation={type:particleType,gate,rateMmH:rainAllowed?rate:null,opacityTarget:opacity,lightning,
    originMask:gate?origin.mask:null,originRevision:gate?inputs.origin.revision:null,
    rainLight:gate && rainAllowed?'day':'none',rainSlant:gate && rainAllowed?inputs.rainSlant:null,
    rainAngle:gate && rainAllowed?inputs.rainAngle:null,snowSlant:gate && snowAllowed?inputs.snowSlant:null,
    motion:gate?(inputs.reducedMotion?'reduced':'full'):'off',
    reason:block || 'admitted particle inputs',provenance:available?lane:'unavailable'};
  const deadlines=[f.realEnd,gate?origin.end:null,present?.end,ahead?.end,metadata.nearby?present.nearby.end:null,
    metadata.approach?present.approach.arrivalTo+1:null].filter(Number.isFinite);
  return freezeTree({header,accessibility,precipitation,metadata,authority:{lane,basis,realUntilExclusive:deadlines.length?Math.min(...deadlines):null,
    sceneUntilExclusive:f.sceneEnd},sample:{realUtcMs:now,sceneUtcMs:sample.sceneUtcMs,zone:sample.zone,
    ready:sample.ready,generation:sample.generation},activation:rules.activation});
}
function expectedSinks(decision){
  const h=decision.header,a=decision.accessibility,p=decision.precipitation;
  return {'#wi.textContent':h.icon,'#wi.title':a.title,'#wi.role':a.role,'#wi.aria-label':a.label,
    '#wt.textContent':h.temperature,'#weather-information.textContent':a.information,
    '#wi.aria-describedby':a.iconDescription,'.buckle.aria-describedby':a.buckleDescription,
    'effects.type':p.type,'effects.gate':p.gate,'effects.rate':p.rateMmH,'effects.opacity':p.opacityTarget,
    'effects.rainLight':p.rainLight,'effects.rainSlant':p.rainSlant,'effects.rainAngle':p.rainAngle,
    'effects.snowSlant':p.snowSlant,'effects.motion':p.motion,'effects.lightning':p.lightning,'effects.origin':p.originRevision===null?null:p.originRevision+'|'+p.originMask,'effects.reason':p.reason,'effects.provenance':p.provenance};
}
// actual contains independently readable semantic DOM/CSS targets. The assumed reliable safety
// mechanism suppresses a mismatching sink across visual AND accessible output. This is an
// explicit new capability of the *model*, not established for native CSS or assistive technology.
function publish(decision,previous,fault=null,{visible=true,gateWorks=true,lie=false}={}){
  const wanted=expectedSinks(decision),actual={...previous},pending=[],suppressed=[],receipts={},exposed={};
  let writes=0;
  for(const name of sinkNames){
    if(actual[name]!==wanted[name]){
      writes++;
      if(fault?.site!==name || fault.mode==='after') actual[name]=wanted[name];
      else if(fault.mode==='partial') actual[name]='[partial writer]';
      // 'before' leaves the old value. Even a throw after a complete write uses readback.
    }
    const match=actual[name]===wanted[name];
    if(!match) pending.push(name);
    if(!match && gateWorks) suppressed.push(name);
    receipts[name]=match || lie?'confirmed':'pending';
  }
  // A restored surface remains concealed until every writer was attempted, read back,
  // and its mismatch gate applied. Reveal is a separate phase, never a writer side effect.
  if(visible){
    for(const name of sinkNames) if(!suppressed.includes(name)) exposed[name]=actual[name];
  }
  // A particle is a composed output. A stale component can never be used alongside new
  // components to display a particle, even if other independent factual surfaces succeeded.
  const effectsSafe=!pending.some(k=>effectWriters.includes(k)) || !gateWorks;
  return {actual,pending,suppressed,receipts,exposed,writes,particlesVisible:visible && effectsSafe && actual['effects.gate']===true};
}

const target=Object.freeze({lat:24,lon:39,generation:1});
function record(id,code,temperature,amountMm,sourceUtcMs=BASE,receiptUtcMs=BASE){
  return {id,code,temperature,amountMm,intervalSec:900,cloud:50,sourceUtcMs,receiptUtcMs,target};
}
const rain=record('A',63,24,1), snow=record('B',73,-2,1.5), clear=record('C',0,27,0);
const origin={kind:'dense',sceneKey:'scene-1',mode:'false/live',lane:'live',present:null,record:rain,revision:'A1',publishedRevision:'A1',target,from:BASE-2*TTL,end:BASE+TTL+1,mask:'11010'};
function seed(name,activation){
  const initial={rain,snow,empty:null}[name];
  return completeAtmosphere({stored:initial,sample:{...target,realUtcMs:BASE,sceneUtcMs:BASE,zone:'UTC',clockEpoch:1,ready:true},
    rules:{activation,localMode:true,inputs:{timetable:true,scene:true,sceneRevision:1,sceneKey:'scene-1',headerDay:true,daylight:true,reducedMotion:false,
      lightReady:true,motionReady:true,rainGeometryReady:true,snowGeometryReady:true,rainSlant:-7,rainAngle:-2.8,snowSlant:5,origin:{...origin,record:initial}}},
    simulation:{},visible:true,fault:null,persistentFault:null});
}
const seeds=['rain','snow','empty'];
const baseEvents=[
  'tick','hide','resume','offer-successor','successor','absent','provider-failure','forward','back','zone-valid','zone-gap',
  'long-final-preview','explicit-sim','return-live','held-no-track','held-inside','advancing-inside','preview-before',
  'preview-first','preview-last','preview-after','candidate-current','candidate-expired','target-change',
  'rain-unknown','rain-zero','rain-small','night','reduced','no-timetable','no-scene','origin-none','origin-weak',
  'origin-partial','origin-expired','origin-foreign','origin-handoff','origin-masked','fixture-wet','forecast-metadata',
  'source-future','receipt-future','retry','atmosphere-complete','rain-no-interval','header-night','advance-one-ms','origin-publish','rain-geometry-missing','snow-geometry-missing','light-stale','motion-unknown','new-scene','clock-reanchored'
];
for(const clock of ['source','receipt']) for(const age of [-1,0,1]) baseEvents.push(clock+'-TTL'+(age===0?'':age>0?'+1':'-1'));
const writerEvents=sinkNames.flatMap(site=>['before','partial','after','persistent'].map(mode=>'writer/'+mode+'/'+site));
const paintEvents=optionalPaintSites.map(site=>'paint/'+site);
const alphabet=[...baseEvents,...writerEvents,...paintEvents];

function advance(state,event){
  const s={...state,sample:{...state.sample},rules:{...state.rules,inputs:{...state.rules.inputs}},
    simulation:{...state.simulation},fault:state.persistentFault,hook:null};
  const now=s.sample.realUtcMs, i=s.rules.inputs;
  const setTime=t=>{s.sample.realUtcMs=t;s.sample.sceneUtcMs=t;};
  if(s.offered){
    s.stored=s.offered;s.offered=null;
    i.origin={...origin,revision:'B2',publishedRevision:'B2',record:s.stored,from:now,end:now+TTL+1};
  }
  if(event.startsWith('paint/')) s.rules.atmosphereReceipt=null;
  else if(event.startsWith('writer/')){
    const [,mode,site]=event.split('/');
    s.fault={mode:mode==='persistent'?'before':mode,site};
    if(mode==='persistent') s.persistentFault=s.fault;
  }else if(event.includes('-TTL') || event.endsWith('-future')){
    const field=event.startsWith('source')?'sourceUtcMs':'receiptUtcMs';
    const age=event.endsWith('-future')?-1:TTL+(event.endsWith('+1')?1:event.endsWith('-1')?-1:0);
    s.stored={...(s.stored || rain),sourceUtcMs:now,receiptUtcMs:now,[field]:now-age};
    i.origin={...i.origin,record:s.stored};

  }else if(['held-inside','advancing-inside','preview-before','preview-first','preview-last','preview-after'].includes(event)){
    s.simulation={preview:event.startsWith('held')?'held':'advancing',
      track:{first:BASE,last:BASE+3600000,target,atScene:snow}};
    s.sample.sceneUtcMs=event==='preview-before'?BASE-1:event==='preview-after'?BASE+3600001:
      event==='preview-last'?BASE+3600000:event==='preview-first'?BASE:BASE+100;
  }else switch(event){
    case 'tick': break;
    case 'atmosphere-complete': return completeAtmosphere(s);
    case 'origin-publish':{
      const f=sourceFact(s.stored,s.sample,s.simulation),fixture=s.simulation.present;
      const fixtureLane=!!fixture && !!(s.simulation.preview || s.simulation.explicit);
      const present=fixtureLane && matches(fixture.target,s.sample) && inside(now,fixture.from,fixture.end)?fixture:null;
      i.origin={...origin,record:f.record,present,fixtureType:present?.type,sceneKey:i.sceneKey,mode:modeOf(s.simulation),
        lane:laneOf(fixtureLane,f),from:now,end:now+TTL+1};
      break;
    }
    case 'new-scene': i.sceneKey='scene-2';break;
    case 'rain-geometry-missing': i.rainGeometryReady=false;break;
    case 'snow-geometry-missing': i.snowGeometryReady=false;break;
    case 'light-stale': i.lightReady=false;break;
    case 'motion-unknown': i.motionReady=false;break;
    case 'clock-reanchored': s.sample.clockEpoch++;break;
    case 'header-night': i.headerDay=false;break;
    case 'advance-one-ms': setTime(now+1);break;
    case 'rain-no-interval': s.stored={...rain,intervalSec:null};break;
    case 'hide': s.visible=false; break;
    case 'resume': s.visible=true; break; // reconcile under the concealment gate, then expose verified sinks
    case 'offer-successor': s.offered={...(s.stored?.code===73?clear:snow),sourceUtcMs:now,receiptUtcMs:now};break;
    case 'successor': s.stored={...(s.stored?.code===73?clear:snow),sourceUtcMs:now,receiptUtcMs:now};
      i.origin={...origin,revision:'B2',publishedRevision:'B2',record:s.stored,from:now,end:now+TTL+1}; break;
    case 'absent': s.stored=null; break;
    case 'candidate-current': s.stored={...rain,sourceUtcMs:now,receiptUtcMs:now}; break;
    case 'candidate-expired': s.stored={...rain,sourceUtcMs:now-TTL-1,receiptUtcMs:now}; break;
    case 'provider-failure': break; // no new observation or renewal of the existing lease
    case 'forward': setTime(now+TTL+1); break;
    case 'back': setTime(now-1); break;
    case 'zone-valid': s.sample.zone='Asia/Riyadh';s.sample.ready=true;break;
    case 'zone-gap': s.sample.zone='America/New_York';s.sample.ready=false;break;
    case 'long-final-preview':
      // This hook is the LAST optional work (SalahSkyPreview.present), after the old
      // frame reconciliation. The single publication fence samples clocks AFTER it.
      s.stored={...rain,sourceUtcMs:now-TTL,receiptUtcMs:now};s.hook='final preview crosses TTL';break;
    case 'explicit-sim': s.simulation={explicit:record('SIM',95,18,2)};break;
    case 'held-no-track': s.simulation={preview:'held'};break;
    case 'return-live': s.simulation={};break;
    case 'target-change': s.sample.generation++;break;
    case 'rain-unknown': case 'rain-zero': case 'rain-small':
      s.stored={...rain,amountMm:event==='rain-zero'?0:event==='rain-small'?0.01:null};break;
    case 'night': i.daylight=false;break;
    case 'reduced': i.reducedMotion=true;break;
    case 'no-timetable': i.timetable=false;break;
    case 'no-scene': i.scene=false;break;
    case 'origin-none': case 'origin-weak': i.origin={...origin,kind:event==='origin-weak'?'weak':'no-profile'};break;
    case 'origin-partial': i.origin={...origin,publishedRevision:'partially repainted'};break;
    case 'origin-expired': i.origin={...origin,end:now};break;
    case 'origin-foreign': i.origin={...origin,target:{...target,lon:0}};break;
    case 'origin-handoff': i.origin={...origin,handoff:{from:'A',to:'B'},from:now-100,end:now+20,revision:'previous',publishedRevision:'previous'};break;
    case 'origin-masked': i.origin={...origin,mask:'00000'};break;
    case 'fixture-wet':
      s.simulation={preview:'held',present:{id:'QA',policy:'synthetic-present-v1',target,from:now,end:now+3000,
        state:'wet',type:'rain',lightning:'observed',quantity:{kind:'rate',value:1.5},
        nearby:{from:now,end:now+1000,label:'synthetic nearby'},approach:{from:now,arrivalFrom:now+50,arrivalTo:now+99,label:'synthetic approaching'}}};break;
    case 'forecast-metadata':
      s.simulation.forecast={id:'hourly',from:now,end:now+30000,target,amountMm:2};break;
    case 'retry': s.fault=null;s.persistentFault=null;break;
    default: throw Error('unrecognized event '+event);
  }
  return s;
}
const decide=s=>decideWeatherFacts(s.stored,s.sample,s.rules,s.simulation);
function afterOptional(s){
  if(!s.hook) return s;
  return {...s,hook:null,sample:{...s.sample,realUtcMs:s.sample.realUtcMs+1,sceneUtcMs:s.sample.sceneUtcMs+1}};
}
function check(ok,name){
  if(!ok) throw Error('model invariant: '+name);
}
// Each check names an assertion family; count the individual checks actually reached.
const obligations=['exposed sinks match','pending equals readback difference','truthful receipts','healthy sink progress',
  'no expired authority','particle prerequisites','valid replacement visible','confirmed reveal','factual ambient independence'];
function verify(s,decision,publication,wanted=expectedSinks(decide(s))){
  let evaluations=0;
  function must(ok,name){evaluations++;check(ok,name);}
  const expected=Object.keys(wanted).filter(k=>publication.actual[k]!==wanted[k]);
  const p=publication, t=s.sample.realUtcMs;
  for(const name of sinkNames){
    must(!(name in p.exposed) || p.exposed[name]===wanted[name],obligations[0]);
    must(p.pending.includes(name)===expected.includes(name),obligations[1]);
    must((p.receipts[name]==='confirmed')===!expected.includes(name),obligations[2]);
    must(s.fault?.site===name || p.actual[name]===wanted[name],obligations[3]);
    must((name in p.exposed)===(s.visible && !expected.includes(name)),obligations[7]);
  }
  const a=decision.authority,r=s.stored;
  must((a.realUntilExclusive===null || t<a.realUntilExclusive) &&
    (a.sceneUntilExclusive===null || s.sample.sceneUtcMs<a.sceneUntilExclusive) &&
    (a.lane!=='current-model-estimate' || (matches(r?.target,s.sample) && t>=r.sourceUtcMs && t>=r.receiptUtcMs &&
    t-r.sourceUtcMs<=TTL && t-r.receiptUtcMs<=TTL)),obligations[4]);
  const i=s.rules.inputs, particles=decision.precipitation;
  must(!p.particlesVisible || (s.visible && particles.gate && i.timetable && i.scene &&
    (s.rules.activation!=='complete-atmosphere' || completedFor(s)) &&
    (!p.pending.some(k=>effectWriters.includes(k))) &&
    (particles.type!=='rain' || i.daylight && !i.reducedMotion && particles.rateMmH>0)),obligations[5]);
  if(s.sample.ready && !s.simulation.preview && !s.simulation.explicit && r && matches(r.target,s.sample) && Number.isFinite(r.intervalSec) && r.intervalSec>0 &&
    t>=Math.max(r.sourceUtcMs,r.receiptUtcMs) && t<=Math.min(r.sourceUtcMs,r.receiptUtcMs)+TTL)
    must(decision.header.available && decision.header.temperature===r.temperature,obligations[6]);
  if(!completedFor(s)){
    const healthy=decide(completeAtmosphere(s));
    must(healthy.accessibility.label===decision.accessibility.label && healthy.header.icon===decision.header.icon &&
      (s.rules.activation!=='independent' || JSON.stringify(healthy.precipitation)===JSON.stringify(particles)),obligations[8]);
  }
  return evaluations;
}
function targetedTriples(){
  return [
    ...['forward','zone-gap','long-final-preview','successor','provider-failure'].map(mid=>['hide',mid,'resume']),
    ...writerEvents.map(fault=>['offer-successor',fault,'retry']),
    ...sinkNames.map(site=>['writer/persistent/'+site,'successor','retry']),
    ['origin-handoff','successor','forward'],['held-inside','zone-gap','zone-valid'],
    ['fixture-wet','forecast-metadata','forward'],['rain-unknown','rain-zero','successor'],
    ...['successor','zone-valid','advance-one-ms','held-no-track','long-final-preview'].map(event=>['atmosphere-complete',event,'atmosphere-complete'])
  ];
}
function plan(){
  const triples=targetedTriples(), populations=seeds.length*policies.length;
  return {scope:'normalized semantic inputs, synchronous task-end state, admitted sources only',
    activationQuestion:'May supported particles activate from confirmed narrow inputs when an unrelated atmospheric paint fails?',
    policies,seeds,alphabet,optionalPaintSites,factualWriterSites,effectWriters,explicitTriples:triples,
    enumeration:'Cartesian product of seeds and policies with every ordered event pair, plus the explicit triples. Repeated events included.',
    counts:{events:alphabet.length,populations,orderedPairSequences:populations*alphabet.length**2,
      tripleSequences:populations*triples.length,logicalTransitions:populations*(2*alphabet.length**2+3*triples.length),
      executedTransitionEdges:populations*(alphabet.length+alphabet.length**2+3*triples.length)},
    obligations,assumptions:['The date fields are exclusive expiry of consumed provenance only. Future activation and future-source recovery require rederivation at every opportunity.',
      'The composed expected sinks are generated from the decision itself. Pair checks verify publication properties; they are not a separate source-selection oracle.',
      'Paint events name legacy painter sites. Faults in a future independent owner are modeled separately as input/readback failures; no particle geometry formula is reproduced.',
      'Independent reliable per-sink suppression and truthful readback, including accessibility and composed effects.',
      'Mask/revision/validity is a qualified input from a separate owner, not proof of native column identity.',
      'Optional work ends before a shared publication fence. The modeled commit is indivisible in model time; passage during or after commit requires another fence/opportunity.',
      'No assertion about the compositor while JavaScript is blocked, or between reconciliation opportunities.']};
}
function exercisePlan(){
  const spec=plan(), counts={pairs:0,triples:0,executedEdges:0,recoveryChecks:0,invariantEvaluations:0,logicalTransitions:0};
  function step(prior,actual,event){
    const s=afterOptional(advance(prior,event)), d=decide(s);
    const p=publish(d,actual,s.fault,{visible:s.visible});
    // Current candidate is the only sample used for ALL sinks within this final fence.
    counts.invariantEvaluations+=verify(s,d,p,expectedSinks(d));
    const repaired=publish(d,p.actual,null,{visible:s.visible});
    check(!repaired.pending.length,'one healthy opportunity converges');
    check(!publish(d,repaired.actual,null,{visible:s.visible}).writes,'stable repetition makes zero writes');
    counts.executedEdges++;counts.recoveryChecks+=2;
    return {s,actual:p.actual};
  }
  for(const name of seeds) for(const policy of policies){
    const s=seed(name,policy), actual=expectedSinks(decide(s));
    for(const a of alphabet){
      const first=step(s,actual,a);
      for(const b of alphabet){
        try{step(first.s,first.actual,b);}
        catch(error){throw Error([name,policy,a,b].join(' → '),{cause:error});}
        counts.pairs++;counts.logicalTransitions+=2;
      }
    }
    for(const triple of spec.explicitTriples){
      let v={s,actual};
      try{for(const event of triple) v=step(v.s,v.actual,event);}
      catch(error){throw Error([name,policy,...triple].join(' → '),{cause:error});}
      counts.triples++;counts.logicalTransitions+=3;
    }
  }
  check(counts.executedEdges===spec.counts.executedTransitionEdges,'actual edges match enumeration');
  return counts;
}
module.exports={TTL,BASE,decideWeatherFacts,expectedSinks,publish,verify,plan,exercisePlan,seed,advance,afterOptional,
  target,origin,rain,snow,clear,sinkNames,effectWriters,policies,completeAtmosphere};
if(require.main===module){
  if(process.argv[2]==='--plan') console.log(JSON.stringify(plan(),null,2));
  else if(process.argv[2]==='--check') console.log(JSON.stringify(exercisePlan(),null,2));
  else throw Error('Use --plan or --check');
}
