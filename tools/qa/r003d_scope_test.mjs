import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {auditScope, allowedChange} from './r003d_scope.mjs';

test('D-01 path boundary admits authorised work and rejects encoder/expectation/generated mutations',()=>{
 for(const path of ['docs/state-contracts/R003D.md','docs/state-contracts/evidence/R003D/a.json','tools/qa/r003d_dither.mjs','tests/regression-population.json']) assert.equal(allowedChange(path,'M'),true,path);
 for(const path of ['real-sky/native-encoding.mjs','src/native/index.html','index.html','offline.html','tests/real-sky/native-encoding.test.mjs','IMPLICIT_STATES.md','tools/qa/not_r003d.mjs','tools/qa/r003d_/../../index.html']) assert.equal(allowedChange(path,'M'),false,path);
 assert.equal(allowedChange('tests/r003d-visual-noise.test.mjs','D'),true);
 assert.equal(allowedChange('tests/r003d-visual-noise.test.mjs','M'),false);
});

test('D-01 actual disposable git encoder edit turns a clean scope verdict FAIL',()=>{
 const repo=mkdtempSync(join(tmpdir(),'r003d scope '));
 const git=(...argv)=>execFileSync('git',argv,{cwd:repo,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 try{
  git('init','--quiet');
  mkdirSync(join(repo,'real-sky'),{recursive:true});
  writeFileSync(join(repo,'real-sky/native-encoding.mjs'),'export const encoder=0;\n');
  git('add','.');
  const tree=git('write-tree');
  const env={...process.env,GIT_AUTHOR_NAME:'R003D test',GIT_AUTHOR_EMAIL:'',GIT_COMMITTER_NAME:'R003D test',GIT_COMMITTER_EMAIL:''};
  const base=execFileSync('git',['commit-tree',tree,'-m','fixture'],{cwd:repo,env,encoding:'utf8'}).trim();
  git('update-ref','HEAD',base);
  assert.equal(auditScope({repo,base}).verdict,'PASS');
  mkdirSync(join(repo,'docs/state-contracts'),{recursive:true});
  writeFileSync(join(repo,'docs/state-contracts/R003D.md'),'research\n');
  assert.equal(auditScope({repo,base}).verdict,'PASS');
  writeFileSync(join(repo,'real-sky/native-encoding.mjs'),'export const encoder=1;\n');
  const bad=auditScope({repo,base});
  assert.equal(bad.verdict,'FAIL');
  assert.deepEqual(bad.forbidden.map(x=>x.path),['real-sky/native-encoding.mjs']);
  writeFileSync(join(repo,'real-sky/native-encoding.mjs'),'export const encoder=0;\n');
  assert.equal(auditScope({repo,base}).verdict,'PASS');
 }finally{rmSync(repo,{recursive:true,force:true});}
});

test('D-01 unknown ref and malformed status cannot produce a passing scope verdict',()=>{
 assert.throws(()=>auditScope({repo:'.',base:'refs/heads/does-not-exist-r003d'}));
 assert.equal(allowedChange('docs/state-contracts/R003D.md','?'),false);
});
