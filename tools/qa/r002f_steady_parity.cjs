'use strict';
// Exact published-byte/DOM comparison over the actual numerical renderer and
// authored hosts. Canvas/DOM/image transport remain VM boundaries; this does
// not claim browser rasterization or perceptual equivalence.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const {hostRig}=require('../../tests/r002f-display-fixture.cjs');
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const jsonHash=value=>hash(JSON.stringify(value));
const scenes={day:'2026-09-08T09:20:00Z',sunset:'2026-09-08T15:40:00Z',twilight:'2026-09-08T16:00:00Z',night:'2026-09-08T20:50:00Z'};
const weathers={clear:{vis:20000,temp:31,cloud:10,code:1},overcast:{vis:11000,temp:23,cloud:98,code:3},wet:{vis:3000,temp:21,cloud:94,code:63}};
async function steadyParity(root,{vendorRoot=path.join(root,'vendor/real-sky'),select=()=>true}={}){
 const load=name=>import(pathToFileURL(path.join(root,'real-sky',name)).href);
 const [P,N,E,S,C]=await Promise.all(['native-star-preview.mjs','native-preview.mjs','native-engine.mjs','core/src/sky-state.mjs','native-contract.mjs'].map(load));
 const pack={catalogueText:fs.readFileSync(path.join(vendorRoot,'data/bright-stars.json'),'utf8'),manifestText:fs.readFileSync(path.join(vendorRoot,'data/registered-starlight/runtime-manifest.json'),'utf8'),assetTexts:{128:fs.readFileSync(path.join(vendorRoot,'data/registered-starlight/V-nside128.json'),'utf8')}};
 const catalogue=new P.NativeStarPreview(pack),rows=[];
 for(const [time,utc]of Object.entries(scenes))for(const [weatherName,weather]of Object.entries(weathers))for(const lane of ['preview','refined']){
  const key=time+'/'+weatherName+'/'+lane;if(!select(key))continue;
  const engine=new E.NativeSkyEngine(pack);
  const r=await hostRig({root,lanes:[lane],weather,alpha:weatherName==='clear'?40:180,workerMs:100,hashPublication:hash,
   numerics:{utc:Date.parse(utc),lat:24.47,lon:39.61,height:400,engine,catalogue,preview:N.renderNativeBackgroundPreview,
    nativeAtmosphereFields:N.nativeAtmosphereFields,nativeSkyPresentation:N.nativeSkyPresentation,physicalSkyState:S.physicalSkyState}});
  try{
   for(const at of [100,400,900,1500,2200,3000,4000,4500]){
    if(at===1500||at===3000)r.state.alpha+=10;
    await r.step(at-r.now);
   }
   const canvas=r.canvases.find(value=>value.className===(lane==='preview'?'real-sky-preview':'real-sky-canvas'));
   const dom={classes:[...r.classes].sort(),styles:r.styles,canvases:r.canvases.map(c=>({className:c.className,width:c.width,height:c.height,style:c.style,dataset:c.dataset,textContent:c.textContent,title:c.title}))};
   const physical=S.physicalSkyState(C.nativeJob(r.capture(),true).observer);
   rows.push({scene:time+'/'+weatherName,lane,commits:r.commits.length,publishedRaster:jsonHash(r.commits.map(c=>[c.t,c.mask,c.hash])),
    finalRaster:hash(canvas.bytes),dom:jsonHash(dom),sunAltitude:physical.sun.altDeg,moonAltitude:physical.moon.altDeg,visible:r.visible(lane)});
  }finally{await r.dispose();engine.dispose?.();}
 }
 return rows;
}
module.exports={steadyParity};
if(require.main===module){
 const root=path.resolve(process.argv[2]||path.join(__dirname,'../..')),vendorRoot=path.resolve(process.argv[3]||path.join(root,'vendor/real-sky'));
 steadyParity(root,{vendorRoot}).then(rows=>process.stdout.write(JSON.stringify({schema:'r002f-steady-parity/1',boundary:'Node/VM; actual scientific renderer, authored publishers, controlled DOM/canvas/decode',rows},null,2)+'\n'),error=>{console.error(error);process.exitCode=1;});
}
