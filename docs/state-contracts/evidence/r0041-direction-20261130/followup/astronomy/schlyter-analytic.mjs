/** RESEARCH ONLY. Analytic differentiation of the shipped Schlyter program.
 * Duplicates orbital/perturbation equations solely to investigate a possible
 * derivative interface. It is NOT an authorized new ephemeris authority or core
 * modification. Product/core/defaults remain untouched.
 *
 * Value evaluation follows vendor/real-sky/src/sky-state.mjs (8 Newton steps,
 * no convergence stopping). Derivatives use the chain rule at one instant;
 * no neighbouring-time fraction calls, numerical differencing or oracle roots
 * occur here. Floating-point instructions themselves are not differentiable:
 * these are derivatives of the smooth real-arithmetic program represented by
 * those instructions, with its actual value trajectory used in every rule.
 *
 * Scope: calendar 2026 UTC, constant TT-UTC inherited from core timeScales.
 * A research consumer may evaluate 2027-01-01 exactly as an interval endpoint.
 */
import {timeScales} from '../../../../../../vendor/real-sky/src/time-scales.mjs';
import {physicalSkyState} from '../../../../../../vendor/real-sky/src/sky-state.mjs';
const DAY=86400000, DEG=Math.PI/180;
export const MODEL='research: analytic shipped Schlyter, eight Newton iterations';
export const RESEARCH_ONLY=true;
const START=Date.parse('2026-01-01T00:00:00Z'),END=Date.parse('2027-01-01T00:00:00Z');

// A second-order forward jet. v is the value, d and dd are per TT day.
const j=(v,d=0,dd=0)=>({v,d,dd});
const c=x=>typeof x==='number'?j(x):x;
const add=(a,b)=>{a=c(a);b=c(b);return j(a.v+b.v,a.d+b.d,a.dd+b.dd);};
const sub=(a,b)=>{a=c(a);b=c(b);return j(a.v-b.v,a.d-b.d,a.dd-b.dd);};
const mul=(a,b)=>{a=c(a);b=c(b);return j(a.v*b.v,a.d*b.v+a.v*b.d,a.dd*b.v+2*a.d*b.d+a.v*b.dd);};
const div=(a,b)=>{a=c(a);b=c(b);const v=a.v/b.v,d=(a.d-v*b.d)/b.v;return j(v,d,(a.dd-v*b.dd-2*d*b.d)/b.v);};
const sin=a=>{a=c(a);const s=Math.sin(a.v),co=Math.cos(a.v);return j(s,co*a.d,co*a.dd-s*a.d*a.d);};
const cos=a=>{a=c(a);const s=Math.sin(a.v),co=Math.cos(a.v);return j(co,-s*a.d,-s*a.dd-co*a.d*a.d);};
const sqrt=a=>{a=c(a);const v=Math.sqrt(a.v),d=a.d/(2*v);return j(v,d,a.dd/(2*v)-d*d/v);};
const atan2=(y,x)=>{y=c(y);x=c(x);const r2=x.v*x.v+y.v*y.v,n=x.v*y.d-y.v*x.d,d=n/r2;return j(Math.atan2(y.v,x.v),d,(x.v*y.dd-y.v*x.dd-2*d*(x.v*x.d+y.v*y.d))/r2);};
const hypot=(...xs)=>{xs=xs.map(c);const v=Math.hypot(...xs.map(x=>x.v)),d=xs.reduce((s,x)=>s+x.v*x.d,0)/v;return j(v,d,(xs.reduce((s,x)=>s+x.d*x.d+x.v*x.dd,0)-d*d)/v);};
const wrap=a=>{a=c(a);return j(((a.v%360)+360)%360,a.d,a.dd);};
const clamp=a=>{a=c(a);return a.v>1?j(1):a.v< -1?j(-1):a;};
const skSin=a=>sin(mul(a,DEG)),skCos=a=>cos(mul(a,DEG));
const dot=(a,b)=>add(add(mul(a[0],b[0]),mul(a[1],b[1])),mul(a[2],b[2]));
const unit=v=>{const n=hypot(...v);return v.map(x=>div(x,n));};

function orbit(M,e,a,N=0,i=0,w=0){
  // Exactly the shipped fixed iteration count and Newton value update.
  let E=mul(wrap(M),DEG);const m=E;
  for(let k=0;k<8;k++)E=sub(E,div(sub(sub(E,mul(e,sin(E))),m),sub(1,mul(e,cos(E)))));
  const x=mul(a,sub(cos(E),e)),y=mul(mul(a,sqrt(sub(1,mul(e,e)))),sin(E));
  const v=div(atan2(y,x),DEG),r=hypot(x,y),vw=add(v,w);
  return {r,longitude:wrap(vw),eccentricAnomaly:E,keplerResidual:sub(sub(E,mul(e,sin(E))),m),vector:[
    mul(r,sub(mul(skCos(N),skCos(vw)),mul(mul(skSin(N),skSin(vw)),skCos(i)))),
    mul(r,add(mul(skSin(N),skCos(vw)),mul(mul(skCos(N),skSin(vw)),skCos(i)))),
    mul(mul(r,skSin(vw)),skSin(i))
  ]};
}
function equatorial(v,e){return [v[0],sub(mul(v[1],skCos(e)),mul(v[2],skSin(e))),add(mul(v[1],skSin(e)),mul(v[2],skCos(e)))];}
function separation(a,b){
  a=unit(a);b=unit(b);
  const cross=[sub(mul(a[1],b[2]),mul(a[2],b[1])),sub(mul(a[2],b[0]),mul(a[0],b[2])),sub(mul(a[0],b[1]),mul(a[1],b[0]))];
  // The shipped function renormalizes both unit vectors for its dot product.
  return div(atan2(hypot(...cross),clamp(dot(unit(a),unit(b)))),DEG);
}
function sumTerms(base,terms){let out=base;for(const [coef,arg] of terms)out=add(out,mul(coef,skSin(arg)));return out;}

