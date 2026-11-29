'use strict';
// R0035 steady refined-sky observation admission. No I/O, launch, timers or renderer writes.
// The caller owns byte hashing, source population, guarded acquisition and PNG decoding.
const finite = x => typeof x === 'number' && Number.isFinite(x);
const integer = x => Number.isSafeInteger(x) && x >= 0;
const hash = x => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
const text = x => typeof x === 'string' && x.length > 0;
const same = (a,b,keys) => !!a && !!b && keys.every(k => a[k] === b[k]);
const CONFIG = ['lat','lon','tz','method','units'];
const WEATHER = ['code','cloud','temp','rh','vis','wind'];

// Only detached, finite JSON data is admitted. No accessors or toJSON are invoked.
// This is not a security boundary against malicious in-process Proxy traps.
function plainData(value) {
  const active = new Set(); let count = 0;
  function visit(v,depth) {
    if (++count > 60000 || depth > 14) return false;
    if (v === null || typeof v === 'boolean') return true;
    if (typeof v === 'number') return finite(v);
    if (typeof v === 'string') return v.length <= 8192;
    if (typeof v !== 'object' || active.has(v)) return false;
    const array = Array.isArray(v), proto = Object.getPrototypeOf(v);
    if (array ? proto !== Array.prototype || v.length > 240 : proto !== Object.prototype && proto !== null) return false;
    const entries = Object.getOwnPropertyDescriptors(v), keys = Reflect.ownKeys(entries);
    if (keys.length > 241 || keys.some(k => typeof k !== 'string')) return false;
    if (array) {
      if (keys.length !== v.length + 1 || !Object.hasOwn(entries,'length')) return false;
      for (let i=0;i<v.length;i++) if (!Object.hasOwn(entries,String(i))) return false;
    }
    active.add(v);
    for (const k of keys) {
      const d = entries[k];
      if (!('value' in d) || !visit(d.value,depth+1)) return false;
    }
    active.delete(v); return true;
  }
  return visit(value,0);
}

