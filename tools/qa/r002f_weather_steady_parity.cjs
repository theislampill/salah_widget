'use strict';

// Fixed-input parity of two actual generated entries. The VM supplies DOM/layout, clocks and
// local fixture data. Skia performs the native cloud draw and rasterizes the pixel buffer of
// the real sky preview's presented Canvas2D surface. CSS compositing, worker refinement,
// lunar material and the appearance of animated particles are outside this instrument.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {createCanvas, Image, ImageData} = require('@napi-rs/canvas');

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const baselineDigest = '9b9036e443fcaee8bc0f7f2ffd5e78edd433d87136e60672cf13511cdad55b61';
const scenes = [
  {name:'clear-day',time:'12:00',code:0,temp:27,amount:0,low:0,mid:0,high:0},
  {name:'rain-day',time:'12:00',code:63,temp:24,amount:1.5,low:85,mid:65,high:25},
  {name:'snow-day',time:'12:00',code:73,temp:-2,amount:1.5,low:85,mid:65,high:25},
  {name:'cloud-twilight',time:'18:38',code:2,temp:18,amount:0,low:25,mid:35,high:10},
  {name:'rain-night',time:'22:00',code:63,temp:15,amount:1.5,low:85,mid:65,high:25}
];
const attributes = ['role','aria-label','aria-describedby','title','visibility','d'];
const optedStyles = ['--accent','--accent2','--g1','--g2','--g3','--ray','--mhalo','--mcorona',
  '--mparhelia','--sunhalo','--sunpillar','--sundogs','--rain-slant','--rain-angle','--snow-slant','--rain-op'];

function canvasNode(width,height,makeElement) {
  const canvas = createCanvas(width,height), dom = makeElement('canvas');
  for (const p of ['style','classList','setAttribute','getAttribute','getBoundingClientRect']) canvas[p] = dom[p];
  canvas.remove = () => {};
  return canvas;
}

function summary(element) {
  return {text:element.textContent,html:element.innerHTML,title:element.title || '',
    hidden:element.hidden || false,attributes:Object.fromEntries(attributes.map(k=>[k,element.getAttribute(k)]))};
}

