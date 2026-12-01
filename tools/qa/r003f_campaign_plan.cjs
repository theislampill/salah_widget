'use strict';
// The population is explicit and independent of owner preferences. No B0 shortcut to G-F0.
const ARMS=Object.freeze(['B0','B1c','B4','B6','B0-T','B1c-T','B4-T','B6-T']);
const ENGINES=Object.freeze(['chromium','firefox','webkit']);
const PHASES=Object.freeze([.01,.04,.08,.15,.314,.5,.75,.85,.99]);
const ALTITUDES=Object.freeze([-30,-6,-4,-3,-2.05,-2,-1.95,-1.5,-1,-.5,0,1,2,3,4,6,10]);
const INSTANT='2026-11-15T09:42:00Z';
const code=n=>String(n).replaceAll('-','m').replaceAll('.','p');
const COMMON=['F-NET','F-D','F-INV-1','F-INV-2','F-INV-3','F-INV-4','F-INV-5','F-OUT-1'];
const STYLES=Object.freeze({
  shipped:{},
  wide:{weatherText:'Fixture long weather text for 128 px header strap'},
  filter_off:{noStrapFilter:true,style:'.h .e,.h .wt {backdrop-filter:none!important;-webkit-backdrop-filter:none!important}'},
  moon_away:{moonAway:true},
  hour_left:{hour:-180},
  hour_right:{hour:180},
});
const WEATHER=Object.freeze([
 ['partly',{code:2,cover:50}],['overcast',{code:3,cover:100}],['fog',{code:45}],
 ['haze',{code:0,visibility:5000,humidity:90}],['twilight',{},'2026-11-15T11:05:00Z'],['deep',{}],
]);

