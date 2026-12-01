'use strict';
// Pure, offline measurement functions. A synthetic control qualifies an instrument,
// never a browser scene. Callers retain the original pixels and all failure records.
const zlib=require('node:zlib');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const finite=x=>typeof x==='number'&&Number.isFinite(x);
// Each aggregate owns this ledger, including direct archive replays. A unit
// acquires its own admissible inputs, pure-adjudicates, then synchronously
// publishes FAIL before the next unit may read. Completion errors never replace
// a prior observation; only an explicitly complete aggregate may grant PASS.
function observationProtocol({onFailure=null}={}){
  const failures=[],completionErrors=[],units=[],seen=new Set();
  const sync=(value,phase)=>{if(value&&typeof value.then==='function')throw Error(phase+' must be synchronous');return value;};
  const error=(unit,cause,phase='acquire')=>{const entry={unit,phase,message:String(cause?.message??cause)};completionErrors.push(entry);return entry;};
  function observe(unit,result){
    sync(result,'observation adjudication');
    if(result?.completionErrors)for(const e of result.completionErrors)error(unit+'/'+(e.unit??'completion'),e.message,e.phase??'completion');
    if(result?.verdict==='FAIL'){
      const reason=result.reason??result.scope??'admitted observation failed',key=unit+'\0'+reason;
      if(!seen.has(key)){seen.add(key);const failure={unit,verdict:'FAIL',reason,...(result.id?{id:result.id}:{})};failures.push(failure);
        // The local verdict is durable within the returned result even when an
        // external checkpoint sink itself fails. That failure is explicit.
        try{sync(onFailure?.(failure),'failure publication');}catch(e){error(unit,e,'publish');}
      }
    }
    return result;
  }
  function unit(name,acquire,adjudicate=value=>value){
    let input;try{input=sync(acquire(),'unit acquisition');}catch(e){error(name,e);units.push({unit:name,complete:false});return undefined;}
    try{const result=observe(name,sync(adjudicate(input),'unit adjudication'));units.push({unit:name,complete:true,verdict:result?.verdict??null});return result;}
    catch(e){error(name,e,'adjudicate');units.push({unit:name,complete:false});return undefined;}
  }
  function summary({complete=false,limited=false}={}){const admittedComplete=complete===true&&!completionErrors.length;return{verdict:failures.length?'FAIL':admittedComplete&&!limited?'PASS':'INCONCLUSIVE',complete:admittedComplete,failures:[...failures],completionErrors:[...completionErrors],units:[...units]};}
  return{unit,observe,error,summary,failures,completionErrors,units};
}
function checkImage(im,name='image'){if(!im||!Number.isInteger(im.width)||!Number.isInteger(im.height)||im.width<1||im.height<1||im.data?.length!==im.width*im.height*4)throw Error('missing or invalid '+name);return im;}
function sameImages(a,b,c){checkImage(a,'baseline');checkImage(b,'control');if(c)checkImage(c,'candidate');for(const p of [b,c].filter(Boolean))if(a.width!==p.width||a.height!==p.height)throw Error('image dimensions differ');}
const CRC=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function crc32(b){let c=0xffffffff;for(const v of b)c=CRC[(c^v)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
const SIGNATURE=Buffer.from([137,80,78,71,13,10,26,10]);
function encodePng(im){checkImage(im);const chunk=(name,payload)=>{const type=Buffer.from(name),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(payload.length);crc.writeUInt32BE(crc32(Buffer.concat([type,payload])));return Buffer.concat([len,type,payload,crc]);};const header=Buffer.alloc(13);header.writeUInt32BE(im.width);header.writeUInt32BE(im.height,4);header[8]=8;header[9]=6;const rows=Buffer.alloc((im.width*4+1)*im.height);for(let y=0;y<im.height;y++)Buffer.from(im.data.buffer,im.data.byteOffset+y*im.width*4,im.width*4).copy(rows,y*(im.width*4+1)+1);return Buffer.concat([SIGNATURE,chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);}
function decodePng(bytes){const b=Buffer.from(bytes);if(!b.subarray(0,8).equals(SIGNATURE))throw Error('invalid PNG signature');let width,height,channels,type,ended=false;const chunks=[];for(let off=8;off<b.length;){if(off+12>b.length)throw Error('truncated PNG');const len=b.readUInt32BE(off),end=off+12+len;if(end>b.length)throw Error('truncated PNG chunk');const name=b.toString('ascii',off+4,off+8),payload=b.subarray(off+8,off+8+len);if(crc32(b.subarray(off+4,off+8+len))!==b.readUInt32BE(off+8+len))throw Error('PNG CRC checksum mismatch');if(name==='IHDR'){width=payload.readUInt32BE(0);height=payload.readUInt32BE(4);type=payload[9];channels=({0:1,2:3,4:2,6:4})[type];if(payload[8]!==8||!channels||payload[10]||payload[11]||payload[12])throw Error('unsupported PNG encoding');if(!(width>0&&height>0&&width*height<20000000))throw Error('unsafe PNG dimensions');}else if(name==='IDAT')chunks.push(payload);else if(name==='IEND')ended=true;off=end;}if(!ended||!width||!chunks.length)throw Error('incomplete PNG');const raw=zlib.inflateSync(Buffer.concat(chunks)),stride=width*channels;if(raw.length!==(stride+1)*height)throw Error('PNG decoded length mismatch');const data=new Uint8Array(width*height*4),prev=new Uint8Array(stride);for(let y=0;y<height;y++){const filter=raw[y*(stride+1)],row=new Uint8Array(stride);for(let x=0;x<stride;x++){const a=x>=channels?row[x-channels]:0,up=prev[x],ul=x>=channels?prev[x-channels]:0;let pred=0;if(filter===1)pred=a;else if(filter===2)pred=up;else if(filter===3)pred=Math.floor((a+up)/2);else if(filter===4){const p=a+up-ul,pa=Math.abs(p-a),pb=Math.abs(p-up),pc=Math.abs(p-ul);pred=pa<=pb&&pa<=pc?a:pb<=pc?up:ul;}else if(filter!==0)throw Error('unknown PNG filter');row[x]=(raw[y*(stride+1)+1+x]+pred)&255;}for(let x=0;x<width;x++){const i=(y*width+x)*4,j=x*channels;if(type===0||type===4){data[i]=data[i+1]=data[i+2]=row[j];data[i+3]=type===4?row[j+1]:255;}else{data[i]=row[j];data[i+1]=row[j+1];data[i+2]=row[j+2];data[i+3]=type===6?row[j+3]:255;}}prev.set(row);}return{width,height,data};}
function rgbaAt(im,x,y){x=Math.max(0,Math.min(im.width-1,x));y=Math.max(0,Math.min(im.height-1,y));const ix=Math.floor(x),iy=Math.floor(y),jx=Math.min(ix+1,im.width-1),jy=Math.min(iy+1,im.height-1),fx=x-ix,fy=y-iy;return[0,1,2,3].map(k=>im.data[(iy*im.width+ix)*4+k]*(1-fx)*(1-fy)+im.data[(iy*im.width+jx)*4+k]*fx*(1-fy)+im.data[(jy*im.width+ix)*4+k]*(1-fx)*fy+im.data[(jy*im.width+jx)*4+k]*fx*fy);}
function translateImage(im,dx,dy){checkImage(im);const data=new Uint8Array(im.data.length);for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)data.set(rgbaAt(im,x-dx,y-dy).map(Math.round),(y*im.width+x)*4);return{width:im.width,height:im.height,data};}
function crop(im,box,scale=1){checkImage(im);let [x,y,w,h]=box.map(v=>Math.round(v*scale));if(x<0||y<0||w<1||h<1||x+w>im.width||y+h>im.height)throw Error('crop exceeds archived image');const data=new Uint8Array(w*h*4);for(let j=0;j<h;j++)data.set(im.data.subarray(((y+j)*im.width+x)*4,((y+j)*im.width+x+w)*4),j*w*4);return{width:w,height:h,data};}
function enlarge(im,factor=8){checkImage(im);const data=new Uint8Array(im.width*im.height*factor*factor*4),width=im.width*factor,height=im.height*factor;for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=(Math.floor(y/factor)*im.width+Math.floor(x/factor))*4;data.set(im.data.subarray(p,p+4),(y*width+x)*4);}return{width,height,data};}
function roundedDistance(x,y,card,r){const [left,top,w,h]=card,qx=Math.abs(x-left-w/2)-(w/2-r),qy=Math.abs(y-top-h/2)-(h/2-r);return Math.hypot(Math.max(qx,0),Math.max(qy,0))+Math.min(Math.max(qx,qy),0)-r;}
function regionMasks({width,height,dpr,card,radius=28,boxes={}}){if(![width,height,dpr,radius,...card].every(finite)||dpr<=0)throw Error('invalid region geometry');const names=['cornerRing','straightBorder','outside','shadow','edgeBand','sky','glass','header','footer','arc'];const masks=Object.fromEntries(names.map(n=>[n,new Uint8Array(width*height)]));const [l,t,w,h]=card;const inside=(x,y,rect)=>x>=rect[0]&&y>=rect[1]&&x<rect[0]+rect[2]&&y<rect[1]+rect[3];for(let y=0;y<height;y++)for(let x=0;x<width;x++){const cx=(x+.5)/dpr,cy=(y+.5)/dpr,i=y*width+x,d=roundedDistance(cx,cy,card,radius),corner=(cx<l+radius||cx>l+w-radius)&&(cy<t+radius||cy>t+h-radius);masks.cornerRing[i]=d<=0&&d>=-1.5&&corner?1:0;masks.straightBorder[i]=d<=0&&d>=-1&&!corner?1:0;masks.outside[i]=d>0?1:0;masks.shadow[i]=d>0&&d<=60?1:0;masks.edgeBand[i]=inside(cx,cy,[l,t,w,h])&&(cx-l<Math.ceil(2*dpr)/dpr||l+w-cx<Math.ceil(2*dpr)/dpr||cy-t<Math.ceil(2*dpr)/dpr||t+h-cy<Math.ceil(2*dpr)/dpr)?1:0;let covered=false;for(const name of ['glass','header','footer','arc']){const yes=(boxes[name]||[]).some(b=>inside(cx,cy,b));masks[name][i]=yes?1:0;covered||=yes;}masks.sky[i]=d<-1.5&&!covered?1:0;}return masks;}
function percentile(a,p){if(!a.length)return null;const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor((s.length-1)*p))];}
function statistics(a){if(!a.length)throw Error('empty measurement region');const histogram=new Array(256).fill(0);let sum=0,max=0,changed=0;for(const v of a){sum+=v;max=Math.max(max,v);if(v)changed++;histogram[Math.min(255,Math.round(v))]++;}return{count:a.length,mean:sum/a.length,p99:percentile(a,.99),max,changed,histogram};}
function comparePixels({baseline,control,candidate,masks,field=null,pointSources=[],moon=null,layoutReverted=null}){sameImages(baseline,control,candidate);if(layoutReverted)sameImages(baseline,layoutReverted);if(!masks||!Object.keys(masks).length)throw Error('missing regions');const n=baseline.width*baseline.height,diff=new Uint8Array(n),noise=new Uint8Array(n),regions={};for(let i=0;i<n;i++)for(let k=0;k<3;k++){diff[i]=Math.max(diff[i],Math.abs(candidate.data[4*i+k]-baseline.data[4*i+k]));noise[i]=Math.max(noise[i],Math.abs(control.data[4*i+k]-baseline.data[4*i+k]));}for(const [name,mask]of Object.entries(masks)){if(mask.length!==n)throw Error('invalid region mask '+name);const values=[],nv=[];for(let i=0;i<n;i++)if(mask[i]){values.push(diff[i]);nv.push(noise[i]);}if(!values.length){regions[name]={count:0,missing:true};continue;}const noiseStats=statistics(nv);regions[name]={...statistics(values),controlMax:noiseStats.max,control:noiseStats};}const excess=[],unattributed=[];for(let i=0;i<n;i++){const regionsAbove=Object.keys(regions).filter(name=>masks[name][i]&&diff[i]>regions[name].controlMax);if(!regionsAbove.length)continue;const x=i%baseline.width,y=Math.floor(i/baseline.width),env=Math.min(...regionsAbove.map(name=>regions[name].controlMax));let attribution=null,residual=null,displacement=null;if(masks.cornerRing?.[i])attribution='inner-rounded-corner-ring';if(!attribution&&pointSources.some(p=>Math.hypot(x-p.x,y-p.y)<=p.radius&&finite(p.baselineExcess)&&finite(p.candidateExcess)&&p.baselineExcess>8&&p.candidateExcess>8&&p.motionBound<=1))attribution='measured-point-source';if(!attribution&&field&&masks.sky?.[i]){const [bx,by,bw,bh]=field.baseline,[cx,cy,cw,ch]=field.candidate,scale=field.dpr;if(![bx,by,bw,bh,cx,cy,cw,ch,scale].every(finite)||Math.min(bw,bh,cw,ch,scale)<=0)throw Error('invalid shift field');const cssX=(x+.5)/scale,cssY=(y+.5)/scale,sx=bx+(cssX-cx)*bw/cw,sy=by+(cssY-cy)*bh/ch;displacement=[cssX-sx,cssY-sy];const predicted=rgbaAt(baseline,sx*scale-.5,sy*scale-.5);residual=Math.max(...[0,1,2].map(k=>Math.abs(candidate.data[4*i+k]-Math.round(predicted[k]))));if(Math.max(...displacement.map(Math.abs))<=1+1e-9&&residual<=env+1e-6)attribution='measured-layout-shift';}if(!attribution&&layoutReverted&&field&&!masks.outside?.[i]&&!masks.straightBorder?.[i]){const [bx,by,bw,bh]=field.baseline,[cx,cy,cw,ch]=field.candidate,scale=field.dpr,px=(x+.5)/scale,py=(y+.5)/scale,dx=px-(bx+(px-cx)*bw/cw),dy=py-(by+(py-cy)*bh/ch);residual=Math.max(...[0,1,2].map(k=>Math.abs(layoutReverted.data[4*i+k]-baseline.data[4*i+k])));if(Math.max(Math.abs(dx),Math.abs(dy))<=1+1e-9&&residual<=env)attribution='measured-layout-reversal';}if(!attribution&&moon&&Math.abs(Math.hypot(x-moon.cx,y-moon.cy)-moon.r)<=1&&moon.residualAt){residual=moon.residualAt(x,y);if(residual<=env&&moon.motionBound<=1)attribution='measured-moon-limb';}const p={x,y,delta:diff[i],controlEnvelope:env,regions:regionsAbove,attribution,...(residual==null?{}:{residual}),...(displacement?{displacement}: {})};excess.push(p);if(!attribution)unattributed.push(p);}return{metric:'maximum absolute RGB code difference',regions,excess,unattributed,verdict:unattributed.length?'FAIL':'PASS'};}
function luminance(im){checkImage(im);return Float64Array.from({length:im.width*im.height},(_,i)=>.2126*im.data[i*4]+.7152*im.data[i*4+1]+.0722*im.data[i*4+2]);}
function solve(matrix,rhs){const n=rhs.length,a=matrix.map((row,i)=>[...row,rhs[i]]);for(let col=0;col<n;col++){let p=col;for(let r=col+1;r<n;r++)if(Math.abs(a[r][col])>Math.abs(a[p][col]))p=r;if(Math.abs(a[p][col])<1e-10)throw Error('singular fit');[a[col],a[p]]=[a[p],a[col]];const d=a[col][col];for(let j=col;j<=n;j++)a[col][j]/=d;for(let r=0;r<n;r++)if(r!==col){const f=a[r][col];for(let j=col;j<=n;j++)a[r][j]-=f*a[col][j];}}return a.map(row=>row[n]);}
function fitGaussianPeak(im,{box=[0,0,im.width,im.height],background=null}={}){checkImage(im);const [l,t,w,h]=box,lum=luminance(im),values=[];for(let y=Math.max(0,t);y<Math.min(im.height,t+h);y++)for(let x=Math.max(0,l);x<Math.min(im.width,l+w);x++)values.push(lum[y*im.width+x]);if(values.length<12)return{valid:false,reason:'insufficient fit pixels'};const bg=background??percentile(values,.03),max=Math.max(...values),matrix=Array.from({length:6},()=>new Array(6).fill(0)),rhs=new Array(6).fill(0),samples=[];for(let y=Math.max(0,t);y<Math.min(im.height,t+h);y++)for(let x=Math.max(0,l);x<Math.min(im.width,l+w);x++){const v=lum[y*im.width+x]-bg;if(v<Math.max(3,(max-bg)*.04)||v>(max-bg)*.995)continue;const xx=x-l,yy=y-t,row=[1,xx,yy,xx*xx,xx*yy,yy*yy],target=Math.log(v);samples.push({row,target,x,y});for(let i=0;i<6;i++){rhs[i]+=row[i]*target;for(let j=0;j<6;j++)matrix[i][j]+=row[i]*row[j];}}try{const c=solve(matrix,rhs),den=4*c[3]*c[5]-c[4]*c[4],x=(c[4]*c[2]-2*c[5]*c[1])/den+l,y=(c[4]*c[1]-2*c[3]*c[2])/den+t,rms=Math.sqrt(samples.reduce((s,p)=>s+(p.row.reduce((v,r,i)=>v+r*c[i],0)-p.target)**2,0)/samples.length);return{valid:finite(x)&&finite(y)&&den>0&&c[3]<0&&c[5]<0&&rms<.25,x,y,logRms:rms,background:bg,pixels:samples.length,model:'log-quadratic 2-D peak; no clipped centroid'};}catch(e){return{valid:false,reason:e.message};}}
function fitMoonLimb(im,nominal){checkImage(im);const {cx,cy,r}=nominal;if(![cx,cy,r].every(finite)||r<=2)return{valid:false,reason:'missing Moon geometry'};const lum=luminance(im),points=[];const sample=(x,y)=>{const a=rgbaAt(im,x,y);return .2126*a[0]+.7152*a[1]+.0722*a[2];};for(let a=0;a<360;a+=3){const ang=a*Math.PI/180,co=Math.cos(ang),si=Math.sin(ang);let best={score:0};for(let radial=r-4;radial<=r+4;radial+=.2){const x=cx+radial*co,y=cy+radial*si;if(x<2||x>=im.width-2||y<2||y>=im.height-2)continue;const score=Math.abs(sample(x+.6*co,y+.6*si)-sample(x-.6*co,y-.6*si));if(score>best.score)best={x,y,score};}if(best.score>2)points.push(best);}if(points.length<24)return{valid:false,reason:'limb not resolved',points:points.length};try{const matrix=Array.from({length:3},()=>new Array(3).fill(0)),rhs=[0,0,0];for(const p of points){const row=[2*p.x,2*p.y,1],v=p.x*p.x+p.y*p.y;for(let i=0;i<3;i++){rhs[i]+=row[i]*v;for(let j=0;j<3;j++)matrix[i][j]+=row[i]*row[j];}}const [x,y,c]=solve(matrix,rhs),radius=Math.sqrt(c+x*x+y*y),rms=Math.sqrt(points.reduce((s,p)=>s+(Math.hypot(p.x-x,p.y-y)-radius)**2,0)/points.length);return{valid:finite(radius)&&rms<1,x,y,r:radius,rms,points:points.length,model:'radial edge samples followed by fitted circle'};}catch(e){return{valid:false,reason:e.message};}}
function fitHorizon(im,{box}){checkImage(im);const [l,t,w,h]=box,lum=luminance(im),profile=[];for(let y=Math.max(1,Math.floor(t));y<Math.min(im.height-1,t+h);y++){let score=0;for(let x=Math.max(1,Math.floor(l));x<Math.min(im.width-1,l+w);x++)score+=Math.max(0,lum[y*im.width+x]-(lum[(y-1)*im.width+x]+lum[(y+1)*im.width+x])/2);profile.push({y,score});}profile.sort((a,b)=>b.score-a.score);return profile[0]?.score>1?{valid:true,...profile[0],model:'horizontal dashed-row contrast'}:{valid:false,reason:'horizon raster row not resolved'};}
function estimateShift(reference,moved,{box=[3,3,reference.width-6,reference.height-6],maxShift=2}={}){sameImages(reference,moved);const [l,t,w,h]=box;if(w<4||h<4)throw Error('cloud shift region too small');function loss(dx,dy){let total=0,n=0;for(let y=Math.ceil(t);y<t+h;y+=2)for(let x=Math.ceil(l);x<l+w;x+=2){if(x-dx<1||y-dy<1||x-dx>=reference.width-2||y-dy>=reference.height-2)continue;const v=rgbaAt(reference,x-dx,y-dy),j=(y*moved.width+x)*4;for(let k=0;k<3;k++){total+=(moved.data[j+k]-v[k])**2;n++;}}return n?total/n:Infinity;}let dx=0,dy=0,best=loss(0,0);for(let step=.5;step>=.0078125;step/=2){let changed=true,it=0;while(changed&&it++<20){changed=false;for(const [sx,sy]of [[step,0],[-step,0],[0,step],[0,-step],[step,step],[-step,-step],[step,-step],[-step,step]]){const x=dx+sx,y=dy+sy;if(Math.abs(x)>maxShift||Math.abs(y)>maxShift)continue;const e=loss(x,y);if(e<best-1e-10){best=e;dx=x;dy=y;changed=true;}}}}const contrast=luminance(crop(reference,box)),min=Math.min(...contrast),max=Math.max(...contrast);return{valid:max-min>4&&finite(best),dx,dy,rms:Math.sqrt(best),contrast:max-min,model:'bilinear least-squares translation, independent x/y'};}
function starThroughDisc(frames,{moon,threshold,minimumFrames=60}){if(!Array.isArray(frames)||frames.length<minimumFrames)throw Error('Moon pixel check requires at least 60 archived frames');if(!finite(threshold)||threshold<0)throw Error('missing Moon screening threshold');for(const f of frames)sameImages(frames[0],f);const {cx,cy,r}=moon;if(![cx,cy,r].every(finite)||r<3)throw Error('missing opaque-disc geometry');const im=frames[0],suspects=[];for(let y=Math.max(2,Math.ceil(cy-r+2));y<Math.min(im.height-2,cy+r-2);y++)for(let x=Math.max(2,Math.ceil(cx-r+2));x<Math.min(im.width-2,cx+r-2);x++){if(Math.hypot(x-cx,y-cy)>r-2)continue;const vals=frames.map(f=>{const i=(y*f.width+x)*4;return Math.max(f.data[i],f.data[i+1],f.data[i+2]);}),median=percentile(vals,.5),peak=Math.max(...vals),frame=vals.indexOf(peak);let surrounding=0,count=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===2){const i=((y+dy)*im.width+x+dx)*4;surrounding+=Math.max(frames[frame].data[i],frames[frame].data[i+1],frames[frame].data[i+2]);count++;}const localExcess=peak-surrounding/count,temporalExcess=peak-median;if(localExcess>threshold&&temporalExcess>threshold)suspects.push({x,y,frame,localExcess,temporalExcess});}const medianImage={width:im.width,height:im.height,data:new Uint8Array(im.data.length)};for(let yy=Math.max(0,Math.floor(cy-r-4));yy<Math.min(im.height,cy+r+4);yy++)for(let xx=Math.max(0,Math.floor(cx-r-4));xx<Math.min(im.width,cx+r+4);xx++)for(let k=0;k<4;k++){const i=(yy*im.width+xx)*4+k;medianImage.data[i]=percentile(frames.map(f=>f.data[i]),.5);}for(const p of starSharpness(medianImage,{minimumExcess:threshold,exclude:(x,y)=>Math.hypot(x-cx,y-cy)>r-2}).peaks)if(!suspects.some(q=>q.x===p.x&&q.y===p.y))suspects.push({...p,kind:'persistent compact bright source; inspect against Moon texture'});for(let y=Math.max(3,Math.ceil(cy-r+2));y<Math.min(im.height-3,cy+r-2);y++)for(let x=Math.max(3,Math.ceil(cx-r+2));x<Math.min(im.width-3,cx+r-2);x++){if(Math.hypot(x-cx,y-cy)>r-2)continue;const value=Math.max(...medianImage.data.subarray((y*im.width+x)*4,(y*im.width+x)*4+3)),ring=[];for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===3){const j=((y+dy)*im.width+x+dx)*4;ring.push(Math.max(...medianImage.data.subarray(j,j+3)));}const background=percentile(ring,.5);if(value-background>threshold&&!suspects.some(p=>p.x===x&&p.y===y))suspects.push({x,y,localExcess:value-background,kind:'persistent bright support including plateau; stellar identity unresolved'});}return{frames:frames.length,suspects,threshold,absenceProven:false,verdict:'INCONCLUSIVE',scope:'Morphology screening only, including plateau support. No detected peak is never evidence of stellar absence; paired actual stellar/opacity observations are required.'};}
// Numerical admission is restricted to ideal unit-coverage source footprints and
// the source's alpha-zero cloud branch. Float32 coverage is exact in binary64.
// The captured source bytes and projection let this independently repeat the
// protected prefix/integral/box calculation; no fitted epsilon is used.
function moonRoundoffModel(input,width,height){
  const absent=reason=>({valid:false,reason});
  if(input?.schema!=='r003b-s1-moon-roundoff-input/1'||input.cloudTransparent!==true)return absent('missing source coverage/projection or nonzero cloud transfer');
  const {size,extent,projection:g,maxStellar,exposure}=input;
  if(!Number.isInteger(size)||size<1||!Number.isFinite(extent)||extent<=0||!g||![g.left,g.top,g.x,g.y,g.w,g.h,g.dpr,maxStellar,exposure].every(finite)||Math.min(g.w,g.h,g.dpr,exposure)<=0||maxStellar<0||g.width!==width||g.height!==height)return absent('invalid captured roundoff inputs');
  const bytes=Buffer.from(input.coverageBase64??'','base64');if(bytes.length!==size*size*4)return absent('missing captured Float32 coverage');
  const coverage=new Float32Array(Uint8Array.from(bytes).buffer),stride=size+1,prefix=new Float64Array(stride*stride),nonunit=new Uint32Array(stride*stride);
  for(let y=0;y<size;y++){let row=0,bad=0;for(let x=0;x<size;x++){const a=coverage[y*size+x];if(!finite(a)||a<0||a>1)return absent('coverage outside protected presenter domain');row+=a;bad+=a===1?0:1;prefix[(y+1)*stride+x+1]=prefix[y*stride+x+1]+row;nonunit[(y+1)*stride+x+1]=nonunit[y*stride+x+1]+bad;}}
  const view=new DataView(new ArrayBuffer(8)),up=x=>{if(x===0)return Number.MIN_VALUE;view.setFloat64(0,x);view.setBigUint64(0,view.getBigUint64(0)+1n);return view.getFloat64(0);},u=2**-53,gamma=n=>up(n*u/(1-n*u));
  // At most size row additions plus size vertical additions reach a prefix.
  // Each integral has 4 terms, 8 multiplications, 6 subtractions (including
  // fx/fy) and 3 additions: 17 operations. Box numerator has 3 subtractions;
  // its area has 2 subtractions and 1 multiplication; division adds one.
  const prefixError=up(gamma(2*size)*size*size),integralError=up(4*prefixError*(1+gamma(17))+gamma(17)*4*size*size),numeratorError=up(4*integralError+gamma(3)*(4*size*size+4*integralError));
  const integral=(x,y)=>{x=Math.max(0,Math.min(size,x));y=Math.max(0,Math.min(size,y));const ix=Math.min(size-1,Math.floor(x)),iy=Math.min(size-1,Math.floor(y)),fx=x-ix,fy=y-iy;return prefix[iy*stride+ix]*(1-fx)*(1-fy)+prefix[iy*stride+ix+1]*fx*(1-fy)+prefix[(iy+1)*stride+ix]*(1-fx)*fy+prefix[(iy+1)*stride+ix+1]*fx*fy;};
  const ss=size/(.96*extent),ox=size/2-.5*ss,stepX=ss/(g.w*g.dpr),stepY=ss/(g.h*g.dpr),startX=((g.left/g.dpr-g.x)/g.w)*ss+ox,startY=((g.top/g.dpr-g.y)/g.h)*ss+ox,pixels=[];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const x0=startX+x*stepX,y0=startY+y*stepY,x1=x0+stepX,y1=y0+stepY,area=(x1-x0)*(y1-y0);
    if(x0<0||y0<0||x1>size||y1>size||!(area>0)){pixels.push(null);continue;}
    const l=Math.floor(x0),t=Math.floor(y0),r=Math.ceil(x1),b=Math.ceil(y1),bad=nonunit[b*stride+r]-nonunit[b*stride+l]-nonunit[t*stride+r]+nonunit[t*stride+l];
    if(bad){pixels.push(null);continue;}
    const raw=(integral(x1,y1)-integral(x0,y1)-integral(x1,y0)+integral(x0,y0))/area,alpha=Math.min(1,Math.max(0,raw));
    const coverageError=up((numeratorError+gamma(3)*area/(1-gamma(3)))/area+u*Math.abs(raw));
    pixels.push(Math.abs(raw-1)<=coverageError?{alpha,coverageError}:null);
  }
  return{valid:true,pixels,maxStellar,exposure,sampleGain:up(1+gamma(17)),joinGain:up(2*gamma(4)/(1-gamma(4))),up,unitRoundoff:u,operationCounts:{prefix:2*size,integral:17,numerator:3,area:3,division:1,sample:17,join:4},scope:'Unit source footprints only; alpha-zero native cloud branch; gamma(n)=nu/(1-nu), outward-rounded bounds. Actual encoded bytes remain the pixel oracle.'};
}
function observeMoonFailures(frame,{moon}={}){
  // FAIL-only observation: actual on/repeat/off arms identify the changed
  // stellar input before later opacity controls, restoration or archive I/O.
  // It deliberately has no absence or completion authority.
  if(frame.source!=='actual-moon-presenter'||!frame.input?.stellarSeparated||!frame.input?.compositeOpaque||!moon||![moon.cx,moon.cy,moon.r].every(finite))return{verdict:'INCONCLUSIVE',absenceProven:false};
  for(const name of ['on','repeat','off'])if(!frame[name])return{verdict:'INCONCLUSIVE',absenceProven:false};
  sameImages(frame.on,frame.repeat,frame.off);const changed=[];
  for(let y=0;y<frame.on.height;y++)for(let x=0;x<frame.on.width;x++){
    if(Math.max(...[[0,0],[1,0],[0,1],[1,1]].map(([dx,dy])=>Math.hypot(x+dx-moon.cx,y+dy-moon.cy)))>moon.r)continue;
    const p=4*(y*frame.on.width+x);if(frame.on.data[p+3]!==255)continue;
    const neutral=Math.max(...[0,1,2].map(k=>Math.abs(frame.on.data[p+k]-frame.repeat.data[p+k]))),delta=Math.max(...[0,1,2].map(k=>Math.abs(frame.on.data[p+k]-frame.off.data[p+k])));
    if(neutral===0&&delta>0)changed.push({x,y,delta,neutral,source:'stellar-on/off'});
    if(frame.challenge&&frame.input?.challengeApplied){sameImages(frame.off,frame.challenge);const challengeDelta=Math.max(...[0,1,2].map(k=>Math.abs(frame.challenge.data[p+k]-frame.off.data[p+k])));if(neutral===0&&challengeDelta>0)changed.push({x,y,delta:challengeDelta,neutral,source:'opaque-disc challenge'});}
  }
  return{verdict:changed.length?'FAIL':'INCONCLUSIVE',absenceProven:false,changed,scope:'Synchronized actual stellar or opaque-disc challenge intervention; encoded nonzero contribution with zero neutral difference. No partial PASS.'};
}
function moonContributionCompleteFrame(frames,{moon,minimumFrames=60}={}){
  if(!Array.isArray(frames)||frames.length<minimumFrames)throw Error('Moon contribution proof requires 60 paired raw observations');
  if(!moon||![moon.cx,moon.cy,moon.r].every(finite)||moon.r<3)throw Error('missing measured Moon geometry');
  const keys=['on','repeat','off','challenge','transparentOff','transparentChallenge','restore'],out=[];let failed=false,limited=false;
  for(const [index,f]of frames.entries()){
    for(const key of keys){checkImage(f[key],key);sameImages(f.on,f[key]);if(!f.linear?.[key]||f.linear[key].length!==f.on.width*f.on.height*3||![...f.linear[key]].every(finite))throw Error('missing '+key+' raw linear contribution');}
    const roundoff=moonRoundoffModel(f.numerical,f.on.width,f.on.height);
    const measuredMoon=f.moon??moon;if(![measuredMoon.cx,measuredMoon.cy,measuredMoon.r].every(finite))throw Error('invalid per-frame Moon geometry');
    const result={index,nativeNow:f.nativeNow,pixels:0,stellarChanged:0,challengeChanged:0,opacityResponseMissing:0,noisyPixels:0,linearOnlyPixels:0,maxStellarCode:0,maxStellarLinear:0,maxChallengeLinear:0,roundoffAdmittedPixels:0,maxAdmittedStellarBound:0,maxAdmittedChallengeBound:0,numerical:roundoff.valid?{unitRoundoff:roundoff.unitRoundoff,operationCounts:roundoff.operationCounts,scope:roundoff.scope}:{reason:roundoff.reason}};
    const admitted=f.source==='actual-moon-presenter'&&f.input?.stellarSeparated&&f.input?.coverageMutant&&f.input?.challengeApplied&&f.input?.compositeOpaque;if(!admitted){limited=true;result.inputUnresolved=true;}
    result.presented=moonPresentedBinding(f);if(!result.presented.valid||f.input?.restored!==true||f.input?.enteredPixelsRestored!==true){limited=true;result.normalOutputUnresolved=true;}
    for(let y=0;y<f.on.height;y++)for(let x=0;x<f.on.width;x++){
      // Only wholly interior pixel footprints belong to the opaque-disc claim;
      // antialiased boundary footprints are explicitly outside this measurement.
      if(Math.max(...[[0,0],[1,0],[0,1],[1,1]].map(([dx,dy])=>Math.hypot(x+dx-measuredMoon.cx,y+dy-measuredMoon.cy)))>measuredMoon.r)continue;
      result.pixels++;const p=y*f.on.width+x;if(f.on.data[4*p+3]!==255){limited=true;result.alphaUnresolved=true;}let codeNoise=0,linearNoise=0,starCode=0,starLinear=0,challengeCode=0,challengeLinear=0,responseCode=0,responseLinear=0;
      for(let k=0;k<3;k++){
        const i=4*p+k,j=3*p+k;
        codeNoise=Math.max(codeNoise,Math.abs(f.on.data[i]-f.repeat.data[i]),Math.abs(f.on.data[i]-f.restore.data[i]));
        linearNoise=Math.max(linearNoise,Math.abs(f.linear.on[j]-f.linear.repeat[j]),Math.abs(f.linear.on[j]-f.linear.restore[j]));
        starCode=Math.max(starCode,Math.abs(f.on.data[i]-f.off.data[i]));starLinear=Math.max(starLinear,Math.abs(f.linear.on[j]-f.linear.off[j]));
        challengeCode=Math.max(challengeCode,Math.abs(f.challenge.data[i]-f.off.data[i]));challengeLinear=Math.max(challengeLinear,Math.abs(f.linear.challenge[j]-f.linear.off[j]));
        responseCode=Math.max(responseCode,Math.abs(f.transparentChallenge.data[i]-f.transparentOff.data[i]));responseLinear=Math.max(responseLinear,Math.abs(f.linear.transparentChallenge[j]-f.linear.transparentOff[j]));
      }
      if(codeNoise||linearNoise){result.noisyPixels++;limited=true;}
      const certified=roundoff.valid&&roundoff.pixels[p],maxOutput=Math.max(...['on','off','challenge'].flatMap(arm=>[0,1,2].map(k=>Math.abs(f.linear[arm][3*p+k]))));
      // The common gas/lunar term is evaluated identically in these arms. Only
      // sampleField and direct-add/multiply/two-add join rounding can differ.
      const joinBound=certified?roundoff.up(roundoff.joinGain*maxOutput):0;
      const starBound=certified?roundoff.up(roundoff.maxStellar*roundoff.sampleGain*(1-certified.alpha)+joinBound):0;
      const challengeBound=certified?roundoff.up((1/roundoff.exposure)*roundoff.sampleGain*(1-certified.alpha)+joinBound):0;
      const starUnresolved=starLinear>Math.max(linearNoise,starBound),challengeUnresolved=challengeLinear>Math.max(linearNoise,challengeBound);
      if(starCode>codeNoise||starUnresolved){result.stellarChanged++;if(admitted&&starCode>codeNoise)failed=true;else limited=true;}
      if(challengeCode>codeNoise||challengeUnresolved){result.challengeChanged++;if(admitted&&challengeCode>codeNoise)failed=true;else limited=true;}
      if(starCode<=codeNoise&&starUnresolved||challengeCode<=codeNoise&&challengeUnresolved){result.linearOnlyPixels++;limited=true;}
      if(certified&&!codeNoise&&!linearNoise&&!starCode&&!challengeCode&&!starUnresolved&&!challengeUnresolved&&(starLinear||challengeLinear))result.roundoffAdmittedPixels++;
      result.maxAdmittedStellarBound=Math.max(result.maxAdmittedStellarBound,starBound);result.maxAdmittedChallengeBound=Math.max(result.maxAdmittedChallengeBound,challengeBound);
      if(!(responseCode>codeNoise&&responseLinear>linearNoise)){result.opacityResponseMissing++;limited=true;}
      result.maxStellarCode=Math.max(result.maxStellarCode,starCode);result.maxStellarLinear=Math.max(result.maxStellarLinear,starLinear);result.maxChallengeLinear=Math.max(result.maxChallengeLinear,challengeLinear);
    }
    if(!result.pixels){limited=true;result.geometryUnresolved=true;}
    out.push(result);
  }
  if(frames.some((f,i)=>!finite(f.nativeNow)||(i&&f.nativeNow<=frames[i-1].nativeNow)))limited=true;
  return{schema:'r003b-s1-moon-contribution/1',verdict:failed?'FAIL':limited?'INCONCLUSIVE':'PASS',absenceProven:!failed&&!limited,frames:out,scope:'Actual Moon-presenter stellar-on/off and uniform stellar challenge; raw linear and exact encoded pixel comparisons, with source-derived binary64 admission only for captured ideal unit-coverage footprints and transparent clouds. Uncertified subcode residuals remain unresolved. A half-coverage control must expose a response at every wholly interior pixel. Neutral/recovery noise or missing input leaves absence unresolved. Morphology alone grants no absence verdict.'};
}
function moonPresentedBinding(frame){
  if(!frame.presented)return{valid:false,reason:'entered normal Moon pixels were not retained'};
  try{
    sameImages(frame.on,frame.presented);let replayDifferences=0,normalDifferences=0;
    for(let i=0;i<frame.on.data.length;i++)if(frame.on.data[i]!==frame.presented.data[i])replayDifferences++;
    if(frame.normal){sameImages(frame.presented,frame.normal);for(let i=0;i<frame.normal.data.length;i++)if(frame.normal.data[i]!==frame.presented.data[i])normalDifferences++;}
    return{valid:!replayDifferences&&!normalDifferences,replayDifferences,normalDifferences,scope:'Exact RGBA comparison of entered canvas against replay-on and, when supplied, the separately archived normal Moon layer.'};
  }catch(error){return{valid:false,reason:String(error.message)};}
}
function moonContribution(frames,{moon,minimumFrames=60,onFailure=null}={}){
  const protocol=observationProtocol({onFailure}),out=[];let limited=false,previous=-Infinity;
  if(!Number.isInteger(minimumFrames)||minimumFrames<1){protocol.error('series','invalid required observation count');minimumFrames=60;}
  if(!Array.isArray(frames)){protocol.error('series','missing paired Moon observations');frames=[];}
  for(const [index,frame]of frames.entries()){
    // Encoded on/repeat/off is independently decisive. Later linear arms,
    // opacity controls, numerical admission and sibling frames cannot erase it.
    for(const error of frame?.completionErrors??[])protocol.error('frame'+index+'/'+error.unit,error.message,error.phase);
    protocol.unit('frame'+index+'/stellar',()=>frame,f=>observeMoonFailures(f,{moon:f?.moon??moon}));
    const measured=protocol.unit('frame'+index+'/complete',()=>frame,f=>moonContributionCompleteFrame([f],{moon:f?.moon??moon,minimumFrames:1}));
    if(measured){out.push({...measured.frames[0],index});limited||=measured.verdict!=='PASS';}
    if(!finite(frame?.nativeNow)||frame.nativeNow<=previous){limited=true;protocol.error('frame'+index+'/cadence','missing or nonmonotonic native timestamp','admit');}
    if(finite(frame?.nativeNow))previous=frame.nativeNow;
  }
  const complete=frames.length>=minimumFrames&&out.length===frames.length;
  if(frames.length<minimumFrames)protocol.error('series','requires '+minimumFrames+' complete paired raw observations','complete');
  const summary=protocol.summary({complete,limited});
  return{schema:'r003b-s1-moon-contribution/1',...summary,absenceProven:summary.verdict==='PASS',frames:out,scope:'Actual presenter intervention; exact entered/normal/replay pixels, source-derived binary64 admission, all seven arms and per-pixel half-coverage response. Encoded partial leakage retains FAIL; absent or mismatched inputs grant no absence or partial PASS.'};
}
function seriesCoverage(frames,{intervalMs=50}={}){if(!Array.isArray(frames)||frames.length<2)throw Error('missing first-paint series');const stages=new Set(),gaps=[],races=[],missed=[];let previous=-Infinity;for(let i=0;i<frames.length;i++){const f=frames[i];if(![f.deadlineMs,f.actualMs].every(finite))throw Error('missing native cadence timestamp');if(f.actualMs<previous)missed.push({index:i,reason:'nonmonotonic capture order'});if(i)gaps.push(f.actualMs-previous);previous=f.actualMs;if(f.actualMs-f.deadlineMs>=intervalMs)missed.push({index:i,latenessMs:f.actualMs-f.deadlineMs});if(f.stage!==f.stageAfter||f.identity!==f.identityAfter)races.push(i);else stages.add(f.stage);}const missingStages=['first-paint','preview','refined'].filter(s=>!stages.has(s));return{complete:!missingStages.length&&!races.length&&!missed.length,targetIntervalMs:intervalMs,maxGapMs:Math.max(...gaps),meanGapMs:gaps.reduce((s,v)=>s+v,0)/gaps.length,gapsMs:gaps,missedDeadlines:missed.length,missed,races,missingStages};}
function comparePerformance(runs,{partial=false,onFailure=null}={}){
  const protocol=observationProtocol({onFailure}),accepted={baseline:[],control:[],candidate:[]},measurements={},backing=new Set();
  for(const role of ['baseline','control','candidate']){
    const samples=runs?.[role];if(!Array.isArray(samples)){protocol.error(role,'missing performance repetitions');continue;}
    if(samples.length>3||!partial&&samples.length!==3)protocol.error(role,role+' requires three performance repetitions','complete');
    for(const [index,value]of samples.entries())protocol.unit(role+'/'+index,()=>{
      if(!value||value.durationMs<3000||value.frames<2||!['meanMs','p95Ms','releaseToComposedMs','domCanvasBackingBytes','displayedCanvasArea'].every(k=>finite(value[k])))throw Error('invalid performance sample '+role);return value;
    },sample=>{
      accepted[role].push(sample);backing.add(sample.domCanvasBackingBytes);
      let fail=backing.size>1;const controls=[...accepted.baseline,...accepted.control],controlsComplete=accepted.baseline.length===3&&accepted.control.length===3&&runs.baseline.length===3&&runs.control.length===3;
      if(controlsComplete&&role==='candidate')for(const key of ['meanMs','p95Ms','releaseToComposedMs']){const values=controls.map(r=>r[key]);fail||=sample[key]<Math.min(...values)||sample[key]>Math.max(...values);}
      return{verdict:fail?'FAIL':'INCONCLUSIVE',reason:'Admitted performance sample exceeds the complete control spread or differs in backing bytes'};
    });
  }
  const {baseline,control,candidate}=accepted,controls=[...baseline,...control],controlsComplete=baseline.length===3&&control.length===3&&runs?.baseline?.length===3&&runs?.control?.length===3;
  if(controlsComplete)for(const key of ['meanMs','p95Ms','releaseToComposedMs']){const b=controls.map(x=>x[key]),n=candidate.map(x=>x[key]),range=[Math.min(...b),Math.max(...b)];measurements[key]={baseline:b,candidate:n,controlRange:range,withinSpread:n.every(x=>x>=range[0]&&x<=range[1])};}
  measurements.domCanvasBackingBytes=[...backing];measurements.displayedCanvasArea={baseline:baseline.map(x=>x.displayedCanvasArea),candidate:candidate.map(x=>x.displayedCanvasArea),relativeDelta:candidate.length&&baseline.length?candidate[0].displayedCanvasArea/baseline[0].displayedCanvasArea-1:null};
  return{...protocol.summary({complete:baseline.length===3&&control.length===3&&candidate.length===3}),controlsComplete,measurements,memoryScope:'attached DOM canvas backing bytes only; excludes detached R0035 patch canvases, GPU and process memory'};
}