async function sceneResult(root, source, scene) {
  const {load,makeElement} = require(path.join(root,'tests/r001d-harness.cjs'));
  const hash = '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&units=c&seed=1';
  const h = load({source,hash});
  h.clock.wall = Date.parse('2026-09-08T'+scene.time+':00+03:00');
  Object.assign(h.ctx,{TextEncoder,TextDecoder,Uint8Array,structuredClone,Image,ImageData,atob,btoa});
  const doc = h.ctx.document, create = doc.createElement, queryAll = doc.querySelectorAll;
  doc.createElement = tag => tag==='canvas' ? canvasNode(300,150,makeElement) : create(tag);
  const cloud = canvasNode(144,232,makeElement), card = h.select('.c');
  h.elements.set('.cloudcanvas',cloud);
  h.select('#native-first-paint').remove = () => {};
  h.select('.mphoto').getScreenCTM = () => null;
  card.prepend = el => card.children.unshift(el);
  const wxfx = h.select('#wxfx');
  doc.querySelectorAll = selector => selector==='.wfx .drop,.wfx .flake' ?
    wxfx.children.filter(node=>['drop','flake'].includes(node.className)) : queryAll(selector);
  const computed = h.ctx.getComputedStyle;
  h.ctx.getComputedStyle = el => ({...computed(el),filter:el===cloud?'blur(0.55px)':'none',
    visibility:'visible'});
  const preview = source.match(/<script id="native-first-paint-code" data-sha256="([0-9a-f]{64})">([\s\S]*?)<\/script>/);
  assert.ok(preview,'complete real-sky preview script');
  assert.equal(digest(preview[2]),preview[1]);
  h.run(preview[2]);
  h.ctx.__weather = {...h.ctx.__fixtureWeatherCurrent,time:'2026-09-08T'+scene.time,
    weather_code:scene.code,temperature_2m:scene.temp,precipitation:scene.amount,
    cloud_cover:Math.max(scene.low,scene.mid,scene.high),cloud_cover_low:scene.low,
    cloud_cover_mid:scene.mid,cloud_cover_high:scene.high};
  h.run('weather=admitWeatherRecord(__weather,{lat,lon,units,zone:tz,target:currentWeatherTarget(),retrievedAt:Date.now()}); buildWeather(); render(); startRenderLoop();');
  for(let i=0;i<3;i++){
    h.clock.now+=80; h.clock.wall+=80;
    assert.equal(h.advanceFrame(),true,'native animation callback');
  }
  h.run('SalahStartSkyPreview();');
  for(let n=0;n<100 && !h.ctx.SalahSkyPreview.state.draws;n++)
    await new Promise(resolve=>setTimeout(resolve,10));
  const state = h.ctx.SalahSkyPreview.state;
  assert.ok(state.draws>0 && card.classList.contains('real-sky-preview-ready'),JSON.stringify(state).slice(0,2500));
  assert.deepEqual(h.run('JSON.stringify(renderFaultSnapshot())'),'{}');
  const published = card.children.find(el=>el.className==='real-sky-preview');
  assert.equal(published.style.visibility,'visible');
  const skyBytes = Buffer.from(published.getContext('2d').getImageData(0,0,325,530).data);
  const cloudBytes = Buffer.from(cloud.getContext('2d').getImageData(0,0,144,232).data);
  const ink = cloudBytes.reduce((n,v,i)=>n+Number(i%4===3 && v>0),0);
  assert.equal(ink>0,scene.low>0);
  const splitType = source.includes('.c[data-precip=on][data-precip-type=snow] .flake');
  assert.ok(splitType || source.includes('.c[data-precip=on][data-fx=snow] .flake'),'known particle CSS gate');
  if(splitType && card.dataset.precip==='on'){
    assert.ok(card.dataset.precipType,scene.name+' independent precipitation type published');
    assert.equal(card.dataset.precipType,card.dataset.fx,scene.name+' healthy particle CSS type');
  }
  assert.notEqual(card.getAttribute('data-weather-effects-suppressed'),'true',scene.name+' effects exposed');
  for(const selector of ['#wi','#wt','#weather-information'])
    assert.notEqual(h.select(selector).getAttribute('data-weather-text-suppressed'),'true',scene.name+' '+selector+' exposed');
  const dom = {nodes:{},card:{fx:card.dataset.fx,precip:card.dataset.precip,
    lightning:card.dataset.lightning,rainLight:card.dataset.rainLight},
    skyStyles:Object.fromEntries(optedStyles.map(k=>[k,card.style.getPropertyValue(k)])),
    particles:doc.querySelectorAll('.wfx .drop,.wfx .flake').map(el=>[el.className,el.style.left,el.style.display || ''])};
  for(const selector of ['#wi','#wt','#weather-information','.buckle','.cn','.nt','.left','.arc','.times',
    '#ceDateButton','#ahDateButton','#dateGregorian','#dateHijri','#datePreview','#dateReason','.bolt path'])
    dom.nodes[selector] = summary(h.select(selector));
  const progress=h.select('.bar>i').style;
  dom.progress={width:progress.width,visibility:progress.visibility};
  assert.equal(dom.nodes['#wt'].text,scene.temp+'°');
  assert.equal(dom.particles.length,72);
  return {dom,cloudBytes,skyBytes,ink};
}

async function main() {
  const [baseArg,candidateArg] = process.argv.slice(2);
  assert.ok(baseArg && candidateArg,'usage: node tools/qa/r002f_weather_steady_parity.cjs <pinned-baseline-root> <candidate-root>');
  const roots = [baseArg,candidateArg].map(p=>path.resolve(p));
  const sources=roots.map(root=>fs.readFileSync(path.join(root,'index.html'),'utf8'));
  assert.equal(digest(sources[0]),baselineDigest,'pinned generated baseline changed');
  const rows=[];
  for(const scene of scenes){
    const old=await sceneResult(roots[0],sources[0],scene), next=await sceneResult(roots[1],sources[1],scene);
    assert.deepEqual(next.dom,old.dom,scene.name+' direct DOM/CSS');
    assert.equal(digest(JSON.stringify(next.dom)),digest(JSON.stringify(old.dom)),scene.name+' serialized DOM payload');
    assert.equal(Buffer.compare(old.cloudBytes,next.cloudBytes),0,scene.name+' cloud raster');
    assert.equal(Buffer.compare(old.skyBytes,next.skyBytes),0,scene.name+' published sky raster');
    rows.push({scene:scene.name,domSha256:digest(JSON.stringify(old.dom)),cloudSha256:digest(old.cloudBytes),
      publishedSkySha256:digest(old.skyBytes),cloudInkPixels:old.ink});
  }
  assert.ok(new Set(rows.map(r=>r.publishedSkySha256)).size>=3,'discriminate distinct skies');
  console.log(JSON.stringify({baselineSha256:digest(sources[0]),candidateSha256:digest(sources[1]),
    canvasBackend:'@napi-rs/canvas '+require('@napi-rs/canvas/package.json').version,
    comparisons:'byte-for-byte DOM payloads, 144x232 cloud RGBA and 325x530 published atmospheric preview RGBA',rows},null,2));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
