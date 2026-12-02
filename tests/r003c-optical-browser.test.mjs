import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import { createHash, webcrypto } from 'node:crypto';
import { EventEmitter, once } from 'node:events';
import vm from 'node:vm';

const adapter = await import('../tools/qa/r003c_optical_browser.mjs').catch(() => ({}));
const api = name => { assert.equal(typeof adapter[name], 'function', `missing adapter behavior: ${name}`); return adapter[name]; };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const cell = {id:'offline-test',kind:'pair',engine:'chromium',dpr:1,entry:'index.html',
  site:{id:'madinah',lat:24.47,lon:39.61,zone:'Asia/Riyadh',method:4},date:'2026-06-21',time:'07:30',
  utcMs:Date.parse('2026-06-21T04:30:00Z'),weather:'broken',mode:'natural',motion:'full',rowIds:['S3-02'],controls:false};
const fixture = day => ({timings:{Fajr:'05:00',Sunrise:'06:00',Dhuhr:'12:00',Asr:'15:30',Sunset:'18:00',Maghrib:'18:00',Isha:'19:30'},
  date:{gregorian:{date:day,day:day.slice(0,2),month:{number:+day.slice(3,5),en:'June'},year:day.slice(6)},
    hijri:{date:'06-01-1448',day:'06',month:{number:1,en:'Muharram'},year:'1448'}},meta:{timezone:'Asia/Riyadh'}});
const prayerURL = day => `https://api.aladhan.com/v1/timings/${day}?latitude=24.47&longitude=39.61&method=4&school=0`;

async function tree(t, bytes = Buffer.from('<html>actual entry bytes</html>')) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(),'r003c-optical-test-'));
  t.after(() => fs.rm(root,{recursive:true,force:true}));
  await fs.writeFile(path.join(root,'index.html'),bytes);
  await fs.mkdir(path.join(root,'real-sky'));
  await fs.writeFile(path.join(root,'real-sky/native-sky.css'),'body{color:white}');
  const identity = {entries:{'index.html':{sha256:hash(bytes),bytes:bytes.length}},sheetSha256:hash('body{color:white}'),
    authoredSha256:'a'.repeat(64),builderSha256:'b'.repeat(64),subjectCommit:'c'.repeat(40),variant:'B',identitySha256:'d'.repeat(64)};
  return {root,identity};
}
async function get(url) {
  return new Promise((resolve,reject) => {
    http.get(url,res => {
      const chunks=[]; res.on('data',c=>chunks.push(c)); res.on('error',reject);
      res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,bytes:Buffer.concat(chunks),chunks:chunks.length}));
    }).on('error',reject);
  });
}

test('entry transport streams exact product bytes and records the delivered digest', async t => {
  const start = api('createStreamSite');
  const bytes=Buffer.alloc(2*1024*1024,37), build=await tree(t,bytes);
  const site=await start({builds:{B:build},fontBytes:Buffer.from('font fixture')}); t.after(()=>site.close());
  const response=await get(site.origin+'/B/index.html');
  await site.settle();
  assert.equal(response.status,200); assert.equal(hash(response.bytes),hash(bytes)); assert.ok(response.chunks>1);
  assert.equal(response.headers['content-encoding'],undefined);
  assert.ok(site.ledger.served.some(r=>r.path==='B/index.html'&&r.sha256===hash(bytes)&&r.complete));
  assert.equal((await get(site.origin+'/B/%2e%2e%2foutside')).status,404);
});

test('stale product identity is refused before a native launch or capture', async t => {
  const start=api('createStreamSite'), build=await tree(t);
  await fs.writeFile(path.join(build.root,'index.html'),'changed after binding');
  await assert.rejects(start({builds:{B:build},fontBytes:Buffer.from('font')}),/identity|digest/i);
});

test('a linked asset changed after preparation cannot retain a successful served identity', async t => {
  const build=await tree(t),asset=path.join(build.root,'real-sky','linked.mjs');await fs.writeFile(asset,'export const value=1;');
  const inventory=Buffer.from(JSON.stringify({files:{'real-sky/linked.mjs':{sha256:hash('export const value=1;')}}}));
  await fs.writeFile(path.join(build.root,'GENERATED.json'),inventory);build.identity.generatedSha256=hash(inventory);
  const site=await api('createStreamSite')({builds:{B:build},fontBytes:Buffer.from('font')});t.after(()=>site.close());
  await fs.writeFile(asset,'export const value=2;');await get(site.origin+'/B/real-sky/linked.mjs');await site.settle();
  assert.ok(site.ledger.failures.some(row=>/Served identity mismatch/.test(row.message)));
});

