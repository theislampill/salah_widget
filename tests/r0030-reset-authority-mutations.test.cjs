"use strict";
// R0030 / issue 97 stage 6 (ES30-14): each mutant of tests/r0030-mutants.cjs targets exactly one
// place in the authored and generated page, and a named case of r0030-reset-authority.test.cjs fails
// under it for a behavioural reason (not a bootstrap error). The unmutated suite is the positive control.
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{spawnSync}=require("node:child_process");
const {MUTANTS}=require("./r0030-mutants.cjs");
const fixtureEvaluation=require("../tools/cp9/fixture_evaluation.cjs");
const root=path.resolve(__dirname,".."),suite=path.join(__dirname,"r0030-reset-authority.test.cjs");
const KILLERS={
  "keep-pre-dispatch-dirty":"ES30-02 pre-dispatch edit + Reset + detection failure in the open panel",
  "dirty-cleared-before-clear-result":"ES30-08 denied clear keeps pre-dispatch dirtiness",
  "later-session-rewrite":"ES30-13 Reset apply settling in a later session does not rewrite",
  "close-ends-reset":"ES30-02 R1: pre-dispatch edit + Reset + close during detection",
  "label-ends-reset":"ES30-03 R2: display-name edit during detection then close",
  "coordinate-keeps-reset":"ES30-05 coordinate edit during detection supersedes Reset",
  "candidate-keeps-reset":"ES30-05 D1 a shown place-search candidate supersedes Reset",
  "search-start-ends-reset":"ES30-05 D1 a place search with no match does not end Reset",
  "gps-fix-keeps-reset":"ES30-05 D1 a GPS fix supersedes Reset",
  "gps-click-ends-reset":"F1 Reset, edit, close, reopen, denied GPS click, close",
  "second-reset-drops-before-clear":"F1 a second Reset whose clear fails leaves the first Reset",
  "drop-deferred-edits":"ES30-03 R2: display-name edit during detection then close",
  "close-keeps-dirty":"F2 close during a pending Reset leaves no uncommitted dirtiness behind",
  "failed-owner-kept":"F2 after a closed-panel detection failure the form owns location again",
  "failed-notice-repeats":"F2 the closed-panel failure notice is shown on the next open only",
  "stale-storage-marker":"ES30-06 R3: after a successful clear no surface claims a saved position",
  "drop-apply-catch":"ES30-12 close-save: injected bindConfig fault is observed",
  "stale-success-clears-fault":"F3 a stale successful apply does not withdraw a newer apply's failure line",
  "drop-reset-catch":"ES30-12 Reset apply fault is observed and reported",
  "gps-adoption-ignores-evidence":"N1 an earlier adopted GPS fix does not make a later denied GPS click end a Reset",
  "stale-failure-writes-fault":"F3 symmetric: a stale failed apply does not overwrite a newer apply's success",
  "reset-apply-unordered":"F3 the Reset apply is ordered too",
  "site-line-empty-label":"N3 preferLocal Reset to a hash site without a label",
  "query-not-recorded":"Q1 Reset, no-match search, close: the Reset-selected site keeps its name",
  "retype-keeps-query":"Q13 retyping the same text after a failed search is an intentional name edit",
  "base-ignores-candidate":"Q4 Reset, candidate shown, then a no-match search, close",
  "form-commit-keeps-query":"Q2 no Reset, no-match search, close",
  "reset-commit-keeps-query":"Q1 Reset, no-match search, close: the Reset-selected site keeps its name",
  "target-named-by-query":"Q3 Reset, search unavailable, close: the Reset target keeps its name",
  "landing-restores-query":"Q11 Reset lands in the open panel after a no-match search",
  "commit-after-reset-fault":"F2 limit: a Reset apply fault with the panel closed drops the owner",
  "unconditional-detect":"ES30-10 N1: preferLocal hash site Reset makes no coarse request",
  "reopen-loses-pending-edits":"F1 Reset, edit, close, reopen, denied GPS click, close",
  "held-never-released":"ES30-13 detection lands while a later session is open",
  "held-no-owner-check":"F2 a held target released by a newer coordinate intent is not applied",
  "failure-reopens-form-authority":"ES30-08a G1-A/G1a(A1): detection fails after close",
};
// Equivalent under the current callers (stated, not counted): every `_dropReset` caller either sets the form
// dirty itself (coordinate input, shown candidate, GPS fix) or clears it by design (a cleared second Reset), so
// removing the `reset.save` -> `_setDirty` re-arm in `_dropReset` is not observable today; it stays as a guard.
// Fresh-review n11 (`_dropReset` keeps the failed-notice flag) is unobservable too: the flag is armed only by a
// close (`_commitSettings`, phase failed) and consumed by the next open, and no drop can happen while closed.
// n01/n03/n17 (redundant adoption guards) and n14 (no-op snapshot) are equivalent under current callers.
test("every R0030 mutant has a killer and every target is unique in authored and generated source",()=>{
  assert.deepEqual(Object.keys(KILLERS).sort(),Object.keys(MUTANTS).sort());
  for(const file of ["src/native/index.html","index.html"]){
    const page=fs.readFileSync(path.join(root,file),"utf8");
    for(const [name,[target,replacement]] of Object.entries(MUTANTS)){
      assert.equal(page.split(target).length-1,1,name+" target occurs exactly once in "+file);
      assert.notEqual(target,replacement,name);
    }
  }
});
// Mutant children run in a bounded pool (each is an independent process on its own mutated copy in memory), so
// the file fits the registered runner's per-command bound; each case below still judges exactly one mutant.
const {spawn}=require("node:child_process"),POOL=Math.max(2,Math.min(6,require("node:os").cpus().length-1));
const caseTitle=name=>`mutant ${name} is killed by "${KILLERS[name]}"`;
// These mutations deliberately remove the product's rejection handlers. Their
// exact injected runtime observations are specimen results, consumed only after
// the existing named behavioral discriminator has passed in the parent test.
const runtimeObservations={
  "drop-reset-catch":[["injected bindConfig",2],["injected Reset",1]],
  "drop-apply-catch":[["injected B",1],["late A",1],["injected beginRuntimeGeneration",1],
    ["injected bindConfig",1],["injected resetForNewLocation",1],["injected loadPrayerData",1],
    ["injected startRenderLoop",1],["once",1]],
};
function runMutant(name){
  return new Promise(resolve=>{
    // A fresh runner: drop the parent's NODE_TEST_CONTEXT so the child reports its own TAP lines.
    const env={...process.env,R0030_MUTANT:name,R0030_REF:""};delete env.NODE_TEST_CONTEXT;
    const argv=["--test","--test-reporter=tap",suite];
    const evaluation=runtimeObservations[name]&&fixtureEvaluation.begin({owner:__filename,case:caseTitle(name),seed:name,
      argv,environment:{R0030_MUTANT:name},expected:runtimeObservations[name].map(([message,count])=>({
        event:"rejection",origin:"unhandledRejection",type:"object",name:"TypeError",message,count}))});
    if(evaluation)Object.assign(env,evaluation.environment);
    const child=spawn(process.execPath,argv,{cwd:root,env});let out="";
    child.stdout.on("data",d=>out+=d);child.stderr.on("data",d=>out+=d);child.on("close",status=>resolve({status,out,evaluation}));
  });
}
const results=(()=>{const names=Object.keys(KILLERS),done={};let next=0;
  const worker=async()=>{while(next<names.length){const n=names[next++];done[n]=await runMutant(n);}};
  const all=Promise.all(Array.from({length:POOL},worker)).then(()=>done);return all;})();
for(const [name,killer] of Object.entries(KILLERS)){
  test(caseTitle(name),{timeout:300000},async()=>{
    const r=(await results)[name],out=r.out;
    assert.notEqual(r.status,0,name+" must fail the behaviour suite");
    assert.ok(out.split("\n").some(line=>/^not ok \d+ - /.test(line)&&line.includes(killer)),name+" did not reach "+killer+"\n"+out.slice(0,4000));
    assert.doesNotMatch(out,/SyntaxError|ReferenceError|boundary missing/,"bootstrap failure is not mutation evidence");
    if(r.evaluation)r.evaluation.consume();
  });
}
