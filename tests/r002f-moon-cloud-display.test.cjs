'use strict';
// Actual Moon material sampling, cloud transfer and final encoding with a
// contained Canvas transport. R2FA2_MOON_NATIVE_CANVAS=1 additionally exercises
// the installed Node Canvas backend; neither mode claims browser qualification.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),sourceRoot=process.env.R2FA2_MOON_SOURCE_ROOT||root;
const detailSource=fs.readFileSync(path.join(sourceRoot,'moon/src/moon-detail.mjs'),'utf8');
const nativeSource=fs.readFileSync(path.join(sourceRoot,'moon/src/moon-native.mjs'),'utf8');
const nativeCanvas=process.env.R2FA2_MOON_NATIVE_CANVAS==='1'?require('@napi-rs/canvas'):null;
const modules=Promise.all(['native-cloud-transfer.mjs','native-host.mjs'].map(name=>import(pathToFileURL(path.join(root,'real-sky',name)))));

function field(width,height,colour){const rgba=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++)rgba.set(typeof colour==='function'?colour(x,y):colour,4*(y*width+x));return rgba;}
// Independent viewport-to-logical-grid oracle. Samples outside the supplied
// row support are transparent. Canvas interpolation uses premultiplied alpha.
function planeAt(plane,x,y){
 if(x<0||x>=plane.width||y<0||y>=plane.rows)return [0,0,0,0];
 const px=Math.max(0,Math.min(plane.width-1,x-.5)),py=Math.max(0,Math.min(plane.rows-1,y-.5));
 const ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy,out=[0,0,0,0];
 for(const [dx,dy,w]of [[0,0,(1-fx)*(1-fy)],[1,0,fx*(1-fy)],[0,1,(1-fx)*fy],[1,1,fx*fy]]){
  const i=4*(Math.min(plane.rows-1,iy+dy)*plane.width+Math.min(plane.width-1,ix+dx)),a=plane.rgba[i+3]/255;
  out[3]+=w*a;for(let k=0;k<3;k++)out[k]+=w*a*plane.rgba[i+k];
 }
 if(out[3])for(let k=0;k<3;k++)out[k]=Math.round(out[k]/out[3]);out[3]=Math.round(out[3]*255);return out;
}

function canvasTransport(state){
 let width=1,height=1,bytes=new Uint8ClampedArray(4);
 const cv={style:{},isConnected:false,setAttribute(){},remove(){this.isConnected=false;},getContext(){return cx;}};
 Object.defineProperties(cv,{width:{get:()=>width,set:n=>{width=n;bytes=new Uint8ClampedArray(width*height*4);}},height:{get:()=>height,set:n=>{height=n;bytes=new Uint8ClampedArray(width*height*4);}}});
 const cx={filter:'none',globalCompositeOperation:'source-over',globalAlpha:1,resetTransform(){},
  clearRect(){bytes.fill(0);},createLinearGradient(){return {addColorStop(){}};},fillRect(){},
  getImageData(x,y,w,h){const data=new Uint8ClampedArray(w*h*4);for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(x+i>=0&&y+j>=0&&x+i<width&&y+j<height)data.set(bytes.subarray(4*((y+j)*width+x+i),4*((y+j)*width+x+i+1)),4*(j*w+i));return {data,width:w,height:h};},
  putImageData(image,x=0,y=0){for(let j=0;j<image.height;j++)for(let i=0;i<image.width;i++)if(x+i>=0&&y+j>=0&&x+i<width&&y+j<height)bytes.set(image.data.subarray(4*(j*image.width+i),4*(j*image.width+i+1)),4*((y+j)*width+x+i));},
  drawImage(source,dx,dy,dw=source.width,dh=source.height){
   const plane={rgba:source.getContext('2d').getImageData(0,0,source.width,source.height).data,width:source.width,rows:source.height};
   for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if(x+.5<dx||x+.5>=dx+dw||y+.5<dy||y+.5>=dy+dh)continue;
    bytes.set(planeAt(plane,(x+.5-dx)*source.width/dw,(y+.5-dy)*source.height/dh),4*(y*width+x));
   }
  }};
 return cv;
}