test('server owns keepalive sockets through bounded shutdown', async t => {
  const start=api('createStreamSite'),build=await tree(t);
  const site=await start({builds:{B:build},fontBytes:Buffer.from('font')});
  const socket=net.connect(new URL(site.origin).port,'127.0.0.1'); socket.on('error',()=>{});
  await once(socket,'connect'); const closed=once(socket,'close');
  await site.close(); await closed;
  assert.equal(site.ledger.openSockets,0); assert.equal(site.ledger.closed,true);
  await site.close();
});

test('CONNECT and upgrade are refused and remain visible after proxy shutdown', async () => {
  const proxy=await api('createRefusingProxy')();
  const socket=net.connect(new URL(proxy.origin).port,'127.0.0.1'); socket.on('error',()=>{});
  await once(socket,'connect');
  socket.write('CONNECT forbidden.invalid:443 HTTP/1.1\r\nHost: forbidden.invalid:443\r\n\r\n');
  const response=await once(socket,'data'); assert.match(response[0].toString(),/403/);
  await proxy.close();
  assert.equal(proxy.ledger.arrivals.length,1); assert.equal(proxy.ledger.arrivals[0].method,'CONNECT');
  assert.equal(proxy.ledger.openSockets,0);
});

test('repeated stylesheet loads are identical small local font fixtures', async () => {
  const policy=api('createFixturePolicy')({origin:'http://127.0.0.1:8123',cell,prayerFixture:(_c,d)=>fixture(d)});
  const one=await policy('https://fonts.googleapis.com/css2?family=Inter'),two=await policy('https://fonts.googleapis.com/css2?family=Inter');
  assert.equal(one.action,'fulfill'); assert.equal(two.body,one.body); assert.ok(Buffer.byteLength(one.body)<4096);
  assert.match(one.body,/127\.0\.0\.1:8123\/__fixture\/font\.ttf/);
  assert.equal((await policy('http://127.0.0.1:8123/B/index.html')).action,'continue');
  assert.equal((await policy('https://example.invalid/unexpected')).action,'abort');
  assert.equal((await policy('http://127.0.0.1:9999/wrong-owner')).action,'abort');
});

test('prayer fixtures bind actual valid request day and site; stale and impossible dates are refused', async () => {
  const make=api('createFixturePolicy');
  const policy=make({origin:'http://127.0.0.1:8123',cell,prayerFixture:(_c,d)=>fixture(d)});
  const next=await policy(prayerURL('22-06-2026'));
  assert.equal(next.action,'fulfill'); assert.equal(JSON.parse(next.body).data.date.gregorian.date,'22-06-2026');
  for(const raw of [prayerURL('31-06-2026'),prayerURL('21-07-2026'),prayerURL('21-06-2026').replace('24.47','30')])
    assert.equal((await policy(raw)).action,'abort');
  const stale=make({origin:'http://127.0.0.1:8123',cell,prayerFixture:()=>fixture('20-06-2026')});
  assert.equal((await stale(prayerURL('21-06-2026'))).action,'abort');
});

class Context extends EventEmitter {
  async route(_pattern,handler){this.handler=handler;}
  async routeWebSocket(_pattern,handler){this.socketHandler=handler;}
}
function request(url){return {url:()=>url,resourceType:()=> 'stylesheet',failure:()=>null};}

test('late fixture rejection and unrouted requests survive route settlement', async () => {
  const context=new Context(), network={requests:[],unexpected:[],failures:[],proxyArrivals:[],served:[]};
  const owner=await api('bindContextRoutes')(context,{policy:async()=>({action:'fulfill',body:'small',contentType:'text/css'}),network,label:'test'});
  const req=request('https://fonts.googleapis.com/css2');context.emit('request',req);
  const p=context.handler({request:()=>req,fulfill:async()=>{await new Promise(r=>setTimeout(r,20));throw new Error('late fixture rejection');},abort:async()=>{}});
  context.emit('requestfinished',request('https://unexpected.invalid/late'));
  await p; await owner.settle();
  assert.ok(network.failures.some(r=>r.message.includes('late fixture rejection')));
  assert.ok(network.unexpected.some(r=>r.reason==='unrouted-request'));
});