/** Admit caller-bound observations, never native qualification or exact screenshot publication. */
function admitObservation(plan, record) {
  const errors = [], joins = [];
  const check = (condition,code) => { if (!condition && errors.length < 128) errors.push(code); return !!condition; };
  const result = () => ({schema:'salah-r0035-observation-admission/1',admitted:errors.length===0,
    errors,joins,nativeQualified:false,exactScreenshotPublication:'NOT_ESTABLISHED'});
  try {
    if (!check(plainData(plan) && plainData(record),'data: finite bounded plain JSON required')) return result();
    if (!check(plan?.schema==='salah-r0035-observation-plan/1' && record?.schema==='salah-r0035-observation/1','schema')) return result();
    const s=plan.scenario, range=(r,lo,hi)=>Array.isArray(r)&&r.length===2&&r.every(finite)&&r[0]>=lo&&r[1]<=hi&&r[0]<=r[1];
    if (!check(s && text(s.id) && text(s.hash) && s.hash.startsWith('#') && text(s.sceneIdentity) && integer(s.generation)
      && s.config && finite(s.config.lat) && Math.abs(s.config.lat)<=90 && finite(s.config.lon) && Math.abs(s.config.lon)<=180
      && text(s.config.tz) && typeof s.config.method==='string' && /^[0-9]{1,2}$/.test(s.config.method)
      && ['c','f'].includes(s.config.units)
      && range(s.utcRange,-8640000000000000,8640000000000000) && range(s.sunElRange,-90,90)
      && s.wx && WEATHER.every(k=>s.wx[k]===null||finite(s.wx[k]))
      && s.motion && typeof s.motion.reducedMotion==='boolean' && typeof s.motion.motionFull==='boolean'
      && s.motion.timeScale===1 && ['active','reduced-motion','no-detectable-star'].includes(s.gate),'plan.scenario')) return result();
    const reduced=s.motion.reducedMotion && !s.motion.motionFull;
    check((new URLSearchParams(s.hash.slice(1)).get('motion')==='full')===s.motion.motionFull,'plan.motion fragment');
    check(reduced ? s.gate==='reduced-motion' : s.gate!=='reduced-motion','plan.motion gate');
    check(record.scenarioId===s.id,'scenario-id');
    if (!check(integer(plan.captureCount)&&plan.captureCount>=1&&plan.captureCount<=120
      && finite(plan.maxCaptureMs)&&plan.maxCaptureMs>0&&plan.maxCaptureMs<=30000,'plan.capture bounds')) return result();
    if (!check(Array.isArray(plan.resources)&&plan.resources.length>=2&&plan.resources.length<=128
      && Array.isArray(record.resources)&&record.resources.length===plan.resources.length,'resource-count')) return result();
    const paths=new Set(), observed=new Map();
    for(const r of record.resources){
      if(!check(r&&text(r.path)&&!observed.has(r.path),'resource duplicate/path')) continue;
      observed.set(r.path,r);
    }
    for(const p of plan.resources){
      if(!check(p&&typeof p.path==='string'&&/^\/[A-Za-z0-9._/-]+$/.test(p.path)
        && !p.path.split('/').includes('..') && !p.path.includes('//') && !paths.has(p.path)
        && hash(p.sha256)&&text(p.mime),'plan.resource')) continue;
      paths.add(p.path); const r=observed.get(p.path);
      if(!check(!!r,'resource missing')) continue;
      check(hash(r.sourceSha256)&&r.sourceSha256===p.sha256,'source identity '+p.path);
      check(hash(r.responseSha256)&&r.responseSha256===p.sha256,'response identity '+p.path);
      check(r.status===200,'response status '+p.path);
      check(typeof r.contentType==='string'&&r.contentType.split(';')[0].trim().toLowerCase()===p.mime,'mime '+p.path);
    }
    check(plan.resources.some(p=>p.path==='/index.html'&&p.mime==='text/html')
      &&plan.resources.some(p=>p.path==='/real-sky/native-sky.css'&&p.mime==='text/css'),'resource required entry/CSS');
    if(!check(Array.isArray(record.captures)&&record.captures.length===plan.captureCount,'capture-count')) return result();

    const near=(a,b)=>finite(a)&&Math.abs(a-b)<=0.1;
    const visible=b=>b&&['x','y','width','height','opacity','effectiveOpacity'].every(k=>finite(b[k]))&&b.width>0&&b.height>0
      &&text(b.display)&&b.display!=='none'&&b.visibility==='visible'&&b.opacity>0&&b.opacity<=1
      &&b.effectiveOpacity>0&&b.effectiveOpacity<=1;
    const within=(b,c)=>visible(b)&&b.x>=c.x-0.1&&b.y>=c.y-0.1&&b.x+b.width<=c.x+c.width+0.1&&b.y+b.height<=c.y+c.height+0.1;
    let previous=null, lastHost=-Infinity, identity=null;
    function snapshot(o,label) {
      if(!check(o?.schema==='salah-r0035-page-observation/1'&&Array.isArray(o.faults)&&o.faults.length===0,label+'.observation'))return;
      check(finite(o.atMs)&&o.atMs>=0&&finite(o.wallUtcMs)&&o.wallUtcMs>=s.utcRange[0]&&o.wallUtcMs<=s.utcRange[1],label+'.scenario time');
      check(o.hash===s.hash&&same(o.config,s.config,CONFIG)&&same(o.wx,s.wx,WEATHER)
        &&finite(o.sunEl)&&o.sunEl>=s.sunElRange[0]&&o.sunEl<=s.sunElRange[1],label+'.scenario');
      const m=o.motion;
      check(same(m,s.motion,['reducedMotion','motionFull','timeScale'])&&m.followWallClock===true
        &&m.hidden===false&&m.paused===false&&m.overlay===false,label+'.motion');
      const selected=o.selected,p=selected?.producer, st=o.status,d=st?.displayed;
      check(selected?.layer==='refined'&&selected.selector==='.real-sky-canvas',label+'.selected');
      check(p?.layer==='refined'&&typeof p.active==='boolean'&&integer(p.eligible)
        &&integer(p.applications)&&integer(p.restores)&&finite(p.cadenceMs)&&p.cadenceMs>=0,label+'.producer');
      check(s.gate==='active' ? p?.active===true&&p.reason===null&&p.eligible>0&&p.cadenceMs<=100
        : p?.active===false&&p.reason===s.gate&&(s.gate!=='no-detectable-star'||p.eligible===0),label+'.producer gate');
      check(st?.physical===true&&st.status==='ready'&&Array.isArray(st.errors)&&st.errors.length===0
        &&st.scintillationError===null&&integer(st.presentationDraws)&&st.presentationDraws>0,label+'.status');
      if(check(d&&text(d.identity)&&finite(d.utcMs)&&Math.abs(o.wallUtcMs-d.utcMs)<=30000&&d.retained===false,label+'.displayed')){
        let id;try{id=JSON.parse(d.identity);}catch{}
        const camera=id?.[5],weather=id?.[6];
        const numericIdentity=Array.isArray(id)&&id.length===15&&plainData(id)
          &&finite(id[4])&&id[4]>=-500&&id[4]<=10000&&finite(id[7])&&typeof id[9]==='boolean'
          &&camera&&finite(camera.azDeg)&&Math.abs(camera.azDeg)<=360
          &&finite(camera.altDeg)&&Math.abs(camera.altDeg)<=90&&finite(camera.fovYDeg)&&camera.fovYDeg>=10&&camera.fovYDeg<=150
          &&finite(camera.rollDeg)&&Math.abs(camera.rollDeg)<=180
          &&(weather===null||Array.isArray(weather)&&weather.length===3&&text(weather[0])
            &&finite(weather[1])&&weather[1]>=0&&weather[1]<=1&&finite(weather[2])&&weather[2]>=-90&&weather[2]<=70)
          &&(id[13]===null||text(id[13]))&&(id[14]===null||typeof id[14]==='object'&&!Array.isArray(id[14]));
        check(numericIdentity&&id[0]===s.sceneIdentity&&id[1]===s.generation
          &&id[2]===s.config.lat&&id[3]===s.config.lon&&id[8]===reduced&&id[10]===s.config.units
          &&id[11]===s.config.tz&&id[12]===1,label+'.identity fields');
        if(identity===null)identity=d.identity;
        check(d.identity===identity,label+'.identity steady target');
      }
      const g=o.geometry,c=g?.card,cv=g?.canvas;
      check(g?.devicePixelRatio===1&&visible(c)&&near(c.width,325)&&near(c.height,530)
        &&c.clientWidth===323&&c.clientHeight===528&&c.position==='relative'&&c.boxSizing==='border-box',label+'.geometry card');
      check(visible(cv)&&c&&cv.backingWidth===325&&cv.backingHeight===530&&near(cv.width,323)&&near(cv.height,528)
        &&near(cv.x,c.x+1)&&near(cv.y,c.y+1)&&cv.position==='absolute'
        &&cv.pointerEvents==='none'&&cv.zIndex==='0',label+'.geometry canvas');
      if(c){
        check(within(g.buckle,c)&&near(g.buckle.width,25)&&near(g.buckle.height,25)
          &&near(g.buckle.x+g.buckle.width/2,c.x+c.width/2),label+'.geometry buckle');
        check(within(g.footer,c)&&text(g.footer.text),label+'.geometry footer');
        check(Array.isArray(g.rows)&&g.rows.length===6&&g.rows.every(b=>within(b,c)&&text(b.text)),label+'.geometry prayer rows');
      }
      check(g?.fonts?.status==='loaded'&&typeof g.fonts.webfonts==='boolean'&&text(g.fonts.cardFontFamily),label+'.fonts');
    }
    function join(a,b,label) {
      const ad=a?.status?.displayed,bd=b?.status?.displayed,an=a?.status?.presentationDraws,bn=b?.status?.presentationDraws;
      const ok=ad&&bd&&ad.identity===bd.identity&&integer(an)&&integer(bn)&&bn>=an&&bd.utcMs>=ad.utcMs
        &&(bn!==an||bd.utcMs===ad.utcMs);
      check(ok,label+'.display-join');
      check(finite(a?.atMs)&&finite(b?.atMs)&&b.atMs>=a.atMs&&b.wallUtcMs>=a.wallUtcMs
        &&Math.abs((b.wallUtcMs-a.wallUtcMs)-(b.atMs-a.atMs))<=1000,label+'.page-clock');
      return ok?(bn===an?'stable-display-bracket':'advancing-steady-scene-bracket'):'unjoined';
    }
    for(let i=0;i<record.captures.length;i++){
      const c=record.captures[i],label='capture['+i+']';
      if(!check(c&&c.index===i,label+'.index'))continue;
      check(['beforeHostMs','startMs','endMs','afterHostMs'].every(k=>finite(c[k])&&c[k]>=0)
        &&c.beforeHostMs>=lastHost&&c.startMs>=c.beforeHostMs&&c.endMs>c.startMs
        &&c.afterHostMs>=c.endMs&&c.endMs-c.startMs<=plan.maxCaptureMs,label+'.capture-time');
      lastHost=c.afterHostMs;
      check(c.png&&hash(c.png.sha256)&&c.png.width===325&&c.png.height===530,label+'.png');
      snapshot(c.before,label+'.before');snapshot(c.after,label+'.after');
      if(previous)join(previous,c.before,label+'.previous');
      joins.push(join(c.before,c.after,label));previous=c.after;
    }
  } catch { check(false,'shape: malformed observation'); }
  return result();
}

