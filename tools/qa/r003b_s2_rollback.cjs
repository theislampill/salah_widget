'use strict';
// Prepare a complete authored-source rollback, including BOTH target writes.
// It never edits generated entries, resets a checkout or rebases a branch.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const {BASELINE}=require('./r003b_s2_registration.cjs');
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');
function prepareRollback({repo,out,expectedCandidateSha256}){
 if(!/^[0-9a-f]{64}$/.test(expectedCandidateSha256??''))throw new Error('exact candidate source SHA-256 required');
 const current=fs.readFileSync(path.join(repo,'src/native/index.html'));
 if(sha256(current)!==expectedCandidateSha256)throw new Error('candidate authored source hash mismatch');
 const parent=execFileSync('git',['-C',repo,'show',BASELINE+':src/native/index.html'],{maxBuffer:4*1024*1024});
 if(parent.equals(current))throw new Error('no candidate source delta to roll back');
 fs.writeFileSync(out,parent,{flag:'wx'});
 if(sha256(fs.readFileSync(out))!==sha256(parent))throw new Error('rollback readback differs');
 return {schema:'r003b-s2-complete-source-rollback/1',parent:BASELINE,candidateSourceSha256:expectedCandidateSha256,rollbackSourceSha256:sha256(parent),bytes:parent.length,scope:'entire src/native/index.html; CSS, markup and all script bytes including both anchor writes',next:'Apply the prepared authored source in a disposable rollback branch; rebuild twice, rebind actual invalidated pins, run the full registered population.'};
}
if(require.main===module){try{const args={};for(let i=2;i<process.argv.length;i+=2){const k=process.argv[i];if(!['--repo','--out','--candidate-sha256'].includes(k)||!process.argv[i+1]||Object.hasOwn(args,k))throw new Error('usage: --repo REPO --out NEW_FILE --candidate-sha256 EXACT_HASH');args[k]=process.argv[i+1];}console.log(JSON.stringify(prepareRollback({repo:args['--repo']??path.resolve(__dirname,'../..'),out:args['--out'],expectedCandidateSha256:args['--candidate-sha256']}),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={prepareRollback};
