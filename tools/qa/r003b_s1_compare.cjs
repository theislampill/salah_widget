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
function validateTriplet({root,baseline,control,candidate,allowDynamic=false}){
  for(const [role,r]of Object.entries({baseline,control,candidate})){
    requireIdentity(r,role);if(r.meta.role!==role)throw Error('capture role mismatch '+role);
    for(const key of ['cell','engine','version','dpr','scene','weather','stage','variant']){if(r.meta[key]==null)throw Error('missing cell metadata '+key);if(r.meta[key]!==baseline.meta[key])throw Error('mismatched cell metadata '+key);}
    if(!r.synchronized||!r.before||!r.after||r.before.stage!==r.meta.stage||r.after.stage!==r.meta.stage||!r.before.publication||r.before.publication!==r.after.publication||!Number.isFinite(r.before.clock)||(!allowDynamic&&r.before.clock!==r.after.clock))throw Error(role+' unsynchronized stage/publication/clock capture');
    if(r.before.clock!==baseline.before.clock)throw Error('cross-subject native clock mismatch');
    const active=r.meta.stage==='refined'?'refined':'preview';if(!allowDynamic&&(!r.before.hashes?.[active]||r.before.hashes[active]!==r.after.hashes?.[active]))throw Error(role+' unsynchronized raster');
    for(const name of ['host','preview','refined','cloud']){if(!r.artifacts?.[name])throw Error(role+' missing '+name+' raw capture');A.decodePng(readCaptureArtifact(root,r,r.artifacts[name]));}
  }
  for(const k of ['commit','tree','runtimeDigest'])if(control.identity[k]!==baseline.identity[k])throw Error('control identity does not equal baseline '+k);
  for(const r of [baseline,control,candidate])validateCaptureBinding(root,r,baseline);
  return{valid:true};
}
function loadImage(root,record,name='host'){return A.decodePng(readCaptureArtifact(root,record,record.artifacts[name]));}
function glassVerdict(mean){if(!Number.isFinite(mean))throw Error('missing glass observation');return mean<=.03?{verdict:'INCONCLUSIVE',reason:"glass on/off mean is at most0.03; owner's glass path not exercised"}:{verdict:'PASS',reason:'glass on/off effect was measured above0.03; this is filter-path observation only'};}
function compareTriplet(args){validateTriplet(args);const {root,baseline,control,candidate,layoutReverted}=args,im=loadImage(root,baseline),ctl=loadImage(root,control),cand=loadImage(root,candidate),b=baseline.before,n=candidate.before,dpr=baseline.meta.dpr;if(!b.cardHost||!b.regionBoxes)throw Error('missing host-coordinate geometry');if(layoutReverted){requireIdentity(layoutReverted,'layout-reversal');if(layoutReverted.identity.commit!==candidate.identity.commit||layoutReverted.identity.tree!==candidate.identity.tree||layoutReverted.meta.variant!=='baselineLayout'||!layoutReverted.synchronized||!layoutReverted.clockStable)throw Error('invalid layout-reversal custody');for(const key of ['engine','version','dpr','scene','weather','stage'])if(layoutReverted.meta[key]!==candidate.meta[key])throw Error('mismatched layout-reversal cell '+key);validateCaptureBinding(root,layoutReverted,candidate);}
  const masks=A.regionMasks({width:im.width,height:im.height,dpr,card:b.cardHost,radius:b.radius,boxes:b.regionBoxes});const active=baseline.meta.stage==='refined'?'refined':'preview';const br=b.layers?.[active]?.hostRect,nr=n.layers?.[active]?.hostRect;if(!br||!nr)throw Error('missing displayed canvas geometry');const exclude=(x,y)=>!masks.sky[y*im.width+x]||b.features?.moon?.active&&Math.hypot(x-b.features.moon.cx*dpr,y-b.features.moon.cy*dpr)<(b.features.moon.r+2)*dpr;
  const beforeStars=A.starSharpness(im,{exclude}),afterStars=A.starSharpness(cand,{exclude});
  const pointSources=[];for(const p of beforeStars.peaks){const q=afterStars.peaks.find(q=>Math.max(Math.abs(q.x-p.x),Math.abs(q.y-p.y))<=dpr);if(q)pointSources.push({x:q.x,y:q.y,radius:3*dpr,baselineExcess:p.excess,candidateExcess:q.excess,motionBound:Math.max(Math.abs(q.x-p.x),Math.abs(q.y-p.y))/dpr});}
  const pixels=A.comparePixels({baseline:im,control:ctl,candidate:cand,masks,field:{baseline:br,candidate:nr,dpr},pointSources,layoutReverted:layoutReverted?loadImage(root,layoutReverted):null});pixels.pointSources=pointSources;const missingRegions=['sky','glass','header','footer','arc'].filter(k=>!pixels.regions[k]?.count);const geometry=FROZEN.map(selector=>{const before=b.boxes?.[selector],after=n.boxes?.[selector],ctlBoxes=control.before.boxes?.[selector];return{selector,present:Array.isArray(before)&&before.length>0&&Array.isArray(after)&&after.length>0,identical:JSON.stringify(before)===JSON.stringify(after)&&JSON.stringify(before)===JSON.stringify(ctlBoxes),baseline:before,candidate:after};});const frozen=geometry.every(g=>g.present&&g.identical),outside=pixels.regions.outside?.changed===0,border=pixels.regions.straightBorder?.changed===0,shadow=pixels.regions.shadow?.changed===0;return{pixels,geometry,frozen,outside,border,shadow,missingRegions,stage:baseline.meta.stage,rows:[{id:'S1-03',verdict:frozen&&outside&&border&&shadow?'PASS':'FAIL',reason:'Observed frozen boxes, straight-border, outside-outline and host-shadow pixels; browser discriminator is joined separately.',evidence:[]},{id:'S1-06',verdict:!missingRegions.length&&!pixels.unattributed.length?'PASS':'FAIL',reason:missingRegions.length?'missing region observations: '+missingRegions.join(', '):pixels.unattributed.length+' pixels above measured region envelopes remain unattributed',evidence:[]} ]};}
