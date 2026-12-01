/** R003C optical evidence protocol. Pure/offline rules; no browser or owner authority. */
import {createHash, createHmac} from 'node:crypto';
import {inflateSync, deflateSync} from 'node:zlib';

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export function stableJson(value) {
  if(typeof value==='number'&&!Number.isFinite(value))throw Error('Nonfinite evidence value');
  if(value===null || typeof value!=='object') return JSON.stringify(value);
  if(Array.isArray(value)) return '['+value.map(v=>v===undefined?'null':stableJson(v)).join(',')+']';
  return '{'+Object.keys(value).filter(k=>value[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+stableJson(value[k])).join(',')+'}';
}
const sites=[
  {id:'madinah',lat:24.47,lon:39.61,zone:'Asia/Riyadh',method:4,date:'2026-06-21',offset:180},
  {id:'florida',lat:28.5383,lon:-81.3792,zone:'America/New_York',method:2,date:'2026-09-23',offset:-240}
];
export function makeManifest(identity) {
  for(const key of ['subjectCommit','tree','productSha256','instrumentSha256','fontSha256']) {
    if(!new RegExp(key==='subjectCommit'||key==='tree'?'^[a-f0-9]{40}$':'^[a-f0-9]{64}$').test(identity?.[key]??'')) throw Error('Invalid manifest identity: '+key);
  }
  const scenes=[];
  for(const site of sites) for(const time of ['07:30','15:15','17:15'])
    for(const [weather,mode] of [['broken','forced'],['broken','natural'],['clear','natural'],['overcast','natural']]) scenes.push({site,date:site.date,time,weather,mode});
  for(const [weather,mode] of [['broken','forced'],['broken','natural'],['clear','natural'],['overcast','natural']]) scenes.push({site:sites[0],date:'2026-06-21',time:'18:45',weather,mode});
  for(const date of ['2026-06-21','2026-06-15']) for(const mode of ['forced','natural']) scenes.push({site:sites[0],date,time:'23:00',weather:'broken',mode});
  const cells=[];
  const add=(cell)=>{
    const utcMs=Date.parse(cell.date+'T'+cell.time+':00Z')-cell.site.offset*60000;
    const fixture={site:cell.site,date:cell.date,time:cell.time,utcMs,weather:cell.weather,mode:cell.mode,motion:cell.motion,action:cell.action??null};
    cells.push({...cell,utcMs,fixtureSha256:sha256(stableJson(fixture))});
  };
  for(const engine of ['chromium','firefox','webkit']) for(const dpr of [1,2]) for(const entry of ['index.html','offline.html']) {
    const suffix=entry.replace('.html','')+'-'+engine+'-dpr'+dpr;
    for(const scene of scenes) {
      const controls=scene.site.id==='madinah'&&scene.date==='2026-06-21'&&scene.time==='07:30'&&scene.weather==='broken';
      const rowIds=scene.mode==='forced'?['S3-04','S3-06']:['S3-05','S3-06',...(scene.weather==='broken'&&scene.time!=='23:00'?['S3-05b']:[])];
      add({...scene,id:`s3-${scene.site.id}-${scene.date}-${scene.time.replace(':','')}-${scene.weather}-${scene.mode}-${suffix}`,kind:'pair',engine,dpr,entry,motion:'static',controls,rowIds});
    }
    for(const action of ['scene','weather','no-timetable']) for(const motion of ['full','reduced','override','snap']) add({id:`s3-withdraw-${action}-${motion}-${suffix}`,kind:'withdrawal',site:sites[0],date:'2026-06-21',time:'07:30',weather:'broken',mode:'forced',engine,dpr,entry,motion,action,controls:true,rowIds:['S3-07']});
    for(const fixtureControl of ['wrong-date','missing-hijri','missing-next-day']) add({id:`s3-fixture-${fixtureControl}-${suffix}`,kind:'fixture-control',site:sites[0],date:'2026-06-21',time:fixtureControl==='missing-next-day'?'18:45':'07:30',weather:'clear',mode:'natural',engine,dpr,entry,motion:'static',fixtureControl,controls:true,rowIds:['S3-05','S3-06']});
    for(const motion of ['full','reduced','override']) for(const scene of [
      {date:'2026-06-21',time:'15:15',weather:'broken',action:'steady'},
      {date:'2026-06-21',time:'23:00',weather:'broken',action:'steady'},
      {date:'2026-06-21',time:'15:15',weather:'rain',action:'weather-transition'}
    ]) add({...scene,id:`s3-motion-${scene.time.replace(':','')}-${scene.weather}-${motion}-${suffix}`,kind:'motion',site:sites[0],mode:'natural',engine,dpr,entry,motion,seconds:30,controls:false,rowIds:['S3-06','S3-09','BODY-02']});
  }
  const manifest={schema:'r003c-optical-campaign/1',identity,fixtureVersion:'synthetic-prayer-v1',cells,
    semantics:{acquisition:'not acceptance',timeouts:'NOT RUN',frameTiming:'real clock; no Playwright clock',webkit:'Playwright WebKit, not Safari',panel:'five sequential judges; independent B regression judgment',owner:'NOT OBSERVED'}};
  return {...manifest,manifestSha256:sha256(stableJson(manifest))};
}
export function selectCells(manifest,{cell,engine='all',dpr='all',diagnose=false}={}) {
  if(!['all','chromium','firefox','webkit'].includes(engine)) throw Error('Unknown engine '+engine);
  if(!['all',1,2,'1','2'].includes(dpr)) throw Error('Unsupported DPR '+dpr);
  let cells=manifest.cells;
  if(cell) {const ids=Array.isArray(cell)?cell:[cell];for(const id of ids) if(!cells.some(c=>c.id===id)) throw Error('Unknown cell '+id);cells=cells.filter(c=>ids.includes(c.id));}
  if(diagnose) {
    if(cell||engine!=='all'||dpr!=='all') throw Error('--diagnose always covers all engines and cannot be combined with selectors');
    cells=cells.filter(c=>c.dpr===1&&c.entry==='index.html'&&(
      (c.kind==='pair'&&c.controls&&c.mode==='natural')||
      c.kind==='fixture-control'||
      (c.kind==='withdrawal'&&c.action==='no-timetable'&&c.motion==='full')));
  } else cells=cells.filter(c=>(engine==='all'||c.engine===engine)&&(dpr==='all'||c.dpr===Number(dpr)));
  if(!diagnose){const order={'fixture-control':0,pair:1,withdrawal:2,motion:3};cells.sort((a,b)=>order[a.kind]-order[b.kind]);}
  return cells;
}
export function prayerFixture(cell,requestedDate) {
  if(!/^\d{2}-\d{2}-\d{4}$/.test(requestedDate)) throw Error('Invalid requested prayer date');
  const [day,month,year]=requestedDate.split('-').map(Number), date=new Date(Date.UTC(year,month-1,day));
  if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day) throw Error('Invalid Gregorian date');
  const ordinal=Math.floor(date.getTime()/86400000), hijriOrdinal=ordinal-Math.floor(Date.UTC(2026,5,21)/86400000)+5;
  const hday=((hijriOrdinal%30)+30)%30+1, hmonth=(((Math.floor(hijriOrdinal/30)+11)%12)+12)%12+1;
  const hyear=1447+Math.floor((hijriOrdinal+330)/360), two=n=>String(n).padStart(2,'0');
  const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
  const hmonths=['Muharram','Safar','Rabi al-awwal','Rabi al-thani','Jumada al-awwal','Jumada al-thani','Rajab','Shaban','Ramadan','Shawwal','Dhu al-Qadah','Dhu al-Hijjah'];
  return {code:200,status:'OK',data:{timings:{Fajr:'05:00',Sunrise:'06:00',Dhuhr:'12:00',Asr:'15:30',Sunset:'18:00',Maghrib:'18:00',Isha:'19:30'},date:{gregorian:{date:requestedDate,day:two(day),month:{number:month,en:months[month-1]},year:String(year)},hijri:{date:`${two(hday)}-${two(hmonth)}-${hyear}`,day:two(hday),month:{number:hmonth,en:hmonths[hmonth-1]},year:String(hyear)}},meta:{timezone:cell.site.zone}}};
}
const crcTable=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function crc32(b){let c=0xffffffff;for(const x of b)c=crcTable[(c^x)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
function chunk(type,data){const t=Buffer.from(type),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);t.copy(out,4);data.copy(out,8);out.writeUInt32BE(crc32(Buffer.concat([t,data])),out.length-4);return out;}
export function encodePng({width,height,data}) {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||data.length!==width*height*4) throw Error('Invalid PNG image');
  const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
  const raw=Buffer.alloc(height*(width*4+1));for(let y=0;y<height;y++)Buffer.from(data).copy(raw,y*(width*4+1)+1,y*width*4,(y+1)*width*4);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
export function decodePng(input) {
  const b=Buffer.from(input);if(b.length<45||!b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))throw Error('Invalid PNG signature');
  let p=8,width,height,channels,ended=false,seenIDAT=false;const parts=[];
  while(p<b.length){if(p+12>b.length)throw Error('Truncated PNG chunk');const n=b.readUInt32BE(p),type=b.toString('ascii',p+4,p+8);if(n>128*1024*1024||p+n+12>b.length)throw Error('Invalid PNG chunk length');const data=b.subarray(p+8,p+8+n);
    if(crc32(b.subarray(p+4,p+8+n))!==b.readUInt32BE(p+8+n))throw Error('Invalid PNG CRC');
    if(type==='IHDR'){if(p!==8||n!==13||width)throw Error('Invalid PNG IHDR');width=data.readUInt32BE(0);height=data.readUInt32BE(4);channels=data[9]===6?4:data[9]===2?3:0;if(!width||!height||width*height>16000000||data[8]!==8||!channels||data[10]||data[11]||data[12])throw Error('Unsupported PNG format');}
    else if(type==='IDAT'){if(!width)throw Error('PNG IDAT before IHDR');seenIDAT=true;parts.push(data);}
    else if(type==='IEND'){if(n||!seenIDAT||p+n+12!==b.length)throw Error('Invalid PNG IEND');ended=true;break;}
    else if(type[0]===type[0].toUpperCase()&&type!=='PLTE')throw Error('Unsupported PNG critical chunk '+type);
    p+=n+12;
  }
  if(!ended)throw Error('Missing PNG end');
  const stride=width*channels, expected=height*(stride+1);let raw;try{raw=inflateSync(Buffer.concat(parts),{maxOutputLength:expected+1});}catch{throw Error('Invalid PNG compressed data');}if(raw.length!==expected)throw Error('Invalid PNG scanline length');
  const unpack=Buffer.alloc(width*height*channels),out=Buffer.alloc(width*height*4);
  for(let y=0;y<height;y++){const f=raw[y*(stride+1)];if(f>4)throw Error('Unsupported PNG filter');for(let x=0;x<stride;x++){const at=y*stride+x,a=x>=channels?unpack[at-channels]:0,c=y&&x>=channels?unpack[at-stride-channels]:0,up=y?unpack[at-stride]:0;let q=0;if(f===1)q=a;if(f===2)q=up;if(f===3)q=Math.floor((a+up)/2);if(f===4){const base=a+up-c,pa=Math.abs(base-a),pb=Math.abs(base-up),pc=Math.abs(base-c);q=pa<=pb&&pa<=pc?a:pb<=pc?up:c;}unpack[at]=(raw[y*(stride+1)+1+x]+q)&255;}}
  for(let i=0;i<width*height;i++){out[i*4]=unpack[i*channels];out[i*4+1]=unpack[i*channels+1];out[i*4+2]=unpack[i*channels+2];out[i*4+3]=channels===4?unpack[i*channels+3]:255;}
  return {width,height,data:out};
}
const linear=c=>{const n=c/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;};
const yCodeDelta=(a,b,i)=>Math.abs(2126*(a[i]-b[i])+7152*(a[i+1]-b[i+1])+722*(a[i+2]-b[i+2]))/10000;
const yLinear=(d,i)=>.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]);
function bounds(rect,dpr,width,height){const x=Math.floor(rect.x*dpr),y=Math.floor(rect.y*dpr),right=Math.ceil((rect.x+rect.width)*dpr),bottom=Math.ceil((rect.y+rect.height)*dpr);if(![x,y,right,bottom].every(Number.isFinite)||x<0||y<0||right>width||bottom>height||right<=x||bottom<=y)throw Error('Invalid image region');return {x,y,right,bottom};}
export function inspectPair(Bpng,BrepeatPng,Apng,{dpr=1,regions}={}) {
  const images=[Bpng,BrepeatPng,Apng].map(x=>x?.data&&x?.width?x:decodePng(x)),[b,r,a]=images;
  if(images.some(x=>x.width!==b.width||x.height!==b.height))throw Error('Mismatched image dimensions');
  if(images.some(x=>Array.from(x.data).some((v,i)=>i%4===3&&v!==255)))throw Error('Nonopaque comparison: host compositing not established');
  const measure=rect=>{const q=bounds(rect,dpr,b.width,b.height);let count=0,changed=0,above=0,sum=0,max=0,linearMax=0,linearSum=0,envMax=0,maxChannel=0,minChangedY=null,minAboveEnvelopeY=null;for(let y=q.y;y<q.bottom;y++)for(let x=q.x;x<q.right;x++){const i=(y*b.width+x)*4,delta=yCodeDelta(a.data,b.data,i),ld=Math.abs(yLinear(a.data,i)-yLinear(b.data,i))*255,env=yCodeDelta(r.data,b.data,i);let cd=0,ce=0;for(let c=0;c<3;c++){cd=Math.max(cd,Math.abs(a.data[i+c]-b.data[i+c]));ce=Math.max(ce,Math.abs(r.data[i+c]-b.data[i+c]));}count++;if(cd){changed++;minChangedY=minChangedY===null?y:Math.min(minChangedY,y);}if(cd>ce){above++;minAboveEnvelopeY=minAboveEnvelopeY===null?y:Math.min(minAboveEnvelopeY,y);}sum+=delta;max=Math.max(max,delta);linearMax=Math.max(linearMax,ld);linearSum+=ld;envMax=Math.max(envMax,env);maxChannel=Math.max(maxChannel,cd);}return {pixels:count,changedPixels:changed,aboveEnvelopePixels:above,firstChangedCssY:minChangedY===null?null:minChangedY/dpr,firstAboveEnvelopeCssY:minAboveEnvelopeY===null?null:minAboveEnvelopeY/dpr,maxCodeDelta:max,meanCodeDelta:sum/count,maxLinearLuminance255Delta:linearMax,meanLinearLuminance255Delta:linearSum/count,maxChannelDelta:maxChannel,envelopeMaxCodeDelta:envMax,everywhereAtMostOneCode:max<=1&&linearMax<=1,rect};};
  const rs=regions??{fan:{x:0,y:380,width:b.width/dpr,height:b.height/dpr-380}};
  return {definition:'code luminance Y-prime = .2126R+.7152G+.0722B; also linear WCAG Y times255; no envelope subtraction',whole:measure({x:0,y:0,width:b.width/dpr,height:b.height/dpr}),regions:Object.fromEntries(Object.entries(rs).map(([k,v])=>[k,measure(v)]))};
}
export function measureContrast(background,texts,dpr=1,foreground) {
  if(!foreground)throw Error('Browser-composited foreground is required');
  const bg=background?.data?background:decodePng(background),fg=foreground?.data?foreground:decodePng(foreground);
  if(bg.width!==fg.width||bg.height!==fg.height)throw Error('Mismatched contrast image dimensions');
  if(!Array.isArray(texts)||!texts.length)throw Error('Missing text samples');
  if(![1,2].includes(dpr))throw Error('Unsupported contrast DPR');
  return texts.map(t=>{
    const rect=t.sampleRect??t.rect;
    const q={x:Math.ceil(rect.x*dpr),y:Math.ceil(rect.y*dpr),right:Math.floor((rect.x+rect.width)*dpr),bottom:Math.floor((rect.y+rect.height)*dpr)};
    if(!Object.values(q).every(Number.isFinite)||q.x<0||q.y<0||q.right>bg.width||q.bottom>bg.height||q.right<=q.x||q.bottom<=q.y)throw Error('Invalid interior contrast region');
    let minimum=Infinity,maximum=0,pixels=0;
    for(let y=q.y;y<q.bottom;y++)for(let x=q.x;x<q.right;x++){
      const i=(y*bg.width+x)*4;if(bg.data[i+3]!==255||fg.data[i+3]!==255)throw Error('Transparent contrast sample');
      const l1=yLinear(fg.data,i),l2=yLinear(bg.data,i),ratio=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);
      minimum=Math.min(minimum,ratio);maximum=Math.max(maximum,ratio);pixels++;
    }
    return {id:t.id,minimum,maximum,pixels,rect,color:t.color,method:'paired browser-composited foreground/background; fully interior device pixels; no reconstructed alpha'};
  });
}
export function assessWithdrawal(trace,{action,control=false}={}) {
  if(trace?.clock!=='real')return {status:'INCONCLUSIVE',reason:'real advancing clock was not demonstrated'};
  const frames=trace.frames??[],first=frames.find(f=>f.frame===trace.stimulusFrame);
  if(!first||!Number.isFinite(first.scalar)||!Number.isFinite(first.nowMs))return {status:'NOT RUN',reason:'missing first affected frame'};
  if(!trace.before||Math.abs(trace.before.scalar-.64)>1e-6)return {status:'INCONCLUSIVE',reason:'exposed steady start not demonstrated'};
  if(action==='no-timetable'&&(!trace.fault?.weatherResetRealised||!trace.fault?.timetableMissing))return {status:'INCONCLUSIVE',reason:'loss/reset fault not realised'};
  if(control&&action==='no-timetable'&&!trace.fault?.resetRevertRealised)return {status:'INCONCLUSIVE',reason:'reverted reset not realised'};
  const literalZero=first.scalar===0,suppressed=first.visibility==='hidden'||first.display==='none'||first.opacity===0;
  const pass=control?action==='no-timetable'&&Math.abs(first.scalar-.64)<1e-6:literalZero;
  return {status:pass?'PASS':'FAIL',literalZero,suppressed,firstAffectedFrame:first,action,control,reason:pass?'literal observation recorded':'literal scalar criterion contradicted',transition:{fast:trace.before.fast,seconds:trace.before.transitionSeconds},authority:'observations only; a failure is not an owner amendment'};
}
function nonExecution(observed={},reason,extra={}) {
  const priorStatuses=[...(observed.priorStatuses??[]),observed.priorCandidateStatus,observed.status].filter(Boolean);
  return {...observed,...extra,status:'NOT RUN',complete:false,protocolQualified:false,reason,
    priorStatuses:[...new Set(priorStatuses)],priorCandidateStatus:priorStatuses.includes('FAIL')?'FAIL':observed.priorCandidateStatus??observed.status??null,
    priorReason:observed.reason??observed.priorReason??null,
    cleanup:observed.cleanup??{complete:false,errors:['No explicit resource-cleanup receipt']}};
}
export async function runQueue(cells,run,{timeoutMs=180000,cleanupTimeoutMs=15000,onResult=()=>{},signal}={}) {
  const results=[];
  for(const cell of cells){
    if(signal?.aborted)break;
    const controller=new AbortController();let timer,lateTimer,timedOut=false;
    const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});
    const task=Promise.resolve().then(()=>run(cell,{signal:controller.signal}));task.catch(()=>{});
    const expiry=new Promise(resolve=>{timer=setTimeout(()=>{timedOut=true;controller.abort();resolve(null);},timeoutMs);});
    let result;
    try{
      result=await Promise.race([task,expiry]);
      if(timedOut){
        const terminal=await Promise.race([
          task.then(value=>({settled:true,value}),error=>({settled:true,error:String(error.message??error)})),
          new Promise(resolve=>{lateTimer=setTimeout(()=>resolve({settled:false}),cleanupTimeoutMs);})
        ]);
        result=nonExecution(terminal.value??{},'cell timeout',{taskSettled:terminal.settled,taskError:terminal.error??null});
      }else if(signal?.aborted)result=nonExecution(result,'interrupted',{taskSettled:true});
    }catch(error){result=nonExecution({},'execution exception: '+String(error.message??error),{taskSettled:true});}
    finally{clearTimeout(timer);clearTimeout(lateTimer);signal?.removeEventListener('abort',abort);}
    result={...result,cellId:cell.id,rowIds:cell.rowIds??[]};results.push(result);await onResult(result);
    // Settlement and cleanup are distinct observations. Missing or failed cleanup
    // is never promoted to success, and cannot suppress later engine diagnostics.
  }
  return results;
}
export function summarizeRows(manifest,results) {
  const ids=new Set(manifest.cells.flatMap(c=>c.rowIds)),rows={};for(const id of ids){const expected=manifest.cells.filter(c=>c.rowIds.includes(id)),relevant=results.filter(r=>r.rowIds?.includes(id)),latest=new Map();for(const r of relevant)latest.set(r.cellId,r);const failures=relevant.filter(r=>r.status==='FAIL'||r.originalStatus==='FAIL'||r.priorCandidateStatus==='FAIL').length,passed=expected.filter(c=>latest.get(c.id)?.status==='PASS').length;rows[id]={expectedCells:expected.length,latestPassed:passed,failedAttempts:failures,notRun:expected.filter(c=>!latest.has(c.id)||latest.get(c.id)?.status==='NOT RUN').length,status:failures?'FAIL':passed===expected.length?'MEASURED — REVIEW PENDING':'INCOMPLETE',acceptance:'not assigned by acquisition'};}
  rows['S3-08']={status:'NOT OBSERVED',kind:'independent physical review'};rows['S3-09']={status:'NOT OBSERVED',kind:'five sequential judges and B regression judge'};rows['S3-10']={status:'OWNER'};rows['S3-10G']={status:'OWNER'};
  return {schema:'r003c-optical-report/1',manifestSha256:manifest.manifestSha256,rows,attempts:results.length,attemptIndex:results.map(r=>({cellId:r.cellId,status:r.status,originalStatus:r.originalStatus??r.priorCandidateStatus??null,protocolQualified:r.protocolQualified===true,reason:r.reason,admission:r.admission,attemptDir:r.attemptDir??null})),failures:results.filter(r=>r.status==='FAIL'||r.originalStatus==='FAIL'||r.priorCandidateStatus==='FAIL').map(r=>({cellId:r.cellId,status:r.status,originalStatus:r.originalStatus??r.priorCandidateStatus??null,reason:r.reason})),authority:'No row or issue closure; measurements, failed attempts and missing observations retained'};
}
export function buildBlindTrials(exhibits,seed) {
  if(!seed||!exhibits.length)throw Error('Missing blind pack inputs');let serial=0;const rank=s=>createHmac('sha256',seed).update(s).digest('hex'),trials=[];
  for(const e of exhibits){if(!e.a||!e.b)throw Error('Missing paired exhibit');for(const kind of ['natural',...(e.positive?['identical','positive']:[])]){const n=++serial,id='trial-'+rank(String(n)).slice(0,16),leftFirst=parseInt(rank('side'+n)[0],16)%2===0,pair=kind==='identical'?[e.b,e.b]:kind==='positive'?[e.b,e.positive]:[e.b,e.a];trials.push({id,kind,stratum:e.stratum,cellId:e.id,left:leftFirst?pair[0]:pair[1],right:leftFirst?pair[1]:pair[0],order:rank('order'+n)});}}
  trials.sort((a,b)=>a.order.localeCompare(b.order));return {public:{schema:'r003c-blind-pack/1',trials:trials.map((t,i)=>({id:t.id,number:i+1,left:`images/${t.id}-L.png`,right:`images/${t.id}-R.png`}))},private:{schema:'r003c-blind-key/1',seedCommitment:sha256(seed),trials}};
}
export function validatePanelResponses(key,judges) {
  if(!Array.isArray(judges)||judges.length<5)return {status:'NOT RUN',reason:'fewer than five sequential judges'};
  const errors=[],identities=new Set(),strata=new Set(key.trials.map(t=>t.stratum));let end=-Infinity;
  for(let i=0;i<judges.length;i++){const j=judges[i];if(!j.judge||identities.has(j.judge)||j.sequence!==i+1||!Number.isFinite(j.startedAt)||!Number.isFinite(j.finishedAt)||j.startedAt<end||j.finishedAt<=j.startedAt)errors.push('invalid identity or sequential exposure');identities.add(j.judge);end=j.finishedAt;if(!j.physical||!j.experiential)errors.push('separate verdicts missing');const responses=new Map((j.responses??[]).map(r=>[r.id,r.answer]));if(responses.size!==key.trials.length||(j.responses??[]).length!==key.trials.length)errors.push('incomplete or duplicate exposure');for(const t of key.trials){const a=responses.get(t.id);if(!['same','different','uncertain'].includes(a))errors.push('invalid response');if(t.kind==='identical'&&a!=='same')errors.push('identical control not rejected');if(t.kind==='positive'&&a!=='different')errors.push('positive control not detected');}}
  for(const s of strata)for(const kind of ['identical','positive'])if(!key.trials.some(t=>t.stratum===s&&t.kind===kind))errors.push('missing stratum control');
  return {status:errors.length?'FAIL':'PASS',errors:[...new Set(errors)],judges:judges.length,scope:'panel protocol and controls only; aesthetic acceptance and owner selection remain separate'};
}
