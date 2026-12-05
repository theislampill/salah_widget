/** Research only: same analytic Meeus47/full-VSOP87D evaluator as the retained
 * independent Python source. Exact packed coefficients; no truncated series,
 * neighboring-time probes or production/core edits. Regenerated after loss of
 * scratch evidence. First and second derivatives are with respect to TT days.
 */
import {COEFFICIENT_BYTES,COEFFICIENT_BASE64,VSOP_GROUPS} from './meeus-coefficients.mjs';
const raw=Uint8Array.from(atob(COEFFICIENT_BASE64),c=>c.charCodeAt(0));
if(raw.length!==COEFFICIENT_BYTES)throw new Error('Invalid coefficient payload');
const view=new DataView(raw.buffer),lr=[],bt=[],vs=[];
for(let i=0;i<60;i++)lr.push(Array.from({length:6},(_,k)=>view.getInt32((i*6+k)*4,true)));
for(let i=0;i<60;i++)bt.push(Array.from({length:5},(_,k)=>view.getInt32(1440+(i*5+k)*4,true)));
let offset=2640;
for(const [coordinate,power,count] of VSOP_GROUPS){const terms=[];for(let i=0;i<count;i++){terms.push([view.getFloat64(offset,true),view.getFloat64(offset+8,true),view.getFloat64(offset+16,true)]);offset+=24;}vs.push({coordinate,power,terms});}
if(offset!==raw.length)throw new Error('Unconsumed coefficient bytes');
const DAY=86400000,DEG=Math.PI/180,START=Date.parse('2026-01-01T00:00:00Z'),END=Date.parse('2027-01-01T00:00:00Z');
export const MODEL='research: Meeus47 + full VSOP87D geometric geocentric';
const j=(v,d=0,dd=0)=>({v,d,dd}),cast=x=>typeof x==='number'?j(x):x;
const add=(a,b)=>{a=cast(a);b=cast(b);return j(a.v+b.v,a.d+b.d,a.dd+b.dd);};
const neg=a=>{a=cast(a);return j(-a.v,-a.d,-a.dd);};
const sub=(a,b)=>add(a,neg(b));
const mul=(a,b)=>{a=cast(a);b=cast(b);return j(a.v*b.v,a.d*b.v+a.v*b.d,a.dd*b.v+2*a.d*b.d+a.v*b.dd);};
const pow=(a,p)=>{a=cast(a);if(p===0)return j(1);if(p===1)return a;return j(a.v**p,p*a.v**(p-1)*a.d,p*(p-1)*a.v**(p-2)*a.d*a.d+p*a.v**(p-1)*a.dd);};
const div=(a,b)=>mul(a,pow(b,-1));
const sin=a=>{a=cast(a);const s=Math.sin(a.v),c=Math.cos(a.v);return j(s,c*a.d,c*a.dd-s*a.d*a.d);};
const cos=a=>{a=cast(a);const s=Math.sin(a.v),c=Math.cos(a.v);return j(c,-s*a.d,-s*a.dd-c*a.d*a.d);};
const poly=(x,coeff)=>{let y=j(0);for(let i=coeff.length-1;i>=0;i--)y=add(mul(y,x),coeff[i]);return y;};
function lunar(jdTt){
 const t=j((jdTt-2451545)/36525,1/36525),angle=c=>mul(poly(t,c),DEG);
 const lp=angle([218.3164477,481267.88123421,-.0015786,1/538841,-1/65194000]);
 const d=angle([297.8501921,445267.1114034,-.0018819,1/545868,-1/113065000]);
 const m=angle([357.5291092,35999.0502909,-.0001536,1/24490000]);
 const mp=angle([134.9633964,477198.8675055,.0087414,1/69699,-1/14712000]);
 const f=angle([93.2720950,483202.0175233,-.0036539,-1/3526000,1/863310000]);
 const a1=angle([119.75,131.849]),a2=angle([53.09,479264.290]),a3=angle([313.45,481266.484]);
 const e=poly(t,[1,-.002516,-.0000074]),ecc=[j(1),e,mul(e,e)],args=[d,m,mp,f];
 const argument=row=>{let a=j(0);for(let i=0;i<4;i++)a=add(a,mul(row[i],args[i]));return a;};
 let sl=j(0),sr=j(0),sb=j(0);
 for(const row of lr){const a=argument(row),scale=ecc[Math.abs(row[1])];sl=add(sl,mul(mul(row[4],scale),sin(a)));sr=add(sr,mul(mul(row[5],scale),cos(a)));}
 for(const row of bt)sb=add(sb,mul(mul(row[4],ecc[Math.abs(row[1])]),sin(argument(row))));
 sl=add(sl,add(add(mul(3958,sin(a1)),mul(1962,sin(sub(lp,f)))),mul(318,sin(a2))));
 sb=add(sb,sub(add(add(add(add(mul(-2235,sin(lp)),mul(382,sin(a3))),mul(175,sin(sub(a1,f)))),mul(175,sin(add(a1,f)))),mul(127,sin(sub(lp,mp)))),mul(115,sin(add(lp,mp)))));
 return [add(add(lp,mul(sl,DEG/1e6)),.70*DEG/3600),mul(sb,DEG/1e6),add(385000.56,div(sr,1000))];
}
function earth(jdTt){
 const tau=j((jdTt-2451545)/365250,1/365250),out=[j(0),j(0),j(0)];
 for(const group of vs){let v=0,d=0,dd=0;for(const [a,b,c] of group.terms){const angle=b+c*tau.v,ca=Math.cos(angle),sa=Math.sin(angle),omega=c/365250;v+=a*ca;d+=-a*sa*omega;dd+=-a*ca*omega*omega;}out[group.coordinate]=add(out[group.coordinate],mul(pow(tau,group.power),j(v,d,dd)));}
 return out;
}
export function phaseMeeusAtUtcMs(utcMs){
 if(!Number.isFinite(utcMs)||utcMs<START-DAY||utcMs>END+DAY)throw new RangeError('Research scope: 2026 plus one-day replay margins');
 const jdUtc=utcMs/DAY+2440587.5,jdTt=jdUtc+69.184/86400;
 const [ml,mb,mr]=lunar(jdTt),[el,eb,er]=earth(jdTt),sl=add(el,Math.PI),sb=neg(eb),sr=mul(er,149597870.7);
 const c=add(mul(sin(mb),sin(sb)),mul(mul(cos(mb),cos(sb)),cos(sub(ml,sl))));
 const x=div(mr,sr),h=sub(add(1,mul(x,x)),mul(mul(2,x),c)),k=div(add(1,div(sub(x,c),pow(h,.5))),2);
 return {utcMs,jdUtc,jdTt,fraction:k.v,ratePerDay:k.d,secondPerDay2:k.dd,direction:Math.sign(k.d),model:MODEL,researchOnly:true};
}