async function harness({source=detailSource,dpr=1,rect={left:11.25,top:7.5,width:160,height:200},moon={x:51.25,y:47.5,w:64,h:64},raw=[230,20,40,240]}={}){
 const [transfer,encoding]=await modules;
 const s={rect,moon,dpr,raw,canvases:[],writes:[],rawReads:0,rawDraws:0,masked:0,draws:[],surface:null};
 const Image=nativeCanvas?.ImageData??class {constructor(data,width,height){Object.assign(this,{data,width,height});}};
 function create(){
  const cv=nativeCanvas?nativeCanvas.createCanvas(1,1):canvasTransport(s);
  cv.style={};cv.setAttribute=()=>{};cv.remove=()=>{cv.isConnected=false;};
  const cx=cv.getContext('2d'),put=cx.putImageData.bind(cx),draw=cx.drawImage.bind(cx),fill=cx.fillRect.bind(cx);
  cx.putImageData=(image,...args)=>{put(image,...args);if(cv.className==='moon-detail-canvas')s.writes.push({width:cv.width,height:cv.height,rgba:new Uint8ClampedArray(image.data),style:{...cv.style}});};
  cx.drawImage=(image,...args)=>{s.draws.push({source:image,args,filter:cx.filter});if(image===s.rawCanvas)s.rawDraws++;draw(image,...args);};
  cx.fillRect=(...args)=>{if(cx.globalCompositeOperation==='destination-in')s.masked++;fill(...args);};
  s.canvases.push(cv);return cv;
 }
 const rawCanvas=nativeCanvas?nativeCanvas.createCanvas(16,20):canvasTransport(s);rawCanvas.width=16;rawCanvas.height=20;
 rawCanvas.getBoundingClientRect=()=>({...s.rect,bottom:s.rect.top+s.rect.height});s.rawCanvas=rawCanvas;
 function setRaw(colour){s.raw=colour;rawCanvas.getContext('2d').putImageData(new Image(field(16,20,colour),16,20),0,0);}
 setRaw(raw);
 const classes=new Set(['moon-ready','real-sky-composed']);
 const sky={after(cv){cv.previousSibling=sky;cv.isConnected=true;}};
 const card={clientLeft:0,clientTop:0,offsetWidth:160,offsetHeight:200,classList:{contains:x=>classes.has(x)},getBoundingClientRect:()=>s.rect,querySelector:()=>sky,prepend(cv){cv.isConnected=true;}};
 const photo={getScreenCTM:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),getAttribute:n=>({x:s.moon.x,y:s.moon.y,width:s.moon.w,height:s.moon.h})[n]};
 const group={},features={},disc={classList:{contains:()=>true}},base={getBoundingClientRect:()=>s.rect};
 const nodes={'.c':card,'.mphoto':photo,'.moon':group,'.mfeatures':features,'.moon-mask-disc':disc,'.real-sky-canvas':base,'.real-sky-preview':base};
 const context={document:{querySelector:n=>{if(n==='.cloudcanvas'){s.rawReads++;return rawCanvas;}return nodes[n];},createElement:tag=>{assert.equal(tag,'canvas');return create();}},
  window:{SalahMoonRuntime:{surface:()=>s.surface,presentationUp:1}},getComputedStyle:n=>({opacity:1,filter:n===rawCanvas?'blur(1.4px)':'none'}),
  performance,Float64Array,Uint8Array,Uint8ClampedArray,ImageData:Image,...transfer,get devicePixelRatio(){return s.dpr;}};
 const api=vm.runInNewContext(source+'\nstartMoonDetail();',context);
 const size=16;const surface={identity:'selected-cloud-surface',size,extent:1,linear:new Float64Array(size*size*3),coverage:new Float64Array(size*size).fill(1)};
 s.surface=surface;api.adopt(surface);
 const raster={width:16,height:20,effectiveExposure:24,skyBackgroundLinear:new Float64Array(16*20*3).fill(.02),stellarLinear:new Float64Array(16*20*3),diffusePhysicalLinear:new Float64Array(16*20*3)};
 const frame={preview:false,current:()=>true,raster};
 return {s,api,frame,setRaw,compose(cloudDisplay,selectedFrame=frame){api.compose(selectedFrame,encoding.encodeNativeDisplay,cloudDisplay);return s.writes.at(-1);},
  encode:encoding.encodeNativeDisplay,channel:transfer.nativeCloudChannel,dispose:()=>api.dispose()};
}

