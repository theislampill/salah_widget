'use strict';
// Exact, versioned cells. Gated research is acquired only with a bound design.
const engines = Object.freeze(['chromium', 'firefox', 'webkit']);
const OBSERVATION_METHOD = 'bounded-dom-cssom-v1';
const conditions = Object.freeze({dry:{code:3,amount:0,rate:0},drizzle:{code:51,amount:0.3,rate:1.2},
  light:{code:61,amount:0.5,rate:2},moderate:{code:63,amount:1.25,rate:5},heavy:{code:65,amount:3,rate:12},showers:{code:81,amount:0.75,rate:3}});
// Astronomical input is an advancing 1x fixture Date. Measurement uses original
// performance.now/rAF, never Playwright clock mocking. No simMoon override.
const blocks = Object.freeze({day:{utc:'2026-11-15T09:00:00Z',light:'day'},
  twilight:{utc:'2026-11-15T14:57:00Z',light:'twilight'},moonlit:{utc:'2026-11-24T19:00:00Z',light:'moonlit'},
  moonless:{utc:'2026-11-09T19:00:00Z',light:'moonless'}});
function selectCells(cells,id){
  if(!id)return cells;
  const found=cells.filter(c=>c.id===id);
  if(found.length!==1)throw Error('unknown cell '+id+' for selected stage/engines');
  return found;
}
function planCells(options) {
  if(options.campaign==='observation'){
    if(options.diagnose)throw Error('observation cannot use the instrument diagnosis route');
    const planned=planCells({...options,campaign:'phase1',cell:null});
    const cells=planned.filter(c=>!c.fixture.ordinalOnly&&c.acceptanceRows.some(row=>row==='R40-D5'||row==='R40-D8'))
      .map(c=>({...c,observationMethod:OBSERVATION_METHOD}));
    return selectCells(cells,options.cell);
  }
  const cells=[]; const add=(engine,key,type,rows,fixture={},seconds=15)=>cells.push({id:engine+'-'+key,engine,dpr:1,
    type,acceptanceRows:rows,fixture:{block:'day',condition:'moderate',wind:5,direction:270,az:180,...fixture},
    durationSeconds:seconds,budgetSeconds:['research','expiry','horizon'].includes(type)?390:90});
  const stage=options.diagnose&&options.campaign!=='performance'?'instrument':options.campaign;
  for(const engine of options.engines) {
    if(stage==='performance'){
      for(const presentation of ['retained','physical','layered'])for(const cpuRate of [1,4])cells.push({
        id:`${engine}-performance-${presentation}-${cpuRate}x`,engine,dpr:1,type:'performance',acceptanceRows:['R40-P2'],
        fixture:{presentation,cpuRate},durationSeconds:60,budgetSeconds:390});
      continue;
    }
    if(stage==='instrument') {
      add(engine,'isolation','isolation',['R40-X1'],{},3);
      add(engine,'marker','marker',['R40-T2','R40-L1'],{},3);
      add(engine,'lossless','lossless',['R40-X1','R40-L1'],{},3);
      continue;
    }
    if(stage==='phase1') {
      // Cheapest decisive checks precede long acquisition; a FAIL stops the ordinary run.
      add(engine,'unsupported-null','amount',['R40-D11','R40-T1'],{amount:null},3);
      add(engine,'unsupported-zero','amount',['R40-D11','R40-T1'],{amount:0},3);
      add(engine,'night-no-light','night',['R40-D10','R40-T1'],{block:'moonless'},3);
      for(const name of ['moderate','heavy'])add(engine,'t2-'+name,'expiry',['R40-T2','R40-T1'],{condition:name},70);
      add(engine,'t2-provider-failure','expiry',['R40-T2','R40-T1'],{providerFailure:true},70);
      add(engine,'t2-after-expiry-mutant','expiry',['R40-T2'],{afterExpiryMutant:true},70);
      for(const az of [180,90])for(const direction of [270,90,0,180])add(engine,`sign-${az}-${direction}`,'lean',['R40-D4','R40-G1'],{az,direction},3);
      add(engine,'sign-calm','lean',['R40-D4'],{wind:0},3);
      add(engine,'sign-flip-mutant','lean',['R40-D4'],{leanSignFlip:true},3);
      for(const condition of ['drizzle','moderate','heavy'])for(const wind of [2,5,10])add(engine,`angle-${condition}-${wind}`,'lean',['R40-D5'],{condition,wind,code:63},3);
      add(engine,'ordinal-only-mutant','lean',['R40-D5'],{condition:'heavy',wind:10,code:63,ordinalOnly:true},3);
      add(engine,'axis-20','orientation',['R40-D7'],{wind:20},3);
      add(engine,'rotation-off-mutant','orientation',['R40-D7'],{wind:20,rotationOff:true},3);
      for(const condition of ['drizzle','showers'])add(engine,'styles-'+condition,'styles',['R40-D8'],{condition,code:condition==='showers'?95:51},3);
      for(const condition of Object.keys(conditions))for(const full of [false,true])add(engine,`reduce-${condition}-${full?'full':'default'}`,'motion',['R40-D9'],{condition,reduced:true,full},15);
      for(const block of ['twilight','moonlit','moonless'])add(engine,'light-'+block,'night',['R40-D10'],{block},3);
      add(engine,'lightning-label-only','night',['R40-D10'],{block:'moonless',code:95},3);
      add(engine,'skyglow-label-only','night',['R40-D10'],{block:'moonless',lp:1},3);
      for(const horizon of ['sunrise','sunset'])for(const fallbackAltitude of [false,true]){
        const crossingUtc=fallbackAltitude?(horizon==='sunrise'?'2026-11-15T03:18:00Z':'2026-11-15T14:30:00Z'):
          (horizon==='sunrise'?'2026-11-15T03:41:05.280Z':'2026-11-15T14:30:58.578Z');
        add(engine,`horizon-${horizon}-${fallbackAltitude?'fallback':'physical'}`,'horizon',['R40-D10','R40-D1-machine','R40-AG-continuity'],
          {horizon,fallbackAltitude,crossingUtc,utc:new Date(Date.parse(crossingUtc)-60000).toISOString()},15);
      }
      for(const lane of ['live','sim'])for(const amount of [2,0,null])add(engine,`amount-${lane}-${amount===null?'null':amount}`,'amount',['R40-D11','R40-T1'],{lane,amount},3);
      add(engine,'amount-nonprecip-null','amount',['R40-D11'],{code:3,amount:null},3);
      for(const block of Object.keys(blocks))add(engine,'dry-'+block,'dry',['R40-G1','R40-G2'],{block,condition:'dry'},3);
      for(const gust of [5,20,null])add(engine,'gust-'+String(gust),'gust',['R40-D6'],{gust},30);
      continue;
    }
    for(const presentation of ['retained','physical','layered'])for(const block of Object.keys(blocks))for(const wind of [0,5])for(const condition of Object.keys(conditions)){
      const d1=block==='day'&&wind===5&&['drizzle','light','moderate','heavy'].includes(condition);
      add(engine,`research-${block}-${wind}-${condition}--${presentation}`,'research',
        ['R40-C1','R40-X1','R40-N1','R40-D2','R40-P1','R40-P2','R40-L1',...(d1?['R40-D1']:[])],{block,wind,condition,presentation,d1},d1?60:15);
    }
    // A1 full factorial, held scene: 2 dispersion x 3 G x 2 floor x 2 rescale, at both rates.
    for(const condition of ['moderate','heavy'])for(const dispersion of [false,true])for(const gain of [25,100,400])for(const widthFloor of [0,0.6])for(const strokeRescale of [1,7.55])
      add(engine,`a1-${condition}-${+dispersion}-${gain}-${widthFloor}-${strokeRescale}--layered`,'research',['R40-A1'],{condition,ablation:'A1',dispersion,gain,widthFloor,strokeRescale,presentation:'layered'},15);
    for(const presentation of ['physical','layered'])for(const projection of ['parallel','fanning'])for(const exposure of [1/60,1/15])
      add(engine,`a2-${projection}-${exposure===1/60?'60':'15'}--${presentation}`,'research',['R40-A2'],{ablation:'A2',projection,exposure,presentation},15);
  }
  return selectCells(cells,options.cell);
}
module.exports={engines,conditions,blocks,planCells,OBSERVATION_METHOD};