test('response address checks remain owned until asynchronous readback settles', async () => {
  const context=new Context(),network={requests:[],unexpected:[],failures:[],proxyArrivals:[],served:[]};
  const owner=await api('bindContextRoutes')(context,{policy:async()=>({action:'continue'}),network,label:'test'});
  const req=request('http://127.0.0.1:8123/B/index.html');
  await context.handler({request:()=>req,continue:async()=>{}});
  context.emit('response',{url:req.url,request:()=>req,serverAddr:async()=>{await new Promise(r=>setTimeout(r,10));return {ipAddress:'203.0.113.2',port:443};}});
  await owner.settle();
  assert.ok(network.unexpected.some(r=>r.reason==='response-off-loopback'));
});

function admitted() {
  return {qa:{sim:'21-06-2026 07:30',zone:{live:'Asia/Riyadh'},cache:{prayerDate:'21-06-2026',prayerLoaded:true,prayerStale:false,tomorrowLoaded:true},
    dateTruth:{gregorianText:'21 Jun 2026',hijriText:'6 Muharram 1448',requestedGregorianDay:'21-06-2026',loadedGregorianDay:'21-06-2026',selectedGregorianDay:'21-06-2026',timezone:'Asia/Riyadh',beforeOrAfterMaghrib:'before',maghribRollAvailable:true,maghribRollApplied:false,selectedSource:'today',previewDay:'07',unavailableReason:null}},
    fonts:{classApplied:true,faces:[{family:'Inter',weight:'400',status:'loaded'},{family:'Inter',weight:'600',status:'loaded'},{family:'Fraunces',weight:'600',status:'loaded'}]},
    footer:{gregorian:'21 Jun 2026',hijri:'6 Muharram 1448'},card:{width:325,height:530},
    phase:{frozen:true,elapsedMs:15000,canvases:[{width:325,height:530,readable:true,sha256:'e'.repeat(64)}],cloudHash:1,cloudAlpha:2,stars:{phase:0},rain:[],moon:{status:'v5-terrain',quality:'refined',visibleSource:'v5-terrain'}},
    fan:{scalar:0.1,display:'block',opacity:0.1},classes:['c'],servedEntry:true};
}
test('admission rejects stale timetable, footer mismatch and absent font faces', () => {
  const admit=api('admitSample'); assert.equal(admit(admitted(),cell).ok,true);
  for(const mutate of [s=>s.qa.cache.prayerDate='20-06-2026',s=>s.qa.sim='21-06-2026 07:31',s=>s.footer.hijri='old date',s=>s.fonts.faces=[],s=>s.phase.canvases=[]]){
    const s=admitted();mutate(s);assert.equal(admit(s,cell).ok,false);
  }
});

test('phase comparison refuses different Moon tiers or render backing sizes', () => {
  const compare=api('comparePhases'),one=admitted(),two=admitted();
  assert.equal(compare([one,two]).ok,true);
  two.phase.moon.quality='initial'; assert.equal(compare([one,two]).ok,false);
  two.phase.moon.quality='refined'; two.phase.canvases[0].width=650; assert.equal(compare([one,two]).ok,false);
});

test('invalid cell returns NOT_RUN without calling the browser', async () => {
  let launched=false;
  const r=await api('runCell')({cell:{...cell,utcMs:Date.parse('2026-06-22T04:30Z')},builds:{},outDir:'unused',playwright:{chromium:{launch:async()=>{launched=true;}}}});
  assert.equal(r.status,'NOT_RUN');assert.equal(launched,false);assert.match(r.reason,/date|time|identity|build/i);
});

test('native launch failure closes both owned HTTP listeners and retains the cause', async t => {
  const build=await tree(t),fontPath=path.join(build.root,'test-font.ttf');await fs.writeFile(fontPath,'font');
  const r=await api('runCell')({cell,builds:{B:build,A1:build},outDir:path.join(build.root,'out'),fontPath,
    playwright:{chromium:{launch:async()=>{throw new Error('deliberate native launch failure');}}}});
  assert.equal(r.status,'NOT_RUN');assert.match(r.reason,/deliberate native launch failure/);
  assert.equal(r.cleanup.siteClosed,true);assert.equal(r.cleanup.proxyClosed,true);
});