/** Serialize this function directly to page.evaluate. One synchronous passive read.
 * Uses existing diagnostics; never calls realSkyFrame(), host.capture(), or an adopting Moon getter.
 * qaState() includes existing readbacks/layout; this is not an overhead-free timing instrument.
 */
function evaluatePageObservation() {
  const faults=[];
  const read=(name,f)=>{try{return f();}catch{faults.push(name);return null;}};
  const pick=(v,keys)=>v?Object.fromEntries(keys.map(k=>[k,v[k]??null])):null;
  const card=read('card',()=>document.querySelector('.c'));
  const qa=read('qaState',()=>window.qaState());
  const state=read('realSkyState',()=>window.realSkyState());
  const refined=card?.classList.contains('real-sky-composed')===true;
  const layer=refined?'refined':'preview',selector=refined?'.real-sky-canvas':'.real-sky-preview';
  const canvas=read('canvas',()=>document.querySelector(selector));
  read('DOM population',()=>{
    if(document.querySelectorAll('.c').length!==1)faults.push('card count');
    if(document.querySelectorAll(selector).length!==1)faults.push('selected canvas count');
  });
  const producer=read('producer',()=> (refined?window.SalahRealSky:window.SalahSkyPreview)?.scintillation??null);
  const box=(e,name)=>read(name,()=>{
    if(!e)return null;const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    let effectiveOpacity=1,node=e,depth=0;
    for(;node&&depth<32;node=node.parentElement,depth++){
      const style=getComputedStyle(node);effectiveOpacity*=Number(style.opacity);
      if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse')effectiveOpacity=0;
    }
    if(node)faults.push(name+'.ancestor-overflow');
    return {x:r.x,y:r.y,width:r.width,height:r.height,display:s.display,visibility:s.visibility,opacity:Number(s.opacity),
      effectiveOpacity,
      position:s.position??null,pointerEvents:s.pointerEvents??null,zIndex:s.zIndex??null,boxSizing:s.boxSizing??null};
  });
  const named=(selector,name)=>box(document.querySelector(selector),name);
  const withText=(e,name)=>{
    const b=box(e,name);if(!b)return null;
    const t=e.textContent??'';if(t.length>512)faults.push(name+'.text-overflow');
    return {...b,text:t.slice(0,512)};
  };
  const cardBox=box(card,'card geometry'),canvasBox=box(canvas,'canvas geometry');
  const rows=read('rows',()=>{
    const nodes=document.querySelectorAll('.c .p');if(nodes.length>6)faults.push('rows.overflow');
    return Array.from(nodes).slice(0,6).map((e,i)=>withText(e,'row '+i));
  });
  const geometry={devicePixelRatio:typeof devicePixelRatio==='number'?devicePixelRatio:null,
    card:cardBox?{...cardBox,clientWidth:card.clientWidth,clientHeight:card.clientHeight}:null,
    canvas:canvasBox?{...canvasBox,backingWidth:canvas.width,backingHeight:canvas.height}:null,
    buckle:read('buckle',()=>named('.buckle','buckle geometry')),
    footer:read('footer',()=>withText(document.querySelector('.d'),'footer geometry')),rows,
    fonts:read('fonts',()=>({status:document.fonts?.status??null,
      webfonts:document.documentElement.classList.contains('webfonts'),cardFontFamily:card?getComputedStyle(card).fontFamily:null}))};
  return {schema:'salah-r0035-page-observation/1',faults,atMs:performance.now(),wallUtcMs:Date.now(),hash:location.hash,
    config:pick(qa?.config,['lat','lon','tz','method','units']),sunEl:qa?.sunEl??null,
    wx:pick(qa?.wx,['code','cloud','temp','rh','vis','wind']),
    motion:{reducedMotion:read('media',()=>matchMedia('(prefers-reduced-motion: reduce)').matches),
      motionFull:new URLSearchParams(location.hash.slice(1)).get('motion')==='full',
      timeScale:typeof TIMESCALE==='number'?TIMESCALE:null,
      followWallClock:typeof FOLLOW_WALL_CLOCK==='boolean'?FOLLOW_WALL_CLOCK:null,
      hidden:document.hidden,paused:document.hidden||!!card?.classList.contains('paused'),overlay:!!card?.classList.contains('settings-open')},
    selected:{layer,selector,producer:pick(producer,['layer','active','reason','eligible','cadenceMs','applications','restores'])},
    status:state?{...pick(state,['physical','status','errors','scintillationError','presentationDraws']),
      displayed:pick(state.displayed,['identity','utcMs','retained'])}:null,geometry};
}

module.exports={admitObservation,evaluatePageObservation};
