'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const analysisPath=path.resolve(__dirname,'../tools/qa/r003b_s1_analysis.cjs');
const A=fs.existsSync(analysisPath)?require(analysisPath):{};
const need=name=>{assert.equal(typeof A[name],'function',name+' measurement is not implemented');return A[name];};
function image(w,h,fn=()=>[20,20,20,255]){const data=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.set(fn(x,y),(y*w+x)*4);return {width:w,height:h,data};}
function clone(im){return {...im,data:new Uint8Array(im.data)};}
test('PNG custody round-trips actual pixel bytes and rejects a corrupt checksum',()=>{const im=image(7,5,(x,y)=>[x*21,y*33,x+y,255]),png=need('encodePng')(im);assert.deepEqual(need('decodePng')(png),im);const bad=Buffer.from(png);bad[bad.length-5]^=1;assert.throws(()=>A.decodePng(bad),/CRC|checksum/);});
test('inner corner ring rejects the old square metric and never includes outside-outline pixels',()=>{const m=need('regionMasks')({width:80,height:80,dpr:1,card:[10,10,60,60],radius:12,boxes:{}});const at=(name,x,y)=>m[name][y*80+x];assert.equal(at('cornerRing',14,14),1);assert.equal(at('cornerRing',11,11),0);assert.equal(at('cornerRing',21,21),0);assert.equal(at('cornerRing',40,10),0);assert.equal(at('straightBorder',40,10),1);assert.equal(at('outside',11,11),1);const square=new Uint8Array(80*80);for(let y=10;y<22;y++)for(let x=10;x<22;x++)square[y*80+x]=1;assert.notDeepEqual(m.cornerRing,square);});
test('host coordinate frame measures shadow outside the card, including negative-control overflow',()=>{const base=image(100,100),control=clone(base),candidate=clone(base);candidate.data[(85*100+50)*4]=90;const masks=need('regionMasks')({width:100,height:100,dpr:1,card:[20,10,60,60],radius:12,boxes:{}});const r=need('comparePixels')({baseline:base,control,candidate,masks});assert.equal(r.regions.shadow.changed,1);assert.equal(r.regions.outside.changed,1);assert.equal(r.unattributed.length,1);});
test('every excess pixel is enumerated; broad one-pixel permission cannot excuse an arbitrary colour change',()=>{const b=image(40,40),c=clone(b),n=clone(b);c.data[(20*40+20)*4]+=2;n.data[(25*40+25)*4]+=20;const masks={sky:new Uint8Array(1600).fill(1)};const r=need('comparePixels')({baseline:b,control:c,candidate:n,masks,field:{baseline:[0,0,40,40],candidate:[-1,0,40,40],dpr:1}});assert.equal(r.regions.sky.controlMax,2);assert.equal(r.excess.length,1);assert.equal(r.unattributed.length,1);assert.equal(r.excess[0].attribution,null);});
test('a supported one-pixel resampling explains only predicted pixels and a two-pixel mutant fails',()=>{const b=image(40,40,(x,y)=>[20+x*3,20+y*3,20,255]),c=clone(b);const one=need('translateImage')(b,1,0),two=A.translateImage(b,2,0),mask=new Uint8Array(1600);for(let y=3;y<37;y++)for(let x=3;x<37;x++)mask[y*40+x]=1;const good=need('comparePixels')({baseline:b,control:c,candidate:one,masks:{sky:mask},field:{baseline:[0,0,40,40],candidate:[1,0,40,40],dpr:1}});assert.ok(good.excess.length>0);assert.equal(good.unattributed.length,0);const bad=A.comparePixels({baseline:b,control:c,candidate:two,masks:{sky:mask},field:{baseline:[0,0,40,40],candidate:[2,0,40,40],dpr:1}});assert.ok(bad.unattributed.length>0);});
test('region envelope refuses missing control instead of comparing against assumed zero noise',()=>{assert.throws(()=>need('comparePixels')({baseline:image(8,8),candidate:image(8,8),masks:{sky:new Uint8Array(64).fill(1)}}),/control/);});
test('glass attribution uses an actual layout-reversal control and leaves unrelated pixels unexplained',()=>{
  const baseline=image(10,10),control=clone(baseline),candidate=clone(baseline),reverted=clone(baseline),mask=new Uint8Array(100).fill(1);
  candidate.data[(4*10+4)*4]+=12;candidate.data[(5*10+5)*4]+=25;reverted.data[(5*10+5)*4]+=25;
  const r=need('comparePixels')({baseline,control,candidate,masks:{glass:mask},layoutReverted:reverted,field:{baseline:[0,0,10,10],candidate:[.5,0,10,10],dpr:1}});
  assert.equal(r.excess.find(p=>p.x===4&&p.y===4).attribution,'measured-layout-reversal');assert.equal(r.unattributed.length,1);assert.equal(r.unattributed[0].x,5);
});
test('cloud registration estimator recovers a planted half-pixel shift within 0.05 pixels',()=>{const b=image(70,70,(x,y)=>{const v=Math.round(40+120*Math.exp(-((x-31)**2+(y-35)**2)/160)+35*Math.exp(-((x-48)**2+(y-18)**2)/35));return [v,v,v,255];});const t=need('translateImage')(b,.5,-.5);const fit=need('estimateShift')(b,t,{box:[5,5,60,60],maxShift:2});assert.ok(Math.abs(fit.dx-.5)<=.05,JSON.stringify(fit));assert.ok(Math.abs(fit.dy+.5)<=.05,JSON.stringify(fit));const wrong=need('translateImage')(b,1,0);const moved=A.estimateShift(b,wrong,{box:[5,5,60,60],maxShift:2});assert.ok(Math.abs(moved.dx-1)<=.05);});
test('cloud comparison retains subpixel sensitivity through a different sky background and gain',()=>{const b=image(100,80,(x,y)=>{const v=Math.round(40+80*Math.exp(-((x-30)**2+(y-40)**2)/140)+65*Math.exp(-((x-72)**2+(y-22)**2)/80));return[v,v,v,255];});const shifted=need('translateImage')(b,.5,0),baked=clone(shifted);for(let i=0;i<baked.data.length;i+=4)for(let k=0;k<3;k++)baked.data[i+k]=Math.round(30+.7*baked.data[i+k]);const fit=need('estimateCloudShift')(b,baked,{box:[8,8,84,64],maxShift:2});assert.ok(fit.valid,JSON.stringify(fit));assert.ok(Math.abs(fit.dx-.5)<=.05,JSON.stringify(fit));assert.ok(Math.abs(fit.dy)<=.05,JSON.stringify(fit));});
test('Sun fit recovers a clipped two-dimensional peak rather than its biased centroid',()=>{const im=image(80,70,(x,y)=>{const v=Math.round(14+180*Math.exp(-((x-3.25)**2/180+(y-12.75)**2/280)));return [v,v,v,255];});const p=need('fitGaussianPeak')(im,{box:[0,0,45,55],background:14});assert.ok(p.valid,JSON.stringify(p));assert.ok(Math.abs(p.x-3.25)<.5,JSON.stringify(p));assert.ok(Math.abs(p.y-12.75)<.5,JSON.stringify(p));});
test('Moon limb fit measures an offset opaque limb, not the supplied nominal centre',()=>{const im=image(80,80,(x,y)=>{const r=Math.hypot(x-41,y-38);const v=Math.round(20+150/(1+Math.exp((r-18)*2)));return [v,v,v,255];});const p=need('fitMoonLimb')(im,{cx:40,cy:40,r:18});assert.ok(p.valid,JSON.stringify(p));assert.ok(Math.abs(p.x-41)<.4,JSON.stringify(p));assert.ok(Math.abs(p.y-38)<.4,JSON.stringify(p));});
test('horizon fit observes the raster row and detects a three-pixel displacement',()=>{const im=image(70,40,(x,y)=>[20+(x%7<3&&y===19?130:0),20,20,255]);const p=need('fitHorizon')(im,{box:[5,10,60,20]});assert.equal(p.y,19);const q=A.fitHorizon(need('translateImage')(im,0,3),{box:[5,10,60,20]});assert.equal(q.y-p.y,3);});
test('60-frame Moon detector rejects a planted star and refuses an incomplete series',()=>{const frames=Array.from({length:60},()=>image(35,35));const moon={cx:17,cy:17,r:10};const clean=need('starThroughDisc')(frames,{moon,threshold:8});assert.equal(clean.suspects.length,0);frames[29].data.set([255,255,255,255],(17*35+17)*4);assert.ok(A.starThroughDisc(frames,{moon,threshold:8}).suspects.some(p=>p.x===17&&p.y===17));assert.throws(()=>A.starThroughDisc(frames.slice(0,59),{moon,threshold:8}),/60/);});
test('Moon detector does not miss a static compact star present in every frame',()=>{const frames=Array.from({length:60},()=>image(35,35));for(const f of frames)f.data.set([240,240,240,255],(17*35+17)*4);assert.ok(need('starThroughDisc')(frames,{moon:{cx:17,cy:17,r:10},threshold:8}).suspects.some(p=>p.x===17&&p.y===17));});
test('Moon screening sees a stationary2x2 plateau but never certifies absence from no detected peaks',()=>{
  const frames=Array.from({length:60},()=>image(40,40));for(const f of frames)for(const [x,y]of [[20,20],[21,20],[20,21],[21,21]])f.data.set([100,100,100,255],(y*40+x)*4);
  const plateau=need('starThroughDisc')(frames,{moon:{cx:20,cy:20,r:12},threshold:8});assert.ok(plateau.suspects.length>0,'stationary plateau escaped the screen');assert.equal(plateau.absenceProven,false);
  const faint=Array.from({length:60},()=>image(40,40));for(const f of faint)f.data.set([27,27,27,255],(20*40+20)*4);
  const unresolved=A.starThroughDisc(faint,{moon:{cx:20,cy:20,r:12},threshold:8});assert.equal(unresolved.absenceProven,false);assert.equal(unresolved.verdict,'INCONCLUSIVE');
});
function opacityFrames(points=[]){
  const off=image(40,40),on=clone(off),challenge=clone(off),transparentOff=clone(off),transparentChallenge=image(40,40,()=>[40,40,40,255]);
  for(const [x,y,value]of points)on.data.set([value,value,value,255],(y*40+x)*4);
  const images={on,repeat:on,off,challenge,transparentOff,transparentChallenge,restore:on},linear=Object.fromEntries(Object.entries(images).map(([name,im])=>[name,Float64Array.from({length:im.width*im.height*3},(_,j)=>im.data[Math.floor(j/3)*4+j%3]/255)]));
  return Array.from({length:60},(_,i)=>({...images,presented:on,linear,nativeNow:i*16.7,source:'actual-moon-presenter',input:{stellarSeparated:true,coverageMutant:true,challengeApplied:true,restored:true,enteredPixelsRestored:true,compositeOpaque:true}}));
}
test('paired stellar-contribution measure detects persistent seven-code, plateau and subpixel sources without a brightness cutoff',()=>{
  for(const points of [[[20,20,27]],[[20,20,100],[21,20,100],[20,21,100],[21,21,100]],[[20,20,21],[21,20,22],[20,21,22],[21,21,21]]]){
    const r=need('moonContribution')(opacityFrames(points),{moon:{cx:20,cy:20,r:12}});assert.equal(r.verdict,'FAIL',JSON.stringify(r));assert.ok(r.frames.some(f=>f.stellarChanged>0));
  }
});
test('Moon absence requires sixty paired raw observations and a visible weakened-opacity response at every evaluated pixel',()=>{
  const frames=opacityFrames(),moon={cx:20,cy:20,r:12};assert.equal(need('moonContribution')(frames,{moon}).verdict,'PASS');
  assert.equal(A.moonContribution(frames.slice(0,59),{moon}).verdict,'INCONCLUSIVE');
  const bad=frames.map(f=>({...f,transparentChallenge:f.transparentOff}));assert.equal(A.moonContribution(bad,{moon}).verdict,'INCONCLUSIVE');
  const subcode=opacityFrames().map(f=>({...f,linear:{...f.linear,on:Float64Array.from(f.linear.on,(v,i)=>i===3*(20*40+20)?v+1e-10:v),repeat:Float64Array.from(f.linear.repeat,(v,i)=>i===3*(20*40+20)?v+1e-10:v),restore:Float64Array.from(f.linear.restore,(v,i)=>i===3*(20*40+20)?v+1e-10:v)}}));assert.equal(A.moonContribution(subcode,{moon}).verdict,'INCONCLUSIVE');
  const unadmitted=opacityFrames([[20,20,27]]).map(f=>({...f,input:{...f.input,stellarSeparated:false}}));assert.equal(A.moonContribution(unadmitted,{moon}).verdict,'INCONCLUSIVE');
  const missing=frames.map(f=>({...f,off:null}));assert.equal(A.moonContribution(missing,{moon}).verdict,'INCONCLUSIVE');
});
test('star sharpness measures peak excess and half-max support instead of average brightness',()=>{const im=image(31,31,(x,y)=>{const v=Math.round(20+180*Math.exp(-((x-15)**2+(y-15)**2)/2));return[v,v,v,255];});const m=need('starSharpness')(im,{exclude:()=>false});assert.equal(m.peaks[0].x,15);assert.equal(m.peaks[0].y,15);assert.ok(m.peaks[0].excess>170);assert.equal(m.peaks[0].halfMaxArea,5);});
test('Moon sharpness measures a radial10–90 edge width and rejects an unresolved limb',()=>{const im=image(80,80,(x,y)=>{const r=Math.hypot(x-40,y-40),v=Math.round(20+180/(1+Math.exp((r-20)*2)));return[v,v,v,255];});const m=need('moonSharpness')(im,{cx:40,cy:40,r:20});assert.ok(m.valid,JSON.stringify(m));assert.ok(Math.abs(m.medianWidthPx-2.2)<.4,JSON.stringify(m));assert.equal(A.moonSharpness(image(80,80),{cx:40,cy:40,r:20}).valid,false);});
test('first-paint series records native cadence gaps and cannot pass absent or relabelled stages',()=>{const frames=[0,50,100,150,200].map((t,i)=>({deadlineMs:t,actualMs:t,stage:i<1?'first-paint':i<3?'preview':'refined',stageAfter:i<1?'first-paint':i<3?'preview':'refined',identity:String(i<1?0:i<3?1:2),identityAfter:String(i<1?0:i<3?1:2)}));const r=need('seriesCoverage')(frames);assert.equal(r.complete,true);assert.equal(r.maxGapMs,50);const late=structuredClone(frames);late[2].actualMs=172;assert.equal(A.seriesCoverage(late).complete,false);assert.ok(A.seriesCoverage(late).missedDeadlines>0);assert.equal(A.seriesCoverage(frames.slice(1)).complete,false);const race=structuredClone(frames);race[1].stageAfter='refined';assert.equal(A.seriesCoverage(race).complete,false);});
test('performance requires three samples per tree and compares with measured spread',()=>{const p=(v)=>({durationMs:3000,frames:180,meanMs:v,p95Ms:v+2,releaseToComposedMs:400,domCanvasBackingBytes:1234,displayedCanvasArea:172250});const b=[p(16),p(17),p(18)],c=[p(16),p(17),p(18)],n=[p(17),p(17),p(17)];assert.equal(need('comparePerformance')({baseline:b,control:c,candidate:n}).verdict,'PASS');assert.equal(A.comparePerformance({baseline:b,control:c,candidate:n.slice(0,2)}).verdict,'INCONCLUSIVE');n[2].p95Ms=25;assert.equal(A.comparePerformance({baseline:b,control:c,candidate:n}).verdict,'FAIL');});
test('periodicity reports an observed planted axis period and leaves cause unclaimed',()=>{const im=image(80,70,(x,y)=>{const v=Math.round(80+6*Math.sin(2*Math.PI*x/8));return [v,v,v,255];});const p=need('periodicity')(im);assert.ok(Math.abs(p.x.pitchPx-8)<.8,JSON.stringify(p));assert.ok(p.residualStd>2);assert.equal(p.cause,undefined);});