test('negative calendar fixtures are explicit corruptions, never accidentally admitted as healthy payloads', async () => {
  const make=api('createFixturePolicy');
  for(const kind of ['wrong-date','missing-hijri','missing-next-day']){
    const policy=make({origin:'http://127.0.0.1:8123',cell:{...cell,kind:'fixture-control',fixtureControl:kind},prayerFixture:(_c,d)=>fixture(d)});
    const row=await policy(prayerURL(kind==='missing-next-day'?'22-06-2026':'21-06-2026'));
    assert.equal(row.action,'fulfill');assert.equal(row.diagnosticControl,kind);
    const data=JSON.parse(row.body).data;
    if(kind==='wrong-date')assert.notEqual(data.date.gregorian.date,'21-06-2026');
    if(kind==='missing-hijri')assert.equal(data.date.hijri,undefined);
    if(kind==='missing-next-day')assert.equal(row.status,503);
  }
});

test('epoch pin preserves native monotonic clock, frame scheduler and explicit Date parsing', async () => {
  const install=api('installEpochOffset');
  const raf=()=>42,perf={now:()=>123.75},context=vm.createContext({Date,performance:perf,requestAnimationFrame:raf});
  vm.runInContext('('+install.toString()+')('+JSON.stringify({utcMs:cell.utcMs})+')',context);
  const reading=vm.runInContext('({now:Date.now(),zero:new Date(0).getTime(),parsed:Date.parse("2020-01-01T00:00:00Z"),raf:requestAnimationFrame,perf:performance})',context);
  assert.ok(reading.now>=cell.utcMs&&reading.now<cell.utcMs+5000);assert.equal(reading.zero,0);assert.equal(reading.parsed,1577836800000);
  assert.equal(reading.raf,raf);assert.equal(reading.perf,perf);
});

async function authoredStimulusFixture(source) {
  const {fixture:load}= (await import('./weather-no-timetable-fixture.cjs')).default;
  const h=await load({source,hash:'&simTime=07:30&simWx=2&simCloud=50&debugOptic=anticrep'}),card=h.select('.c'),fan=h.select('.anticrep');
  card.querySelector=selector=>selector==='.anticrep'?fan:null;
  const originalStyle=h.ctx.getComputedStyle;
  h.ctx.getComputedStyle=el=>el===fan?{opacity:card.style.getPropertyValue('--anticrep'),display:'block',transitionDuration:'1.6s'}:originalStyle(el);
  h.ctx.__r003c={frame:4,writes:[],frames:[],faults:[]};
  const prototype={setProperty:card.style.setProperty};delete card.style.setProperty;Object.setPrototypeOf(card.style,prototype);
  h.ctx.CSSStyleDeclaration={prototype};return h;
}

test('native weather-loss stimulus clears the actual authored weather owner and retains the forced scalar failure', async () => {
  const apply=api('applyNativeStimulus'),h=await authoredStimulusFixture();
  assert.equal(h.read().raw.code,2);
  h.run('('+apply.toString()+')('+JSON.stringify({action:'weather',utcMs:cell.utcMs,snap:false,nextWeather:{wx:0}})+')');
  const result=h.read();assert.equal(result.raw,null);assert.equal(result.selected,false);
  assert.equal(Number(h.select('.c').style.getPropertyValue('--anticrep')),.64,'forced publication failure remains a finding');
  assert.equal(h.ctx.__r003c.stimulusFrame,5);
});

test('wet and dry stimuli realise both authored presentation states without an external request', async () => {
  const apply=api('applyNativeStimulus'),h=await authoredStimulusFixture(),before=h.calls.length;
  for(const [nextWeather,want] of [[{wx:61,cloud:75,humid:88,precip:3},'rain'],[{wx:0,cloud:0,humid:40,precip:0},'clear']]){
    h.run('('+apply.toString()+')('+JSON.stringify({action:'weather-transition',nextWeather})+')');
    const result=h.read();assert.equal(result.raw.code,nextWeather.wx);assert.equal(result.raw.cloud,nextWeather.cloud);
    assert.equal(result.raw.precip,nextWeather.precip);assert.equal(result.fx,want);
  }
  assert.equal(h.calls.length,before);
});

