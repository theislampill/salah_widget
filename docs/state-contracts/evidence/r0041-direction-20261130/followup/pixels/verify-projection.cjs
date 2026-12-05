'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const h=require('./renderer-harness.cjs'),rows=[];
for(const dpr of [1,2])for(const up of [0,.3,1])for(const fraction of [.0001,.5,.9996]){
  const moon={valid:true,frac:fraction,waxing:true,up,x:268.36,y:55.42,scale:1.11+.02*up};
  const g=h.geometryFromHead(moon,dpr),prepared=h.render(fraction,true,.35,{D:g.phaseDiameter,Dmax:g.maximumPhaseDiameter});
  const opacity=.731,gasCodes=[4,8,16],E=12;
  const reference=h.api.composeNativeHeadMoon({raster:{starPreview:true,width:1,height:1,effectiveExposure:E,physicalState:{sun:{altDeg:-20}},skyBackgroundLinear:Float64Array.from(h.gasFromCodes(gasCodes,E)),stellarLinear:new Float64Array(3),diffusePhysicalLinear:new Float64Array(3)}},
    {utcMs:Date.parse('2026-02-01T20:30:37Z'),timeScale:1,paused:false,lat:24.47,lon:39.61,dpr},{moon:fraction},
    {snapshot:()=>moon,presentation:()=>({moonShow:opacity,moonlight:0}),scene:()=>prepared.result.scene},
    {initial:{render(_scene,consume){consume(prepared.table,prepared.calendar);return prepared.result;}},profile:h.api.MOON_PROFILE,phaseQuantum:h.api.phaseQuantum,canonicalFraction:h.api.canonicalFraction,boxSurface:h.api.boxSurface,sampleField:h.api.sampleField,joinLunarPixel:h.api.joinLunarPixel,encode:h.encode});
  const actual=h.project(prepared,g,{up,opacity,gasCodes});
  assert.deepEqual(actual.rgba,reference.rgba,'local projection equals actual head composition');
  rows.push({dpr,up,fraction,width:g.width,height:g.height,rgbaSha256:h.hash(actual.rgba),byteDifferences:0});
}
const output={evidenceClass:'exact byte comparison to unchanged composeNativeHeadMoon with controlled constant admitted background; no DOM/browser claim',productSources:h.provenance.modules,comparisons:rows.length,allByteIdentical:true,rows};
fs.writeFileSync(path.join(__dirname,'projection-verification.json'),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({comparisons:rows.length,allByteIdentical:true}));