test('partial performance never passes and cannot use a still-growing control range as a failure oracle',()=>{
  const p=v=>({durationMs:3000,frames:180,meanMs:v,p95Ms:v+2,releaseToComposedMs:400,domCanvasBackingBytes:1234,displayedCanvasArea:172250});
  const runs={baseline:[p(16),p(17)],control:[p(16),p(17)],candidate:[p(90)]};
  assert.equal(A.comparePerformance(runs,{partial:true}).verdict,'INCONCLUSIVE');
  runs.baseline.push(p(18));runs.control.push(p(18));assert.equal(A.comparePerformance(runs,{partial:true}).verdict,'FAIL');
  runs.control[2]=p(100);assert.equal(A.comparePerformance(runs,{partial:true}).verdict,'INCONCLUSIVE');
});
test('partial Moon stellar intervention checkpoints visible leakage but has no absence authority',()=>{
  const moon={cx:20,cy:20,r:12},pair=opacityFrames([[20,20,21]])[0],partial={...pair,input:{...pair.input,restored:false,coverageMutant:false},challenge:undefined,transparentOff:undefined,transparentChallenge:undefined,restore:undefined};
  assert.equal(need('observeMoonFailures')(partial,{moon}).verdict,'FAIL');
  assert.equal(A.observeMoonFailures(opacityFrames()[0],{moon}).verdict,'INCONCLUSIVE');
  assert.equal(A.observeMoonFailures({...partial,repeat:undefined},{moon}).verdict,'INCONCLUSIVE');
});