function assertSelected(h,plane,message){
 const result=h.compose(plane),{s}=h,left=Math.floor(s.moon.x*s.dpr)-1,top=Math.floor(s.moon.y*s.dpr)-1;
 assert(result,message+': visible lunar bytes');let checked=0,clear=0,cloudy=0;
 for(let y=0;y<result.height;y++)for(let x=0;x<result.width;x++){
  const i=4*(y*result.width+x);if(result.rgba[i+3]!==255)continue;
  const gx=((left+x+.5)/s.dpr-s.rect.left)*plane.width/s.rect.width,gy=((top+y+.5)/s.dpr-s.rect.top)*plane.height/s.rect.height;
  // Skip only fractional capture-boundary coverage for the Node backend: its
  // rasterizer antialiases that edge. Interior and fully unsupported rows stay exact.
  if(nativeCanvas&&(Math.abs(gy-plane.rows)<plane.height/s.rect.height/s.dpr||Math.abs(gx)<plane.width/s.rect.width/s.dpr))continue;
  const colour=planeAt(plane,gx,gy),linear=Float64Array.from(colour.slice(0,3),(code)=>h.channel(.02,code,colour[3]/255,24)),expected=h.encode(linear,24);
  for(let k=0;k<3;k++)assert(Math.abs(result.rgba[i+k]-expected[k])<=(nativeCanvas?2:0),message+': encoded channel at '+[x,y,k]+' got '+result.rgba[i+k]+' expected '+expected[k]);
  checked++;if(colour[3])cloudy++;else clear++;
 }
 assert(checked>30,message+': enough real lunar pixels inspected');return {clear,cloudy};
}

for(const kind of ['held','clear'])test('Moon encoded pixels use selected '+kind+' capture instead of hidden raw B',async t=>{
 const h=await harness();t.after(h.dispose);const plane={rgba:field(16,20,kind==='held'?[30,160,90,120]:[0,0,0,0]),width:16,height:20,rows:20};
 assertSelected(h,plane,kind);assert.equal(h.s.rawReads,0,'selected cloud source must not inspect raw B');assert.equal(h.s.rawDraws,0);assert.equal(h.s.masked,0,'already filtered and masked capture cannot receive another native mask');
 assert(h.s.draws.every(draw=>draw.filter==='none'),'selected capture cannot receive another blur');
});

for(const dpr of [1,2])for(const offset of [0,13.25])test('selected cloud projection uses sky coordinates, DPR '+dpr+', offset '+offset+' and row cutoff',async t=>{
 const rect={left:offset,top:offset+.5,width:160,height:200},moon={x:offset+40.25,y:offset+55.5,w:64,h:64};
 const h=await harness({dpr,rect,moon});t.after(h.dispose);
 const plane={rgba:field(16,9,(x,y)=>[30+8*x,50+10*y,140,90+3*x]),width:16,height:20,rows:9};
 const counts=assertSelected(h,plane,'projection');assert(counts.cloudy>30&&counts.clear>30,'Moon spans real selected and unsupported clear rows');
});

test('selected capture cache is single-entry and clear/dispose release it',async t=>{
 const h=await harness();t.after(h.dispose);const planes=[];
 for(let i=0;i<12;i++){const p={rgba:field(16,20,[30+i,160,90,120]),width:16,height:20,rows:20};planes.push(p);h.compose(p);}
 assert.equal(h.s.canvases.length,3,'one lunar output, one cutout, one reusable selected plane');
 const borrowed=h.s.draws.at(-1).source;h.api.clear();h.compose(planes.at(-1));
 assert.equal(h.s.canvases.length,4,'clear releases the borrowed canvas/reference and next use acquires one');assert.notEqual(h.s.draws.at(-1).source,borrowed);
 const writes=h.s.writes.length;h.api.dispose();h.compose(planes[0]);assert.equal(h.s.writes.length,writes);assert.equal(h.api.state.visible,false);
});

