// Cell inventory and adjudication shared by the CLI, worker and offline tests.
export const ENGINES=['chromium','firefox','webkit'];
export const SCENES=['owner-clear','day','twilight-minus3','twilight-minus8','fajr','night','broken-cloud','overcast'];
const DPR=[1,1.25,1.5,2], LAYOUT=['main','S1'];
export function launchSpec(engine,headed=null) {
  if (!ENGINES.includes(engine) || (headed && (engine!=='firefox' || !['software','hardware'].includes(headed)))) throw Error('unsupported engine configuration');
  if (!headed) return {headless:true};
  return {headless:false,firefoxUserPrefs:{'gfx.webrender.all':true,'gfx.webrender.software':headed==='software'}};
}
export function inventory(headed=null) {
  const cells=[];
  const add=(engine,dpr,layout,fixture,rows,kind,head=null)=>{
    const id=[engine,head || 'headless',dpr,layout,fixture].join('--');
    cells.push({id,engine,dpr,layout,fixture,kind,rows,headed:head});
  };
  if (headed) {
    launchSpec('firefox',headed);
    for (const fixture of ['ramp','owner-clear']) add('firefox',1,'main',fixture,['D-05','D-09'],'glass',headed);
    return cells;
  }
  for (const engine of ENGINES) add(engine,1,'main','diagnose',['D-05','D-08','D-09'],'diagnose');
  for (const engine of ENGINES) for (const dpr of DPR) for (const layout of LAYOUT)
    for (const fixture of ['ramp','flat','period4']) {
      const alias=fixture==='period4';
      add(engine,dpr,layout,fixture,alias?['D-08']:['D-05','D-06','D-07','D-09'],alias?'alias':'control');
    }
  for (const engine of ENGINES) {
    add(engine,1,'S1','timing',['D-13'],'timing');
    for(const layout of LAYOUT){
      add(engine,1,layout,'sequence',['D-05','D-10'],'sequence');
      add(engine,1,layout,'cloud-sequence',['D-06','D-10'],'cloud-sequence');
    }
  }
  for (const fixture of SCENES) for (const engine of ENGINES)
    for (const dpr of DPR) for (const layout of LAYOUT)
      add(engine,dpr,layout,fixture,['D-06','D-07','D-08','D-09'],'scene');
  return cells;
}
export function requested(cells,options) {
  if (options.cell && options.diagnose) throw Error('choose either --cell or --diagnose');
  if (options.cell && !cells.some(c=>c.id===options.cell)) throw Error('unknown cell '+options.cell);
  if (options.diagnose && options.headed) throw Error('use headless --diagnose before headed acquisition');
  return cells.filter(c=>options.cell ? c.id===options.cell : !options.diagnose || c.kind==='diagnose');
}
export function allowedRequest(url,origin) {
  try {
    const u=new URL(url);
    return u.protocol==='http:' && u.hostname==='127.0.0.1' && u.origin===origin && !u.username && !u.password;
  } catch { return false; }
}
export async function attachIsolation(context,origin) {
  const log={origin,blockedHttp:[],blockedSockets:[],continuedOrigins:{},externalAllowed:0,externalResponses:0,allowedLocal:0};
  await context.route('**/*',async route=>{
    const url=route.request().url();
    if (!allowedRequest(url,origin)) {log.blockedHttp.push(url); await route.abort('blockedbyclient');return;}
    const admitted=new URL(url).origin;
    log.continuedOrigins[admitted]=(log.continuedOrigins[admitted]||0)+1;
    if(admitted!==origin)log.externalAllowed++;else log.allowedLocal++;
    await route.continue();
  });
  await context.routeWebSocket('**/*',socket=>{
    log.blockedSockets.push(socket.url()); socket.close({code:1000,reason:'isolated evaluation'});
  });
  context.on('response',r=>{if (!allowedRequest(r.url(),origin)) log.externalResponses++;});
  return log;
}
export function verifyIsolation(log,diagnose=false) {
  if (!allowedRequest(log.origin,log.origin) || Object.keys(log.continuedOrigins).length!==1 || log.continuedOrigins[log.origin]!==log.allowedLocal || !Number.isSafeInteger(log.allowedLocal) || log.allowedLocal<1 || log.externalAllowed!==0 || log.externalResponses!==0) throw Error('isolation failed');
  if (diagnose && (!log.blockedHttp.includes('http://r003d-denied.invalid/probe') ||
      !log.blockedSockets.includes('ws://r003d-denied.invalid/probe'))) throw Error('missing isolation discriminator');
}
export function summarize(scope,results) {
  const ledger=scope.map(c=>({id:c.id,rows:c.rows,status:results.get(c.id)?.status || 'NOT RUN',
    reason:results.get(c.id)?.reason || null,latestStatus:results.get(c.id)?.latestStatus||results.get(c.id)?.status||'NOT RUN',
    latestReason:results.get(c.id)?.latestReason||results.get(c.id)?.reason||null,observedFailures:results.get(c.id)?.observedFailures||[],history:results.get(c.id)?.history||[]}));
  const failures=ledger.filter(r=>r.status==='FAIL').length;
  const missing=ledger.filter(r=>r.latestStatus==='NOT RUN').length;
  return {requested:scope.length,measured:ledger.filter(r=>r.status==='MEASURED').length,failures,missing,
    acquisition:failures?'FAIL':missing?'INCOMPLETE':'MEASURED',grain:'HELD',ledger};
}
export async function executeOrder(scope,run,{diagnose=false,stopped=()=>false}={}) {
  const results=new Map();
  let failed=false;
  for (const cell of scope) {
    let result;
    if (stopped() || (failed && !diagnose && cell.kind!=='diagnose')) {
      result={status:'NOT RUN',reason:stopped()?'interrupted':'earlier control or acquisition failed'};
    } else {
      try {result=await run(cell);}
      catch(error){ result={status:'NOT RUN',reason:error.message}; }
      if (!['MEASURED','FAIL','NOT RUN'].includes(result?.status)) result={status:'NOT RUN',reason:'missing worker result'};
    }
    results.set(cell.id,result);
    if(result.status!=='MEASURED')failed=true;
  }
  return summarize(scope,results);
}

