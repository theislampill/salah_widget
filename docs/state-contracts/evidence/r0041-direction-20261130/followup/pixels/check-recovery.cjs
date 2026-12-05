'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=n=>JSON.parse(fs.readFileSync(path.join(__dirname,n),'utf8'));
const expected=read('recovery-checkpoints.json').expected,checks=[];
function check(name,observed,wanted){checks.push({name,observed,wanted,pass:JSON.stringify(observed)===JSON.stringify(wanted)});}
function row(section,key,expect){const r=read(section+'-results.json').summary[key].maxRow;for(const [metric,value] of Object.entries(expect))check(section+' '+key+' '+metric,r[metric],value);}
for(const section of ['flip','taper','authority','residual','head','control'])check(section+' comparison count',read(section+'-results.json').rows.length,expected[section].comparisons);
for(const D of [104,208]){
  row('flip','no-taper-sign-switch|native|'+D+'|1',expected.flip.nativeAbove[D]);
  row('flip','no-taper-sign-switch|coherent-Schlyter|'+D+'|1',expected.flip.coherentAbove[D]);
  row('taper','main-vs-mixed-taper|native|'+D+'|1',expected.taper[D]);
  row('authority','mixed-vs-coherent-fraction|native to coherent-Schlyter|'+D+'|1',expected.authority[D]);
  row('residual','wrong-sign-taper-vs-zero|native|'+D+'|1',expected.residual[D]);
}
for(const D of [109,217])row('head','head-no-taper-sign-switch|native|'+D+'|1',expected.head[D]);
check('residual scope',read('residual-scope.json').ofWhichChangedOutsideSeries60s,expected.residual.mainAlreadyCorrectOutsideBandChangedCells);
check('control maximum',Math.max(...read('control-results.json').rows.map(r=>r.maxCode)),0);
check('projection comparisons',read('projection-verification.json').comparisons,18);
check('projection exactness',read('projection-verification.json').allByteIdentical,true);
const direct=read('no-taper-oracle-counterexample.json').rows;
check('direct no-taper max codes',direct.map(r=>r.maxCode),expected.directNoTaper.maxCodes);
check('direct no-taper changed pixels',direct.map(r=>r.changedPixels),expected.directNoTaper.changedPixels);
check('direct no-taper >1 pixels',direct.map(r=>r.moreThanOnePixels),expected.directNoTaper.moreThanOnePixels);
if(fs.existsSync(path.join(__dirname,'cache-target-results.json'))){
  const cache=read('cache-target-results.json');
  for(const name of ['feb-primary','feb-turn','nov-control'])check('cache '+name+' maxima',cache.rows.filter(r=>r.case===name).map(r=>r.maxCode),expected.cacheProxyMaxima[name]);
}
if(fs.existsSync(path.join(__dirname,'history-witness-results.json'))){
  const history=read('history-witness-results.json').rows.filter(r=>r.policy==='mixed-taper-shadow-main-rendezvous');
  check('rendezvous changed pixels',history.map(r=>r.changedPixels),expected.rendezvousWitnesses.changedPixels);
  check('rendezvous max codes',history.map(r=>r.maxCode),expected.rendezvousWitnesses.maxCodes);
}
const output={evidenceClass:'regenerated numerical evidence compared with retained pre-interruption tool-output checkpoints; not comparison of unavailable original file bytes',allPass:checks.every(c=>c.pass),checks};
fs.writeFileSync(path.join(__dirname,'recovery-verification.json'),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({checks:checks.length,allPass:output.allPass,failures:checks.filter(c=>!c.pass)},null,2));
if(!output.allPass)process.exitCode=1;
