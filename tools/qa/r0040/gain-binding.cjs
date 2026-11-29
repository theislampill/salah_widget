'use strict';

const assert=require('node:assert/strict');

function checkGains({declaredGain,layers},{gain,alphaCap,widthEncoding='binary64'}) {
  const close=(actual,target)=>Math.abs(actual-target) <= 1e-8*Math.max(1,Math.abs(target));
  assert(Number.isFinite(gain) && gain>0 && Number.isFinite(alphaCap) && alphaCap>0 && alphaCap<=1,
    'trusted gain convention required');
  assert(['binary64','canvas-binary32'].includes(widthEncoding),'expected renderer width encoding');
  const encodeWidth=widthEncoding==='canvas-binary32'?Math.fround:value=>value;
  const encodedWidthMatches=widthEncoding==='canvas-binary32'?(actual,expected)=>actual===expected:close;
  assert.equal(declaredGain,gain,'declared gain differs from arm convention');
  assert(Array.isArray(layers) && layers.length && new Set(layers.map(layer=>layer.id)).size===layers.length,
    'each measured layer needs a distinct identity');
  for(const {id,strokes} of layers) {
    assert(id && Array.isArray(strokes) && strokes.length,id+': actual operands required');
    for(const row of strokes) {
      const {physicalWidth,drawnWidth,widthCoverage,baselineAlpha,appliedAlpha,expectedAlphaCap}=row;
      assert([physicalWidth,drawnWidth,widthCoverage,baselineAlpha,appliedAlpha,expectedAlphaCap].every(Number.isFinite)
        && physicalWidth>0 && drawnWidth>0 && widthCoverage>0 && widthCoverage<=1 && baselineAlpha>0 && appliedAlpha>=0,
        id+': invalid actual operands');
      assert.equal(expectedAlphaCap,alphaCap,id+': shared cap does not match the trusted convention');
      const directWidth=encodeWidth(physicalWidth);
      const direct=encodedWidthMatches(drawnWidth,directWidth)&&close(widthCoverage,1);
      const nativeFraction=physicalWidth<1&&encodedWidthMatches(drawnWidth,1)&&close(widthCoverage,physicalWidth);
      assert(direct||nativeFraction,id+': unused width floor or rescale is forbidden');
      const expectedArea=direct?directWidth:physicalWidth;
      assert(close(drawnWidth*widthCoverage,expectedArea),id+': width and fractional coverage alter physical width');
      const expectedAlpha=Math.min(gain*baselineAlpha,alphaCap);
      assert(close(appliedAlpha,expectedAlpha),id+': actual alpha misses the capped baseline');
      const effective=(drawnWidth*widthCoverage/physicalWidth)*(appliedAlpha/baselineAlpha);
      const expected=(expectedArea/physicalWidth)*(expectedAlpha/baselineAlpha);
      assert(close(effective,expected),id+': net gain differs from the convention');
    }
  }
}

module.exports={checkGains};