// Recompute the observed control outcomes from measured data on replay as well
// as acquisition. Candidate threshold outcomes remain in their own fields.
export function controlFailures(cell,{measurements:m,environment,isolation}){
  const failures=[],g=environment.geometry,c=g.canvas,main=cell.layout==='main';
  const expect=(ok,reason)=>{if(!ok)failures.push(reason);};
  expect(c.x===(main?1:0)&&c.y===(main?1:0)&&c.width===(main?323:325)&&c.height===(main?528:530)&&
    g.card.width===325&&g.card.height===530&&g.dpr===cell.dpr&&g.backing.join()==='325,530','geometry/DPR mismatch');
  try{verifyIsolation(isolation,cell.kind==='diagnose');}catch(e){failures.push(e.message);}
  if(cell.kind==='diagnose')expect(['worker','http','socket'].every(k=>m.probe?.[k]===true),'escape probe admitted');
  if(['diagnose','alias'].includes(cell.kind))expect(Number.isFinite(m.alias?.driftPx)&&Math.abs(m.alias.driftPx-(main?2:0))<=.3,'period-4 drift outside 0.3 px');
  if(['control','glass','diagnose','scene'].includes(cell.kind)){
    const id=cell.kind==='diagnose'?'ramp':cell.fixture;
    const paired=cell.kind==='scene'||(cell.kind==='glass'&&id==='owner-clear');
    for(const key of paired?[id,id+'-refined']:[id]){
      const f=m.frames[key];
      expect(f.repeat.maximum===0,key+' E0 rerun differs');
      const names=['control','diagnose'].includes(cell.kind)?['E0','E1','E2','N1','N2','N3']:['E0','E1','E2'];
      for(const name of names){
        const v=f.variants[name];
        expect(Number.isFinite(v.glass.meanAbs)&&Number.isFinite(v.backing.structure.peakRatio)&&v.backing.grain.status==='HELD',key+' '+name+' incomplete metrics');
      }
    }
    if(cell.kind==='diagnose'||(cell.kind==='control'&&['ramp','flat'].includes(id))){
      const v=m.frames[id].variants;
      expect(v.N2.backing.maxAbsDelta>1,'N2 amplitude discriminator missed');
      expect(v.N3.backing.structure.peakRatio>3,'N3 structure discriminator missed');
      if(id==='ramp')expect(v.E0.backing.contour.lowPassErrorRms>0&&['E1','E2'].every(k=>v[k].backing.contour.lowPassErrorRms<v.E0.backing.contour.lowPassErrorRms),'ramp contour discriminator missed');
    }
  }
  if(cell.kind==='timing'){
    const t=m.timing;
    for(const name of ['E0','E1','E2','N1','N2','N3']){
      expect(t[name].repeats===100 && Number.isFinite(t[name].medianMs)&&t[name].medianMs>=0&&Number.isFinite(t[name].p95Ms)&&t[name].p95Ms>=t[name].medianMs,'incomplete timing '+name);
    }
    expect(['E0','E1','E2'].every(v=>t[v].repeatBytesIdentical===true)&&t.N1.repeatBytesIdentical===false,'repeat skip discriminator missed');
  }
  if(cell.kind==='sequence'){
    for(const v of ['E0','E1','E2','N1','N2','N3']){
      const frames=m.sequence[v];
      expect(frames.length===120&&frames.every((f,i)=>f.index===i&&Number.isFinite(f.scheduled)&&Number.isFinite(f.next)&&f.next>f.scheduled&&
        (!i||(frames[i-1].next<=f.scheduled && Number.isFinite(f.transition?.drivenFraction)))),'incomplete temporal observations '+v);
    }
    expect(m.sequence.N1.slice(1).some(f=>f.transition.drivenFraction>.005),'N1 shimmer discriminator missed');
  }
  return failures;
}

export function expectedFrames(cell){
  if(cell.kind==='cloud-sequence')return ['ramp',...Array.from({length:60},(_,i)=>'cloud-'+String(i).padStart(3,'0'))];
  if(cell.kind==='sequence')return ['ramp',...Array.from({length:120},(_,i)=>'twilight-'+String(i).padStart(3,'0'))];
  if(cell.kind==='scene'||(cell.kind==='glass'&&cell.fixture==='owner-clear'))return [cell.fixture,cell.fixture+'-refined'];
  return [['scene','control','glass'].includes(cell.kind)?cell.fixture:'ramp'];
}
