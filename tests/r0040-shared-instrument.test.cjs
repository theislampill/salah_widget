'use strict';

// Boundary tests for the shared recorder. Synthetic values are not native evidence.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const modulePath = process.env.R0040_SHARED_INSTRUMENT || path.join(__dirname, '../tools/qa/r0040/shared-instrument.cjs');
const instrument = fs.existsSync(modulePath) ? require(modulePath) : {};
const {outputMode, readHiddenMaskPath, validateLunarBracket, installMarker, score} = instrument;

const output = (modes, ending='\n') => [
  'Screen 0: minimum 8 x 8, current 3840 x 1080, maximum 32767 x 32767',
  'DP-1 connected primary 1920x1080+0+0 (normal left inverted right x axis y axis)',
  ...modes,
  'HDMI-1 connected 1920x1080+1920+0 (normal left inverted right x axis y axis)',
  '   1920x1080 144.00*+',
].join(ending);

test('portable admission isolates one active output and preserves CRLF boundaries', () => {
  for (const ending of ['\n','\r\n']) for (const gap of [' ','  ','\t']) {
    const text=output(['   1920x1080'+gap+'75.00*+ 60.00'],ending);
    assert.deepEqual(outputMode(text,'DP-1'),{name:'DP-1',bounds:[0,0,1920,1080],rate:75});
  }
  const mixed='DP-1 connected 1920x1080+0+0\n   1920x1080 60.00\n'
    +'HDMI-1 connected 1920x1080+1920+0\r\n   1920x1080 144.00*+\r\n';
  assert.throws(()=>outputMode(mixed,'DP-1'),/active mode/,'another output cannot supply the selected rate');
});

test('portable admission rejects both same-line and cross-line active-mode ambiguity', () => {
  for (const gap of [' ','  ','\t']) for (const ending of ['\n','\r\n']) {
    assert.throws(()=>outputMode(output(['   1920x1080 75.00*+'+gap+'60.00*'],ending),'DP-1'),/ambiguous/);
    assert.throws(()=>outputMode(output(['   1920x1080 75.00*+','   1280x720 120.00*'],ending),'DP-1'),/ambiguous/);
  }
});

test('portable physical-output precondition does not import nominal-60 compositor admission', () => {
  for (const value of ['0','59.94','60','60.00'])
    assert.throws(()=>outputMode(output(['   1920x1080 '+value+'*+']),'DP-1'),/above 60/);
  assert.throws(()=>outputMode(output(['   1920x1080 75.00*+']),'absent'),/active mode/);
  assert.throws(()=>outputMode('DP-1 disconnected\n   1920x1080 144.00*+','DP-1'),/active mode/);
  assert.throws(()=>outputMode('DP-1 connected\n   1920x1080 144.00*+','DP-1'),/rectangle/);
});

function observeFixture(observation) {
  let calls=0,adoptingReads=0;
  const runtime={observe(){calls++;if(observation instanceof Error)throw observation;return observation;}};
  for (const key of ['state','surface','detailEnabled']) Object.defineProperty(runtime,key,{get(){
    adoptingReads++;throw Error('adopting getter '+key);
  }});
  const context=vm.createContext({window:{SalahMoonRuntime:runtime,SalahRealSky:{state:{
    status:'ready',presentationDraws:5,presentationUtcMs:12345,displayed:{identity:'scene-5'},
    last:{composition:{moonSurface:'native-300px-backing-canvas',moonAlpha:0}},
  }}},document:{querySelector:()=>null},getComputedStyle:()=>{throw Error('no elements');}});
  const read=vm.runInContext('('+readHiddenMaskPath.toString()+')',context,{timeout:1000});
  return {read,counts:()=>({calls,adoptingReads})};
}

test('lunar observation cannot adopt a queued surface or report it current', () => {
  const f=observeFixture({current:false,wouldPresent:true,detailAvailable:true});
  const result=f.read();
  assert.equal(result.runtimeCurrent,false);assert.equal(result.runtimeWouldPresent,true);
  assert.equal(result.detailEnabled,false);assert.equal(result.joinMoonAlpha,0);
  assert.deepEqual(f.counts(),{calls:1,adoptingReads:0});
});

test('lunar observation preserves unknown flags and propagates observation faults', () => {
  for (const value of [undefined,{}, {current:false},{current:1,detailAvailable:true},
      {current:true,detailAvailable:'false'}]) {
    const f=observeFixture(value);assert.equal(f.read().detailEnabled,null);
    assert.deepEqual(f.counts(),{calls:1,adoptingReads:0});
  }
  const f=observeFixture(new Error('observation unavailable'));
  assert.throws(()=>f.read(),/observation unavailable/);
  assert.deepEqual(f.counts(),{calls:1,adoptingReads:0});
});

const recipe='1234567890abcdef'.repeat(4);
const known={runtimeCurrent:true,runtimeWouldPresent:true,detailAvailable:true,detailEnabled:true};
const bracket=()=>({recipeSha256:recipe,error:null,hiddenMaskReceipt:{beforePng:{...known},afterPng:{...known}}});
const trusted={recipeSha256:recipe,expectedDetailEnabled:true};

