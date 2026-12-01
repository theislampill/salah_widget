/** CP8 native boundary. All astronomical time comes from the accepted host snapshot. */
function nativeFinite(v,name,min=-Infinity,max=Infinity){if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw new RangeError('Invalid native '+name);return v;}
// R0034 (ISM-SKY-006) identity rule. Completeness: every snapshot value the job
// reads is part of the identity. Minimality: weather enters only as the values the
// job consumes (presence, source label, aerosol visibility factor, clamped degrees
// C), so humidity, cloud cover, weather code or wind alone cannot withdraw or starve
// a frame. Values are exact (no rounding). Cloud pixels are fenced by the R000B
// cloud receipt, never by this identity. nativeJob derives from the same record.
function nativeWeatherInputs(s){
 const w=s.weather;if(!w)return {accepted:false,source:'unavailable',visibilityFactor:0,temperatureC:10};
 const visibility=typeof w.vis==='number'&&Number.isFinite(w.vis)?Math.max(0,w.vis):20000;
 const temperature=typeof w.temp==='number'&&Number.isFinite(w.temp)?(s.units==='f'?(w.temp-32)*5/9:w.temp):10;
 return {accepted:true,source:w.src??'unavailable',visibilityFactor:Math.max(0,Math.min(1,1-visibility/20000)),temperatureC:Math.max(-90,Math.min(70,temperature))};
}
function nativeWeatherIdentity(s){const v=nativeWeatherInputs(s);return v.accepted?[v.source,v.visibilityFactor,v.temperatureC]:null;}
export function nativeIdentity(s){
 if(!s||typeof s!=='object')throw new TypeError('Native snapshot required');
 nativeFinite(s.utcMs,'UTC',-8640000000000000,8640000000000000);nativeFinite(s.lat,'latitude',-90,90);nativeFinite(s.lon,'longitude',-180,180);nativeFinite(s.heightM,'height',-500,10000);
 if(typeof s.sceneIdentity!=='string'||!s.sceneIdentity||!Number.isSafeInteger(s.generation)||s.generation<0)throw new TypeError('Accepted native scene/generation required');
 const c=s.camera??{};nativeFinite(c.azDeg,'camera azimuth',-360,360);nativeFinite(c.altDeg,'camera altitude',-90,90);nativeFinite(c.fovYDeg,'camera field of view',10,150);nativeFinite(c.rollDeg,'camera roll',-180,180);
 return JSON.stringify([s.sceneIdentity,s.generation,s.lat,s.lon,s.heightM,s.camera,nativeWeatherIdentity(s),s.lp,s.reducedMotion,s.allowEstimates!==false,s.units,s.tz??null,s.timeScale??1,s.elevationSource??null,s.elevationOwner??null]);
}
export function nativeJob(s,physical=false){
 const identity=nativeIdentity(s),weather=nativeWeatherInputs(s);
 // Visibility is not an aerosol optical-depth measurement: this bounded mapping is an explicit scenario assumption.
 const aerosol=physical?.06+.3*weather.visibilityFactor:.06;
 const lp=typeof s.lp==='number'&&Number.isFinite(s.lp)?Math.max(0,Math.min(1,s.lp)):0;
 return {observer:{utcMs:s.utcMs,latDeg:s.lat,lonDeg:s.lon,heightM:s.heightM,temperatureC:weather.temperatureC,pressureHpa:0},
 native:{identity,generation:s.generation,sceneIdentity:s.sceneIdentity,weatherSource:weather.source,weatherAccepted:weather.accepted,cloudOwner:physical?'native-linear-foreground':'native-interim-overlay',assumptions:{elevation:s.elevationSource??'explicit caller elevation; provenance not supplied',aerosol:'0.06 + 0.30*(1-visibility/20000), clamped; not measured AOD',pressure:'standard atmosphere from accepted elevation; astrometry remains geometric',localLight:'LPOLL × 0.003 cd/m² assumed non-stellar local light',cloud:'native painted total opacity, not measured optical depth'}},
 tier:128,
 options:{sceneIdentity:identity,view:{type:'camera',width:325,height:530,...s.camera},dpr:1,nominalExposure:24,autoExposure:true,backgroundStepCss:8,reducedMotion:!!s.reducedMotion,scintillation:{strength:0},
 atmosphere:{elevationM:s.heightM,aerosolTau550:aerosol,cloudTransmission:1,cloudGlowCdM2:0,lightPollutionCdM2:physical?lp*.003:0},
 diffuse:physical?{enabled:true,allowEstimates:s.allowEstimates!==false,samplesPerAxis:2,residualNight:{kind:'assumed-nonstellar-residual',zenithCdM2:.00014,source:'CP8 explicit non-stellar residual assumption; not measured airglow',includesRegisteredStarlight:false}}:{enabled:false}}};
}
// A numerical frame older than 30 accepted-UTC seconds is unavailable, not a current sky.
export function nativeResultCurrent(job,current){try{return job.native.identity===nativeIdentity(current)&&Number.isFinite(job.observer.utcMs)&&Math.abs(current.utcMs-job.observer.utcMs)<=30000;}catch{return false;}}
// R002F-A2 display lease (docs/state-contracts/R002F.md section 10; candidate awaiting the owner's clips).
// A presentation superseded ONLY by the weather element of nativeIdentity (index 6) may stay on screen as the
// outgoing endpoint of an ease while its successor is prepared. The lease is display-only: it never makes the
// job current (nativeResultCurrent is unchanged), never feeds the header, accessible text, precipitation or QA
// truth, and it ends at the first of: successor commit, NATIVE_DISPLAY_LEASE_MS of wall time, the original 30
// accepted-second fence, a pause, or any non-weather identity move.
// 5 s: >=10x the measured worker preparation (p95 <=0.46 s full size) and one mask decode, and well inside the
// 30 s fence. 3 s smoothstep: the cross-fade and cloud-coverage ease. Hidden <=5 s: resume may ease from the
// pre-hide presentation; longer hides start from the current frame.
export const NATIVE_DISPLAY_LEASE_MS=5000,NATIVE_SKY_EASE_MS=3000,NATIVE_RESUME_EASE_HIDDEN_MS=5000;
export function nativeSkyEase(p){const x=Math.max(0,Math.min(1,Number.isFinite(p)?p:1));return x*x*(3-2*x);}
export function nativeDisplayWeatherSame(a,b){
 return !!a&&!!b&&a.observer.heightM===b.observer.heightM&&a.observer.temperatureC===b.observer.temperatureC&&
  a.options.atmosphere.aerosolTau550===b.options.atmosphere.aerosolTau550;
}
export function nativeEaseAtmosphere(from,to,w){
 if(!from||w>=1)return to;
 if(w<=0)return from;
 return {...to,aerosolTau550:from.aerosolTau550+(to.aerosolTau550-from.aerosolTau550)*w,
  elevationM:from.elevationM+(to.elevationM-from.elevationM)*w};
}
export function nativeSkyEaseAllowed(s){return !s.reducedMotion&&!s.advancing&&Math.abs(s.timeScale??1)<=1;}
export function nativeWeatherOnlyMove(a,b){
 try{const x=JSON.parse(a),y=JSON.parse(b);if(!Array.isArray(x)||!Array.isArray(y)||x.length!==y.length||x.length<7)return false;
  if(JSON.stringify(x[6])===JSON.stringify(y[6]))return false;
  // The host exposes its bound elevation only with selected weather. Allow
  // that dependency to move for presentation, with the target still exact.
  const [absent,admitted]=x[6]===null?[x,y]:[y,x],owner=admitted[14];
  const selectionEdge=absent[6]===null&&admitted[6]!==null&&absent[4]===0&&absent[14]===null&&
   owner&&owner.heightM===admitted[4]&&owner.generation===admitted[1]&&owner.lat===admitted[2]&&owner.lon===admitted[3];
  return x.every((v,i)=>i===6||(selectionEdge&&[4,13,14].includes(i))||JSON.stringify(v)===JSON.stringify(y[i]));
 }catch{return false;}
}
export function nativeDisplayLeaseCurrent(lease,current,now){
 try{
  if(!lease||!lease.job||!current||current.paused||!Number.isFinite(now)||!(now-lease.grantedAt<=NATIVE_DISPLAY_LEASE_MS)||now<lease.grantedAt)return false;
  const key=nativeIdentity(current),held=lease.job.native.identity;
  return (held===key||nativeWeatherOnlyMove(held,key))&&Number.isFinite(lease.job.observer.utcMs)&&Math.abs(current.utcMs-lease.job.observer.utcMs)<=30000;
 }catch{return false;}
}
/** Native calendar mask removes only direct astronomical light, never atmospheric sky. */
export function nativeCalendarComposite(raster,mask=null){
 const out=new Float64Array(raster.linear.length),sky=raster.skyBackgroundLinear??raster.backgroundLinear,diffuse=raster.diffusePhysicalLinear;
 if(mask&&mask.length!==raster.width*raster.height)throw new RangeError('Calendar mask dimensions');
 for(let i=0;i<out.length;i++){const m=mask?mask[Math.floor(i/3)]:1;out[i]=sky[i]+(raster.stellarLinear[i]+(diffuse?.[i]??0))*m;}return out;
}

/** Map logical physics pixels through actual CSS bounds and the native SVG screen transform. */
export function nativeDiscMask(width,height,rect,m,radius){
 // DOMMatrix coefficients are native getters. Read each exactly once; all
 // arithmetic and the one-pixel antialias ramp are identical to the CP8.3 mask.
 const {a,b,c,d,e,f}=m,det=a*d-b*c;if(!Number.isFinite(det)||Math.abs(det)<1e-12)throw new RangeError('Singular native Moon transform');
 const mask=new Float64Array(width*height),sx=rect.width/width,sy=rect.height/height;
 const aa=Math.max(1e-9,.5*(Math.hypot(d*sx,b*sx)+Math.hypot(c*sy,a*sy))/Math.abs(det));
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const px=rect.left+(x+.5)*sx-e,py=rect.top+(y+.5)*sy-f;
  const xx=(d*px-c*py)/det,yy=(-b*px+a*py)/det;
  mask[y*width+x]=Math.max(0,Math.min(1,(Math.hypot(xx,yy)-radius)/aa+.5));
 }
 return mask;
}
