/* The capture owns motion direction and the lit limb independently. Both native
 * receivers use this policy while retaining the admitted calendar geometry. */
function buildDirectedMoonScene(capture, profile, buildCalendarScene){
 const direction=capture.phaseDirection,rate=capture.timeScale??1;
 if(direction===0&&rate>0){
  const centred=buildCalendarScene({...capture,timeScale:0,physicalFraction:capture.fraction},profile);
  return {...centred,fraction:capture.fraction,leadDirection:0,
   geometryConvention:'native only; exact captured phase at zero direction; no future UTC'};
 }
 if(rate<=0||(direction!==1&&direction!==-1))return buildCalendarScene(capture,profile);
 const scene=buildCalendarScene({...capture,waxing:direction===1},profile);
 scene.sun=[scene.sun[0],(capture.waxing?1:-1)*Math.abs(scene.sun[1]),scene.sun[2]];
 scene.waxing=capture.waxing;
 scene.leadDirection=direction;
 return scene;
}
