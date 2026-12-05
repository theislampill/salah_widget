'use strict';
// Both targets are reported. This instrument never adopts a target or returns PASS.
const DEG=Math.PI/180;
const TABLES={1:[[28,53,69],[23,46,64],[20,42,61]],0.8:[[23,47,65],[18,40,59],[16,36,56]]};
function demand(ok,message){if(!ok){const e=new Error(message);e.code='LEAN_INPUT_INVALID';throw e;}}
function near(a,b){return Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(a),Math.abs(b));}
function leanComparison(input){
  demand(input&&typeof input==='object'&&!Array.isArray(input),'Explicit rate and wind observations are required.');
  const {rateMmH,windMS,windFromDeg}=input;
  const cameraAzDeg=Object.hasOwn(input,'cameraAzDeg')?input.cameraAzDeg:180;
  const cameraAltitudeDeg=Object.hasOwn(input,'cameraAltitudeDeg')?input.cameraAltitudeDeg:45;
  const k=Object.hasOwn(input,'k')?input.k:1;
  const fallDistancePx=Object.hasOwn(input,'fallDistancePx')?input.fallDistancePx:142;
  const observedSlantPx=input.observedSlantPx===undefined?null:input.observedSlantPx;
  demand([rateMmH,windMS,windFromDeg,cameraAzDeg,cameraAltitudeDeg,k,fallDistancePx].every(Number.isFinite)
    &&rateMmH>0&&windMS>=0&&k>0&&fallDistancePx>0&&Math.abs(cameraAltitudeDeg)<90
    &&(observedSlantPx===null||Number.isFinite(observedSlantPx)),
    'Rates/distances/factor must be positive, wind nonnegative, angles finite with |altitude|<90, and optional observed slant finite.');
  const relative=(cameraAzDeg-windFromDeg)%360;
  const clean=x=>Math.abs(x)<=1e-12*Math.max(1,windMS)?0:x;
  const crosswindMS=clean(windMS*Math.sin(relative*DEG));
  const alongViewFromComponentMS=clean(windMS*Math.cos(relative*DEG));
  const crosswindOnly=alongViewFromComponentMS===0;
  const diameterMm=3.67/(4.1*Math.pow(rateMmH,-0.21));
  // The filed Atlas fit is not extrapolated into the unverified small-drop range.
  const supported=Number.isFinite(diameterMm)&&diameterMm>=0.5;
  const fallSpeedMS=supported?9.65-10.3*Math.exp(-0.6*diameterMm):null;
  const projectedVerticalSpeedMS=supported?fallSpeedMS * Math.cos(cameraAltitudeDeg * DEG):null;
  const projectedApplicable=supported&&crosswindOnly;
  const projectedTarget=projectedApplicable?Math.atan2(Math.abs(k*crosswindMS),projectedVerticalSpeedMS)/DEG:null;
  const observedAngleDeg=observedSlantPx===null?null:Math.atan2(Math.abs(observedSlantPx),fallDistancePx)/DEG;
  const ri=[1.2,5,12].findIndex(v=>near(rateMmH,v)),wi=[2,5,10].findIndex(v=>near(windMS,v));
  const table=TABLES[k];
  const filedTarget=crosswindOnly&&ri>=0&&wi>=0&&table?table[ri][wi]:null;
  const toleranceDeg=3;
  const delta=observedAngleDeg!==null&&filedTarget!==null?observedAngleDeg-filedTarget:null;
  const projectedDelta=observedAngleDeg!==null&&projectedTarget!==null?observedAngleDeg-projectedTarget:null;
  return {schema:'r0040-lean-comparison-v1',qualified:false,criterionSubstituted:false,
    inputs:{rateMmH,windMS,windFromDeg,cameraAzDeg,cameraAltitudeDeg,k,fallDistancePx},observedSlantPx,observedAngleDeg,
    units:{rateMmH:'mm/h',windMS:'m/s',windFromDeg:'deg meteorological from',cameraAzDeg:'deg',cameraAltitudeDeg:'deg',k:'dimensionless',fallDistancePx:'px',observedSlantPx:'px'},
    assumptions:{cameraAltitudeDeg,cameraAltitudeBasis:Object.hasOwn(input,'cameraAltitudeDeg')?'caller-declared-not-observed':'declared-default-not-observed',
      distribution:'stratiform Marshall-Palmer characteristic diameter; not a drizzle/shower population',
      speed:'Atlas fit for D>=0.5mm; no unverified small-drop extrapolation',projection:'crosswind-only centre; vertical v_t*cos(camera altitude), horizontal k*u_perp',
      defaultK:1,defaultFallDistancePx:142},
    physics:{diameterMm,fallSpeedMS,crosswindMS,alongViewFromComponentMS,projectedVerticalSpeedMS},
    filed:{applicable:filedTarget!==null,targetDeg:filedTarget,toleranceDeg,deltaDeg:delta,withinTolerance:delta===null?null:Math.abs(delta)<=toleranceDeg,
      scope:'Filed numeric table comparison only; correct ordering or another target cannot replace this criterion.'},
    projected:{applicable:projectedApplicable,targetDeg:projectedTarget,toleranceDeg,deltaDeg:projectedDelta,
      withinTolerance:projectedDelta===null?null:Math.abs(projectedDelta)<=toleranceDeg,
      reason:!supported?'outside verified Atlas diameter range':!crosswindOnly?'along-view wind is outside this explicitly crosswind-only projection':'declared centre-camera projection comparison'},
    scope:'Arithmetic comparison of caller-supplied observations and explicit assumptions; no browser, physical, human or owner acceptance.'};
}
module.exports={leanComparison};