function createPlan(campaign,{diagnose=false}={}) {
  if(!['phase1','p1'].includes(campaign)) throw Error('unknown campaign');
  const jobs=[];
  function add(kind,engine,dpr,tier,label,scene,arms,rowIds,extra={}) {
    const id=[campaign,engine,'d'+dpr,tier,kind,label].filter(Boolean).join('-');
    jobs.push({id,kind,engine,dpr,tier,scene:{instant:INSTANT,alt:-20,...scene},arms:[...arms],
      rowIds:[...new Set(['F-NET',...rowIds])],timeoutMs:750000,...extra});
  }
  // Each engine has its own bounded trio. --diagnose always visits all engines.
  for(const engine of ENGINES) {
    add('hidden',engine,1,'initial','gibbous',{f:.85,wax:false},['B0'],['F-LEG-1','F-INV-3'],{diagnostic:true});
    add('strap',engine,1,'initial','first-partly',{f:.85,wax:false,weather:{code:2,cover:50}},['B0','B1c'],['F-OUT-1','F-OUT-2'],{repeatCount:diagnose?1:10,repeatIndex:0,treatment:'shipped',diagnostic:true});
    add('buckle',engine,1,'initial','first-gibbous',{f:.85,wax:false},['B0','B1c'],['F-OUT-3'],{repeatCount:diagnose?1:20,repeatIndex:0,raster:'default',diagnostic:true});
  }
  if(diagnose) return {schemaVersion:'r003f-plan-v1',campaign,diagnose:true,jobs,gates:{GF0:'NOT_SATISFIED_BY_DIAGNOSE'}};
  const arms=campaign==='phase1'?['B0']:ARMS;
  for(const engine of ENGINES) for(const dpr of [1,2]) for(const tier of ['initial','refined']) {
    for(const f of PHASES) for(const wax of [true,false])
      add('clear',engine,dpr,tier,'f'+code(f)+(wax?'x':'n'),{f,wax},arms,[...COMMON,f>=.5?'F-LEG-1':'F-LEG-2','F-SURF']);
    add('owner',engine,dpr,tier,'ephemeris',{owner:true,alt:undefined},arms,[...COMMON,'F-LEG-3','F-SURF']);
  }
  for(const engine of ENGINES) for(const tier of ['initial','refined']) {
    for(const [name,weather,instant] of WEATHER) for(const f of [.314,.85,.99])
      add('weather',engine,1,tier,name+'-f'+code(f),{f,wax:f!==.85,weather,instant:instant??INSTANT},arms,[...COMMON,'F-LEG-4','F-SURF']);
  }
  for(const engine of ENGINES) for(const f of [.08,.314,.5,.85,.99]) for(const alt of ALTITUDES)
    add('transition',engine,1,'refined','f'+code(f)+'-a'+code(alt),{f,wax:f!==.5&&f!==.85,alt},arms,['F-DB','F-TR-1','F-INV-1']);
  for(const engine of ['chromium','firefox']) for(const [f,instant] of [[.314,'2026-11-03T05:42:00Z'],[.99,'2026-11-26T23:56:00Z']])
    for(const reducedMotion of [false,true]) for(const arm of arms)
      add('motion',engine,1,'refined','f'+code(f)+(reducedMotion?'-reduced-':'-full-')+arm.toLowerCase(),
        {f,wax:false,owner:true,alt:undefined,instant,reducedMotion,motion:true},[arm],['F-DB','F-TR-2'],{timeoutMs:16000000});
  // Causal evidence is refined, 3E x both DPRs as filed. Initial comparisons are retained above.
  const comparisons=campaign==='phase1'?['B0','B1c']:ARMS;
  for(const engine of ENGINES) for(const dpr of [1,2]) {
    for(const [sceneName,scene] of [['partly',{f:.85,wax:false,weather:{code:2,cover:50}}],['clear-full',{f:.99,wax:true,weather:{}}]])
      for(const treatment of Object.keys(STYLES)) for(let repeatIndex=0;repeatIndex<10;repeatIndex++)
        add('strap',engine,dpr,'refined',`${sceneName}-${treatment}-r${repeatIndex+1}`,
          {...scene,...STYLES[treatment]},comparisons,['F-OUT-1','F-OUT-2'],{repeatCount:10,repeatIndex,treatment,cohort:true});
    for(const [sceneName,scene] of [['gibbous',{f:.85,wax:false}],['thin',{f:.08,wax:true}],['full',{f:.99,wax:true}],['owner',{owner:true,alt:undefined}]])
      for(const raster of ['default','disabled']) for(let repeatIndex=0;repeatIndex<20;repeatIndex++)
        add('buckle',engine,dpr,'refined',`${sceneName}-${raster}-r${repeatIndex+1}`,
          scene,comparisons,['F-OUT-3'],{repeatCount:20,repeatIndex,raster,cohort:true});
    for(const [label,scene] of [['daylight',{f:.5,wax:true,alt:20,instant:'2026-11-15T17:00:00Z',sunAbove:true}],
      ['new-up',{f:.01,wax:true,alt:20}],['surface-unavailable',{f:.5,wax:true,alt:20,surfaceUnavailable:true}]])
      add('ineligible',engine,dpr,'initial',label,scene,arms,['F-INV-1','F-REG']);
    add('network-control',engine,dpr,'initial','external-continue',{f:.85,wax:false,networkControl:true},['B0'],['F-NET'],{expectedFailure:true});
    for(const [label,scene] of [
      ['lunar-halo',{f:.85,wax:true,alt:20,weather:{code:2,cover:30},fragment:'debugOptic=lunarhalo'}],
      ['paraselenae',{f:.85,wax:true,alt:20,weather:{code:2,cover:30},fragment:'debugOptic=paraselene'}],
      ['corona',{f:.85,wax:true,alt:20,weather:{code:2,cover:30,humidity:90}}],
      ['near-fajr',{owner:true,instant:'2026-11-15T10:35:00Z',alt:undefined}],
      ['prayer-day',{owner:true,instant:'2026-11-15T17:00:00Z',alt:undefined,sunAbove:true}],
    ]) add('regression',engine,dpr,'initial',label,scene,['B0'],['F-REG']);
    for(const [label,reducedMotion,fragment] of [['full',false,'debugMotion=1'],['reduced',true,'debugMotion=1'],['override',true,'debugMotion=1&motion=full']])
      add('regression-motion',engine,dpr,'refined',label,{owner:true,alt:undefined,motion:true,motionRate:1,motionKind:'regression',reducedMotion,fragment},['B0'],['F-REG'],{timeoutMs:600000});
  }
  // A control succeeds only if its target assertion detects the seeded defect.
  // Controls are independent of candidate acceptance and never relabel that FAIL.
  for(const engine of ENGINES) {
    for(const [control,arm,f,alt,target] of [
      ['B2','B0',.08,-20,'F-D'],['NOCAP','B1c',.08,-20,'F-D'],
      ['per-pixel-floor','B4',.5,-20,'F-INV-4'],['terminator-gamma','B4',.5,-20,'F-INV-5'],
      ['shifted-blend','B0',.314,-1.95,'F-DB'],['forced-light','B0',.85,-20,'F-INV-1'],
      ['leaky-coverage','B0',.85,-20,'F-INV-3'],['limb10','B0',.85,-20,'F-OUT-1'],
      ['sky-tint1','B0',.85,-20,'F-INV-2'],
    ]) add('mutation',engine,1,'refined',control.toLowerCase(),{f,wax:true,alt},[arm],[target],{control,target});
    for(const tier of ['initial','refined'])
      add('mutation-surface',engine,1,tier,'worker-only',{f:.99,wax:true},['B4'],['F-SURF'],{control:'B4-worker-only',target:'F-SURF'});
    for(const alt of ALTITUDES)
      add('mutation-transition',engine,1,'refined','reverse-a'+code(alt),{f:.99,wax:true,alt},['B0'],['F-TR-1'],{control:'reverse-blend',target:'F-TR-1'});
  }
  for(const engine of ['chromium','firefox']) for(const [f,instant] of [[.314,'2026-11-03T05:42:00Z'],[.99,'2026-11-26T23:56:00Z']])
    add('mutation-motion',engine,1,'refined','step-f'+code(f),{f,wax:false,owner:true,alt:undefined,instant,motion:true,reducedMotion:false},['B0'],['F-DB','F-TR-2'],{control:'step-blend',target:'F-DB',timeoutMs:16000000});
  const priority={hidden:0,strap:1,buckle:2,mutation:3,'mutation-surface':3,clear:4,owner:4,weather:5,ineligible:5,transition:6,'mutation-transition':6,motion:7,'mutation-motion':7,regression:8,'regression-motion':8,'network-control':0};
  jobs.sort((a,b)=>(a.diagnostic?0:1)-(b.diagnostic?0:1)||(priority[a.kind]-priority[b.kind]));
  return {schemaVersion:'r003f-plan-v1',campaign,diagnose:false,jobs,gates:{GF0:campaign==='p1'?'FULL_POPULATION_REQUIRED':'NOT_SATISFIED_BY_PHASE1'},
    fixed:{engines:ENGINES,dprs:[1,2],phases:PHASES,altitudes:ALTITUDES,arms:ARMS,
      weather:WEATHER,card:[325,530],refinementTimeoutMs:150000,settleMs:2500,
      motionEngines:['chromium','firefox'],motionFrames:50,motionFps:1,clock:'native SalahClock for motion; no Playwright clock mocking'}};
}