test('ordinary null capture keeps existing raw-cloud encoded bytes and projection-cache behavior',async t=>{
 const original=fs.readFileSync(path.join(root,'tests/fixtures/moon-detail-pre-cache.mjs'),'utf8');
 const a=await harness({source:original}),b=await harness();t.after(a.dispose);t.after(b.dispose);
 for(const raw of [[230,20,40,240],[80,100,130,120],[0,0,0,0]]){
  a.setRaw(raw);b.setRaw(raw);assert.deepEqual(b.compose(null).rgba,a.compose(null).rgba,'ordinary raw branch exact bytes');
 }
 assert.equal(b.s.canvases.length,2,'ordinary path never creates selected-source storage');
 const writes=b.s.writes.length;b.compose(null);assert.equal(b.s.writes.length,writes,'same frame/raw cloud preserves existing skip');
});

test('actual Moon runtime detail wrapper forwards the selected cloud input unchanged',()=>{
 const begin=nativeSource.indexOf(' const detail=(inner=>'),end=nativeSource.indexOf('\n let registered=',begin);assert(begin>=0&&end>begin);
 const calls=[],frame={},encode=()=>{},cloudDisplay={rgba:new Uint8ClampedArray(4),width:1,height:1,rows:1};let presents=0;
 const inner={compose(...args){calls.push(args);return 17;},state:{},dispose(){},clear(){}};
 const detail=vm.runInNewContext(nativeSource.slice(begin,end)+'\ndetail;',{startMoonDetail:()=>inner,presentForCompose:()=>presents++});
 assert.equal(detail.compose(frame,encode,cloudDisplay),17);assert.equal(calls[0][0],frame);assert.equal(calls[0][1],encode);assert.equal(calls[0][2],cloudDisplay);assert.equal(presents,1);
});

test('defect seed ignoring selected cloud input is killed by actual encoded Moon pixels',async t=>{
 const marker='function compose(frame,encode,cloudDisplay=null){';assert(detailSource.includes(marker),'selected source owner exists');
 const bad=detailSource.replace(marker,marker+'cloudDisplay=null;');const h=await harness({source:bad});t.after(h.dispose);
 const plane={rgba:field(16,20,[0,0,0,0]),width:16,height:20,rows:20};
 assert.throws(()=>assertSelected(h,plane,'ignored selected cloud'),/encoded channel/);
});

for(const lane of ['preview','refined'])test('actual '+lane+' publisher supplies held and clear Moon captures with the matching Sun pair',async t=>{
 const {hostRig}=require('./r002f-display-fixture.cjs');
 const file=lane==='refined'?'native-host.mjs':'native-preview-host.mjs';
 const source=sourceRoot===root?{}:{[lane]:fs.readFileSync(path.join(sourceRoot,'real-sky',file),'utf8')};
 const r=await hostRig({lanes:[lane],source});t.after(()=>r.dispose());await r.run(1000);
 const calls=[],original=r.window.SalahMoonDetail.compose;
 r.window.SalahMoonDetail.compose=(frame,encode,plane)=>{original(frame,encode,plane);calls.push({t:r.now,plane});};
 await r.run(1300);assert(calls.some(call=>call.plane==null),'ordinary publication preserves null input fast path');
 r.state.alpha=150;r.state.decodeMs=Infinity;await r.run(1700);
 const held=calls.filter(call=>call.t>=1400&&call.plane?.rgba[3]===120);assert(held.length,'held A is forwarded while hidden raw B is150');
 for(const {plane}of held){assert.equal(plane.width,325);assert.equal(plane.height,530);assert.equal(plane.rgba.length,plane.width*plane.rows*4);}
 assert.equal(r.latest(lane).maskAlpha,120);assert.deepEqual(held.at(-1).plane.rgba,r.window.SalahSkyDisplay.pairRecord.cloudRGBA);
 await r.run(7000);const clear=calls.filter(call=>call.t>=6500&&call.plane&&call.plane.rgba.every((v,i)=>i%4!==3||v===0));
 assert(clear.length,'forced clear capture is forwarded while raw B remains150');assert.equal(r.latest(lane).maskAlpha,0);assert.equal(r.state.alpha,150);
 assert.deepEqual(clear.at(-1).plane.rgba,r.window.SalahSkyDisplay.pairRecord.cloudRGBA);
});