for(const leak of [true,false])test('pure Moon aggregate preserves earlier observation through invalid later frame: leak='+leak,()=>{
  const frames=opacityFrames(leak?[[20,20,27]]:[]),moon={cx:20,cy:20,r:12};
  const r=A.moonContribution([frames[0],{...frames[1],on:null}],{moon,minimumFrames:1});
  assert.equal(r.verdict,leak?'FAIL':'INCONCLUSIVE');assert.equal(r.absenceProven,false);assert.ok(r.completionErrors.some(e=>/on|image/.test(e.message)));
});
test('pure Moon partial arm failure survives missing later linear challenge',()=>{
  const frame=opacityFrames([[20,20,27]])[0];frame.linear={...frame.linear,challenge:null};
  const r=A.moonContribution([frame],{moon:{cx:20,cy:20,r:12},minimumFrames:1});assert.equal(r.verdict,'FAIL');assert.ok(r.completionErrors.length);
});
for(const outlier of [true,false])test('pure performance aggregate preserves a completed-control outlier before later invalid sample: outlier='+outlier,()=>{
  const p=v=>({durationMs:3000,frames:180,meanMs:v,p95Ms:v+2,releaseToComposedMs:400,domCanvasBackingBytes:1234,displayedCanvasArea:172250});
  const r=A.comparePerformance({baseline:[p(16),p(17),p(18)],control:[p(16),p(17),p(18)],candidate:[p(outlier?90:17),null,p(17)]});
  assert.equal(r.verdict,outlier?'FAIL':'INCONCLUSIVE');assert.ok(r.completionErrors.length);
});

