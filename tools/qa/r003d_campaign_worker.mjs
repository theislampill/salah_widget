import http from 'node:http';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {attachIsolation,controlFailures,launchSpec,verifyIsolation} from './r003d_campaign_plan.mjs';
import {retainObservation,workerReceipt} from './r003d_campaign_receipts.mjs';
const qa=path.dirname(fileURLToPath(import.meta.url)), root=path.resolve(qa,'../..');
const digest=b=>createHash('sha256').update(b).digest('hex');
const variants=['E0','E1','E2','N1','N2','N3'];
const cssHash='b8756566543d8691eb0fc4e2fb14e777fb11cf5b864d01d5a3953f51b8e9c10b';
export function cloudReader(iterator){
  let current,finished=false,queue=Promise.resolve();
  return (index,key)=>{
    const read=queue.then(async()=>{
      if(!Number.isInteger(index)||index<0||index>=60||!['metadata','e0','fractional'].includes(key))throw Error('unknown cloud frame component');
      if(current?.frameIndex!==index){
        if(finished||index!==(current?current.frameIndex+1:0))throw Error('out-of-order cloud frame');
        const next=await iterator.next();
        if(next.done||next.value.frameIndex!==index)throw Error('incomplete verified cloud sequence');
        current=next.value;
        if(index===59){finished=true;if(!(await iterator.next()).done)throw Error('extra verified cloud frame');}
      }
      const {frameIndex,utc,width,height,cloudSha256}=current;
      if(key==='metadata')return Buffer.from(JSON.stringify({frameIndex,utc,width,height,cloudSha256}));
      const bytes=current[key];return Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    });
    queue=read.catch(()=>{});return read;
  };
}
export async function serveFrames(corpus,manifest,captures,outDir,cloud=null) {
  const frames=new Map([...manifest.scenes,...manifest.controls,...(manifest.refined||[]),...(manifest.sequence||[])].map(f=>[f.id,f]));
  const server=http.createServer(async(req,res)=>{
    try{
      const pathname=new URL(req.url,'http://127.0.0.1').pathname;
      let data,type='application/octet-stream';
      if(req.method!=='GET')throw Error('read-only server');
      if(pathname==='/'){
        data=await readFile(path.join(qa,'r003d_display.html'));type='text/html; charset=utf-8';
        res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self' http://r003d-denied.invalid ws://r003d-denied.invalid; worker-src 'none'; img-src 'self'; frame-src 'none'; base-uri 'none'; form-action 'none'");
      }else if(pathname==='/worker-probe.js'){
        data=Buffer.from('self.postMessage("unexpected worker execution")');type='text/javascript';
      }else if(/^\/qa\/r003d_[a-z0-9_]+\.mjs$/.test(pathname)){
        data=await readFile(path.join(qa,path.basename(pathname)));type='text/javascript';
      }else if(/^\/product\/real-sky\/(?:native-encoding|core\/src\/[a-z0-9-]+)\.mjs$/.test(pathname)){
        data=await readFile(path.join(root,pathname.slice('/product/'.length)));type='text/javascript';
      }else if(cloud&&/^\/cloud\/\d+\/(?:metadata|e0|fractional)$/.test(pathname)){
        const [, ,index,key]=pathname.split('/');
        data=await cloud(Number(index),key);if(key==='metadata')type='application/json';
      }else if(pathname.startsWith('/frame/')){
        const [, ,id,key,...rest]=pathname.split('/'),f=frames.get(id);
        if(!f||rest.length)throw Error('unknown frame');
        if(key==='metadata'){data=Buffer.from(JSON.stringify({exposure:f.exposure}));type='application/json';}
        else{
          if(!['linear','fractional','e0'].includes(key))throw Error('unknown component');
          data=await readFile(path.join(corpus,f[key+'Path']));
          const gzip=f[key+'Path'].endsWith('.gz');
          if(digest(data)!==(gzip?f.storedHashes[key]:f.hashes[key]))throw Error('frame bytes changed');
          if(gzip)res.setHeader('Content-Encoding','gzip');
        }
      }else if(pathname.startsWith('/capture/') && captures.has(pathname.slice(9))){
        data=await readFile(path.join(outDir,pathname.slice(9)));type='image/png';
      }else throw Error('unknown asset');
      res.writeHead(200,{'content-type':type,'cache-control':'no-store'});res.end(data);
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {origin:'http://127.0.0.1:'+server.address().port,close:()=>{server.closeAllConnections();server.close();}};
}
export async function verifyStyle(){
  const [page,source]=await Promise.all([readFile(path.join(qa,'r003d_display.html'),'utf8'),readFile(path.join(root,'src/native/index.html'),'utf8')]);
  const rule=s=>s.match(/^\.p\{[^\r\n]*/m)?.[0];
  if(!rule(page)||rule(source)!==rule(page)||digest(rule(page))!==cssHash)throw Error('glass rule provenance mismatch');
  return cssHash;
}
export async function acquire(input) {
  const {cell,corpus,outDir,playwrightEntry,manifestSha}=input;
  const mbytes=await readFile(path.join(corpus,'manifest.json'));
  if(digest(mbytes)!==manifestSha)throw Error('manifest changed after preflight');
  const manifest=JSON.parse(mbytes),captures=new Set(),files={};
  let cloud=null;
  if(cell.kind==='cloud-sequence'){
    const source=await import('./r003d_cloud_transition.mjs');
    cloud=cloudReader(source.verifiedCloudTransitionFrames());
  }
  const {origin,close}=await serveFrames(corpus,manifest,captures,outDir,cloud);
  let browser;
  const measurements={};
  const check=async(ok,reason,observed)=>{if(!ok)await retainObservation(input,reason,observed);};
  try {
    const lib=await import(pathToFileURL(playwrightEntry));
    const playwright=lib.default||lib;
    const executablePath=playwright[cell.engine].executablePath();
    browser=await playwright[cell.engine].launch({...launchSpec(cell.engine,cell.headed),executablePath});
    const context=await browser.newContext({viewport:{width:360,height:560},deviceScaleFactor:cell.dpr,serviceWorkers:'block'});
    const isolation=await attachIsolation(context,origin),page=await context.newPage();
    page.setDefaultTimeout(30000);
    await page.goto(origin+'/');await page.waitForFunction(()=>Boolean(window.r003d));
    const call=async(method,...args)=>{
      try{return await page.evaluate(([name,args])=>window.r003d[name](...args),[method,args]);}
      catch(e){
        for(const reason of ['browser E0 differs from corpus','putImageData mismatch','period-4 carrier missing']){
          if(e.message.includes(reason))await retainObservation(input,reason,{method,args});
        }
        throw e;
      }
    };
    const render=(variant,glass='off',measure=false)=>call('render',{variant,glass,layout:cell.layout,measure});
    const save=async(name,clip)=>{
      const png=await page.screenshot({type:'png',clip,scale:'device'});
      await writeFile(path.join(outDir,name),png);captures.add(name);files[name]=digest(png);
    };
    const clips={card:{x:0,y:0,width:325,height:530},rows:{x:100,y:380,width:200,height:120}};
    const capture=async(prefix,regions=['card','rows','source'])=>{
      for(const region of regions)await save(prefix+'-'+region+'.png',clips[region]);
    };
    await call('load',cell.kind==='control'||cell.kind==='scene'||cell.kind==='glass'?cell.fixture:'ramp');
    await render('E0');
    const geometry=await call('geometry');
    const c=geometry.canvas,main=cell.layout==='main';
    clips.source={x:c.x+100*c.width/325,y:c.y+380*c.height/530,width:200*c.width/325,height:120*c.height/530};
    await check(c.x===(main?1:0)&&c.y===(main?1:0)&&c.width===(main?323:325)&&c.height===(main?528:530)&&geometry.dpr===cell.dpr,
      'geometry/DPR mismatch',geometry);
    if(cell.kind==='diagnose'){
      measurements.probe=await page.evaluate(async()=>{
        let http=false,socket=false,worker=false;
        try{await fetch('http://r003d-denied.invalid/probe',{mode:'no-cors'});}catch{http=true;}
        socket=await new Promise(resolve=>{const ws=new WebSocket('ws://r003d-denied.invalid/probe');
          ws.onmessage=()=>resolve(false);ws.onerror=()=>resolve(true);ws.onclose=()=>resolve(true);});
        worker=await new Promise(resolve=>{
          document.addEventListener('securitypolicyviolation',e=>{if(e.effectiveDirective==='worker-src')resolve(true);},{once:true});
          try{const w=new Worker('/worker-probe.js');w.onmessage=()=>resolve(false);w.onerror=e=>e.preventDefault();}
          catch(e){if(e.name==='SecurityError')resolve(true);else throw e;}
        });
        return {http,socket,worker};
      });
      await check(Object.values(measurements.probe).every(Boolean),'escape probe admitted',measurements.probe);
      try{verifyIsolation(isolation,true);}catch(e){await retainObservation(input,e.message,isolation);}
    }
    if(cell.kind==='alias'||cell.kind==='diagnose'){
      await render('period4');await capture('period4',['card']);
      const alias=await call('alias','period4-card.png');measurements.alias=alias;await check(Math.abs(alias.driftPx-(main?2:0))<=.3,'period-4 drift outside 0.3 px',alias);
    }
    if(['control','scene','diagnose','glass'].includes(cell.kind)){
      const names=cell.kind==='control'||cell.kind==='diagnose'?variants:variants.slice(0,3);
      const frames=cell.kind==='scene'||(cell.kind==='glass'&&cell.fixture==='owner-clear')?
        [{id:cell.fixture,prefix:''},{id:cell.fixture+'-refined',prefix:'refined-'}]:[{id:cell.kind==='diagnose'?'ramp':cell.fixture,prefix:''}];
      measurements.frames={};
      for(const {id,prefix} of frames){
        await call('load',id);
        const samples={};
        for(const v of names){
          const off=await render(v,'off',true);
          if(['control','diagnose'].includes(cell.kind)){
            if(v==='N2')await check(off.metrics.maxAbsDelta>1,'N2 amplitude discriminator missed',off.metrics);
            if(v==='N3')await check(off.metrics.structure.peakRatio>3,'N3 structure discriminator missed',off.metrics);
            if(id==='ramp'&&['E1','E2'].includes(v))await check(off.metrics.contour.lowPassErrorRms<samples.E0.backing.contour.lowPassErrorRms,'ramp contour discriminator missed',off.metrics);
          }
          await capture(prefix+v+'-off');
          await render(v,'on');await capture(prefix+v+'-on');
          const glass=await call('compare',prefix+v+'-off-rows.png',prefix+v+'-on-rows.png');
          const delta={};
          for(const state of ['off','on'])for(const region of ['source','rows'])
            delta[state+'-'+region]=await call('compare',prefix+'E0-'+state+'-'+region+'.png',prefix+v+'-'+state+'-'+region+'.png',true);
          const phase=['E1','E2'].includes(v)?await call('phase',prefix+'E0-off-card.png',prefix+v+'-off-card.png',v):null;
          samples[v]={phase,backing:off.metrics,glass,glassStatus:glass.meanAbs<=.03?'INCONCLUSIVE':'MEASURED',delta,
            backingStructure:off.metrics.structure.peakRatio>3?'ABOVE 3x (PROPOSED FFT CONVENTION)':'WITHIN 3x (PROPOSED FFT CONVENTION)'};
        }
        await render('E0','off');await capture(prefix+'E0-repeat',['rows']);
        const repeat=await call('compare',prefix+'E0-off-rows.png',prefix+'E0-repeat-rows.png');
        measurements.frames[id]={variants:samples,repeat};await check(repeat.maximum===0,id+' E0 rerun differs',repeat);
      }
    }else if(cell.kind==='timing'){
      measurements.timing={};
      for(const v of variants){
        const observation=await call('benchmark',v);measurements.timing[v]=observation;
        if(['E0','E1','E2','N1'].includes(v))await check(observation.repeatBytesIdentical===(v!=='N1'),'repeat skip discriminator missed',{v,observation});
      }
    }else if(cell.kind==='cloud-sequence'){
      measurements.cloud={scope:'controlled cloud painter frames on a fixed public day background; no native weather renewal',source:'prepaint backing RGBA',frames:[]};
      for(let index=0;index<60;index++){
        const frameInfo=await call('loadCloud',index),samples={};
        for(const v of ['E0','E1','E2']){
          samples[v]=await call('step',v,index);await capture(v+'-'+String(index).padStart(3,'0'),['card']);
        }
        measurements.cloud.frames.push({frameInfo,samples});
      }
    }else if(cell.kind==='sequence'){
      if(manifest.sequence?.length!==120)throw Error('required 120-frame sequence absent');
      measurements.sequenceSource='prepaint backing RGBA';
      measurements.sequence={};
      for(const v of variants){
        const frames=[];
        for(const [index,item] of manifest.sequence.entries()){
          await call('load',item.id);frames.push(await call('step',v,index));await capture(v+'-'+String(index).padStart(3,'0'),['card']);
        }
        measurements.sequence[v]=frames;
        if(v==='N1')await check(frames.slice(1).some(f=>f.transition.drivenFraction>.005),'N1 shimmer discriminator missed',{v,frames});
      }
      const max=v=>Math.max(...measurements.sequence[v].slice(1).map(f=>f.transition.drivenFraction));
      measurements.candidateToggleStatus=Object.fromEntries(['E1','E2'].map(v=>[v,max(v)>.005?'BACKING RGBA ABOVE NUMERIC BOUND':'BACKING RGBA WITHIN NUMERIC BOUND; COMPOSITOR AND PANEL PENDING']));
    }
    const observed=await call('geometry');
    const environment={engine:browser.browserType().name(),loadedFrames:observed.loadedFrames,engineVersion:browser.version(),executable:path.basename(executablePath),launch:launchSpec(cell.engine,cell.headed),geometry,clips,glassRuleSHA256:cssHash};
    const failures=controlFailures(cell,{measurements,environment,isolation});
    return await workerReceipt(input,{status:failures.length?'FAIL':'MEASURED',reason:failures.join(', ')||null,failures,measurements,environment,files,isolation,grain:'HELD'});
  }finally{try{await browser?.close();}finally{close();}}
}
