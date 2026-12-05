'use strict';
// Research instrumentation. Product modules are read and evaluated unchanged.
// The output is a local Moon patch under explicitly fixed composition inputs;
// it is not a browser capture or a full-terrain qualification.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'../../../../../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const units=['asset-digest','surface_v5','moon-detail','moon-calendar','moon-engine','moon-initial','moon-initial-compact','moon-precision','moon-first-paint'];
const sourcePaths=units.map(n=>'moon/src/'+n+'.mjs');
const geometryScaleDeclaration=read('src/native/index.html').match(/^const MOON_SCALE_MIN=.*?;$/m)[0];
const api=Function(sourcePaths.map(read).join('\n')+'\n'+geometryScaleDeclaration+'\nreturn {createInitialMoon,decodeCompactReceivers,canonicalScene,MOON_PROFILE,prefixSurface,boxSurface,joinLunarPixel,sampleField,composeNativeHeadMoon,phaseQuantum,canonicalFraction,nativeCalendarMoonScene,nativeHeadMoonGeometry};')();
const astronomy=read('real-sky/core/src/astronomy.mjs');
const finiteSource=astronomy.match(/^export function finite\(.*$/m)[0].replace(/^export /,'');
const photometry=read('vendor/real-sky/src/photometry.mjs');
const srgbSource=photometry.match(/^export function linearToSrgb\(.*$/m)[0].replace(/^export /,'');
const encodingPath='real-sky/native-encoding.mjs';
const encoding=read(encodingPath).replace(/^import .*\n/gm,'').replace(/^export /gm,'');
const encode=Function(finiteSource+'\n'+srgbSource+'\n'+encoding+'\nreturn encodeNativeFrame;')();
const cloudPath='real-sky/native-cloud-transfer.mjs';
const nativeCloudChannel=Function(read(cloudPath).replace(/^export /gm,'')+'\nreturn nativeCloudChannel;')();
const compact=fs.readFileSync(path.join(root,'moon/assets/initial-compact.bin'));
const encodingPin=JSON.parse(read('moon/initial-compact-manifest.json'));
const originalPin=JSON.parse(read('moon/initial-manifest.json'));
const decoded=api.decodeCompactReceivers(new Uint8Array(compact),encodingPin);
const initial=api.createInitialMoon(decoded,{...originalPin,sha256:encodingPin.decodedSha256});
const provenance={productCommit:'004339e4741a4478c49dc963489f4ad50f3cf20d',
  engine:'unchanged createInitialMoon; compact shipped receiver representation; initial-v5',
  materialSize:540,records:encodingPin.records,solarSamples:16,
  compactSha256:hash(compact),decodedSha256:hash(decoded),
  modules:Object.fromEntries([...sourcePaths,encodingPath,cloudPath,'real-sky/core/src/astronomy.mjs','vendor/real-sky/src/photometry.mjs','src/native/index.html'].map(p=>[p,hash(read(p))]))};
const B=.0416;
function render(fraction,waxing,signal,{D=104,Dmax=D}={}){
  const capture={fraction,waxing,timeScale:1,phaseDiameter:D,maximumPhaseDiameter:Dmax,phaseQuantum:api.phaseQuantum(D),physicalFraction:api.canonicalFraction(fraction,D)};
  const scene=api.nativeCalendarMoonScene({...capture,waxing:signal>=0},api.MOON_PROFILE);
  const nativeAlpha=Math.acos(2*fraction-1),target=Math.max(0,Math.min(Math.PI,nativeAlpha-(2*B/Dmax)*(1-1e-9)*signal));
  scene.sun=[Math.cos(target),(waxing?1:-1)*Math.sin(target),0];scene.fraction=(1+Math.cos(target))/2;scene.waxing=waxing;
  scene.leadSignal=signal;scene.leadDirection=Math.sign(signal);scene.requestedNativeFraction=fraction;
  let table,calendar;
  const result=initial.render(scene,(a,b)=>{table=a;calendar=b;});
  return {result,table,calendar,requestedAlpha:nativeAlpha,targetAlpha:target,D,Dmax,signal};
}
function renderRecordedScene(recorded,{D=104,Dmax=D}={}){
  // Restore only fake-VM receiver/profile admission fields. Original Sun and
  // fraction remain unchanged; this does not recreate a refined terrain tier.
  const scene={...recorded,size:540,profile:{...api.MOON_PROFILE}};
  let table,calendar;const result=initial.render(scene,(a,b)=>{table=a;calendar=b;});
  return {result,table,calendar,requestedAlpha:Math.acos(2*scene.requestedNativeFraction-1),targetAlpha:Math.acos(2*scene.fraction-1),D,Dmax,signal:scene.leadSignal??scene.leadDirection??null};
}
// D is the image rectangle; the product's nominal body is .96*D.
function geometry(D=104,shift=[0,0]){
  const x=shift[0],y=shift[1],left=Math.floor(x)-1,top=Math.floor(y)-1;
  return {x,y,w:D,h:D,left,top,width:Math.ceil(x+D)-left+1,height:Math.ceil(y+D)-top+1,dpr:1};
}
function geometryFromHead(moon,dpr){return api.nativeHeadMoonGeometry(moon,dpr);}
function gasFromCodes(codes,E){return codes.map(c=>{const s=c/255,v=s<=.04045?s/12.92:((s+.055)/1.055)**2.4;return -Math.log1p(-v)/E;});}
function project(rendered,g,{up=1,opacity=1,gasCodes=[4,8,16],direct=[0,0,0],cloud=[0,0,0,0],exposure=12}={}){
  const {result,table,calendar}=rendered,{width:W,height:H}=g,E=exposure,gas=gasFromCodes(gasCodes,E);
  const linear=new Float64Array(W*H*3),covered=new Uint8Array(W*H);
  const ss=result.surfaceSize/(.96*result.surfaceExtent),ox=result.surfaceSize/2-.5*ss,oy=ox;
  const stepX=ss/(g.w*g.dpr),stepY=ss/(g.h*g.dpr),startX=((g.left/g.dpr-g.x)/g.w)*ss+ox,startY=((g.top/g.dpr-g.y)/g.h)*ss+oy;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x,x0=startX+x*stepX,y0=startY+y*stepY;
    const sp=api.boxSurface(up===0?calendar:table,x0,y0,x0+stepX,y0+stepY),a=sp[3];
    if(a<=1e-10)continue;covered[i]=1;
    if(up>0&&up<1){const token=api.boxSurface(calendar,x0,y0,x0+stepX,y0+stepY);for(let k=0;k<3;k++)sp[k]=up*sp[k]+(1-up)*token[k];}
    const joined=api.joinLunarPixel({gas,direct,premult:[sp[0],sp[1],sp[2]],coverage:a,opacity,cloud:[0,0,0,0],exposure:E});
    for(let k=0;k<3;k++)linear[3*i+k]=nativeCloudChannel(joined[k],cloud[k],cloud[3],E);
  }
  const rgba=encode(linear,E);let coveredPixels=0;
  for(let i=0;i<covered.length;i++){rgba[4*i+3]=covered[i]?255:0;coveredPixels+=covered[i];}
  return {rgba,width:W,height:H,coveredPixels,geometry:g,composition:{up,opacity,gasCodes,direct,cloud,exposure}};
}
function difference(a,b){
  if(a.width!==b.width||a.height!==b.height)throw Error('comparison geometry');
  let maxCode=0,changedPixels=0,moreThanOnePixels=0,changedChannels=0,sumAbs=0,sumSquare=0,alphaChanges=0,maxAt=null;
  const histogram=Array(256).fill(0),box=[Infinity,Infinity,-Infinity,-Infinity];
  for(let i=0;i<a.rgba.length;i+=4){let changed=false,more=false;
    if(a.rgba[i+3]!==b.rgba[i+3])alphaChanges++;
    for(let k=0;k<3;k++){
      const d=Math.abs(a.rgba[i+k]-b.rgba[i+k]);histogram[d]++;sumAbs+=d;sumSquare+=d*d;
      if(d){changed=true;changedChannels++;}if(d>1)more=true;
      if(d>maxCode){maxCode=d;maxAt={x:(i/4)%a.width,y:Math.floor(i/4/a.width),channel:k,before:a.rgba[i+k],after:b.rgba[i+k]};}
    }
    if(changed){changedPixels++;const x=(i/4)%a.width,y=Math.floor(i/4/a.width);box[0]=Math.min(box[0],x);box[1]=Math.min(box[1],y);box[2]=Math.max(box[2],x);box[3]=Math.max(box[3],y);}if(more)moreThanOnePixels++;
  }
  return {maxCode,changedPixels,moreThanOnePixels,changedChannels,alphaChanges,maxAt,changedBounds:changedPixels?box:null,
    meanAbsCodePerCoveredChannel:sumAbs/(3*a.coveredPixels),rmsCodePerCoveredChannel:Math.sqrt(sumSquare/(3*a.coveredPixels)),coveredPixels:a.coveredPixels,
    changedPercentCovered:100*changedPixels/a.coveredPixels,histogram:histogram.map((count,code)=>({code,count})).filter(r=>r.count)};
}
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^(c&1?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function pngChunk(name,bytes){const type=Buffer.from(name),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(bytes.length);crc.writeUInt32BE(crc32(Buffer.concat([type,bytes])));return Buffer.concat([size,type,bytes,crc]);}
function writePng(filename,frame){const header=Buffer.alloc(13);header.writeUInt32BE(frame.width);header.writeUInt32BE(frame.height,4);header[8]=8;header[9]=6;const rows=Buffer.alloc((frame.width*4+1)*frame.height);for(let y=0;y<frame.height;y++)Buffer.from(frame.rgba.buffer,frame.rgba.byteOffset+y*frame.width*4,frame.width*4).copy(rows,y*(frame.width*4+1)+1);fs.writeFileSync(filename,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',header),pngChunk('IDAT',zlib.deflateSync(rows)),pngChunk('IEND',Buffer.alloc(0))]));}
function differenceFrame(a,b,gain=16){const rgba=new Uint8ClampedArray(a.rgba.length);for(let i=0;i<rgba.length;i+=4){for(let k=0;k<3;k++)rgba[i+k]=Math.min(255,Math.abs(a.rgba[i+k]-b.rgba[i+k])*gain);rgba[i+3]=255;}return {rgba,width:a.width,height:a.height};}
module.exports={root,api,provenance,render,renderRecordedScene,project,geometry,geometryFromHead,difference,writePng,differenceFrame,hash,B,encode,gasFromCodes};