// Reference values execute analyse/axis_peak from donor 3851194a5bc7c2e358ae4c14be100b4d0f927d59.
// gaussian_filter(sigma=3, reflect, truncate=4); trim4; np.hanning; rounded donor output.
const donorPeriodicity=[{"name":"48x57-flat","residualStd":0.0,"x":{"ampGrey":0.0,"pitchPx":null},"y":{"ampGrey":0.0,"pitchPx":null}},{"name":"48x57-ramp-x","residualStd":0.248,"x":{"ampGrey":0.306,"pitchPx":8.0},"y":{"ampGrey":0.0,"pitchPx":null}},{"name":"48x57-ramp-y","residualStd":0.299,"x":{"ampGrey":0.0,"pitchPx":null},"y":{"ampGrey":0.319,"pitchPx":2.72}},{"name":"48x57-quad","residualStd":0.318,"x":{"ampGrey":0.024,"pitchPx":3.08},"y":{"ampGrey":0.023,"pitchPx":4.9}},{"name":"48x57-sin8","residualStd":3.895,"x":{"ampGrey":5.465,"pitchPx":8.0},"y":{"ampGrey":0.0,"pitchPx":null}},{"name":"48x57-edge","residualStd":1.049,"x":{"ampGrey":0.028,"pitchPx":13.33},"y":{"ampGrey":0.0,"pitchPx":null}},{"name":"48x57-edge-y","residualStd":0.958,"x":{"ampGrey":0.0,"pitchPx":null},"y":{"ampGrey":0.014,"pitchPx":12.25}},{"name":"48x57-mixed","residualStd":4.029,"x":{"ampGrey":5.641,"pitchPx":8.0},"y":{"ampGrey":0.142,"pitchPx":2.13}},{"name":"180x26-flat","residualStd":0.0,"x":{"ampGrey":0.0,"pitchPx":null},"y":{"ampGrey":0.0,"pitchPx":null}},{"name":"180x26-ramp-x","residualStd":0.285,"x":{"ampGrey":0.308,"pitchPx":5.93},"y":{"ampGrey":0.0,"pitchPx":null}},{"name":"180x26-ramp-y","residualStd":0.451,"x":{"ampGrey":0.0,"pitchPx":null},"y":{"ampGrey":0.329,"pitchPx":4.5}},{"name":"180x26-quad","residualStd":0.305,"x":{"ampGrey":0.025,"pitchPx":2.23},"y":{"ampGrey":0.035,"pitchPx":4.5}},{"name":"180x26-sin8","residualStd":3.872,"x":{"ampGrey":4.648,"pitchPx":7.82},"y":{"ampGrey":0.0,"pitchPx":null}},{"name":"180x26-edge","residualStd":0.528,"x":{"ampGrey":0.0,"pitchPx":null},"y":{"ampGrey":0.0,"pitchPx":null}},{"name":"180x26-edge-y","residualStd":1.451,"x":{"ampGrey":0.0,"pitchPx":null},"y":{"ampGrey":0.237,"pitchPx":9.0}},{"name":"180x26-mixed","residualStd":3.97,"x":{"ampGrey":4.756,"pitchPx":7.82},"y":{"ampGrey":0.146,"pitchPx":6.0}}];
function donorCrop(name){
  const [size,kind,...extra]=name.split('-'),[w,h]=size.split('x').map(Number),mode=[kind,...extra].join('-');
  return image(w,h,(x,y)=>{const v={flat:80,'ramp-x':30+3*x/w*50,'ramp-y':30+3*y/h*50,quad:40+100*(x/w)**2+30*(y/h)**2,sin8:80+6*Math.sin(2*Math.PI*x/8),edge:80+12*(x<4),'edge-y':80+12*(y<4),mixed:80+6*Math.sin(2*Math.PI*x/8)+30*y/h}[mode],q=Math.max(0,Math.min(255,Math.floor(v+.5)));return[q,q,q,255];});
}
test('periodicity transfer preserves donor edge, ramp, quadratic and axis statistics including rounded semantics',()=>{
  for(const expected of donorPeriodicity){const measured=A.periodicity(donorCrop(expected.name));assert.equal(measured.residualStd,expected.residualStd,expected.name+' residualStd');for(const axis of ['x','y']){assert.equal(measured[axis].ampGrey,expected[axis].ampGrey,expected.name+' '+axis+' amplitude');if(expected[axis].ampGrey)assert.equal(measured[axis].pitchPx,expected[axis].pitchPx,expected.name+' '+axis+' pitch');}}
});
test('donor rounded periodicity rejects the edge/mixed/ramp three-crop verdict discriminator',()=>{
  const [b,c,n]=['180x26-edge-y','180x26-mixed','180x26-ramp-y'].map(name=>A.periodicity(donorCrop(name))),values=m=>[m.residualStd,m.x.ampGrey,m.y.ampGrey];
  assert.equal(values(n).every((v,i)=>Math.abs(v-values(b)[i])<=Math.abs(values(c)[i]-values(b)[i])),false);
});

test('observation protocol retains its direct FAIL when the external checkpoint sink throws',()=>{
  const events=[],p=A.observationProtocol({onFailure:()=>{events.push('publish');throw Error('controlled checkpoint sink');}});
  p.unit('known',()=>{events.push('acquire');return 7;},value=>({verdict:value===7?'FAIL':'PASS',reason:'known failure'}));
  p.unit('later',()=>{events.push('later read');throw Error('controlled later read');});
  const r=p.summary({complete:true});assert.equal(r.verdict,'FAIL');assert.equal(r.complete,false);assert.deepEqual(events,['acquire','publish','later read']);assert.equal(r.completionErrors.length,2);
});