function recipes(job) {
  const scene={...job.scene,tier:job.tier};const cap=(id,more={})=>({id,...scene,arm:'B0',owners:true,...more});
  if(job.kind==='network-control') return [cap('network-control',{networkControl:true})];
  if(['motion','mutation-motion','regression-motion'].includes(job.kind)) return [cap('motion',{arm:job.arms[0],control:job.control,contextGroup:'motion',motion:true,owners:false,timeoutMs:job.timeoutMs})];
  if(job.kind==='ineligible'||job.kind==='regression') return job.arms.map(arm=>cap(arm.toLowerCase(),{arm,contextGroup:'state',stateOnly:true}));
  if(job.kind==='buckle'&&job.cohort) return [
    cap('same-a',{contextGroup:'cohort',samePageRepeat:true,headerNoop:true}),cap('same-b',{contextGroup:'cohort'}),
    ...job.arms.map(arm=>cap('changed-b-'+arm.toLowerCase(),{contextGroup:'cohort',arm})),
  ];
  if(job.kind==='strap'&&job.cohort) return [cap('base',{contextGroup:'cohort',samePageRepeat:true}),
    ...job.arms.map(arm=>cap('candidate-'+arm.toLowerCase(),{contextGroup:'cohort',arm}))];
  if(job.kind==='buckle') return [
    cap('same-a',{contextGroup:'same',samePageRepeat:true,headerNoop:true}),cap('same-b',{contextGroup:'same'}),
    cap('changed-a',{contextGroup:'changed'}),cap('changed-b',{contextGroup:'changed',arm:job.arms[1]}),
  ];
  if(job.kind==='strap') return [cap('base',{contextGroup:'pair',samePageRepeat:true}),cap('candidate',{contextGroup:'pair',arm:job.arms[1]})];
  const common={contextGroup:'scene'};
  if(job.kind==='hidden') return [cap('base',common),cap('repeat',common),cap('reference',{...common,reference:true}),
    cap('offset',{...common,f:.01}),cap('hidden',{...common,skyOnly:true})];
  return [cap('base',common),cap('repeat',common),cap('reference',{...common,reference:true}),
    cap('offset',{...common,f:.01}),cap('hidden',{...common,skyOnly:true}),
    ...(job.control?[cap('mutant',{...common,arm:job.arms[0],control:job.control})]
      :job.arms.filter(a=>a!=='B0').map(arm=>cap(arm.toLowerCase(),{...common,arm}))),
    cap('physical',{...common,alt:20,owner:scene.owner,reference:false}),
    ...(['transition','mutation-transition'].includes(job.kind)?job.arms.map(arm=>cap('calendar-bound-'+arm.toLowerCase(),{...common,arm,alt:-2})):[])];
}
module.exports={createPlan,recipes,ARMS,ENGINES,PHASES,ALTITUDES,STYLES};