// Relocated scalar/axis statistic from tools/qa/r003b_s1_periodicity.py at
// 3851194a5bc7c2e358ae4c14be100b4d0f927d59. Preserve scipy's default
// sigma=3, reflect boundary, truncate=4 (radius12), and the donor's rounding.
function roundDecimal(value,digits){
  if(!finite(value)||value===0)return value;
  const bytes=new DataView(new ArrayBuffer(8));bytes.setFloat64(0,Math.abs(value));const bits=bytes.getBigUint64(0),exponent=Number((bits>>52n)&2047n),fraction=bits&((1n<<52n)-1n),mantissa=exponent?fraction+(1n<<52n):fraction,shift=(exponent?exponent-1023:1-1023)-52;
  let numerator=mantissa*10n**BigInt(digits),denominator=1n;if(shift>=0)numerator<<=BigInt(shift);else denominator<<=BigInt(-shift);
  let q=numerator/denominator;const remainder=numerator%denominator;if(2n*remainder>denominator||2n*remainder===denominator&&(q&1n))q++;
  return Math.sign(value)*Number(q)/10**digits;
}
function periodicity(im){
  checkImage(im);if(im.width<16||im.height<16)throw Error('periodicity crop too small');
  const lum=luminance(im),w=im.width,h=im.height,sigma=3,radius=12,kernel=Array.from({length:25},(_,i)=>Math.exp(-.5*(i-radius)**2/(sigma*sigma))),norm=kernel.reduce((a,b)=>a+b,0);for(let i=0;i<kernel.length;i++)kernel[i]/=norm;
  const reflect=(i,n)=>{while(i<0||i>=n)i=i<0?-i-1:2*n-i-1;return i;},tmp=new Float64Array(lum.length),blur=new Float64Array(lum.length);
  // scipy gaussian_filter applies its one-dimensional passes in axis order.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let d=-radius;d<=radius;d++)tmp[y*w+x]+=lum[reflect(y+d,h)*w+x]*kernel[d+radius];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let d=-radius;d<=radius;d++)blur[y*w+x]+=tmp[y*w+reflect(x+d,w)]*kernel[d+radius];
  const rw=w-8,rh=h-8,xs=new Array(rw).fill(0),ys=new Array(rh).fill(0),res=[];
  for(let y=4;y<h-4;y++)for(let x=4;x<w-4;x++){const v=lum[y*w+x]-blur[y*w+x];res.push(v);xs[x-4]+=v;ys[y-4]+=v;}
  for(let x=0;x<rw;x++)xs[x]/=rh;for(let y=0;y<rh;y++)ys[y]/=rw;
  const mean=res.reduce((a,b)=>a+b,0)/res.length,std=Math.sqrt(res.reduce((sum,v)=>sum+(v-mean)**2,0)/res.length);
  function axis(profile){
    const n=profile.length;if(n<16)return null;const average=profile.reduce((a,b)=>a+b,0)/n,win=Array.from({length:n},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(n-1))),sum=win.reduce((a,b)=>a+b,0),eligible=[];let best=0,k=0;
    for(let f=Math.ceil(n/16);f<=Math.floor(n/2);f++){let re=0,im=0;for(let i=0;i<n;i++){const value=(profile[i]-average)*win[i],angle=2*Math.PI*f*i/n;re+=value*Math.cos(angle);im-=value*Math.sin(angle);}const magnitude=Math.hypot(re,im);eligible.push(magnitude);if(magnitude>best){best=magnitude;k=f;}}
    eligible.sort((a,b)=>a-b);const m=eligible.length,median=(m%2?eligible[(m-1)/2]:(eligible[m/2-1]+eligible[m/2])/2)+1e-12;
    return{pitchPx:k?roundDecimal(n/k,2):Infinity,ampGrey:roundDecimal(2*best/sum,3),peakToMedian:roundDecimal(best/median,1)};
  }
  return{residualStd:roundDecimal(std,3),x:axis(xs),y:axis(ys),method:'Donor3851194a scalar/axis statistic: luminance minus sigma3 Gaussian; reflect edges; truncate4/radius12; trim4; Hann spectra2..16px; std/amplitude round3, pitch round2, peak/median round1.'};
}
function sha256(bytes){return crypto.createHash('sha256').update(bytes).digest('hex');}
function starSharpness(im,{exclude=()=>false,minimumExcess=8}={}){
  const lum=luminance(im),peaks=[];
  for(let y=4;y<im.height-4;y++)for(let x=4;x<im.width-4;x++){
    if(exclude(x,y))continue;const peak=lum[y*im.width+x];
    if([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>lum[(y+dy)*im.width+x+dx]>=peak))continue;
    const ring=[];for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===4)ring.push(lum[(y+dy)*im.width+x+dx]);
    const background=percentile(ring,.5),excess=peak-background;if(excess<=minimumExcess)continue;
    let halfMaxArea=0;for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++)if(lum[(y+dy)*im.width+x+dx]-background>=excess/2)halfMaxArea++;
    if(halfMaxArea<=12)peaks.push({x,y,peak,background,excess,halfMaxArea});
  }
  peaks.sort((a,b)=>b.excess-a.excess);return{peaks,medianPeakExcess:percentile(peaks.map(p=>p.excess),.5),medianHalfMaxArea:percentile(peaks.map(p=>p.halfMaxArea),.5),minimumExcess};
}
function estimateCloudShift(reference,moved,{box=[8,8,reference.width-16,reference.height-16],maxShift=4}={}){
  sameImages(reference,moved);const a=crop(reference,box),b=crop(moved,box),w=a.width,h=a.height;
  function highpass(im){const l=luminance(im),out=new Float64Array(l.length),stride=w+1,integral=new Float64Array((w+1)*(h+1));for(let y=0;y<h;y++){let sum=0;for(let x=0;x<w;x++){sum+=l[y*w+x];integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+sum;}}for(let y=0;y<h;y++)for(let x=0;x<w;x++){const x0=Math.max(0,x-6),y0=Math.max(0,y-6),x1=Math.min(w,x+7),y1=Math.min(h,y+7),mean=(integral[y1*stride+x1]-integral[y0*stride+x1]-integral[y1*stride+x0]+integral[y0*stride+x0])/((x1-x0)*(y1-y0));out[y*w+x]=l[y*w+x]-mean;}return out;}
  const aa=highpass(a),bb=highpass(b),margin=Math.ceil(maxShift)+2;
  function sample(data,x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;return data[iy*w+ix]*(1-fx)*(1-fy)+data[iy*w+ix+1]*fx*(1-fy)+data[(iy+1)*w+ix]*(1-fx)*fy+data[(iy+1)*w+ix+1]*fx*fy;}
  function score(dx,dy){let ab=0,asq=0,bsq=0;for(let y=margin;y<h-margin;y++)for(let x=margin;x<w-margin;x++){const v=sample(aa,x-dx,y-dy),u=bb[y*w+x];ab+=v*u;asq+=v*v;bsq+=u*u;}return asq*bsq>1?ab/Math.sqrt(asq*bsq):-1;}
  let dx=0,dy=0,ncc=-1;for(let y=-maxShift;y<=maxShift;y++)for(let x=-maxShift;x<=maxShift;x++){const v=score(x,y);if(v>ncc){dx=x;dy=y;ncc=v;}}
  for(let step=.5;step>=.0078125;step/=2){let changed=true;while(changed){changed=false;for(const [sx,sy]of [[step,0],[-step,0],[0,step],[0,-step]]){const x=dx+sx,y=dy+sy;if(Math.abs(x)>maxShift||Math.abs(y)>maxShift)continue;const v=score(x,y);if(v>ncc+1e-10){dx=x;dy=y;ncc=v;changed=true;}}}}
  return{valid:ncc>.7&&Math.abs(dx)<maxShift&&Math.abs(dy)<maxShift,dx,dy,ncc,model:'high-pass normalized correlation; subpixel bilinear search',validityLimit:'NCC must exceed0.7 and peak must not lie on the search boundary; low correlation is INCONCLUSIVE'};
}
function moonSharpness(im,{cx,cy,r}){
  checkImage(im);if(![cx,cy,r].every(finite)||r<5)return{valid:false,reason:'missing Moon limb'};
  const widths=[];const lum=(x,y)=>{const v=rgbaAt(im,x,y);return .2126*v[0]+.7152*v[1]+.0722*v[2];};
  for(let a=0;a<360;a+=5){const theta=a*Math.PI/180,co=Math.cos(theta),si=Math.sin(theta),values=[];if(cx+(r+5)*co<1||cx+(r+5)*co>=im.width-1||cy+(r+5)*si<1||cy+(r+5)*si>=im.height-1)continue;
    for(let dr=-5;dr<=5;dr+=.1)values.push({dr,value:lum(cx+(r+dr)*co,cy+(r+dr)*si)});
    const inner=values.slice(0,10).reduce((s,v)=>s+v.value,0)/10,outer=values.slice(-10).reduce((s,v)=>s+v.value,0)/10,contrast=inner-outer;if(contrast<8)continue;
    const at=p=>{for(let i=1;i<values.length;i++){const target=outer+contrast*p,left=values[i-1],right=values[i];if(left.value>=target&&right.value<target)return left.dr+(right.dr-left.dr)*(left.value-target)/(left.value-right.value);}return null;};
    const p90=at(.9),p10=at(.1);if(p90!=null&&p10!=null&&p10>p90)widths.push({angleDeg:a,widthPx:p10-p90,contrast});
  }
  return{valid:widths.length>=12,medianWidthPx:percentile(widths.map(v=>v.widthPx),.5),samples:widths,method:'radial10–90 luminance falloff on resolved lit-limb rays; no geometric proxy'};
}
function calibratePositionFit(kind,{image,box,nominal,scaleCss}){
  checkImage(image);
  if(!['sun','moon','horizon'].includes(kind)||!nominal||!scaleCss)throw Error('invalid positional calibration request');
  const axes=kind==='horizon'?['y']:['x','y'];
  if(!axes.every(axis=>finite(nominal[axis])&&finite(scaleCss[axis])&&scaleCss[axis]>0))throw Error('missing positional calibration coordinates');
  const fitter=im=>kind==='sun'?fitGaussianPeak(im,{box}):kind==='moon'?fitMoonLimb(im,{cx:nominal.x,cy:nominal.y,r:nominal.r}):fitHorizon(im,{box});
  const reference=fitter(image),phases=[0,.25,.5,.75],cases=[];
  for(const px of kind==='horizon'?[0]:phases)for(const py of phases){
    const shifted=translateImage(image,px,py),truth=Object.fromEntries(axes.map(axis=>[axis,reference[axis]+(axis==='x'?px:py)])),fit=fitter(shifted);
    const observed=Object.fromEntries(axes.map(axis=>[axis,fit[axis]]));
    cases.push({shiftPixels:{x:px,y:py},truth,observed,valid:fit.valid===true,fit,image:shifted});
  }
  return{schema:'r003b-s1-position-calibration/1',kind,axes,scaleCss,reference,cases,valid:reference.valid&&cases.every(c=>c.valid&&axes.every(axis=>finite(c.observed[axis]))),scope:'Measured source raster translated by known subpixel increments at four phases per measured axis; same fitter, raster dimensions and search geometry. This calibrates relative fit error on the observed pixels; it does not establish absolute feature-position truth or add a universal tolerance.'};
}
function canonicalJSON(value){const visit=v=>Array.isArray(v)?v.map(visit):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,visit(v[k])])):v;return JSON.stringify(visit(value));}
function verifyArtifact(root,entry){if(!entry||typeof entry.path!=='string'||!entry.path||path.isAbsolute(entry.path)||entry.path.split(/[\\/]/).includes('..')||!/^([a-f0-9]{64})$/.test(entry.sha256))throw Error('missing or unsafe artifact custody');const file=path.resolve(root,entry.path);const bytes=fs.readFileSync(file);if(bytes.length!==entry.bytes||sha256(bytes)!==entry.sha256)throw Error('artifact identity mismatch: '+entry.path);return bytes;}
module.exports={observationProtocol,moonPresentedBinding,checkImage,encodePng,decodePng,translateImage,crop,enlarge,rgbaAt,roundedDistance,regionMasks,comparePixels,statistics,percentile,luminance,fitGaussianPeak,fitMoonLimb,fitHorizon,estimateShift,estimateCloudShift,starSharpness,moonSharpness,calibratePositionFit,starThroughDisc,moonRoundoffModel,observeMoonFailures,moonContribution,seriesCoverage,comparePerformance,periodicity,sha256,canonicalJSON,verifyArtifact};