test('no-timetable stimulus faults both real weather resets and discriminates the authored reset revert', async () => {
  const apply=api('applyNativeStimulus'),probe=api('installWriteProbe');
  const source=await fs.readFile(new URL('../src/native/index.html',import.meta.url),'utf8');
  const reset='for(const key of ["--ray","--anticrep","--sunhalo","--sundogs","--sunpillar"])$(".c").style.setProperty(key,"0");';
  assert.equal(source.split(reset).length,2);
  for(const [input,want] of [[source,0],[source.replace(reset,''),.64]]){
    const h=await authoredStimulusFixture(input);assert.equal(Number(h.select('.c').style.getPropertyValue('--anticrep')),.64);
    h.run('('+probe.toString()+')()');h.run('('+apply.toString()+')({action:"no-timetable"})');
    assert.equal(h.read().model,false);assert.ok(h.ctx.__r003c.faults.length>=2);
    assert.equal(Number(h.select('.c').style.getPropertyValue('--anticrep')),want);
    if(want===0)assert.ok(h.ctx.__r003c.writes.some(w=>w.value===0));
  }
});

test('canvas phase binds actual RGBA bytes and exposes unreadable backings', async () => {
  const read=api('readCanvasBackings'),pixels=Uint8ClampedArray.from([1,2,3,255,4,5,6,0]);
  const canvases=[{width:2,height:1,className:'sky',getBoundingClientRect:()=>({x:0,y:0,width:2,height:1})},
    {width:2,height:1,className:'unreadable',getBoundingClientRect:()=>({x:0,y:0,width:2,height:1})}];
  const document={querySelectorAll:()=>canvases,createElement:()=>({getContext:()=>({drawImage(cv){if(cv.className==='unreadable')throw new Error('read refused');},getImageData:()=>({data:pixels})})})};
  const readings=await vm.runInNewContext('('+read.toString()+')()',{document,crypto:webcrypto,Uint8Array});
  assert.equal(readings[0].sha256,hash(pixels));assert.equal(readings[0].nonzeroAlpha,1);assert.equal(readings[0].readable,true);
  assert.equal(readings[1].readable,false);assert.match(readings[1].error,/read refused/);
});

test('clip qualification requires the full real interval and six post-withdrawal seconds', () => {
  const qualify=api('qualifyTraceAcquisition'),trace={truncated:false,frames:[{frame:1,nowMs:0},{frame:2,nowMs:2000},{frame:3,nowMs:8000}],stimulusFrame:2,stimulus:{nowMs:2000}};
  assert.equal(qualify(trace,'withdrawal').complete,true);
  assert.equal(qualify({...trace,frames:[{frame:1,nowMs:0},{frame:2,nowMs:2000},{frame:3,nowMs:7999}]},'withdrawal').complete,false);
  assert.equal(qualify({...trace,frames:[{frame:1,nowMs:0},{frame:2,nowMs:29999}]},'motion').complete,false);
  assert.equal(qualify({...trace,frames:[{frame:1,nowMs:0},{frame:2,nowMs:30000}]},'motion').complete,true);
});

