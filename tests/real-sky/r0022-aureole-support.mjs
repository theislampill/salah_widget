import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';
import { nativeJob } from '../../real-sky/native-contract.mjs';
import { encodeNativeFrame } from '../../real-sky/native-encoding.mjs';
import { NativeSkyEngine } from '../../real-sky/native-engine.mjs';
import { renderNativeBackgroundPreview } from '../../real-sky/native-preview.mjs';
import { resolveSkyInputs } from '../../real-sky/core/src/physical-sky-renderer.mjs';
import { physicalSkyState } from '../../real-sky/core/src/sky-state.mjs';
import { measureContrast, publicScene, sampleScene } from '../../tools/qa/r0022_lunar_aureole.mjs';

const diagnostic = new URL('../../tools/qa/r0022_lunar_aureole.mjs', import.meta.url);
const engine = new URL('../../real-sky/native-engine.mjs', import.meta.url);

function sampleCli(preload, ...args) {
 const child = spawnSync(process.execPath, [
  '--import', 'data:text/javascript,' + encodeURIComponent(preload), fileURLToPath(diagnostic), ...args,
 ], { encoding: 'utf8' });
 assert.ifError(child.error);
 return child;
}

// Change only the named input read in a fresh CLI process. The actual engine,
// native source and checked-in diffuse asset stay in place.
function sampleWithInputDrift(path, edit) {
 const preload = `
  import fs from 'node:fs';
  import { syncBuiltinESMExports } from 'node:module';
  const read = fs.readFileSync;
  fs.readFileSync = function (file, ...args) {
   const value = read.call(this, file, ...args);
   if (!(file instanceof URL) || !file.pathname.endsWith(${JSON.stringify(path)})) return value;
   const changed = (${edit})(value);
   if (changed === value) throw new Error('Input drift was not seeded');
   return changed;
  };
  syncBuiltinESMExports();
 `;
 return sampleCli(preload);
}

// Reproduce the reviewer preloads at the old engine-return boundary.
function sampleWithFormerEngineDrift(edit, ...args) {
 return sampleCli(`
  import assert from 'node:assert/strict';
  import { NativeSkyEngine } from ${JSON.stringify(engine.href)};
  const render = NativeSkyEngine.prototype.render;
  NativeSkyEngine.prototype.render = async function (job) {
   console.error('Former engine seam reached');
   const result = await render.call(this, job);
   assert.equal(result.status, 'ready');
   assert.equal(result.diffuseAsset.mode, 'registered');
   const raster = { ...result.raster };
   return { ...result, raster: await (${edit})(raster, job, render, this) };
  };
 `, ...args);
}

// Change a single diagnostic source site for one fresh CLI invocation.
function sampleWithDiagnosticDrift(anchor, replacement, ...args) {
 return sampleCli(`
  import assert from 'node:assert/strict';
  import { registerHooks } from 'node:module';
  registerHooks({ load(url, context, next) {
   const result = next(url, context);
   if (url !== ${JSON.stringify(diagnostic.href)}) return result;
   const source = String(result.source), anchor = ${JSON.stringify(anchor)};
   assert.equal(source.split(anchor).length, 2, 'The diagnostic test anchor must occur once');
   return { ...result, source: "import assert from 'node:assert/strict';\\n" +
    source.replace(anchor, () => ${JSON.stringify(replacement)}) };
  } });
 `, ...args);
}

// Corrupt the trusted producer while keeping the structural guards exercised.
function sampleWithDerivedDrift(edit, ...args) {
 const anchor = 'const raster = await deriveRefinedRaster(job);';
 const replacement = `const raster = await (${edit})(await deriveRefinedRaster(job), job, deriveRefinedRaster);`;
 return sampleWithDiagnosticDrift(anchor, replacement, ...args);
}

// R0022 exact-tree review at 86ba7136. These digests were calculated from
// the product engine and encoders independently of the diagnostic receipt.
const publicDigests = {
 refined: {
  skySha256: '4a917fd62e0566148dc87f565917c2edaffc2f8d109fb7a57aae08fa76e2a96b',
  counterfactualSha256: '48d0da899f47df0604c5f24a9f04e1bc57b0c89c237cce16af9f86ca11413da9',
 },
 preview: {
  skySha256: 'bd7bc343d9ad1b71c5cd726e3fa4b4750b36bd20305b9b99f71ef3bd8dc14ca4',
  counterfactualSha256: '2110a3d74d07173562057196c8b2425df1e6bfbb23b072052475eceb1be5f6aa',
 },
};

function assertPublicDigests(report) {
 for (const [tier, digests] of Object.entries(publicDigests)) {
  for (const [field, digest] of Object.entries(digests)) {
   assert.equal(report.tiers[tier][field], digest, `${tier}.${field}`);
  }
 }
}

const brighterTwilight = '2026-11-30T03:00:00Z';

export { diagnostic, sampleWithInputDrift, sampleWithFormerEngineDrift, sampleWithDiagnosticDrift, sampleWithDerivedDrift, publicDigests, assertPublicDigests, brighterTwilight };
