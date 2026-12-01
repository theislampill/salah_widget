/** R003D D-01 path boundary. Read-only; no source or Git ref is modified. */
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export function allowedChange(path,status){
 if(typeof path!=='string'||!path||path.includes('\\')||path.split('/').some(p=>p==='..'||p==='.'||p==='')||!['A','M','D','T','U'].includes(status))return false;
 if(status==='U'||status==='T')return false;
 if(path==='tests/r003d-visual-noise.test.mjs')return status==='D';
 return path.startsWith('docs/')||/^tools\/qa\/r003d_[^/]+$/.test(path)||path==='tests/regression-population.json';
}

export function auditScope({repo='.',base}){
 if(typeof base!=='string'||!base||base.startsWith('-'))throw new TypeError('base must be a commit or ref');
 const git=(...argv)=>execFileSync('git',argv,{cwd:repo,encoding:'utf8',stdio:['ignore','pipe','pipe']});
 const boundBase=git('rev-parse','--verify',`${base}^{commit}`).trim();
 const head=git('rev-parse','--verify','HEAD').trim();
 const fields=git('diff','--name-status','--no-renames','-z',boundBase,'--').split('\0');
 const changes=[];
 for(let i=0;i<fields.length-1;i+=2){
  if(!fields[i+1])throw new Error('Malformed Git diff status');
  changes.push({status:fields[i],path:fields[i+1]});
 }
 for(const path of git('ls-files','--others','--exclude-standard','-z').split('\0').filter(Boolean))changes.push({status:'A',path});
 changes.sort((a,b)=>a.path.localeCompare(b.path));
 const forbidden=changes.filter(x=>!allowedChange(x.path,x.status));
 return {schema:'r003d-scope/1',acceptanceRows:['D-01'],base:boundBase,head,changes,forbidden,verdict:forbidden.length?'FAIL':'PASS',scope:'path boundary only; build identity and product source equality are separate evidence'};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const args=process.argv.slice(2);let base,out;
  for(let i=0;i<args.length;i++){
   if(args[i]==='--base'&&args[i+1])base=args[++i];
   else if(args[i]==='--out'&&args[i+1])out=args[++i];
   else throw new Error('Usage: node tools/qa/r003d_scope.mjs --base REF [--out FILE]');
  }
  const report=auditScope({base}),text=JSON.stringify(report,null,2)+'\n';
  if(out)writeFileSync(out,text,{flag:'wx'});
  process.stdout.write(text);process.exitCode=report.verdict==='PASS'?0:1;
 }catch(error){process.stderr.write(`R003D scope INCOMPLETE: ${error.message}\n`);process.exitCode=2;}
}