function contrastDom({opacity=.42,geometryScale=1,secondRun=false}={}) {
  const textRect={x:10.25,y:25.5,width:40.5,height:16.75};
  class Element {
    constructor(tag,rect={},computed={}){this.tagName=tag.toUpperCase();this.children=[];this.childNodes=[];this.parentElement=null;this.rect=rect;this.computed=computed;this.properties=new Map();this.hasStyle=false;
      this.style={setProperty:(key,value,priority='')=>{this.hasStyle=true;this.properties.set(key,{value:String(value),priority});},getPropertyValue:key=>this.properties.get(key)?.value??'',
        getPropertyPriority:key=>this.properties.get(key)?.priority??'',removeProperty:key=>this.properties.delete(key)};Object.defineProperty(this.style,'length',{get:()=>this.properties.size});}
    append(node){return this.appendChild(node);}
    appendChild(node){node.parentElement=this;this.childNodes.push(node);if(node.tagName)this.children.push(node);return node;}
    remove(){if(this.parentElement){const p=this.parentElement;p.children=p.children.filter(n=>n!==this);p.childNodes=p.childNodes.filter(n=>n!==this);this.parentElement=null;}}
    setAttribute(key,value){this[key]=String(value);}
    hasAttribute(key){return key==='style'?this.hasStyle:Object.hasOwn(this,key);}
    removeAttribute(key){if(key==='style'){this.hasStyle=false;this.properties.clear();}else delete this[key];}
    querySelectorAll(){return this.children.flatMap(child=>[child,...child.querySelectorAll()]);}
    getBoundingClientRect(){
      if(this.style.getPropertyValue('position')==='absolute')return {x:1+parseFloat(this.style.getPropertyValue('left')||0),y:21+parseFloat(this.style.getPropertyValue('top')||0),
        width:parseFloat(this.style.getPropertyValue('width')||0)*geometryScale,height:parseFloat(this.style.getPropertyValue('height')||0)};
      return {...this.rect};
    }
  }
  const card=new Element('div',{x:0,y:0,width:325,height:530},{opacity:'1'});
  const row=card.appendChild(new Element('div',{x:0,y:20,width:325,height:28},{opacity:String(opacity),backgroundImage:'linear-gradient(160deg,#ffffff26,#ffffff0d)',backdropFilter:'blur(7px) saturate(135%)'}));
  const owner=row.appendChild(new Element('b',textRect,{opacity:'1',color:'rgb(255, 255, 255)',webkitTextFillColor:'rgb(255, 255, 255)',fontSize:'12.5px',fontWeight:'600',textShadow:'0px 1px 2px rgba(0, 0, 0, 0.28)'}));
  const node={nodeType:3,textContent:'Fajr',parentElement:owner,rect:textRect};owner.childNodes.push(node);
  const owners=[owner],rows=[row],nodes=[node];if(secondRun){
    const nextRow=card.appendChild(new Element('div',{x:0,y:54,width:325,height:28},{...row.computed}));rows.push(nextRow);
    const nextOwner=nextRow.appendChild(new Element('b',{x:10.25,y:59.5,width:40.5,height:16.75},{...owner.computed}));owners.push(nextOwner);
    const next={nodeType:3,textContent:'Dhuhr',parentElement:nextOwner,rect:{...nextOwner.rect}};nodes.push(next);nextOwner.childNodes.push(next);}
  const head=new Element('head'),all=()=>[card,...rows,...owners,...owners.flatMap(o=>o.children),...head.children];
  const document={head,querySelector:s=>s==='.c'?card:rows.find((_r,i)=>s==='.times .p:nth-child('+(i+1)+')')??null,
    querySelectorAll:s=>s.includes('r003c-contrast-swatch')?owners.flatMap(o=>o.children).filter(n=>n.className==='r003c-contrast-swatch'):[...rows,...owners],
    getElementById:id=>all().find(el=>el.id===id)??null,
    createTreeWalker:parent=>{let done=false;return {nextNode(){if(done)return null;done=true;return nodes[rows.indexOf(parent)]??null;}};},
    createRange:()=>{let selected;return {selectNodeContents(node){selected=node;},getClientRects:()=>[{...selected.rect}]};},
    createElement:tag=>tag==='canvas'?{getContext:()=>({fillRect(){},getImageData:()=>({data:Uint8ClampedArray.from([255,255,255,255])})})}:new Element(tag)};
  const getComputedStyle=el=>{const computed={opacity:'1',position:'static',transform:'none',filter:'none',mixBlendMode:'normal',isolation:'auto',backgroundColor:'rgba(0, 0, 0, 0)',
    ...el.computed,...Object.fromEntries([...el.properties].map(([k,v])=>[k.replace(/^-webkit-/,'webkit-').replace(/-([a-z])/g,(_,c)=>c.toUpperCase()),v.value])),
    ...(head.children.some(n=>n.id==='r003c-contrast-diagnostic')?{webkitTextFillColor:'rgba(0, 0, 0, 0)',textShadow:'none'}:{})};
    if(computed.webkitTextFillColor==='transparent')computed.webkitTextFillColor='rgba(0, 0, 0, 0)';return computed;};
  const context=vm.createContext({document,getComputedStyle,NodeFilter:{SHOW_TEXT:4},CSS:{supports:()=>true},Uint8ClampedArray,console});
  const evaluate=(fn,arg)=>vm.runInContext('('+fn.toString()+')('+JSON.stringify(arg)+')',context);
  return {context,evaluate,document,getComputedStyle,card,row,owner,owners,node,head,textRect};
}