test('lunar bracket verifies both observations and keeps scientific admission separate', () => {
  const result=validateLunarBracket(bracket(),trusted);
  assert.equal(result.schemaValidated,true);assert.equal(result.nativeQualified,false);
  assert.equal(result.bracketField,'hiddenMaskReceipt');
  const visibility=bracket();visibility.visibilityHideReceipt=visibility.hiddenMaskReceipt;delete visibility.hiddenMaskReceipt;
  assert.equal(validateLunarBracket(visibility,trusted).bracketField,'visibilityHideReceipt');
  const disabled=bracket();for(const stage of ['beforePng','afterPng'])
    Object.assign(disabled.hiddenMaskReceipt[stage],{runtimeCurrent:false,detailEnabled:false});
  assert.equal(validateLunarBracket(disabled,{...trusted,expectedDetailEnabled:false}).nativeQualified,false);
});

test('lunar bracket rejects unknown, coerced and inconsistent observations on either side', () => {
  for (const stage of ['beforePng','afterPng']) for (const field of Object.keys(known))
    for (const value of [undefined,null,0,1,'false']) {
      const input=bracket();input.hiddenMaskReceipt[stage][field]=value;
      assert.throws(()=>validateLunarBracket(input,trusted),/Boolean/);
    }
  const inconsistent=bracket();inconsistent.hiddenMaskReceipt.afterPng.runtimeCurrent=false;
  assert.throws(()=>validateLunarBracket(inconsistent,trusted),/conjunction/);
  assert.throws(()=>validateLunarBracket(bracket(),{...trusted,expectedDetailEnabled:false}),/expected detail/);
});

test('lunar bracket refuses self-declared recipe authority, ambiguous wrappers and capture errors', () => {
  const changed=bracket();changed.recipeSha256='a'.repeat(64);
  assert.throws(()=>validateLunarBracket(changed,trusted),/recipe/);
  assert.throws(()=>validateLunarBracket(bracket(),{}),/recipe/);
  assert.throws(()=>validateLunarBracket(bracket(),{...trusted,expectedDetailEnabled:'true'}),/Boolean/);
  const ambiguous=bracket();ambiguous.visibilityHideReceipt=ambiguous.hiddenMaskReceipt;
  assert.throws(()=>validateLunarBracket(ambiguous,trusted),/Exactly one/);
  const missing=bracket();delete missing.hiddenMaskReceipt;
  assert.throws(()=>validateLunarBracket(missing,trusted),/Exactly one/);
  const error=bracket();error.error='page failed';assert.throws(()=>validateLunarBracket(error,trusted),/capture error/);
});

function markerFixture() {
  let time=100, next, removed=false;
  const context={fillStyle:null,fillRect(){}};
  const marker={style:{},isConnected:true,getContext:()=>context,remove(){removed=true;this.isConnected=false;}};
  const window={};
  const sandbox=vm.createContext({window,document:{title:'',querySelector:()=>({getBoundingClientRect:()=>({x:4,y:3,width:325,height:530,bottom:533})}),
    createElement:()=>marker,documentElement:{append(){}}},performance:{now:()=>time,timeOrigin:1000},
    innerWidth:421,innerHeight:640,devicePixelRatio:1,requestAnimationFrame:fn=>{next=fn;}});
  vm.runInContext('('+installMarker.toString()+')',sandbox,{timeout:1000})({token:'QA-owned',preRollMs:20,durationMs:30});
  return {window,tick(t){time=t;next(t);},removed:()=>removed};
}

test('shared marker retains original ordinals and arms a measured closed interval', () => {
  const f=markerFixture();f.tick(100);f.window.captureMarker.arm();
  assert.throws(()=>f.window.captureMarker.arm(),/duplicate/);
  f.tick(115);f.tick(125);f.tick(140);f.tick(160);
  const result=f.window.captureMarker.finish();
  assert.deepEqual(JSON.parse(JSON.stringify(result.pageClock)),{preRollMs:20,armedAt:100,targetStart:120,start:125,deadline:155,end:160});
  assert.deepEqual(JSON.parse(JSON.stringify(result.markerHistory)),[[0,100,1100],[1,115,1115],[2,125,1125],[3,140,1140],[4,160,1160]]);
  assert.equal(f.removed(),true);
});

test('shared score rejects reversed endpoint markers while preserving a valid 64 Hz interval', () => {
  const history=Array.from({length:196},(_,id)=>[id,id*15.625,1000+id*15.625]);
  const capture={pageClock:{preRollMs:15.625,armedAt:0,targetStart:15.625,start:15.625,deadline:3015.625,end:3015.625},markerHistory:history};
  const valid={timeBase:['1','64'],timeSeries:history.map(([marker,pageRafMs])=>({marker,pageRafMs,pts:marker/64,ptsTicks:String(marker)}))};
  const cadence=require('../tools/qa/r0040/capture.cjs').analyseCadence;
  assert.equal(score(cadence,valid,capture,3000).eligible,true);
  for (const pair of [[0,1],[192,193]]) {
    const invalid=structuredClone(valid);const [a,b]=pair;
    for(const key of ['marker','pageRafMs']) [invalid.timeSeries[a][key],invalid.timeSeries[b][key]]=[invalid.timeSeries[b][key],invalid.timeSeries[a][key]];
    assert.throws(()=>score(cadence,invalid,capture,3000),/markers may not run backwards/);
  }
});