export function phaseAtUtcMs(utcMs){
  if(!Number.isFinite(utcMs)||utcMs<START-DAY||utcMs>END+DAY)throw new RangeError('Research derivative scope is UTC calendar 2026 with one-day endpoint margins for replay');
  const t=timeScales({utcMs}),d=j(t.jdTt-2451543.5,1),eps=sub(23.4393,mul(3.563e-7,d));
  const Ms=wrap(add(356.0470,mul(.9856002585,d))),ws=add(282.9404,mul(4.70935e-5,d));
  const sunOrbit=orbit(Ms,sub(.016709,mul(1.151e-9,d)),1,0,0,ws);
  const N=wrap(sub(125.1228,mul(.0529538083,d))),w=wrap(add(318.0634,mul(.1643573223,d))),Mm=wrap(add(115.3654,mul(13.0649929509,d)));
  const moonOrbit=orbit(Mm,.0549,60.2666,N,5.1454,w),v=moonOrbit.vector;
  const ls=add(Ms,ws),lm=add(add(Mm,w),N),D=sub(lm,ls),F=sub(lm,N);
  let ml=div(atan2(v[1],v[0]),DEG),mb=div(atan2(v[2],hypot(v[0],v[1])),DEG);
  // Match the left-associated perturbation sum, then the core's += operation.
  const lonTerms=[[-1.274,sub(Mm,mul(2,D))],[.658,mul(2,D)],[-.186,Ms],[-.059,sub(mul(2,Mm),mul(2,D))],[-.057,add(sub(Mm,mul(2,D)),Ms)],[.053,add(Mm,mul(2,D))],[.046,sub(mul(2,D),Ms)],[.041,sub(Mm,Ms)],[-.035,D],[-.031,add(Mm,Ms)],[-.015,sub(mul(2,F),mul(2,D))],[.011,sub(Mm,mul(4,D))]];
  const latTerms=[[-.173,sub(F,mul(2,D))],[-.055,sub(sub(Mm,F),mul(2,D))],[-.046,sub(add(Mm,F),mul(2,D))],[.033,add(F,mul(2,D))],[.017,add(mul(2,Mm),F)]];
  ml=add(ml,sumTerms(j(0),lonTerms));mb=add(mb,sumTerms(j(0),latTerms));
  const mr=sub(sub(moonOrbit.r,mul(.58,skCos(sub(Mm,mul(2,D))))),mul(.46,skCos(mul(2,D))));
  const moonEcl=[mul(mul(mr,skCos(ml)),skCos(mb)),mul(mul(mr,skSin(ml)),skCos(mb)),mul(mr,skSin(mb))];
  const sunKm=equatorial(sunOrbit.vector,eps).map(x=>mul(x,149597870.7)),moonKm=equatorial(moonEcl,eps).map(x=>mul(x,6378.137));
  const sm=sunKm.map((x,i)=>sub(x,moonKm[i])),me=moonKm.map(x=>mul(x,-1));
  const phaseAngle=separation(sm,me),f=div(add(1,skCos(phaseAngle)),2);
  // An independent normalized-vector identity for derivative diagnostics.
  const fDot=div(add(1,dot(unit(sm),unit(me))),2);
  return {utcMs,jdTt:t.jdTt,fraction:f.v,ratePerDay:f.d,secondPerDay2:f.dd,direction:Math.sign(f.d),phaseAngleDeg:phaseAngle.v,
    derivativeIdentityResidual:f.d-fDot.d,secondIdentityResidual:f.dd-fDot.dd,
    sunKeplerResidualRadians:sunOrbit.keplerResidual.v,moonKeplerResidualRadians:moonOrbit.keplerResidual.v,
    ttMinusUtcSeconds:t.ttMinusUtcSeconds,model:MODEL,researchOnly:RESEARCH_ONLY};
}

/** Earlier compact odd taper. Zero only at rate zero; C1 joins at +/-threshold. */
export function compactLeadGain(ratePerDay,threshold=.01){
  const x=ratePerDay/threshold;return Math.abs(x)>=1?Math.sign(x):1.5*x-.5*x*x*x;
}

export const censusBounds=Object.freeze({startUtcMs:START,endUtcMs:END,stepMs:60000,rows:(END-START)/60000,interval:'half-open [2026-01-01,2027-01-01) UTC'});

/** RESEARCH adapter: current public core remains the fraction value owner.
 * The derivative still requires the duplicated frozen model above; a value-only
 * public API does not expose an analytic derivative by itself. No core edit.
 */
export function phaseViaCoreAtUtcMs(utcMs){
  const derived=phaseAtUtcMs(utcMs);
  const core=physicalSkyState({utcMs,latDeg:0,lonDeg:0,heightM:0});
  return {...derived,fraction:core.moon.illuminatedFraction,modelFraction:derived.fraction,
    fractionValueOwner:'unmodified physicalSkyState',rateValueOwner:MODEL};
}