test('read-only text observation retains raw fill alpha and separately records actual past-row opacity', async () => {
  const observe=api('observeTextRuns'),source=await fs.readFile(new URL('../src/native/index.html',import.meta.url),'utf8');
  const opacity=Number(source.match(/\.p\.past\{opacity:([.\d]+)\}/)[1]);
  const dom=contrastDom({opacity}),before=dom.owner.childNodes.slice(),texts=dom.evaluate(observe);
  assert.equal(texts.length,1);assert.equal(texts[0].color[3],1);assert.equal(texts[0].effectiveOpacity,.42);
  assert.deepEqual(Array.from(texts[0].ownerPath),[0,0]);assert.equal(texts[0].nodeIndex,0);
  assert.deepEqual(dom.owner.childNodes,before);assert.equal(dom.head.children.length,0);
});

test('browser swatches preserve the opacity group and reject the old foreground-over-composited-background result', async () => {
  const observe=api('observeTextRuns'),diagnostic=api('contrastDiagnostic');
  const source=await fs.readFile(new URL('../src/native/index.html',import.meta.url),'utf8');
  const opacity=Number(source.match(/\.p\.past\{opacity:([.\d]+)\}/)[1]);
  const rowAlpha=parseInt(source.match(/\.p\{[^}]*background:linear-gradient\(160deg,#ffffff([0-9a-f]{2}),/)[1],16)/255;
  const dom=contrastDom({opacity}),texts=dom.evaluate(observe),ownerStyle=[...dom.owner.properties],rowStyle=[...dom.row.properties];
  try{
    assert.equal(dom.evaluate(diagnostic,{action:'begin'}).ok,true);
    const result=dom.evaluate(diagnostic,{action:'swatches',texts,dpr:1});assert.equal(result.ok,true);
    const swatch=dom.owner.children[0],color=swatch.style.getPropertyValue('background-color');
    assert.equal(color,'rgb(255, 255, 255)');assert.equal(swatch.style.getPropertyValue('opacity'),'1');
    assert.deepEqual([...dom.owner.properties],ownerStyle);assert.deepEqual([...dom.row.properties],rowStyle);
    const measured=result.texts[0];assert.equal(measured.geometryVerified,true);
    assert.ok(measured.sampleRect.x>measured.actualRect.x);assert.ok(measured.sampleRect.x+measured.sampleRect.width<measured.actualRect.x+measured.actualRect.width);
    const background=Math.round(opacity*(rowAlpha*255)),foreground=Math.round(opacity*255);
    const luminance=v=>{const c=v/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;};
    const ratio=(a,b)=>(luminance(Math.max(a,b))+.05)/(luminance(Math.min(a,b))+.05);
    const oldOverlay=opacity*255+(1-opacity)*background;
    assert.deepEqual([background,foreground],[16,107]);
    assert.ok(ratio(foreground,background)>3.57&&ratio(foreground,background)<3.58);
    assert.ok(ratio(oldOverlay,background)>4.09&&ratio(oldOverlay,background)<4.10);
    assert.notEqual(oldOverlay,foreground,'a group opacity cannot be re-applied to the flattened background');
  }finally{assert.equal(dom.evaluate(diagnostic,{action:'end'}).complete,true);}
  assert.equal(dom.owner.children.length,0);assert.equal(dom.owner.childNodes.length,1);assert.equal(dom.head.children.length,0);
});

test('swatch geometry mismatches withhold the diagnostic and still restore every injected node', () => {
  const observe=api('observeTextRuns'),diagnostic=api('contrastDiagnostic'),dom=contrastDom({geometryScale:1.2}),texts=dom.evaluate(observe);
  try{dom.evaluate(diagnostic,{action:'begin'});const result=dom.evaluate(diagnostic,{action:'swatches',texts,dpr:2});assert.equal(result.ok,false);assert.equal(result.texts[0].geometryVerified,false);}
  finally{assert.equal(dom.evaluate(diagnostic,{action:'end'}).complete,true);}
  assert.equal(dom.owner.children.length,0);assert.equal(dom.head.children.length,0);
});

test('foreground capture failure retains the error and restores the original group and text state', async () => {
  const capture=api('captureContrast'),observe=api('observeTextRuns'),dom=contrastDom(),texts=dom.evaluate(observe);
  const result=await capture({frame:{evaluate:async(fn,arg)=>dom.evaluate(fn,arg)},texts,dpr:1,
    capture:async kind=>{if(kind==='foreground')throw new Error('foreground screenshot refused');return {path:kind+'.png',sha256:'a'.repeat(64)};}});
  assert.equal(result.ok,false);assert.match(result.error.message,/foreground screenshot refused/);assert.equal(result.cleanup.complete,true);
  assert.equal(dom.head.children.length,0);assert.equal(dom.owner.children.length,0);assert.equal(dom.owner.childNodes[0],dom.node);
  assert.equal(dom.row.computed.opacity,'0.42');assert.equal(dom.row.properties.size,0);assert.equal(dom.owner.properties.size,0);
  assert.equal(dom.owner.hasAttribute('style'),false,'originally absent inline style attribute is restored');
});

test('each foreground is captured with only its own swatch, preventing cross-row backdrop contamination', async () => {
  const capture=api('captureContrast'),observe=api('observeTextRuns'),dom=contrastDom({secondRun:true}),texts=dom.evaluate(observe),seen=[];
  const result=await capture({frame:{evaluate:async(fn,arg)=>dom.evaluate(fn,arg)},texts,dpr:1,
    capture:async(kind,info)=>{if(kind==='all-background'){assert.equal(dom.owners.reduce((n,o)=>n+o.children.length,0),0);return {path:'all-background.png',sha256:'a'.repeat(64)};}
      const target=texts.find(t=>t.id===info.id),owner=dom.owners[target.ownerPath[0]],other=dom.owners[1-target.ownerPath[0]];
      assert.equal(dom.getComputedStyle(owner).webkitTextFillColor,'rgba(0, 0, 0, 0)');assert.equal(dom.getComputedStyle(other).webkitTextFillColor,'rgb(255, 255, 255)');
      if(kind==='foreground'){assert.equal(dom.owners.reduce((n,o)=>n+o.children.length,0),1);seen.push(info.id);}else assert.equal(dom.owners.reduce((n,o)=>n+o.children.length,0),0);
      return {path:info.id+'-'+kind+'.png',sha256:'b'.repeat(64)};},
    assemble:async(background,samples,{kind})=>{assert.equal(background,'all-background.png');assert.equal(samples.length,2);assert.deepEqual(samples.map(s=>s.id),seen);return kind+'-mosaic.png';}});
  assert.equal(result.ok,true);assert.equal(result.foreground,'foreground-mosaic.png');assert.equal(result.foregroundSources.length,2);
  assert.equal(result.background,'background-mosaic.png');assert.ok(result.texts.every(t=>t.swatch.sourcePath===t.id+'-foreground.png'&&t.sampleRect&&t.isolatedOwner&&t.restorationVerified));
  assert.equal(dom.owners.reduce((n,o)=>n+o.children.length,0),0);assert.equal(dom.head.children.length,0);
});

test('foreground assembly copies only verified interior native pixels with no color or opacity arithmetic', async () => {
  const assemble=api('assembleContrastForeground'),{encodePng,decodePng}=await import('../tools/qa/r003c_optical_protocol.mjs');
  const image=v=>({width:4,height:4,data:Buffer.from(Array.from({length:16},()=>[v,v,v,255]).flat())});
  const background=encodePng(image(16)),one=encodePng(image(107)),two=encodePng(image(80));
  const output=decodePng(await assemble(background,[{id:'one',png:one,sampleRect:{x:.2,y:.2,width:1.8,height:1.8}},{id:'two',png:two,sampleRect:{x:2,y:2,width:2,height:2}}],{dpr:1}));
  assert.equal(output.data[4*(1*4+1)],107);assert.equal(output.data[4*(2*4+2)],80);assert.equal(output.data[0],16);
  assert.equal(output.data[4*(0*4+1)],16,'edge and partial pixels remain outside the sampled interior');
});
