'use strict';
// Reproducible exact comparison over the admitted generated native script.
// Weather is explicitly synthetic; renderer and DOM writes are product code.
// Canvas traces below are painter commands, not browser raster pixels.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url');
async function nativeSteady(ROOT){
const harnessPath=path.join(ROOT,'tests/r001d-harness.cjs');
let code=fs.readFileSync(harnessPath,'utf8');
code=code.replace('  return el;','  el._probe={props,attrs,classes};return el;');
const hm=new Module(harnessPath,module);hm.filename=harnessPath;hm.paths=Module._nodeModulePaths(path.dirname(harnessPath));hm._compile(code,harnessPath);
const {load}=hm.exports,sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const hash=x=>sha(JSON.stringify(x));
const styles=o=>Object.fromEntries(Object.entries(o).filter(([k,v])=>typeof v!=='function'));
const elem=e=>({tag:e.tagName,txt:e.textContent,html:e.innerHTML,width:e.width,height:e.height,dataset:e.dataset,props:[...e._probe.props].sort(),attrs:[...e._probe.attrs].sort(),classes:[...e._probe.classes].sort(),style:styles(e.style),children:e.children.map(elem)});
const capture=h=>[...h.elements.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([s,e])=>[s,elem(e)]);
const NB=await import(pathToFileURL(path.join(ROOT,'real-sky/native-preview.mjs')));
const out=[];
const scenes={clear:'&simWx=1&simCloud=10&simTemp=30&simHumid=45&simWind=3&simWindDir=120',overcast:'&simWx=3&simCloud=98&simTemp=23&simHumid=80&simWind=7&simWindDir=225',wet:'&simWx=63&simCloud=94&simPrecip=2&simTemp=21&simHumid=94&simWind=10&simWindDir=270'};
const times={day:'2026-09-08T09:20:00Z',sunset:'2026-09-08T15:40:00Z',twilight:'2026-09-08T16:00:00Z',night:'2026-09-08T20:50:00Z'};
for(const [tod,utc]of Object.entries(times))for(const [weatherName,recipe]of Object.entries(scenes)){
 const h=load({hash:'#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&units=c&seed=11'+recipe});
 h.clock.wall=Date.parse(utc);h.clock.now=0;h.ctx.SalahNativeCloudLighting=NB.nativeCloudSolarLighting;
 h.run('TIMESCALE=1;FOLLOW_WALL_CLOCK=true;ADVANCING=false;startWeather(true);');
 const cv=h.select('.cloudcanvas');cv.width=144;cv.height=232;
 let trace=[],gradient=0;
 Object.assign(cv.ctx,{clearRect(...args){trace=[['clearRect',...args]];gradient=0;},beginPath(){trace.push(['beginPath']);},arc(...args){trace.push(['arc',...args]);},fill(){trace.push(['fill',this.fillStyle?.id??this.fillStyle,this.globalAlpha]);},createRadialGradient(...args){const id=++gradient;trace.push(['radialGradient',id,...args]);return{id,addColorStop(pos,color){trace.push(['stop',id,pos,color]);}};},getImageData(x,y,w,hh){return {data:new Uint8ClampedArray(w*hh*4)};}});
 const frames=[];
 for(let t=0;t<=15000;t+=100){
  h.clock.now=t;h.clock.wall=Date.parse(utc)+t;
  if(t%1000===0)h.run('render()');
  h.run('paintClouds(simNow()/1000);tieRainToClouds()');
  const state=h.run('({cov:[cloudState.covLow,cloudState.covMid,cloudState.covHigh],tgt:[cloudState.tgtLow,cloudState.tgtMid,cloudState.tgtHigh],tint:[cloudState.tLow,cloudState.tMid,cloudState.tHi],wind:[cloudState.wx,cloudState.wy,cloudState.wspd],phase:_cloudMotion.phase.slice(),life:_cloudMotion.life.slice(),wander:_cloudMotion.wander,population:_cloudMotion.population,seed:_cloudFieldSeed,ready:_cloudReady,receipt:cloudPublicationReceipt(),header:_lastWeatherHeader})');
  frames.push({t,state:hash(state),commands:hash(trace),dom:hash(capture(h))});
 }
 const row={scene:tod+'/'+weatherName,frames:frames.length,dom:hash(frames.map(f=>[f.t,f.dom])),commands:hash(frames.map(f=>[f.t,f.commands])),nativeState:hash(frames.map(f=>[f.t,f.state])),uniqueCommands:new Set(frames.map(f=>f.commands)).size,final:h.run('({sun:atmosphere(model()).cloudElevation,cov:[cloudState.covLow,cloudState.covMid,cloudState.covHigh],phase:_cloudMotion.phase.slice(),population:_cloudMotion.population})')};
 out.push(row);
}
// The terminal state was read from a VM realm. Compare its complete serialized
// data, as in the persisted reference; VM object prototypes are not product DOM.
return JSON.parse(JSON.stringify(out));
}
module.exports={nativeSteady};
if(require.main===module)nativeSteady(path.resolve(process.argv[2]||path.join(__dirname,'../..'))).then(rows=>process.stdout.write(JSON.stringify({schema:'r002f-native-steady/1',boundary:'Actual native painter commands and DOM in Node/VM; no browser pixels',rows},null,2)+'\n'),error=>{console.error(error);process.exitCode=1;});
