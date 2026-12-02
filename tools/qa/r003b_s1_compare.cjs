'use strict';
const fs=require('node:fs'),path=require('node:path');
const A=require('./r003b_s1_analysis.cjs');
const FROZEN=['.c','.h','.buckle','.e','.wt','.arc','.bar','.cn','.nt','.times','.p','.d','.left','.sky','.cloudcanvas'];
function readCaptureArtifact(root,record,artifact){
  const acquired=record?._acquired?.[artifact?.path];
  if(!acquired)return A.verifyArtifact(root,artifact);
  if(acquired.length!==artifact.bytes||A.sha256(acquired)!==artifact.sha256)throw Error('acquired raw capture digest mismatch');
  return acquired;
}
function requireIdentity(record,role){if(!record)throw Error('missing '+role+' capture');const id=record.identity;if(!id||!['commit','tree'].every(k=>/^[a-f0-9]{40}$/.test(id[k]))||!/^[a-f0-9]{64}$/.test(id.runtimeDigest))throw Error(role+' missing commit/tree/runtime identity');if(record.schema!=='r003b-s1-capture/1'||!record.meta)throw Error('invalid '+role+' capture schema');}
function assertInventory(records,expected){if(!Array.isArray(records)||!records.length)throw Error('missing capture inventory');for(const cell of expected){const match=records.some(r=>['engine','scene','weather','dpr','stage'].every(k=>r.meta?.[k]===cell[k]));if(!match)throw Error('missing capture cell '+JSON.stringify(cell));}return true;}
function validateCaptureBinding(root,record,reference=null){
  const f=record.fixture;if(f?.schema!=='r003b-subject-fixture/1'||!f.digest)throw Error('missing canonical fixture binding');
  const {digest,...config}=f;if(A.sha256(Buffer.from(A.canonicalJSON(config)))!==digest)throw Error('fixture configuration digest mismatch');
  for(const snapshot of [record.before,record.after]){
    if(A.canonicalJSON(snapshot?.fixture)!==A.canonicalJSON(f))throw Error('observed fixture configuration mismatch');
    if(!snapshot?.effective?.url||!snapshot.effective.native)throw Error('missing observed effective configuration');
    if(!Number.isFinite(snapshot.renderedClock)||snapshot.renderedClock!==snapshot.clock)throw Error('rendered raster time differs from the observed fixed native time');
    if(snapshot.effective.url!=='/'+f.entry+(f.search??'')+f.hash)throw Error('observed URL differs from effective fixture navigation');
  }
  if(A.canonicalJSON(record.before.effective)!==A.canonicalJSON(record.after.effective))throw Error('effective configuration changed during capture');
  if(reference){
    if(A.canonicalJSON(f)!==A.canonicalJSON(reference.fixture))throw Error('cross-subject fixture configuration mismatch');
    if(A.canonicalJSON(record.before.effective)!==A.canonicalJSON(reference.before.effective))throw Error('cross-subject effective configuration/URL mismatch');
    if(record.before.clock!==reference.before.clock)throw Error('cross-subject native clock mismatch');
  }
  const archived=JSON.parse(readCaptureArtifact(root,record,record.binding)),{binding,...unbound}=record;
  if(A.canonicalJSON(archived)!==A.canonicalJSON(unbound))throw Error('capture manifest does not bind these observations and raw-image hashes');
  return true;
}
function validateFixedObservation(record){
  const active=record.meta.stage==='refined'?'refined':'preview';
  if(!record.synchronized||!record.before||!record.after||record.before.stage!==record.meta.stage||record.after.stage!==record.meta.stage||!record.before.publication||record.before.publication!==record.after.publication||!Number.isFinite(record.before.clock)||record.before.clock!==record.after.clock||!record.before.hashes?.[active]||record.before.hashes[active]!==record.after.hashes?.[active])throw Error('unsynchronized fixed stage/publication/clock/raster observation');
  return true;
}
function validateTripletMetadata({root,baseline,control,candidate,allowDynamic=false}){
  for(const [role,r]of Object.entries({baseline,control,candidate})){
    requireIdentity(r,role);if(r.meta.role!==role)throw Error('capture role mismatch '+role);
    for(const key of ['cell','engine','version','dpr','scene','weather','stage','variant']){if(r.meta[key]==null)throw Error('missing cell metadata '+key);if(r.meta[key]!==baseline.meta[key])throw Error('mismatched cell metadata '+key);}
    if(!r.synchronized||!r.before||!r.after||r.before.stage!==r.meta.stage||r.after.stage!==r.meta.stage||!r.before.publication||r.before.publication!==r.after.publication||!Number.isFinite(r.before.clock)||(!allowDynamic&&r.before.clock!==r.after.clock))throw Error(role+' unsynchronized stage/publication/clock capture');
    if(r.before.clock!==baseline.before.clock)throw Error('cross-subject native clock mismatch');
    const active=r.meta.stage==='refined'?'refined':'preview';if(!allowDynamic&&(!r.before.hashes?.[active]||r.before.hashes[active]!==r.after.hashes?.[active]))throw Error(role+' unsynchronized raster');
  }
  for(const k of ['commit','tree','runtimeDigest'])if(control.identity[k]!==baseline.identity[k])throw Error('control identity does not equal baseline '+k);
  for(const r of [baseline,control,candidate])validateCaptureBinding(root,r,baseline);
  return{valid:true};
}
function validateTriplet(args){for(const [role,r]of Object.entries({baseline:args.baseline,control:args.control,candidate:args.candidate}))for(const name of ['host','preview','refined','cloud'])if(!r?.artifacts?.[name])throw Error(role+' missing '+name+' raw capture');validateTripletMetadata(args);for(const r of [args.baseline,args.control,args.candidate])for(const name of ['host','preview','refined','cloud'])A.decodePng(readCaptureArtifact(args.root,r,r.artifacts[name]));return{valid:true};}
function loadImage(root,record,name='host'){return A.decodePng(readCaptureArtifact(root,record,record.artifacts[name]));}
function glassVerdict(mean){if(!Number.isFinite(mean))throw Error('missing glass observation');return mean<=.03?{verdict:'INCONCLUSIVE',reason:"glass on/off mean is at most0.03; owner's glass path not exercised"}:{verdict:'PASS',reason:'glass on/off effect was measured above0.03; this is filter-path observation only'};}
function compareTriplet(args){
  const {root,baseline,control,candidate,layoutReverted,recordRows=null}=args,protocol=A.observationProtocol({onFailure:f=>recordRows?.([{id:f.id,verdict:'FAIL',reason:f.reason,evidence:[]}])}),limits=[];
  let geometry=[],frozen=null,outside=null,border=null,shadow=null,pixels=null,missingRegions=[],basePixels=null;
  const admitted=protocol.unit('triplet-binding',()=>validateTripletMetadata(args));
  if(admitted){
    protocol.unit('frozen-boxes',()=>{const b=baseline.before,n=candidate.before;return FROZEN.map(selector=>{const before=b.boxes?.[selector],after=n.boxes?.[selector],ctl=control.before.boxes?.[selector];return{selector,present:Array.isArray(before)&&before.length>0&&Array.isArray(after)&&after.length>0&&Array.isArray(ctl)&&ctl.length>0,identical:JSON.stringify(before)===JSON.stringify(after)&&JSON.stringify(before)===JSON.stringify(ctl),baseline:before,candidate:after};});},value=>{geometry=value;const present=value.every(g=>g.present);frozen=present?value.every(g=>g.identical):null;if(!present)limits.push('missing frozen-box observations');return{verdict:present&&!frozen?'FAIL':'INCONCLUSIVE',id:'S1-03',reason:'Observed frozen boxes moved'};});
    const hosts=protocol.unit('host-images',()=>({im:loadImage(root,baseline),ctl:loadImage(root,control),cand:loadImage(root,candidate)}));
    let inputs;
    if(hosts)inputs=protocol.unit('pixel-inputs',()=>{
      const {im,ctl,cand}=hosts,b=baseline.before,n=candidate.before,dpr=baseline.meta.dpr;if(!b.cardHost||!b.regionBoxes)throw Error('missing host-coordinate geometry');
      const masks=A.regionMasks({width:im.width,height:im.height,dpr,card:b.cardHost,radius:b.radius,boxes:b.regionBoxes}),active=baseline.meta.stage==='refined'?'refined':'preview',br=b.layers?.[active]?.hostRect,nr=n.layers?.[active]?.hostRect;if(!br||!nr)throw Error('missing displayed canvas geometry');
      const exclude=(x,y)=>!masks.sky[y*im.width+x]||b.features?.moon?.active&&Math.hypot(x-b.features.moon.cx*dpr,y-b.features.moon.cy*dpr)<(b.features.moon.r+2)*dpr,beforeStars=A.starSharpness(im,{exclude}),afterStars=A.starSharpness(cand,{exclude}),pointSources=[];
      for(const p of beforeStars.peaks){const q=afterStars.peaks.find(q=>Math.max(Math.abs(q.x-p.x),Math.abs(q.y-p.y))<=dpr);if(q)pointSources.push({x:q.x,y:q.y,radius:3*dpr,baselineExcess:p.excess,candidateExcess:q.excess,motionBound:Math.max(Math.abs(q.x-p.x),Math.abs(q.y-p.y))/dpr});}
      return{baseline:im,control:ctl,candidate:cand,masks,field:{baseline:br,candidate:nr,dpr},pointSources};
    });
    if(inputs)protocol.unit('invariant-pixels',()=>inputs,value=>{
      basePixels=A.comparePixels(value);pixels=basePixels;pixels.pointSources=value.pointSources;outside=pixels.regions.outside?.count?pixels.regions.outside.changed===0:null;border=pixels.regions.straightBorder?.count?pixels.regions.straightBorder.changed===0:null;shadow=pixels.regions.shadow?.count?pixels.regions.shadow.changed===0:null;
      if([outside,border,shadow].includes(null))limits.push('missing outside/border/shadow observations');return{id:'S1-03',verdict:[outside,border,shadow].includes(false)?'FAIL':'INCONCLUSIVE',reason:'Observed straight-border, outside-outline or host-shadow pixels changed'};
    });
    const reversal=protocol.unit('layout-reversal',()=>{
      requireIdentity(layoutReverted,'layout-reversal');if(layoutReverted.identity.commit!==candidate.identity.commit||layoutReverted.identity.tree!==candidate.identity.tree||layoutReverted.meta.variant!=='baselineLayout'||!layoutReverted.synchronized||!layoutReverted.clockStable)throw Error('invalid layout-reversal custody');
      for(const key of ['engine','version','dpr','scene','weather','stage'])if(layoutReverted.meta[key]!==candidate.meta[key])throw Error('mismatched layout-reversal cell '+key);validateCaptureBinding(root,layoutReverted,candidate);return loadImage(root,layoutReverted);
    });
    if(inputs&&reversal)protocol.unit('attributed-pixels',()=>({...inputs,layoutReverted:reversal}),value=>{
      pixels=A.comparePixels(value);pixels.pointSources=value.pointSources;missingRegions=['sky','glass','header','footer','arc'].filter(k=>!pixels.regions[k]?.count);if(missingRegions.length)limits.push('missing region observations: '+missingRegions.join(','));
      return{id:'S1-06',verdict:pixels.unattributed.length?'FAIL':missingRegions.length?'INCONCLUSIVE':'PASS',reason:pixels.unattributed.length+' pixels above measured region envelopes remain unattributed'};
    });
    for(const [role,r]of Object.entries({baseline,control,candidate}))for(const name of ['preview','refined','cloud'])protocol.unit(role+'/'+name,()=>loadImage(root,r,name),()=>null);
  }
  const complete=!!admitted&&!!pixels&&!!layoutReverted,summary=protocol.summary({complete,limited:limits.length>0}),failed=id=>summary.failures.find(f=>f.id===id);
  const row=(id,healthy,reason)=>({id,verdict:failed(id)?'FAIL':summary.complete&&!limits.length&&healthy?'PASS':'INCONCLUSIVE',reason:failed(id)?.reason??[reason,...limits,...summary.completionErrors.map(e=>e.unit+': '+e.message)].join('; '),evidence:[]});
  return{pixels,geometry,frozen,outside,border,shadow,missingRegions,stage:baseline?.meta.stage,completion:summary,completionErrors:summary.completionErrors,rows:[row('S1-03',frozen&&outside&&border&&shadow,'Frozen geometry and host-frame invariants'),row('S1-06',!missingRegions.length&&!pixels?.unattributed?.length,'Per-pixel attribution with complete layout reversal')]};
}
function measureRegistrationField({root,name,baseline,control,candidate,model='filed'}){
  const entries={baseline,control,candidate},layers={},bounds={},resolution={},axes=name==='horizon'?['y']:['x','y'];
  if(name==='horizon'&&Object.values(entries).some(r=>r.features[name]?.domain!=='sky-canvas'))return{valid:false,reason:'DOM horizon is an invariant reference, not a canvas feature; actual canvas-horizon registration is unresolved'};
  for(const [role,record]of Object.entries(entries)){
    const fit=record.features[name];if(!axes.every(axis=>Number.isFinite(fit?.[axis])))return{valid:false,reason:role+' missing finite feature coordinates'};const active=model==='owner'?(fit?.layer??(record.capture.meta.stage==='refined'?'refined':'preview')):(record.capture.meta.stage==='refined'?'refined':'preview'),layer=record.capture.before.layers?.[active],calibration=fit?.calibration;
    if(!['sky-canvas','moon-canvas'].includes(fit?.domain))return{valid:false,reason:role+' feature owner is not an identified rendered canvas'};
    if(!layer||layer.hostRect?.length!==4||layer.backing?.length!==2||![...layer.hostRect,...layer.backing].every(Number.isFinite)||layer.hostRect[2]<=0||layer.hostRect[3]<=0||layer.backing.some(x=>x<=0))return{valid:false,reason:role+' missing observed canvas rectangle/backing'};
    layers[role]=layer;
    if(calibration?.schema!=='r003b-s1-position-calibration/1'||calibration.valid!==true||JSON.stringify(calibration.axes)!==JSON.stringify(axes)||!Array.isArray(calibration.cases)||calibration.cases.length<4)return{valid:false,reason:role+' missing valid positional calibration'};
    const expectedScale=name==='sun'?{x:layer.hostRect[2]/layer.backing[0],y:layer.hostRect[3]/layer.backing[1]}:{x:1/record.meta.dpr,y:1/record.meta.dpr};
    bounds[role]={};resolution[role]={};
    for(const axis of axes){
      if(calibration.scaleCss?.[axis]!==expectedScale[axis])return{valid:false,reason:role+' calibration coordinate scale mismatch'};
      let max=0;
      for(const c of calibration.cases){
        if(c.valid!==true||!Number.isFinite(c.truth?.[axis])||!Number.isFinite(c.observed?.[axis]))return{valid:false,reason:role+' unresolved positional calibration case'};
        max=Math.max(max,Math.abs(c.observed[axis]-c.truth[axis])*expectedScale[axis]);
      }
      bounds[role][axis]=max;const positions=[...new Set(calibration.cases.map(c=>c.truth[axis]))].sort((a,b)=>a-b),steps=positions.slice(1).map((v,i)=>(v-positions[i])*expectedScale[axis]);resolution[role][axis]=steps.length?Math.min(...steps):0;
    }
  }
  const b=baseline.features[name],c=control.features[name],n=candidate.features[name],br=layers.baseline.hostRect,cr=layers.control.hostRect,nr=layers.candidate.hostRect,backing=layers.baseline.backing;
  if(['control','candidate'].some(role=>layers[role].backing.some((extent,i)=>extent!==backing[i])))return{valid:false,reason:'registration backing raster changed'};
  const backingPoint={x:(b.x-br[0])*backing[0]/br[2],y:(b.y-br[1])*backing[1]/br[3]};
  const expectedPosition={x:nr[0]+backingPoint.x*nr[2]/backing[0],y:nr[1]+backingPoint.y*nr[3]/backing[1]};
  const expectedControl={x:cr[0]+backingPoint.x*cr[2]/backing[0],y:cr[1]+backingPoint.y*cr[3]/backing[1]};
  const expectedDelta={x:expectedPosition.x-b.x,y:expectedPosition.y-b.y},observedDelta={x:n.x-b.x,y:n.y-b.y},residual={},controlEnvelope={},fitEnvelope={},envelope={},exceeded=[],precisionInsufficient=[];
  for(const axis of axes){
    const dim=axis==='x'?2:3;
    residual[axis]=n[axis]-expectedPosition[axis];
    controlEnvelope[axis]=Math.abs(c[axis]-expectedControl[axis]);
    fitEnvelope[axis]=bounds.candidate[axis]+bounds.baseline[axis]*nr[dim]/br[dim];
    envelope[axis]=controlEnvelope[axis]+fitEnvelope[axis];
    if(Math.abs(residual[axis])>envelope[axis])exceeded.push(axis);
    const plantedSeparation=Math.min(resolution.baseline[axis],resolution.candidate[axis]);const needed=Math.abs(expectedDelta[axis])||plantedSeparation;if(!(plantedSeparation>0)||envelope[axis]>=Math.min(needed,plantedSeparation))precisionInsufficient.push(axis);
  }
  return{model:model==='owner'?'physical feature-owner diagnostic':'literal filed sky-canvas field; Moon owner-model conflict is not a waiver',valid:precisionInsufficient.length===0,reason:precisionInsufficient.length?'calibrated precision cannot discriminate the required field on '+precisionInsufficient.join(','):null,precisionInsufficient,calibratedStepCss:resolution,axes,backingPoint,backing,baselineRect:br,controlRect:cr,candidateRect:nr,coefficients:{x:{constant:nr[0]-br[0],slope:(nr[2]-br[2])/backing[0]},y:{constant:nr[1]-br[1],slope:(nr[3]-br[3])/backing[1]}},expectedPosition,expectedDelta,observedDelta,residual,controlEnvelope,fitEnvelope,envelope,calibrationBounds:bounds,exceeded,pass:exceeded.length===0&&precisionInsufficient.length===0,method:'Same baseline backing feature through observed candidate rectangle; envelope is measured control residual plus propagated measured positional-fit errors. Horizon measures y only.'};
}
function registrationField(args){
  const protocol=A.observationProtocol({onFailure:args.onFailure});
  const measured=protocol.unit('field/'+args.name,()=>{
    // All calibration cases contribute to the measured worst-case envelope.
    // None is an independently complete field oracle, so all are admitted here.
    if(args.root)for(const r of [args.baseline,args.control,args.candidate])for(const c of r?.features?.[args.name]?.calibration?.cases??[])A.decodePng(readCaptureArtifact(args.root,r.features[args.name].calibration,c.artifact));
    return args;
  },input=>{const field=measureRegistrationField(input);return{...field,verdict:field.exceeded?.length?'FAIL':field.pass?'PASS':'INCONCLUSIVE',reason:field.exceeded?.length?input.name+' measured shift field residual exceeds calibrated/control envelope on '+field.exceeded.join(','):field.reason};});
  const summary=protocol.summary({complete:!!measured,limited:!measured?.pass});
  return{...measured,...summary,valid:!!measured?.valid,pass:summary.verdict==='PASS',reason:measured?.reason??summary.completionErrors.map(e=>e.message).join('; ')};
}
function verifyMoonOpacity(root,registration,{onFailure=null}={}){
  let previousNormalAfter=-Infinity;const protocol=A.observationProtocol({onFailure}),records=registration.moonPixels?.opacity?.records??[],normal=registration.moonPixels?.frameRecords??[],frames=[],pairResults=[],limits=[];
  const owner=protocol.unit('registration-binding',()=>{requireIdentity(registration.capture,registration.meta?.role??'Moon');validateFixedObservation(registration.capture);if(A.canonicalJSON(registration.identity)!==A.canonicalJSON(registration.capture.identity)||A.canonicalJSON(registration.meta)!==A.canonicalJSON(registration.capture.meta))throw Error('Moon registration wrapper differs from bound capture');validateCaptureBinding(root,registration.capture);return true;});
  if(owner)for(const [index,record]of records.entries()){
    const prefix='pair'+index,local=A.observationProtocol({onFailure:f=>protocol.observe(prefix+'/'+f.unit,f)}),frame={linear:{}};
    const admitted=local.unit('binding',()=>{
      if(!record?.synchronized)throw Error('Moon pair unavailable or mismatched');
      if(A.canonicalJSON(record.identity)!==A.canonicalJSON(registration.identity))throw Error('Moon opacity subject identity mismatch');
      for(const key of ['cell','engine','version','dpr','scene','weather','stage','moonPhase'])if(record.meta?.[key]!==registration.meta?.[key])throw Error('Moon opacity cell mismatch '+key);
      const captured=normal[index];if(!captured||record.sourceUtcMs!==captured.before?.renderedClock||A.canonicalJSON(record.normalCapture)!==A.canonicalJSON(captured.artifacts?.host))throw Error('Moon opacity pair is not bound to its normal raw frame');
      requireIdentity(captured,registration.meta.role);if(A.canonicalJSON(captured.identity)!==A.canonicalJSON(registration.identity))throw Error('Moon frame identity mismatch');
      for(const key of ['cell','engine','version','dpr','scene','weather','stage','moonPhase'])if(captured.meta[key]!==registration.meta[key])throw Error('Moon frame cell mismatch '+key);
      validateFixedObservation(captured);validateCaptureBinding(root,captured,registration.capture);loadImage(root,captured);
      const archived=JSON.parse(readCaptureArtifact(root,record,record.binding)),{binding,...payload}=record;if(A.canonicalJSON(archived)!==A.canonicalJSON(payload))throw Error('Moon opacity manifest mismatch');
      Object.assign(frame,{nativeNow:record.nativeNow,source:record.source,input:record.input,moon:record.geometry});return true;
    });
    if(admitted){
      if(!record.available)local.error('acquisition',record.reason??'Moon probe did not complete');
      for(const name of ['on','repeat','off','challenge','transparentOff','transparentChallenge','restore']){
        local.unit(name+'/encoded',()=>{const arm=record.variants?.[name];if(!arm)throw Error('missing Moon opacity raw arm '+name);return A.decodePng(readCaptureArtifact(root,record,arm.image));},image=>{frame[name]=image;return A.observeMoonFailures(frame,{moon:frame.moon});});
        local.unit(name+'/linear',()=>{const arm=record.variants?.[name],bytes=readCaptureArtifact(root,record,arm?.linear);if(!frame[name]||bytes.length!==frame[name].width*frame[name].height*3*8)throw Error('Moon linear observation shape mismatch '+name);const aligned=Uint8Array.from(bytes);return new Float64Array(aligned.buffer);},linear=>{frame.linear[name]=linear;return null;});
      }
      // Entered pixels and numerical coverage are positive-proof inputs. Their
      // absence cannot erase already admitted encoded stellar/challenge leakage.
      local.unit('entered-normal',()=>{
        if(!record.normalBinding||A.canonicalJSON(record.normalBinding)!==A.canonicalJSON(normal[index].binding))throw Error('normal Moon manifest is not bound to this intervention');
        if(!record.presented?.image)throw Error('missing entered normal Moon image');
        const presented=A.decodePng(readCaptureArtifact(root,record,record.presented.image));
        if(A.canonicalJSON(record.normalMoonCapture)!==A.canonicalJSON(normal[index].artifacts.moon)||!record.normalMoonCapture)throw Error('missing independently archived normal Moon binding');
        const original=loadImage(root,normal[index],'moon');return{presented,original};
      },value=>{frame.presented=value.presented;frame.normal=value.original;return null;});
      if(record.numerical)local.unit('coverage',()=>{const coverage=A.decodePng(readCaptureArtifact(root,record,record.numerical.coverage));if(coverage.width!==record.numerical.size||coverage.height!==record.numerical.size)throw Error('Moon source coverage dimensions differ');return coverage;},coverage=>{frame.numerical={...record.numerical,coverageBase64:Buffer.from(coverage.data).toString('base64')};return null;});
      const measured=local.unit('opacity',()=>frame,value=>A.moonContribution([value],{moon:record.geometry,minimumFrames:1,onFailure:f=>local.observe('opacity/'+f.unit,f)}));
      if(measured){pairResults[index]=measured;if(measured.complete)frames.push(frame);if(measured.verdict!=='PASS')limits.push(prefix+' actual stellar/opacity proof is unresolved');}
      local.unit('native-cadence',()=>{
        const before=normal[index].before.nativeNow,after=normal[index].after.nativeNow;
        if(![before,after,record.nativeNow,record.finishedAt].every(Number.isFinite)||before<=previousNormalAfter||after<before||record.nativeNow<after||record.finishedAt<record.nativeNow)throw Error('normal/intervention native timestamps are missing, reused, or out of order');
        previousNormalAfter=after;return true;
      });
      // Mandatory sibling raw layers remain a completion requirement, checked
      // after the smallest opacity units have already published their failures.
      for(const name of ['preview','refined','cloud',...Object.keys(normal[index].artifacts).filter(n=>!['host','preview','refined','cloud'].includes(n))])local.unit('normal/'+name,()=>loadImage(root,normal[index],name),()=>null);
    }
    protocol.observe(prefix,local.summary({complete:admitted===true&&!!pairResults[index],limited:pairResults[index]?.verdict!=='PASS'}));
  }
  const complete=owner&&records.length>=60&&normal.length===records.length&&frames.length===records.length&&!registration.moonPixels?.opacity?.errors?.length;
  if(!complete)limits.push('fewer than60 complete synchronized stellar/opacity pairs or missing normal frames');
  for(const e of registration.moonPixels?.opacity?.errors??[])protocol.error('acquisition',e.reason??e);
  let aggregate;if(frames.length)aggregate=protocol.unit('series',()=>frames,value=>A.moonContribution(value,{moon:value[0].moon,minimumFrames:60,onFailure:f=>protocol.observe('series/'+f.unit,f)}));
  return{...protocol.summary({complete:!!complete,limited:limits.length>0||aggregate?.verdict!=='PASS'}),absenceProven:!!complete&&!limits.length&&aggregate?.verdict==='PASS'&&!protocol.completionErrors.length&&!protocol.failures.length,frames:aggregate?.frames??pairResults.flatMap(r=>r.frames),limits};
}
function registrationWrapper(root,r,role){
  if(!r||r.schema!=='r003b-s1-registration/1')throw Error('missing '+role+' registration');requireIdentity(r.capture,role);validateFixedObservation(r.capture);
  if(A.canonicalJSON(r.identity)!==A.canonicalJSON(r.capture.identity)||A.canonicalJSON(r.meta)!==A.canonicalJSON(r.capture.meta))throw Error('registration wrapper differs from bound capture');
  if(r.meta.role!==role)throw Error('registration role mismatch');validateCaptureBinding(root,r.capture);return r;
}
function localRegistrationObservations(registration,protocol,details,limits){
  const role=registration.meta.role;
  if(registration.meta.moonPhase==='new')protocol.unit(role+'/new-Moon',()=>registration.capture.before.qa?.moonTruth?.moonlightOpacity,value=>{if(!Number.isFinite(value)){limits.push(role+' new-Moon truth unavailable');return null;}return value!==0?{verdict:'FAIL',reason:role+' new Moon grants moonlight'}:null;});
  if(role==='candidate'&&registration.requiredFeatures?.includes('sun'))protocol.unit(role+'/halo-body',()=>({halo:registration.features?.halo,body:registration.features?.body}),({halo,body})=>{
    if(!halo?.valid||!body?.valid||![halo.x,halo.y,body.x,body.y].every(Number.isFinite)){limits.push('halo/body geometry unavailable');return null;}details.haloToBody=Math.hypot(halo.x-body.x,halo.y-body.y);return details.haloToBody>1?{verdict:'FAIL',reason:'halo does not ring the visible Sun'}:null;
  });
}
function registrationFeatures(args,protocol,details,limits){
  const {root,baseline,control,candidate}=args;
  const admitted=protocol.unit('feature-triplet-binding',()=>{validateTripletMetadata({root,baseline:baseline?.capture,control:control?.capture,candidate:candidate?.capture});for(const r of [baseline,control,candidate])if(!Array.isArray(r.requiredFeatures)||!r.requiredFeatures.length||JSON.stringify(r.requiredFeatures)!==JSON.stringify(candidate.requiredFeatures))throw Error('missing or mismatched required registration features');return true;});
  if(!admitted)return false;
  for(const name of candidate.requiredFeatures){
    const b=baseline.features?.[name],c=control.features?.[name],n=candidate.features?.[name];if(!b?.valid||!c?.valid||!n?.valid||[b,c,n].some(f=>![f.x,f.y].every(Number.isFinite))){limits.push(name+' raster fit unresolved');continue;}
    if(name==='horizon'&&n.domain==='dom-reference')protocol.unit(name+'/DOM-reference',()=>[b,c,n].map(f=>f.referenceRect),rects=>{
      if(rects.some(r=>!Array.isArray(r)||r.length!==4)){limits.push('DOM horizon reference rectangles missing');return null;}
      return JSON.stringify(rects[0])!==JSON.stringify(rects[1])||JSON.stringify(rects[0])!==JSON.stringify(rects[2])?{verdict:'FAIL',reason:'DOM horizon reference moved'}:null;
    });
    const raw=protocol.unit(name+'/source-images',()=>{for(const r of [baseline,control,candidate])loadImage(root,r.capture,name==='sun'?(r.capture.meta.stage==='refined'?'refined':'preview'):'host');return true;});
    if(!raw)continue;
    const delta={x:(n.x??0)-(b.x??0),y:(n.y??0)-(b.y??0)},noise={x:Math.abs((c.x??0)-(b.x??0)),y:Math.abs((c.y??0)-(b.y??0))};
    protocol.unit(name+'/displacement',()=>({delta,noise}),value=>Math.max(Math.abs(value.delta.x),Math.abs(value.delta.y))>1+Math.max(value.noise.x,value.noise.y)?{verdict:'FAIL',reason:name+' displacement exceeds1px plus measured control'}:null);
    const field=registrationField({root,name,baseline,control,candidate,onFailure:f=>protocol.observe(name+'/filed/'+f.unit,f)});protocol.observe(name+'/filed',field);
    details[name]={baseline:b,control:c,candidate:n,delta,controlEnvelope:noise,field};if(!field.valid)limits.push(name+' '+field.reason);
    if(name==='moon'){const diagnostic=registrationField({root,name,baseline,control,candidate,model:'owner'});details[name].physicalOwnerField=diagnostic;for(const e of diagnostic.completionErrors)protocol.error(name+'/owner/'+e.unit,e.message,e.phase);}
  }
  return true;
}
function observeRegistrationFailures(args){
  const {recordRows=null}=args,protocol=A.observationProtocol({onFailure:f=>recordRows?.([{id:'S1-07',verdict:'FAIL',reason:f.reason,evidence:[]}])}),details={},limits=[];
  const admitted=[];for(const [role,r]of Object.entries({baseline:args.baseline,control:args.control,candidate:args.candidate})){const value=protocol.unit(role+'/wrapper',()=>registrationWrapper(args.root,r,role));admitted.push(!!value);if(value)localRegistrationObservations(value,protocol,details,limits);}
  if(admitted.every(Boolean))registrationFeatures(args,protocol,details,limits);
  const summary=protocol.summary();return{rows:summary.failures.map(f=>({id:'S1-07',verdict:'FAIL',reason:f.reason,evidence:[]})),completionErrors:summary.completionErrors,measurements:details,scope:'Partial failure observation only; no PASS or completion authority.'};
}
function compareRegistration({root,baseline,control,candidate,mutant,artifact='registration.json',recordRows=null}){
  const protocol=A.observationProtocol({onFailure:f=>recordRows?.([{id:'S1-07',verdict:'FAIL',reason:f.reason,evidence:[]}])}),details={},limits=[],admitted={};
  for(const [role,r]of Object.entries({baseline,control,candidate})){
    admitted[role]=protocol.unit(role+'/wrapper',()=>registrationWrapper(root,r,role));
    if(!admitted[role])continue;
    localRegistrationObservations(r,protocol,details,limits);
    if(r.requiredFeatures?.includes('moon')){
      const opacity=verifyMoonOpacity(root,r,{onFailure:f=>protocol.observe(role+'/opacity/'+f.unit,{...f,reason:role+' '+f.reason})});
      (details.moonOpacity??={})[role]=opacity;protocol.observe(role+'/opacity',opacity);
      if(opacity.verdict!=='PASS'||!r.moonPixels?.complete||(r.moonPixels?.frameRecords?.length??0)<60)limits.push(role+' actual stellar-contribution/opacity evidence unresolved; no detected peak is not proof of absence');
    }
  }
  let featuresComplete=false;if(Object.values(admitted).every(Boolean))featuresComplete=registrationFeatures({root,baseline,control,candidate},protocol,details,limits);
  // These controls constrain a positive claim, but cannot erase an independent
  // field or opacity failure which was already admitted above.
  const controlComplete=protocol.unit('mutant',()=>{
    if(mutant?.schema!=='r003b-s1-registration-mutant/1'||!mutant.capture?.artifacts?.host)throw Error('missing discriminator capture');
    if(!admitted.candidate||mutant.capture.identity.commit!==candidate.identity.commit||mutant.capture.identity.tree!==candidate.identity.tree)throw Error('mutant capture identity mismatch');
    loadImage(root,mutant.capture);validateCaptureBinding(root,mutant.capture,candidate.capture);return mutant;
  },value=>({verdict:value.detected===false?'FAIL':value.detected===true?'PASS':'INCONCLUSIVE',reason:'3px canvas-offset discriminator not rejected'}));
  let plantedComplete=true;if(candidate?.requiredFeatures?.includes('moon')){const planted=protocol.unit('planted-star',()=>{if(!candidate.plantedStar?.artifact)throw Error('missing planted-star raw capture');A.decodePng(A.verifyArtifact(root,candidate.plantedStar.artifact));return candidate.plantedStar;},value=>({verdict:value.detected===false?'FAIL':value.detected===true?'PASS':'INCONCLUSIVE',reason:'planted-star discriminator not rejected'}));plantedComplete=planted?.verdict==='PASS';}
  for(const [role,r]of Object.entries(admitted))if(r)for(const name of ['host','preview','refined','cloud'])protocol.unit(role+'/mandatory/'+name,()=>loadImage(root,r.capture,name),()=>null);
  const summary=protocol.summary({complete:featuresComplete&&controlComplete?.verdict==='PASS'&&plantedComplete,limited:limits.length>0});
  const fail=summary.failures.map(f=>f.reason),reason=[...fail,...limits,...summary.completionErrors.map(e=>e.unit+': '+e.message)].join('; ')||'Fitted registration and complete rejected controls';
  return{rows:[{id:'S1-07',verdict:summary.verdict,reason,evidence:[artifact]}],measurements:{features:details,fail,limits,completionErrors:summary.completionErrors,completion:summary,moonPixels:candidate?.moonPixels,plantedStar:candidate?.plantedStar}};
}
module.exports={FROZEN,readCaptureArtifact,requireIdentity,assertInventory,validateTripletMetadata,validateTriplet,validateCaptureBinding,loadImage,glassVerdict,compareTriplet,registrationField,verifyMoonOpacity,observeRegistrationFailures,compareRegistration};
