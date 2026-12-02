/** Disposable, exact-commit subjects. Never edits the working product or generated files. */
import {spawn} from 'node:child_process';
import {createReadStream} from 'node:fs';
import {mkdir,readFile,writeFile,readdir,link,copyFile,rename,stat,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join,dirname} from 'node:path';
import {sha256,stableJson} from './r003c_optical_protocol.mjs';

export const archivePaths=['src/native','real-sky','moon','vendor/real-sky','tools','index.html','offline.html','GENERATED.json','config.js','builder.html'];
export async function hashFile(path){const h=createHash('sha256');for await(const chunk of createReadStream(path))h.update(chunk);return h.digest('hex');}
export async function command(exe,args,{cwd,timeoutMs=180000}={}) {
  return await new Promise((resolveResult,reject)=>{const p=spawn(exe,args,{cwd,stdio:['ignore','pipe','pipe'],windowsHide:true});let output='',error='',timer;
    p.stdout.on('data',b=>{if(output.length<2000000)output+=b.toString();});p.stderr.on('data',b=>{if(error.length<2000000)error+=b.toString();});
    timer=setTimeout(()=>p.kill('SIGKILL'),timeoutMs);p.on('error',e=>{clearTimeout(timer);reject(e);});p.on('close',(code,signal)=>{clearTimeout(timer);if(code!==0)reject(Error(`${exe} failed (${code??signal}): ${error.slice(-1500)}`));else resolveResult(output.trim());});
  });
}
export function variantSource(builder,source,variant) {
  if(!['B','A1','alpha1','opacity1','resetRevert'].includes(variant))throw Error('Unknown comparison variant');
  const once=(s,from,to,label)=>{if(s.split(from).length!==2)throw Error('Source drift at '+label);return s.replace(from,to);};
  if(variant!=='B')builder=once(builder,'.atmo .airglow,.atmo .aurora,.atmo .scatter,.atmo .belt,.atmo .anticrep,.atmo>.sun{display:none!important}', '.atmo .airglow,.atmo .aurora,.atmo .scatter,.atmo .belt,.atmo>.sun{display:none!important}','fan hide');
  if(variant==='alpha1')source=once(source,'rgba(255,238,222,.12) 2.6deg','rgba(255,238,222,1) 2.6deg','fan peak alpha');
  if(variant==='opacity1')source=once(source,'opacity:var(--anticrep,0);mix-blend-mode:screen;filter:blur(5px);transition:opacity 1.6s;', 'opacity:1;mix-blend-mode:screen;filter:blur(5px);transition:opacity 1.6s;','fan opacity control');
  if(variant==='resetRevert')source=once(source,'for(const key of ["--ray","--anticrep","--sunhalo","--sundogs","--sunpillar"])$(".c").style.setProperty(key,"0");', 'for(const key of ["--ray","--sunhalo","--sundogs","--sunpillar"])$(".c").style.setProperty(key,"0");','CI-07 reset');
  return {builder,source};
}
async function atomicWrite(path,data){const temp=path+'.r003c-write';await writeFile(temp,data,{flag:'wx'});await rename(temp,path);}
async function linkTree(source,dest) {
  await mkdir(dest,{recursive:true});for(const e of await readdir(source,{withFileTypes:true})){const a=join(source,e.name),b=join(dest,e.name);if(e.isDirectory())await linkTree(a,b);else if(e.isFile()){try{await link(a,b);}catch(error){if(!['EXDEV','EPERM','ENOTSUP'].includes(error.code))throw error;await copyFile(a,b);}}else throw Error('Unexpected special file in comparison archive');}
}
async function archive(root,commit,dest,python) {
  await mkdir(dest,{recursive:true});
  const script='import sys,tarfile\nwith tarfile.open(fileobj=sys.stdin.buffer,mode="r|") as t:\n t.extractall(sys.argv[1],filter="data")\n';
  await new Promise((ok,bad)=>{const a=spawn('git',['archive','--format=tar',commit,...archivePaths],{cwd:root,stdio:['ignore','pipe','pipe'],windowsHide:true}),b=spawn(python,['-c',script,dest],{stdio:['pipe','ignore','pipe'],windowsHide:true});let errors='',ac,bc,done=false;const timer=setTimeout(()=>{a.kill('SIGKILL');b.kill('SIGKILL');finish(Error('Archive timeout'));},180000);function finish(error){if(done)return;done=true;clearTimeout(timer);error?bad(error):ok();}function check(){if(ac!==undefined&&bc!==undefined)finish(ac===0&&bc===0?null:Error('Exact-commit archive failed: '+errors.slice(-1800)));}a.stdout.pipe(b.stdin);b.stdin.on('error',()=>{});for(const child of [a,b]){child.stderr.on('data',x=>{errors+=x;});child.on('error',finish);}a.on('close',c=>{ac=c;check();});b.on('close',c=>{bc=c;check();});});
}
export async function productIdentity(root) {
  const inventory=JSON.parse(await readFile(join(root,'GENERATED.json'),'utf8')),files={};
  for(const [path,expected] of Object.entries(inventory.files)){const actual=await hashFile(join(root,path));if(actual!==expected.sha256)throw Error('Generated inventory mismatch: '+path);files[path]=actual;}
  const authored={};for(const path of ['src/native/index.html','src/native/config.js','tools/build_native.py'])authored[path]=sha256((await readFile(join(root,path),'utf8')).replace(/\r\n?/g,'\n'));
  return {productSha256:sha256(stableJson({files,authored})),files,authored};
}
export async function prepareBuilds({root,out,python='python',subjectCommit}) {
  root=resolve(root);out=resolve(out);const head=await command('git',['rev-parse','HEAD'],{cwd:root});
  if(subjectCommit&&head!==subjectCommit)throw Error('Requested source commit is not checked out');subjectCommit=head;
  const dirty=await command('git',['status','--porcelain','--untracked-files=no'],{cwd:root});if(dirty)throw Error('Preparation requires a clean committed exact candidate');
  const tree=await command('git',['rev-parse','HEAD^{tree}'],{cwd:root}),original=await productIdentity(root),buildDir=join(out,'builds');
  try{await access(buildDir);throw Error('Build directory already exists; use a fresh campaign output');}catch(e){if(e.code!=='ENOENT')throw e;}
  await mkdir(buildDir,{recursive:true});const bRoot=join(buildDir,'B');await archive(root,head,bRoot,python);
  const builder=await readFile(join(bRoot,'tools/build_native.py'),'utf8'),source=await readFile(join(bRoot,'src/native/index.html'),'utf8');const builds={};
  for(const variant of ['B','A1','alpha1','opacity1','resetRevert']) {
    const dest=join(buildDir,variant);if(variant!=='B')await linkTree(bRoot,dest);
    const changed=variantSource(builder,source,variant);
    if(variant!=='B')await atomicWrite(join(dest,'tools/build_native.py'),changed.builder);
    if(changed.source!==source)await atomicWrite(join(dest,'src/native/index.html'),changed.source);
    const first=JSON.parse(await command(python,['tools/build_native.py'],{cwd:dest}));
    const second=JSON.parse(await command(python,['tools/build_native.py'],{cwd:dest}));
    if(second.written!==0||second.removed!==0||second.stage!=='complete-native-and-moon')throw Error('Second build wrote files or lacks its completion terminal for '+variant);
    const inventory=JSON.parse(await readFile(join(dest,'GENERATED.json'),'utf8'));
    if(variant==='B')for(const [p,h] of Object.entries(original.files))if(inventory.files[p]?.sha256!==h)throw Error('Rebuilt B differs from committed product: '+p);
    const entries={};for(const e of ['index.html','offline.html'])entries[e]={sha256:await hashFile(join(dest,e)),bytes:(await stat(join(dest,e))).size};
    const identity={schema:'r003c-build/1',variant,subjectCommit,tree,entries,sheetSha256:await hashFile(join(dest,'real-sky/native-sky.css')),authoredSha256:await hashFile(join(dest,'src/native/index.html')),builderSha256:await hashFile(join(dest,'tools/build_native.py')),generatedSha256:await hashFile(join(dest,'GENERATED.json')),productSha256:original.productSha256,archive:{method:'git archive',commit:head,pathspecs:archivePaths},builds:{first,second}};
    identity.identitySha256=sha256(stableJson(identity));builds[variant]={root:dest,identity};
  }
  // Hard-link copies are safe only because authored mutations and the native publisher
  // replace files atomically. Recheck B and the working product after all variants.
  if((await productIdentity(root)).productSha256!==original.productSha256||(await productIdentity(bRoot)).productSha256!==original.productSha256)throw Error('Comparison preparation changed baseline product');
  const record={schema:'r003c-build-set/1',subjectCommit,tree,productSha256:original.productSha256,builds:Object.fromEntries(Object.entries(builds).map(([k,v])=>[k,{root:'builds/'+k,identity:v.identity}]))};
  await writeFile(join(out,'builds.json'),JSON.stringify(record,null,2)+'\n',{flag:'wx'});return builds;
}
export async function loadBuilds(out) {
  const record=JSON.parse(await readFile(join(out,'builds.json'),'utf8')),builds={};
  for(const [variant,b] of Object.entries(record.builds)){if(b.root!=='builds/'+variant||!['B','A1','alpha1','opacity1','resetRevert'].includes(variant))throw Error('Invalid build path');const root=join(out,b.root),{identitySha256,...identity}=b.identity;if(sha256(stableJson(identity))!==identitySha256)throw Error('Build identity was edited');
    for(const e of ['index.html','offline.html'])if(await hashFile(join(root,e))!==identity.entries[e].sha256)throw Error('Stale '+variant+' '+e);
    for(const [p,key] of [['real-sky/native-sky.css','sheetSha256'],['src/native/index.html','authoredSha256'],['tools/build_native.py','builderSha256'],['GENERATED.json','generatedSha256']])if(await hashFile(join(root,p))!==identity[key])throw Error('Stale comparison input '+variant+' '+p);
    await productIdentity(root); // Validate every linked/embedded asset in the generated inventory.
    builds[variant]={root,identity:b.identity};
  }
  if(Object.keys(builds).length!==5)throw Error('Incomplete comparison build set');return builds;
}
