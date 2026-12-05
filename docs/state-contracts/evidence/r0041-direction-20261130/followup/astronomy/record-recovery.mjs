// Assemble explicit recovery/current-byte evidence; no scientific model edits.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),read=f=>fs.readFileSync(path.join(here,f)),json=f=>JSON.parse(read(f));
const hash=f=>crypto.createHash('sha256').update(read(f)).digest('hex');
const ledger=json('recovery-ledger.json'),sch=json('schlyter-results.json'),meeus=json('meeus-port-validation.json'),independent=json('independent-comparison.json'),bands=json('stationary-bands.json');
const groups={schlyter:['schlyter-analytic.mjs'],meeusEvaluator:['meeus-analytic.mjs'],meeusCoefficients:['meeus-coefficients.mjs'],meeusCoefficientFirst:['meeus-coefficients.mjs','meeus-analytic.mjs'],meeusEvaluatorFirst:['meeus-analytic.mjs','meeus-coefficients.mjs']};
const node={version:process.version,zlib:process.versions.zlib,gzipLevel:9,measurements:Object.fromEntries(Object.entries(groups).map(([name,files])=>{const b=Buffer.concat(files.map(read));return [name,{files,rawBytes:b.length,gzipBytes:zlib.gzipSync(b,{level:9}).length,sha256:crypto.createHash('sha256').update(b).digest('hex')}];}))};
const pythonSource="import sys,json,pathlib,gzip,zlib\ngroups=json.loads(sys.stdin.read())\nmeasurements={}\nfor name,files in groups.items():\n b=b''.join(pathlib.Path(f).read_bytes() for f in files)\n measurements[name]={'rawBytes':len(b),'gzipBytes':len(gzip.compress(b,compresslevel=9,mtime=0))}\nprint(json.dumps({'version':sys.version,'zlib':zlib.ZLIB_RUNTIME_VERSION,'gzipLevel':9,'measurements':measurements}))";
const py=spawnSync('python3',['-c',pythonSource],{cwd:here,input:JSON.stringify(groups),encoding:'utf8'});
if(py.status!==0)throw new Error(py.stderr);
const compression={scope:'Current reconstructed source bytes; gzip results depend on engine and concatenation order',node,python:JSON.parse(py.stdout),priorObservedMeasurements:ledger.priorPayloadMeasurements};
fs.writeFileSync(path.join(here,'gzip-provenance.json'),JSON.stringify(compression,null,2)+'\n');
const expectedGrid=ledger.schlyter.priorMinuteGridSha256,actualGrid=hash('minute-grid.f64.gz');
const result={scope:'Regenerated research evidence after scratch loss; source text formatting is not asserted identical to the lost source',
 researchHead:ledger.researchHead,productBaseline:ledger.productBaseline,
 schlyter:{minuteGridSha256:actualGrid,priorMinuteGridSha256:expectedGrid,byteIdenticalMinuteGrid:actualGrid===expectedGrid,
  actualCoreSamples:sch.validation.valueSamples,bitIdenticalActualCoreFractions:sch.validation.bitIdenticalFractionSamples,
  wrongSignHours:sch.directionMismatch.effectiveMismatchHours,priorWrongSignHours:ledger.schlyter.wrongSignHoursAgainstRetainedDE441,
  taperHours:sch.taper.totalHours,priorTaperHours:ledger.schlyter.taperSupportHours,
  currentAdapterSha256:hash('schlyter-analytic.mjs'),priorAdapterSha256:ledger.schlyter.priorModuleSha256},
 meeus:{coefficientBinarySha256:hash('meeus-coefficients.bin'),priorCoefficientBinarySha256:ledger.meeus.coefficientBinarySha256,
  exactCoefficientIdentity:hash('meeus-coefficients.bin')===ledger.meeus.coefficientBinarySha256,hourlyValidation:meeus.hourly,fractionalValidation:meeus.fractional,
  wrongSignHours:independent.meeusVsDE441.wrongSignHours,priorWrongSignHours:ledger.meeus.wrongSignHoursAgainstRetainedDE441,
  taperHours:independent.meeusTaper.totalHours,priorTaperHours:ledger.meeus.taperSupportHours},
 flatBand:{totalHours:bands.illustrativeFlatAlternative.totalZeroHours,priorTotalHours:ledger.schlyter.illustrativeFlatZeroBandHours,
  differenceMilliseconds:(bands.illustrativeFlatAlternative.totalZeroHours-ledger.schlyter.illustrativeFlatZeroBandHours)*3600000,
  numericalLimit:'Reconstructed initial bisection brackets can move midpoint estimates within the retained sub-0.5-ms brackets; annual sum difference is not a change of model/policy.'},
 intermediates:[{filename:'minute-grid.f64.gz',sha256:actualGrid,retainedInGit:false,rebuild:'node docs/state-contracts/evidence/r0041-direction-20261130/followup/astronomy/census.mjs'},
  {filename:'hourly-model-comparison.f64.gz',sha256:hash('hourly-model-comparison.f64.gz'),retainedInGit:false,rebuild:'python3 docs/state-contracts/evidence/r0041-direction-20261130/followup/astronomy/compare-independent.py'}],
 currentPayloads:node.measurements,
 resultsHashes:Object.fromEntries(['schlyter-results.json','stationary-bands.json','independent-comparison.json','meeus-port-validation.json','meeus-coefficients-manifest.json','gzip-provenance.json'].map(f=>[f,hash(f)])),
 currentResearchSources:Object.fromEntries(fs.readdirSync(here).filter(f=>/\.(mjs|py|md)$/.test(f)).sort().map(f=>[f,hash(f)])),
 cacheReviewSubjectSha256:hash('cache-review-subject.json')};
if(!result.schlyter.byteIdenticalMinuteGrid||!result.meeus.exactCoefficientIdentity)throw new Error('Recovery identity mismatch');
fs.writeFileSync(path.join(here,'recovery-verification.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
