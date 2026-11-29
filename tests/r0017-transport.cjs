/* Actual wrapper hooks/transport under VM; DOM parsing is deliberately stopped.
 * These controls do not execute/qualify the widget or replace native smoke runs. */
"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const root=path.resolve(process.argv[2]||path.join(__dirname,".."));
const index=fs.readFileSync(path.join(root,"index.html")),wrapper=fs.readFileSync(path.join(root,"tests/widget-fixture.html"),"utf8");
const scriptContract=fs.readFileSync(path.join(root,"tests/native-script-contract.js"),"utf8");
const todayURL="https://api.aladhan.com/v1/timings/07-09-2026?latitude=24.47&longitude=39.61&method=4&school=0";
const tomorrowURL="https://api.aladhan.com/v1/timings/08-09-2026?latitude=24.47&longitude=39.61&method=4&school=0";
// A mutation control must change one known anchor, never pass on unchanged bytes.
function replaceOnce(source,before,after,label){
  assert.notEqual(before,"",label+": empty mutation anchor");
  assert.notEqual(before,after,label+": unchanged replacement");
  assert.equal(source.split(before).length-1,1,label+": expected exactly one mutation anchor");
  const changed=source.replace(before,after);
  assert.notEqual(changed,source,label+": mutation changed no bytes");
  return changed;
}
const sourceText=index.toString("utf8");
const actualScripts=[...sourceText.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
const firstPaint=actualScripts[1]?.[1].includes('id="native-first-paint-code"')?actualScripts[1]:null;
const legacyHostCount=sourceText.split('src="moon/moon-host.js"').length-1;
// The synthetic branch tests the wrapper's legacy script allowlist only. Its
// product bodies remain unchanged; it never executes a legacy Moon runtime.
const legacyFlag='<script>if(location.protocol==="file:")window.__SALAH_MOON_OFFLINE__=true;</script>';
const legacyHost='<script src="moon/moon-host.js"></script>';
// The legacy structural control substitutes transport shells only; retaining
// both split and legacy transports would be a genuinely invalid mixed owner.
let legacyBase=sourceText;
for(const id of ['moon-initial-code','moon-refinement-code']){
  const matching=actualScripts.filter(s=>s[1].trim()==='id="'+id+'"');
  assert.ok(matching.length<=1,'ambiguous actual '+id);
  if(matching.length)legacyBase=replaceOnce(legacyBase,matching[0][0],'','legacy '+id+' removal');
}
const legacySource=legacyHostCount===0
  ?replaceOnce(legacyBase,'</body>',legacyFlag+legacyHost+'</body>','legacy structural fixture')
  :sourceText;
// Explicit generated-parent/structural pairs; current source never supplies its own trusted digest.
// Reviewed 2c source: FINAL-SOURCE-REVIEW.md SHA256 db16e71a91364b796bad341091aab558bbe45fdcf7dd571b9c5bc2ec4ddf70e2.
// CSS-scope v2 static review SHA256 919fca2bd6dc49a932c84ad89f6cead7c31062099e526a35a4866a36a4c3c007; real builder match is required before applying this rebind.
const reviewedLegacyInputs=Object.freeze({
  // Published passive bootstrap 4bb53f18fa863e17334e1f66373750e1fedf476e; exact source/port reviews in native-script-contract.js.
  // Only the established transport-shell transform is admitted; no runtime or geometry claim.
  'a96a7ea44e04556701f05a36a37e4c43d657a21b2b9682fea324dcb2932b55c9':Object.freeze({tree:'1a0ec9ee9a4cf3ce6980def350c89bab43775f19',structuralSha256:'5e4d7882ad95ed3d222b138f966cbbd0e350c89475209c6e120bed584ffa1d6d'}),
  // Successor optional component: non-author review bcfd1c1f581b453195b235794dc8c36151479c2d766ea4a1fb0bed6fc7c6031a;
  // actual two-build receipt f1300704607497a97caad95a533ab9855bceacb49bee97a0c898302bbc9a7e6e. Earlier pairs remain unchanged.
  '876eb9ebd2c6d3e1cc48f5d040af289bdd58687762c7d435084e982fdc6cd4d6':Object.freeze({tree:null,baseTree:'782e5dbafc5020a8083ea05c625068f13762f19c',structuralSha256:'1550bf2e416c8fe31f415814b57ebdc47d89552bc8195cd16deaea2206d30f63'}),
  // Pending-prayer correction: exact public source and repeated canonical build, documented in R002F-A2-completion-verification.json.
  '136ce71732eddb86042c2cb100375af7455ca80fd10b17f1c4e38b2af2a882be':Object.freeze({tree:'ab94dfbb7dd7de4ce899aef3fcdfeb39679d5f00',structuralSha256:'736ebe058da24d86d181385680dbdd754f29e8af67b7f0e0cb75bc99a22ee664'}),
  // Held-receipt/scrim V2: actual two-build receipt c51061380fb5cd6292c68c82de593762d3b86cedb43dafa87fca9d855ccdf73c; independent source manifests retained in native-script-contract.js.
  'c082abe5c92802957c2fe2f094d97c6c0b4e55ddce69ea977c386443c812eafe':Object.freeze({tree:'01087153e4c1adf620cf1c32976648fa19abe7f5',structuralSha256:'8ecfdb98cd5c104f9ae578841ef13cd5fde1bf6dd63ebc5f4b4b6a91449f396e'}),
  // Startup pair: source review c2f89174e7f379f2e65c094acc051ecd9faa9fd3438385fec33dc290e51e886b, actual build 32e4bdc48438c25be1a2a81a547a395f77d5482af50421882c4c5d6b70ec6814.
  '5d2f56752eeed4f0853158efbca9fca61c0a97bba66ac12700e1be7972075208':Object.freeze({tree:null,baseTree:'bdc2cf90405c5379fe906e98cba867c690fb670d',structuralSha256:'06a15bab91cb304f3a8fbf4a516a77fd5693d1c0626ff10d03feb531b2cc1140'}),
  'b43b064bd881b670100b54e514b36264168b68df5cc4cfc6c10f58a5d02648e0':Object.freeze({tree:null,baseTree:'2c5e9ebe04c75113f68d042c1466726e4d54eca1',sourceManifestSha256:'62b5d8b2076ef73ef44cd14c0007cf112c25462b74963ba2441bee036b9b8842',structuralSha256:'1ece7dd14dcdde4a494cb25498008b577d04187e12e88bf9f295e71507500c34'}),
  '64fb23d631b975394a886c791ef2b137b0b56d3b9e58928cb0da00a7bb8adb53':Object.freeze({tree:'4e633fb954810d7c9410e017be3c140a2f277bb5',structuralSha256:'ffcaa0d23996f65f1fdda590a3feec02df414dfd3236f06710c4dc1132dc1266'}),
  'b5eab241718c3b7af07950365528cbafb3184bc9d28ddebaf23af7899a293cb4':Object.freeze({tree:'2c5e9ebe04c75113f68d042c1466726e4d54eca1',structuralSha256:'680c244e988a4f97ff3736159fec48f6759b32f42e5154da5f495b8e7e099f62'})
});
const legacyParentSha256=crypto.createHash('sha256').update(index).digest('hex');
const sourceProfiles={actual:{scriptCount:actualScripts.length,firstPaint:!!firstPaint,legacyHostCount},
  legacyMoon:{input:legacyHostCount===0?"source-derived structural fixture":"actual source",
    sourceSha256:crypto.createHash("sha256").update(legacySource).digest("hex"),runtimeQualified:false,
    // Rebind history (owner decision 10.7, retained and attributed): R000D ba0851ae28520c0b402dcbd876e3135f502500df,
    // parent e41ba4341cb22741f97719dc08bccfad895f8fe5f11bc67288ad70663913f1f5, structural 7a83847286468bd9f2443e36b2709ba555e89bf79a9523d8e19b28eb6a2b7a9d;
    // R0021 dcc8206b0e466fefc4827872e7d784b99ff56c63, parent c6e0e2e089d53a00626c3014f1db040162af8849a35973d8b453b1c19b00a2ff, structural 20d1a5b0 (unchanged at de68e848:
    // the transform removes the Moon initial tag, the only bytes de68e848 changed); R0021 de68e8486959cc58fcc284f4cbe28201349a278f,
    // parent 70b8ca1f4c340603b5b685ab7515fc77d5fb03083a8107f0391418654515297a, structural 20d1a5b0 (unchanged again at 145b7ba9).
    // R0021 145b7ba9cb3164fc94545e29d6d37cc4d5b2248b, parent fc2aa8d199ef8a60bfb9b7292195c29cee85954ad625ff7bad4cd1f873641127, structural 20d1a5b0.
    // R0003 reconciliation onto main 7f2e8d16 (merge 64258c86). Previous parents, retained with their structural
    // digests in native-script-contract.js RETAINED_INPUTS: ff7b042d/987125da (R0026), a06957c6/598287a4 (R0003).
    // R0003 64258c865846aa27b70681ae33038dae017f864c, parent 9f2fb30b19aa103c2511418970291bba84dbe3bf3acaca536f4410a8669498d5, structural 5269f97a.
    // R0021 stacked on R000F 2aa3bd11 by merge 65f7c75a (both sides' entries kept; structural 4af7e86f).
    // R0027 on main 645b53cc: 77014952203f373d3646cef7ea291a2196833aa6, parent df1c6e9daf008247d9c6377275a6a905039ff58e2d4c21694d8824590022b37f, structural 902f326d (retained).
    // R0021 65f7c75a89bbc9f737dc72d8cbf79a213fc76a73, parent 0f765e335ffb348d4f3cd35f2c379dfd13e8998b3f7df5e7496583561c4925fb, structural 4af7e86f (retained).
    // R0027 stacked on R0021 68891b4f by merge 5dd7c558 (spectral transform only; both sides' entries kept; structural 1a5c5031).
    // R002D timezone authority ee2f9d12 on main 5b846476: previous parent 5dd7c558/e3a3dedb (structural 1a5c5031, retained).
    // R002C render-loop containment 46908d51 (review corrections) on main bcd02af2: previous parent ee2f9d12/794bb701 (structural 9e8f20a6, retained).
    // R002E prayer presentation residuals 421a44a9 (merged with main 885d5a31): previous parent 46908d51/531bea69 (structural 78079b51, retained).
    // R0034 refined-sky identity 1f13b185 on main 664ebe22: previous parent 421a44a9/3a93bfc9 (structural 3c1f1a0a, retained).
    // R002F weather renewal (merged with main 516d8cc8): previous parent 1f13b185/dbc77c67 (R0034, structural 9bbec583, retained).
    // R0030 settings Reset authority 2969319f merged with main 9d903d6b (R002F): previous parent f7e35be7/226266a2 (structural 580a0ee3, retained).
    // R003A merged with main 2722590f at d2b31fa1: previous parent 2969319f/7c2175b2 (main, retained).
    // R0032 location retention and radar minimisation (merged with main 93f7c262): previous parent d2b31fa1/cccd79a0 (R003A, structural 4273983a, retained).
    // R0031 GPS slice merged with main 48ba76db at 83b9b5df: previous parent 3162f303/a2336574 (R0032, structural 9f4e8ed3, retained).
    // R0033 Moon recovery/light gate merged with main 8990c36d (R0031): previous parent 83b9b5df/78c3ae8a (R0031, structural 08800e5a, retained).
    // R0036 diagnostic purity on main a196351b at 26e79798 (merged with main 47608f15 at 00f65298): previous parent 0329221a/3615841c (R0033, structural e0acbaae, retained).
    // Previous report metadata named 26e797983fbfda080307dc1fda336e9ad2fac560 /
    // c2c827c7e5d4d203a757483de1b8d3e01c8d31984a20b8ad9d06e5a799d5ae12.
    // The private candidate has a tree identity, not an invented historical commit.
    parentCommit:null,parentTree:reviewedLegacyInputs[legacyParentSha256]?.tree??null,parentBaseTree:reviewedLegacyInputs[legacyParentSha256]?.baseTree??null,parentSha256:legacyParentSha256,
    transform:'Remove both complete Moon initial/refinement tags once; append the exact legacy file flag and moon-host tag before </body>; all other bytes unchanged.'}};
async function setup(mode="healthy",options={}){
  let sourceCalls=0,realStorageCalls=0;const errorEl={};
  const source=options.source??index;
  const ctx=vm.createContext({URL,URLSearchParams,Date,DOMException,Response,TextDecoder,TextEncoder,Uint8Array,console,
    crypto:crypto.webcrypto,location:{search:"?mode="+mode+"&attempt=1",hash:"#lat=24.47&lon=39.61&method=4&simWx=0&tz=Asia/Riyadh&qa=1",href:"http://127.0.0.1:8765/tests/widget-fixture.html"},
    document:{getElementById(){return errorEl;}},
    DOMParser:class{parseFromString(){throw Error("Controlled parser stop: VM is not a browser");}},
    fetch(input){sourceCalls++;assert.equal(String(input),"http://127.0.0.1:8765/index.html");
      if(options.rejectSource)return Promise.reject(Error("Controlled source fetch rejection"));
      return Promise.resolve(new Response(source,{status:options.status??200}));}
  });ctx.window=ctx;
  Object.defineProperty(ctx,"localStorage",{configurable:true,get(){realStorageCalls++;throw Error("Real storage access forbidden");}});
  // Expose completion of the existing wrapper IIFE, changing no transport logic.
  const activeWrapper=options.wrapper??wrapper;
  const declaredScripts=[...activeWrapper.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  if(!options.missingContract&&declaredScripts[0]?.[1].trim()==='src="native-script-contract.js"')
    vm.runInContext(scriptContract,ctx,{filename:'actual native-script-contract.js'});
  const wrapperScripts=declaredScripts.filter(s=>s[2].trim());
  assert.equal(wrapperScripts.length,1,'one actual wrapper inline owner');
  const activeScript=wrapperScripts[0][2];
  const exposed=activeScript.replace("start().catch(failure);","window.__fixturePolicy=policy;return start().catch(failure);");
  assert.notEqual(exposed,activeScript,"wrapper completion anchor missing");
  await vm.runInContext(exposed,ctx,{filename:"actual widget-fixture script (parser deliberately stopped)"});
  const metaPolicy=activeWrapper.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  return {ctx,report:ctx.__widgetFixture,errorEl,sourceCalls,realStorageCalls,metaPolicy,policy:ctx.__fixturePolicy};
}
// CSP3 gates WebAssembly compilation separately from JavaScript eval. These
// source-only controls read the actual wrapper's produced policy; they do not
// execute a browser/worker or claim that a lunar surface meets its deadline.
const originalPolicy="default-src 'none'; script-src 'self' 'unsafe-inline' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'none'; base-uri 'self'; form-action 'none'";
const wasmPolicy=originalPolicy.replace("'unsafe-inline' blob:","'unsafe-inline' 'wasm-unsafe-eval' blob:");
function admitMoonPolicies(h){
  assert.equal(h.metaPolicy,h.policy,"initial and wrapped policies must both admit the required capability");
  assert.equal(h.policy,wasmPolicy,"only WebAssembly compilation may be added to the retained policy");
  assert.ok(!h.policy.includes("'unsafe-eval'"),"general JavaScript eval remains forbidden");
}
function policyWrapper(metaPolicy,bodyPolicy){
  const meta=wrapper.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  const body=wrapper.match(/const policy="([^"]+)";/)[1];
  let changed=wrapper;
  if(meta!==metaPolicy)changed=replaceOnce(changed,'content="'+meta+'"','content="'+metaPolicy+'"','initial CSP');
  if(body!==bodyPolicy)changed=replaceOnce(changed,'const policy="'+body+'";','const policy="'+bodyPolicy+'";','wrapped CSP');
  return changed;
}
const results=[];
async function check(name,fn){try{await fn();results.push({name,result:"PASS"});}catch(e){results.push({name,result:"FAIL",error:e.message});}}
async function main(){
  await check("actual wrapper loads source digest and isolates all hooks before parser",async()=>{
    const h=await setup();assert.equal(h.sourceCalls,1);assert.equal(h.realStorageCalls,0);
    assert.equal(h.report.sourceSha256,crypto.createHash("sha256").update(index).digest("hex"));
    assert.equal(h.report.initialStorageEntries,0);assert.equal(h.report.storageIsolated,true);assert.equal(h.report.clockFixed,true);assert.equal(h.report.fetchIntercepted,true);
    assert.match(h.report.error,/Controlled parser stop/);assert.match(h.errorEl.textContent,/Fixture bootstrap error/);
    assert.equal(h.ctx.Date.now(),1788773400000);assert.equal(new h.ctx.Date().toISOString(),"2026-09-07T09:30:00.000Z");
    assert.equal(new h.ctx.Date(0).toISOString(),"1970-01-01T00:00:00.000Z");assert.equal(h.ctx.Date.UTC(1970,0,1),0);assert.equal(h.ctx.Date.parse("1970-01-01T00:00:00Z"),0);
  });
  await check("both actual fixture policies admit required WASM without general eval",async()=>{
    const h=await setup();admitMoonPolicies(h);
    assert.equal(h.sourceCalls,1);assert.equal(h.realStorageCalls,0);assert.match(h.report.error,/Controlled parser stop/);
  });
  await check("old, one-sided and broader fixture policies cannot satisfy the capability contract",async()=>{
    for(const [meta,body] of [[originalPolicy,originalPolicy],[originalPolicy,wasmPolicy],[wasmPolicy,originalPolicy],
      [wasmPolicy.replace("'wasm-unsafe-eval'","'unsafe-eval'"),wasmPolicy.replace("'wasm-unsafe-eval'","'unsafe-eval'")]]){
      const h=await setup("healthy",{wrapper:policyWrapper(meta,body)});
      assert.throws(()=>admitMoonPolicies(h),/policies must both|only WebAssembly/);
      assert.equal(h.sourceCalls,1);assert.equal(h.realStorageCalls,0);assert.match(h.report.error,/Controlled parser stop/);
    }
  });
  await check("healthy transport uses real Response/json and distinct synthetic dates",async()=>{
    const h=await setup(),today=await h.ctx.fetch(todayURL,{cache:"no-store"}),tomorrow=await h.ctx.fetch(new URL(tomorrowURL));
    assert.equal(today.ok,true);assert.equal(today.headers.get("Content-Type"),"application/json");
    const a=await today.json(),b=await tomorrow.json();
    assert.equal(a.data.timings.Asr,"15:30");assert.equal(a.data.meta.timezone,"Asia/Riyadh");
    assert.equal(a.data.date.gregorian.date,"07-09-2026");assert.equal(b.data.date.gregorian.date,"08-09-2026");assert.equal(b.data.date.gregorian.day,"08");
    assert.equal(h.report.ledger.length,2);assert.ok(h.report.ledger.every(r=>r.jsonReads===1&&r.result==="json-consumed"));assert.equal(h.sourceCalls,1);
  });
  await check("private clock requires exact ready document/attempt/source and rejects omitted or stale ownership",async()=>{
    const h=await setup(),control=h.ctx.__fixtureClock,owner=control.identity();
    assert.match(owner.documentId,/^[a-f0-9-]{36}$/);assert.equal(owner.sourceSha256,h.report.sourceSha256);
    // Parser-stop is a boundary control; mark only the instrument report ready so
    // the actual private clock guard can be tested. No widget/native readiness claim.
    h.report.state="ready";
    const before=h.ctx.Date.now();assert.throws(()=>control.advance(null,1),/exact ready attempt/);
    for(const field of ["run","attempt","documentId","hash","sourceSha256"]){
      const wrong={...owner,[field]:field==="attempt"?2:"stale"};assert.throws(()=>control.advance(wrong,1),/exact ready attempt/);
    }
    assert.equal(h.ctx.Date.now(),before);assert.equal(h.report.weatherEvents.length,0);
    control.advance(owner,59999);assert.equal(h.ctx.Date.now(),before+59999);control.advance(owner,1);assert.equal(h.ctx.Date.now(),before+60000);
    assert.equal(h.report.weatherEvents.length,2);assert.equal(h.realStorageCalls,0);
  });
  await check("private clock rejects out-of-bound values and changed current document",async()=>{
    const h=await setup(),control=h.ctx.__fixtureClock;h.report.state="ready";const owner=control.identity(),before=h.ctx.Date.now();
    for(const ms of [-1,0.5,900002,NaN,Infinity])assert.throws(()=>control.advance(owner,ms),/0\.\.900001/);
    const original=h.ctx.document;h.ctx.document={};assert.throws(()=>control.advance(owner,1),/exact ready attempt/);h.ctx.document=original;
    assert.equal(h.ctx.Date.now(),before);assert.equal(h.report.weatherEvents.length,0);
  });
  await check("controlled rejection has no JSON reads/network fallback",async()=>{
    const h=await setup("reject");await assert.rejects(h.ctx.fetch(todayURL),/Controlled prayer rejection/);
    assert.equal(h.report.ledger[0].result,"rejected");assert.equal(h.report.ledger[0].jsonReads,0);assert.equal(h.sourceCalls,1);
  });
  await check("controlled hang remains pending with no JSON/network fallback",async()=>{
    const h=await setup("hang"),marker=Symbol("pending");
    assert.equal(await Promise.race([h.ctx.fetch(todayURL),new Promise(resolve=>setTimeout(()=>resolve(marker),10))]),marker);
    assert.equal(h.report.ledger[0].result,"pending");assert.equal(h.report.ledger[0].jsonReads,0);assert.equal(h.sourceCalls,1);
  });
  for(const mode of ["bootstrap-error","unknown"])await check("pre-parse fixture "+mode+" is explicit error with no source/storage",async()=>{
    const h=await setup(mode);assert.equal(h.report.state,"error");assert.equal(h.sourceCalls,0);assert.equal(h.realStorageCalls,0);
    assert.match(h.report.error,mode==="unknown"?/Unknown fixture mode/:/Controlled fixture bootstrap failure/);
  });
  for(const url of [todayURL.replace("latitude=24.47","latitude=24.48"),todayURL+"&extra=1",todayURL.replace("07-09-2026","09-09-2026"),"https://api.open-meteo.com/v1/forecast"])await check("transport rejects unadmitted request "+url,async()=>{
    const h=await setup();await assert.rejects(h.ctx.fetch(url),/Unexpected fixture request/);
    assert.equal(h.report.ledger[0].result,"unexpected-request");assert.equal(h.report.ledger[0].jsonReads,0);assert.equal(h.sourceCalls,1);
  });
  await check("source fetch rejection fails before hook installation",async()=>{
    const h=await setup("healthy",{rejectSource:true});assert.match(h.report.error,/Controlled source fetch rejection/);assert.equal(h.report.storageIsolated,false);assert.equal(h.realStorageCalls,0);
  });
  await check("missing script contract is setup incomplete before source or storage access",async()=>{
    for(const options of [{missingContract:true},{wrapper:replaceOnce(wrapper,'<script src="native-script-contract.js"></script>','','missing contract declaration')}]){
      const h=await setup('healthy',options);
      assert.match(h.report.error,/^SETUP_INCOMPLETE: .*script contract/);
      assert.equal(h.sourceCalls,0);assert.equal(h.realStorageCalls,0);assert.equal(h.report.storageIsolated,false);
    }
  });
  await check("wrong widget document is setup incomplete before hook installation",async()=>{
    const changed=replaceOnce(sourceText,'<title>Prayer Times</title>','<title>Wrong document</title>','document owner');
    const h=await setup('healthy',{source:changed});assert.match(h.report.error,/^SETUP_INCOMPLETE: .*document anchors/);
    assert.equal(h.report.storageIsolated,false);assert.equal(h.realStorageCalls,0);
  });
  await check("changed script anchor fails before hook installation",async()=>{
    const changed=replaceOnce(sourceText,'<script src="config.js"></script>','<script src="other.js"></script>','config script');
    const h=await setup("healthy",{source:changed});assert.match(h.report.error,/Unreviewed widget script anchors/);assert.equal(h.report.storageIsolated,false);assert.equal(h.realStorageCalls,0);
  });
  if(firstPaint)await check("current first-paint digest mismatch fails before hook installation",async()=>{
    const digest=firstPaint[1].match(/data-sha256="([a-f0-9]{64})"/);
    assert.ok(digest,"current first-paint digest attribute missing");
    const wrong=digest[1]==="0".repeat(64)?"1".repeat(64):"0".repeat(64);
    const changed=replaceOnce(sourceText,digest[0],'data-sha256="'+wrong+'"','first-paint digest');
    const h=await setup('healthy',{source:changed});assert.match(h.report.error,/First-paint source identity mismatch/);
    assert.equal(h.report.storageIsolated,false);assert.equal(h.realStorageCalls,0);
  });
  for(const id of ['moon-initial-code','moon-refinement-code']){
    const entry=actualScripts.find(s=>s[1].trim()==='id="'+id+'"');
    assert.ok(entry,'actual split prerequisite '+id);
    for(const [kind,replacement] of [['missing',''],['duplicate',entry[0]+entry[0]],
      ['changed',entry[0].replace(entry[2],entry[2]+'\n// changed prerequisite\n')]]){
      await check(id+' '+kind+' is setup incomplete before hook installation',async()=>{
        const h=await setup('healthy',{source:replaceOnce(sourceText,entry[0],replacement,id+' '+kind)});
        assert.match(h.report.error,/^SETUP_INCOMPLETE: /);assert.equal(h.report.storageIsolated,false);assert.equal(h.realStorageCalls,0);
      });
    }
  }
  for(const ids of [['moon-initial-code','moon-refinement-code'],['native-first-paint-code','moon-initial-code','moon-refinement-code']]){
    await check('removing '+ids.join(' + ')+' cannot downgrade current source to a retained profile',async()=>{
      let changed=sourceText;
      for(const id of ids){const entry=actualScripts.find(s=>s[1].includes('id="'+id+'"'));assert.ok(entry);changed=replaceOnce(changed,entry[0],'',id+' removal');}
      const h=await setup('healthy',{source:changed});assert.match(h.report.error,/^SETUP_INCOMPLETE: /);
      assert.equal(h.report.storageIsolated,false);assert.equal(h.realStorageCalls,0);
    });
  }
  await check('wrong script cannot replace the actual product owner behind valid prerequisites',async()=>{
    const native=actualScripts.filter(s=>!s[1].trim()&&s[2].includes('async function boot(){'));
    assert.equal(native.length,1);
    const changed=replaceOnce(sourceText,native[0][0],'<script>function boot(){}\nboot();</script>','wrong native owner');
    const h=await setup('healthy',{source:changed});assert.match(h.report.error,/^SETUP_INCOMPLETE: .*native owner/);
    assert.equal(h.report.storageIsolated,false);assert.equal(h.realStorageCalls,0);
  });
  await check("legacy Moon structural branch admits its exact positive source before parser stop",async()=>{
    assert.equal(legacySource.split('src="moon/moon-host.js"').length-1,1,"legacy host is absent or ambiguous");
    // R0041 candidate rebind (issue 143): the R0036 structural control f57dcab8 (parent c2c827c7) is replaced by the value below (rebound by tools/qa/r0041/rebind-pins.cjs; no other digest is repeated here).
    assert.equal(sourceProfiles.legacyMoon.sourceSha256,reviewedLegacyInputs[legacyParentSha256]?.structuralSha256,'retained structural input must be explicitly rebound on source change');
    const h=await setup('healthy',{source:legacySource});assert.match(h.report.error,/Controlled parser stop/);
    assert.equal(h.report.storageIsolated,true);assert.equal(h.realStorageCalls,0);
    assert.equal(h.report.sourceSha256,sourceProfiles.legacyMoon.sourceSha256);
    assert.equal(h.report.scriptProfile,'retained-legacy-moon-structural-control');
    assert.equal(h.report.scriptProvenance.kind,'structural-control');
  });
  for(const [name,before,after] of [
    ["offline flag",legacyFlag,legacyFlag.replace('true;','false;')],
    ["host",'src="moon/moon-host.js"','src="moon/unreviewed.js"']
  ])await check("legacy Moon structural "+name+" mutant fails before hook installation",async()=>{
    const changed=replaceOnce(legacySource,before,after,'legacy Moon '+name);
    const h=await setup('healthy',{source:changed});assert.match(h.report.error,/Unreviewed widget script anchors/);
    assert.equal(h.report.storageIsolated,false);assert.equal(h.realStorageCalls,0);
  });
  await check("extra script fails before hook installation on actual source",async()=>{
    const changed=replaceOnce(sourceText,'</body>','<script>window.unreviewed=true;</script></body>','extra script');
    const h=await setup('healthy',{source:changed});assert.match(h.report.error,/Unreviewed widget script anchors/);
    assert.equal(h.report.storageIsolated,false);assert.equal(h.realStorageCalls,0);
  });
  console.log(JSON.stringify({kind:"source-bound wrapper transport/hooks; controlled parser stop, no widget/native qualification",root,
    indexSha256:crypto.createHash("sha256").update(index).digest("hex"),wrapperSha256:crypto.createHash("sha256").update(wrapper).digest("hex"),scriptContractSha256:crypto.createHash("sha256").update(scriptContract).digest("hex"),sourceProfiles,results},null,2));
  if(results.some(r=>r.result==="FAIL"))process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