function registrationField({root,name,baseline,control,candidate,model='filed'}){
  const entries={baseline,control,candidate},layers={},bounds={},resolution={},axes=name==='horizon'?['y']:['x','y'];
  if(name==='horizon'&&Object.values(entries).some(r=>r.features[name]?.domain!=='sky-canvas'))return{valid:false,reason:'DOM horizon is an invariant reference, not a canvas feature; actual canvas-horizon registration is unresolved'};
  for(const [role,record]of Object.entries(entries)){
    const fit=record.features[name],active=model==='owner'?(fit?.layer??(record.capture.meta.stage==='refined'?'refined':'preview')):(record.capture.meta.stage==='refined'?'refined':'preview'),layer=record.capture.before.layers?.[active],calibration=fit?.calibration;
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
        if(root)A.decodePng(readCaptureArtifact(root,calibration,c.artifact));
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
function verifyMoonOpacity(root,registration){
  const records=registration.moonPixels?.opacity?.records??[],normal=registration.moonPixels?.frameRecords??[],frames=[],limits=[];let failed=false;
  for(const [index,record]of records.entries()){
    if(!record.available||!record.synchronized){limits.push('Moon pair '+index+' unavailable or mismatched');continue;}
    if(A.canonicalJSON(record.identity)!==A.canonicalJSON(registration.identity))throw Error('Moon opacity subject identity mismatch');
    for(const key of ['cell','engine','version','dpr','scene','weather','stage','moonPhase'])if(record.meta[key]!==registration.meta[key])throw Error('Moon opacity cell mismatch '+key);
    if(!normal[index]||record.sourceUtcMs!==normal[index].before.renderedClock||A.canonicalJSON(record.normalCapture)!==A.canonicalJSON(normal[index].artifacts.host))throw Error('Moon opacity pair is not bound to its normal raw frame');
    const archived=JSON.parse(readCaptureArtifact(root,record,record.binding)),{binding,...payload}=record;if(A.canonicalJSON(archived)!==A.canonicalJSON(payload))throw Error('Moon opacity manifest mismatch');
    const frame={nativeNow:record.nativeNow,source:record.source,input:record.input,moon:record.geometry,linear:{}};
    if(record.numerical){const coverage=A.decodePng(A.verifyArtifact(root,record.numerical.coverage));if(coverage.width!==record.numerical.size||coverage.height!==record.numerical.size)throw Error('Moon source coverage dimensions differ');frame.numerical={...record.numerical,coverageBase64:Buffer.from(coverage.data).toString('base64')};}
    for(const name of ['on','repeat','off','challenge','transparentOff','transparentChallenge','restore']){
      const v=record.variants[name];if(!v)throw Error('missing Moon opacity raw arm '+name);frame[name]=A.decodePng(A.verifyArtifact(root,v.image));const bytes=A.verifyArtifact(root,v.linear);if(bytes.length!==frame[name].width*frame[name].height*3*8)throw Error('Moon linear observation shape mismatch');const aligned=Uint8Array.from(bytes);frame.linear[name]=new Float64Array(aligned.buffer);
    }
    const measured=A.moonContribution([frame],{moon:record.geometry,minimumFrames:1});failed||=measured.verdict==='FAIL';frames.push(frame);
  }
  if(records.length<60||frames.length<60||registration.moonPixels?.opacity?.errors?.length){limits.push('fewer than60 complete synchronized stellar/opacity pairs');return{verdict:failed?'FAIL':'INCONCLUSIVE',limits};}
  const measured=A.moonContribution(frames,{moon:frames[0].moon});if(limits.length&&measured.verdict==='PASS')measured.verdict='INCONCLUSIVE';return{...measured,limits};
}
function observeRegistrationFailures({root,baseline,control,candidate,recordRows=null}){
  validateTriplet({root,baseline:baseline?.capture,control:control?.capture,candidate:candidate?.capture});
  const rows=[],emit=reason=>{const row={id:'S1-07',verdict:'FAIL',reason,evidence:[baseline.capture.binding.path,candidate.capture.binding.path]};rows.push(row);recordRows?.([row]);};
  for(const name of candidate.requiredFeatures??[]){
    const b=baseline.features?.[name],c=control.features?.[name],n=candidate.features?.[name];if(!b?.valid||!c?.valid||!n?.valid)continue;
    if(name==='horizon'&&n.domain==='dom-reference'){
      const rects=[b,c,n].map(f=>f.referenceRect);if(rects.every(r=>Array.isArray(r)&&r.length===4)&&(JSON.stringify(rects[0])!==JSON.stringify(rects[1])||JSON.stringify(rects[0])!==JSON.stringify(rects[2])))emit('DOM horizon reference moved');
    }
    const field=registrationField({root,name,baseline,control,candidate});if(field.exceeded?.length)emit(name+' measured shift field residual exceeds calibrated/control envelope on '+field.exceeded.join(','));
    const delta=Math.max(Math.abs(n.x-b.x),Math.abs(n.y-b.y)),noise=Math.max(Math.abs(c.x-b.x),Math.abs(c.y-b.y));if(delta>1+noise)emit(name+' displacement exceeds1px plus measured control');
  }
  if(candidate.requiredFeatures?.includes('sun')&&candidate.features.body?.valid&&candidate.features.halo?.valid&&Math.hypot(candidate.features.body.x-candidate.features.halo.x,candidate.features.body.y-candidate.features.halo.y)>1)emit('halo does not ring the visible Sun');
  return{rows,scope:'Partial failure observation only. Missing features, controls and later work grant no PASS or completion authority.'};
}
function compareRegistration({root,baseline,control,candidate,mutant,artifact='registration.json',recordRows=null}){for(const [role,r]of Object.entries({baseline,control,candidate})){if(!r||r.schema!=='r003b-s1-registration/1')throw Error('missing '+role+' registration');requireIdentity(r.capture,role);if(A.canonicalJSON(r.identity)!==A.canonicalJSON(r.capture.identity)||A.canonicalJSON(r.meta)!==A.canonicalJSON(r.capture.meta))throw Error('registration wrapper differs from bound capture');}for(const key of ['commit','tree','runtimeDigest'])if(baseline.identity[key]!==control.identity[key])throw Error('registration control identity mismatch');for(const key of ['engine','version','dpr','scene','weather'])if(baseline.meta[key]!==candidate.meta[key]||baseline.meta[key]!==control.meta[key])throw Error('registration metadata mismatch '+key);validateTriplet({root,baseline:baseline.capture,control:control.capture,candidate:candidate.capture});
  if(mutant?.schema!=='r003b-s1-registration-mutant/1'||!mutant.capture?.artifacts?.host)throw Error('missing discriminator capture');
  if(mutant.capture.identity.commit!==candidate.identity.commit||mutant.capture.identity.tree!==candidate.identity.tree)throw Error('mutant capture identity mismatch');
  A.decodePng(A.verifyArtifact(root,mutant.capture.artifacts.host));validateCaptureBinding(root,mutant.capture,candidate.capture);
  for(const registration of [baseline,control,candidate]){
    if(!Array.isArray(registration.requiredFeatures)||!registration.requiredFeatures.length||JSON.stringify(registration.requiredFeatures)!==JSON.stringify(candidate.requiredFeatures))throw Error('missing or mismatched required registration features');
    if(registration.moonPixels){for(const frame of registration.moonPixels.frameRecords||[]){if(frame.identity.commit!==registration.identity.commit||frame.identity.tree!==registration.identity.tree)throw Error('Moon frame identity mismatch');for(const key of ['cell','engine','version','dpr','scene','weather','stage','moonPhase'])if(frame.meta[key]!==registration.meta[key])throw Error('Moon frame cell mismatch');for(const image of Object.values(frame.artifacts))A.decodePng(A.verifyArtifact(root,image));validateCaptureBinding(root,frame,registration.capture);}if(registration.plantedStar?.artifact)A.decodePng(A.verifyArtifact(root,registration.plantedStar.artifact));}
  }
  const details={},fail=[],limits=[];const addFailure=reason=>{fail.push(reason);recordRows?.([{id:'S1-07',verdict:'FAIL',reason,evidence:[baseline.capture.binding.path,candidate.capture.binding.path]}]);};for(const name of candidate.requiredFeatures){const b=baseline.features[name],c=control.features[name],n=candidate.features[name];if(!b?.valid||!c?.valid||!n?.valid){limits.push(name+' raster fit unresolved');continue;}const delta={x:(n.x??0)-(b.x??0),y:(n.y??0)-(b.y??0)},noise={x:Math.abs((c.x??0)-(b.x??0)),y:Math.abs((c.y??0)-(b.y??0))};const field=registrationField({root,name,baseline,control,candidate});if(name==='horizon'&&n.domain==='dom-reference'){const rects=[b,c,n].map(f=>f.referenceRect);if(rects.some(r=>!Array.isArray(r)||r.length!==4))limits.push('DOM horizon reference rectangles missing');else if(JSON.stringify(rects[0])!==JSON.stringify(rects[1])||JSON.stringify(rects[0])!==JSON.stringify(rects[2]))addFailure('DOM horizon reference moved');}details[name]={baseline:b,control:c,candidate:n,delta,controlEnvelope:noise,field,...(name==='moon'?{physicalOwnerField:registrationField({root,name,baseline,control,candidate,model:'owner'})}:{})};if(field.exceeded?.length)addFailure(name+' measured shift field residual exceeds calibrated/control envelope on '+field.exceeded.join(','));if(!field.valid)limits.push(name+' '+field.reason);if(Math.max(Math.abs(delta.x),Math.abs(delta.y))>1+Math.max(noise.x,noise.y))addFailure(name+' displacement exceeds1px plus measured control');}if(candidate.requiredFeatures.includes('sun')){const halo=candidate.features.halo,body=candidate.features.body;if(!halo?.valid||!body?.valid)limits.push('halo/body geometry unavailable');else{details.haloToBody=Math.hypot(halo.x-body.x,halo.y-body.y);if(details.haloToBody>1)addFailure('halo does not ring the visible Sun');}}if(candidate.requiredFeatures.includes('moon')){details.moonOpacity={};for(const [role,registration]of Object.entries({baseline,control,candidate})){const opacity=verifyMoonOpacity(root,registration);details.moonOpacity[role]=opacity;if(opacity.verdict==='FAIL')addFailure(role+' actual stellar contribution or failed opaque-disc challenge');else if(opacity.verdict!=='PASS'||!registration.moonPixels?.complete||(registration.moonPixels?.frameRecords?.length??0)<60)limits.push(role+' actual stellar-contribution/opacity evidence unresolved; no detected peak is not proof of absence');if(registration.meta.moonPhase==='new'&&registration.capture.before.qa?.moonTruth?.moonlightOpacity!==0)addFailure(role+' new Moon grants moonlight');}}if(!mutant?.detected)addFailure('3px canvas-offset discriminator not rejected');if(candidate.requiredFeatures.includes('moon')&&!candidate.plantedStar?.detected)addFailure('planted-star discriminator not rejected');return{rows:[{id:'S1-07',verdict:fail.length?'FAIL':limits.length?'INCONCLUSIVE':'PASS',reason:[...fail,...limits].join('; ')||'Fitted Sun/Moon/horizon registration and eligible phase observations with rejected controls',evidence:[artifact]}],measurements:{features:details,fail,limits,moonPixels:candidate.moonPixels,plantedStar:candidate.plantedStar}};}
module.exports={FROZEN,readCaptureArtifact,requireIdentity,assertInventory,validateTriplet,validateCaptureBinding,loadImage,glassVerdict,compareTriplet,registrationField,verifyMoonOpacity,observeRegistrationFailures,compareRegistration};
