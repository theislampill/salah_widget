import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';

// Independent source-level harness. Actual candidate class; controlled DOM,
// image readiness, parent effects and a monotonic clock. No browser claim.
const CLEAR='linear-gradient(#fff,#fff)';
const mask=name=>name==='clear'?CLEAR:`url("data:image/png;base64,${name}")`;
const flush=async()=>{for(let i=0;i<9;i++)await Promise.resolve();};
const retired=()=>({retire:()=>true,retired:()=>true});
const emit=(caseId,data)=>console.log(JSON.stringify({caseId,...data}));

function harness(stable=true){
 const events=[],images=[],ready=[],errors=[];let hook=null,serial=0;
 const change=(op,node,args,action)=>{
  const event={op,node:node.id,tag:node.tag,...args};
  hook?.('before',event,node);action();events.push(event);hook?.('after',event,node);
 };
 class Element{
  constructor(tag){this.id=++serial;this.tag=tag;this.attributes=new Map();this.children=[];this.parentNode=null;this.style={};}
  setAttribute(key,value){change('set',this,{key,value:String(value)},()=>this.attributes.set(key,String(value)));}
  append(child){change('append',child,{parent:this.id},()=>{if(child.parentNode)child.parentNode.children=child.parentNode.children.filter(n=>n!==child);child.parentNode=this;this.children.push(child);});}
  remove(){change('remove',this,{},()=>{if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;});}
 }
 const card=new Element('card');card.ownerDocument={createElementNS:(_ns,tag)=>new Element(tag)};
 const factory=()=>{const image={decode(){return new Promise((resolve,reject)=>Object.assign(image,{resolve,reject}));}};images.push(image);return image;};
 const p=new NativeSolarMaskPublication(factory,stable?{card,canvas:{width:325,height:530},owner:'independent-review'}:null);
 const request=name=>p.prepare(mask(name),stage=>ready.push(stage),error=>errors.push(error));
 const load=async name=>{
  assert.equal(request(name),true);
  if(p.pending){const pending=p.pending;pending.image.resolve();pending.tile?.onload();await flush();}
  return ready.at(-1);
 };
 const owner=(write=()=>true,current=()=>true,owns=()=>true)=>({write,current,owns});
 const show=async name=>{const stage=await load(name),receipt=stage.commit(owner());assert.equal(receipt.status,'committed');assert.equal(receipt.complete(retired()),true);return receipt;};
 const children=()=>p.surface?.mask?.children.filter(n=>n.tag==='image')??[];
 const state=()=>({displayed:p.displayed?.mask??null,decoded:p.decoded?.mask??null,visible:p.surface?.visible?.id??null,
  transaction:p.transaction?.phase??null,completed:!!p.completed,tiles:children().map(n=>({id:n.id,opacity:n.attributes.get('opacity'),href:n.attributes.get('href')}))});
 return {p,card,events,images,ready,errors,request,load,owner,show,children,state,hook:value=>{hook=value;}};
}

test('C01 ordinary clear publication requires completion and current retirement observation',async()=>{
 const h=harness(),s=await h.load('clear');let outgoing=true,sky='old',moon='old';
 const r=s.commit(h.owner(c=>c.write(()=>{sky='new';})&&c.write(()=>{moon='new';})));
 assert.equal(r.current(),false);assert.equal(r.status,'committed');
 assert.equal(r.complete({retire:c=>c.write(()=>{outgoing=false;}),retired:()=>!outgoing}),true);
 assert.deepEqual([sky,moon,r.current()],['new','new',true]);
 outgoing=true;const before=h.events.length;assert.equal(r.current(),false);assert.equal(h.events.length,before);
 emit('C01',{observed:h.state(),observationalCurrentRead:true});
});

test('C02 merely ready cached and clear stages preserve the exact completed predecessor',async()=>{
 const h=harness(),a=await h.show('a'),visible=h.p.surface.visible,displayed=h.p.displayed;
 for(const name of ['a','clear','a']){
  const before=h.events.length,stage=await h.load(name);
  assert.equal(h.p.displayed,displayed);assert.equal(h.p.surface.visible,visible);assert.equal(a.current(),true);
  assert.equal(h.events.length,before,'readiness reuse must not perform a mask mutation');
  assert.equal(stage.abort(),true);assert.equal(a.current(),true);
 }
 emit('C02',{observed:h.state(),imageLoads:h.images.length});
});

for(const timing of ['before','after'])for(const point of ['candidate','opaque','predecessor']){
 test(`C03 ${timing} failure at ${point} opacity restores every touched mask field`,async()=>{
  const h=harness(),prior=await h.show('a'),old=h.p.surface.visible,stage=await h.load('b'),candidate=h.p.decoded.tile;
  const target=point==='candidate'?candidate:point==='opaque'?h.p.surface.opaque:old;let fired=false;
  h.hook((when,e,node)=>{if(!fired&&when===timing&&e.op==='set'&&e.key==='opacity'&&node===target){fired=true;throw Error(`${timing}-${point}`);}});
  const r=stage.commit(h.owner());h.hook(null);
  assert(fired);assert.equal(r.status,'failed');assert.equal(prior.current(),false);
  const failed=h.state();assert.equal(h.request('blocked'),false);
  assert.equal(r.abort({current:()=>true,restore:c=>c.restore(()=>{}),withdraw:()=>false}),true);
  assert.equal(prior.current(),true);assert.equal(h.p.surface.visible,old);assert.equal(old.attributes.get('opacity'),'1');
  assert.equal(h.p.surface.opaque.attributes.get('opacity'),'0');assert.equal(candidate.parentNode,null);assert.equal(h.children().length,1);
  emit(`C03-${timing}-${point}`,{failed,restored:h.state()});
 });
}

for(const timing of ['before','after'])test(`C04 ${timing} failure during completion cleanup retains recovery custody`,async()=>{
 const h=harness(),prior=await h.show('a'),old=h.p.surface.visible,stage=await h.load('b'),r=stage.commit(h.owner());let fired=false;
 h.hook((when,e,node)=>{if(!fired&&when===timing&&e.op==='remove'&&node===old){fired=true;throw Error(`completion-cleanup-${timing}`);}});
 assert.equal(r.complete(retired()),false);h.hook(null);
 assert.equal(r.status,'failed');assert(h.p.transaction);assert.equal(h.request('third'),false);
 const failed=h.state();assert.equal(r.abort({current:()=>true,restore:c=>c.restore(()=>{}),withdraw:()=>false}),true);
 assert.equal(prior.current(),true);assert.equal(h.children().length,1);assert.equal(h.p.surface.visible,old);
 emit(`C04-${timing}`,{failed,recovered:h.state()});
});

test('C05 failed withdrawal retains custody and a later successful withdrawal can terminate',async()=>{
 const h=harness();await h.show('a');const s=await h.load('b'),r=s.commit(h.owner(()=>false));
 assert.equal(r.abort({withdraw:c=>c.withdraw(()=>{throw Error('withdrawal failed');})}),false);
 assert.equal(r.status,'failed');assert.equal(h.request('blocked'),false);assert.equal(r.failureCount,2);
 assert.equal(r.abort({withdraw:c=>c.withdraw(()=>{})}),true);assert.equal(h.p.transaction,null);assert.equal(h.p.completed,null);
 emit('C05',{state:h.state(),retainedErrors:r.errors.map(e=>e.message),failureCount:r.failureCount});
});

test('C06 restore reservation loss stops later effects and old cleanup cannot touch a successor',async()=>{
 const h=harness();await h.show('a');const s=await h.load('b');let reservation='b',late=0;
 const r=s.commit(h.owner(()=>true,()=>true,()=>reservation==='b'));
 assert.equal(r.abort({current:()=>true,restore:c=>c.restore(()=>{reservation='successor';})&&c.restore(()=>{late++;}),withdraw:()=>{late++;return true;}}),false);
 assert.equal(late,0);assert.equal(r.owns(),false);h.p.cancel();const successor=await h.show('clear'),before=h.events.length;
 assert.equal(r.abort({withdraw:()=>{late++;return true;}}),false);assert.equal(r.complete(retired()),false);
 assert.equal(h.events.length,before);assert.equal(late,0);assert.equal(successor.current(),true);
 emit('C06',{state:h.state(),oldStatus:r.status,lateWrites:late});
});

test('C07 reentrant replacement in restoration mask writes stops old mask cleanup',async()=>{
 const h=harness();await h.show('a');const old=h.p.surface.visible,s=await h.load('b'),r=s.commit(h.owner());let fired=false,successor;
 h.hook((when,e,node)=>{if(!fired&&when==='after'&&node===old&&e.op==='set'&&e.key==='opacity'&&e.value==='1'){
  fired=true;h.hook(null);h.p.cancel();assert.equal(h.request('clear'),true);successor=h.ready.at(-1).commit(h.owner());assert.equal(successor.complete(retired()),true);
 }});
 assert.equal(r.abort({current:()=>true,restore:c=>c.restore(()=>{}),withdraw:()=>false}),false);
 assert(fired);assert.equal(successor.current(),true);assert.equal(h.p.displayed.mask,CLEAR);assert.equal(h.children().length,0);
 emit('C07',{state:h.state(),oldStatus:r.status});
});

test('C08 same-mask failed write and restoration retain exactly the one live tile',async()=>{
 const h=harness(),prior=await h.show('a'),old=h.p.surface.visible,s=await h.load('a'),r=s.commit(h.owner(()=>false));
 assert.equal(r.abort({current:()=>true,restore:c=>c.restore(()=>{}),withdraw:()=>false}),true);
 assert.equal(h.children().length,1);assert.equal(h.p.surface.visible,old);assert.equal(prior.current(),true);assert.equal(h.images.length,1);
 emit('C08',{state:h.state()});
});

test('C09 completed and restored replacement cycles do not accumulate mask resources',async()=>{
 const h=harness();await h.show('initial');const history=[];
 for(const action of ['complete','restore','cancel','withdraw','complete','restore','cancel','withdraw']){
  const s=await h.load(`next${history.length}`),r=s.commit(h.owner());
  assert(h.children().length<=2);assert.equal(h.request('unresolved-third'),false);
  if(action==='complete')assert.equal(r.complete(retired()),true);
  if(action==='restore')assert.equal(r.abort({current:()=>true,restore:c=>c.restore(()=>{}),withdraw:()=>false}),true);
  if(action==='cancel')h.p.cancel();
  if(action==='withdraw')assert.equal(r.abort({withdraw:c=>c.withdraw(()=>{})}),true);
  assert(h.children().length<=2);history.push({action,state:h.state()});
 }
 emit('C09',{history});
});

test('C10 a slow ownership observation before source eligibility rejects without a writer',async()=>{
 const h=harness(),s=await h.load('clear'),start=performance.now(),deadline=start+200;let writes=0;
 const r=s.commit(h.owner(()=>{writes++;return true;},()=>performance.now()<=deadline,()=>{while(performance.now()<=deadline+5){}return true;}));
 assert.equal(r,null);assert.equal(writes,0);
 emit('C10',{deadlineRelativeMs:200,endRelativeMs:performance.now()-start,writes});
});

test('G01 completed currentness must reject expiry spent in its later pure retirement observation',async()=>{
 const h=harness(),s=await h.load('clear'),start=performance.now(),deadline=start+200,checks=[];let slow=false;
 const r=s.commit(h.owner(()=>true,()=>{const at=performance.now();checks.push(at-start);return at<=deadline;}));
 assert.equal(r.complete({retire:()=>true,retired:()=>{if(slow)while(performance.now()<=deadline+5){}return true;}}),true);
 assert.equal(r.current(),true,'matched ordinary observer is current before expiry');
 slow=true;const answer=r.current(),end=performance.now();
 emit('G01',{deadlineRelativeMs:200,currentChecksRelativeMs:checks,returnedCurrent:answer,endRelativeMs:end-start,expiredAtReturn:end>deadline,state:h.state()});
 assert(end>deadline);assert.equal(answer,false,'a completed receipt cannot remain current after its retirement observation spends the original source deadline');
});

test('G02 a later pure ownership observation may not spend source eligibility before a controlled effect',async()=>{
 const h=harness(),s=await h.load('clear'),start=performance.now(),deadline=start+200,checks=[],effects=[];let ownsCalls=0;
 const r=s.commit(h.owner(c=>c.write(()=>{effects.push(performance.now()-start);}),()=>{const at=performance.now();checks.push(at-start);return at<=deadline;},()=>{
  ownsCalls++;if(ownsCalls===3)while(performance.now()<=deadline+5){}return true;
 }));
 emit('G02',{deadlineRelativeMs:200,ownerChecks:ownsCalls,currentChecksRelativeMs:checks,effectsRelativeMs:effects,status:r.status,state:h.state()});
 assert.equal(r.status,'failed','the later post-effect guard does eventually see expiry');
 assert.equal(effects.length,0,'the controlled visible effect must not start after the previous source-current check was invalidated by later ownership observation cost');
});

test('G03 cancellation cleanup failure may not orphan a predecessor and admit a third mask resource',async()=>{
 const h=harness();await h.show('a');const old=h.p.surface.visible,s=await h.load('b'),r=s.commit(h.owner());let fired=false,error;
 h.hook((when,e,node)=>{if(!fired&&when==='before'&&e.op==='remove'&&node===old){fired=true;throw Error('cancel predecessor removal failed');}});
 try{h.p.cancel();}catch(e){error=e;}h.hook(null);assert(fired);assert.match(error?.message??'',/predecessor removal/);
 const afterCancel=h.state(),admitted=h.request('c'),afterThird=h.state(),count=h.children().length;
 emit('G03',{error:error.message,oldReceiptStatus:r.status,oldReceiptOwns:r.owns(),afterCancel,thirdAdmitted:admitted,afterThird,attachedMaskResources:count});
 h.p.dispose();
 assert(!admitted||count<=2,'failed predecessor cleanup must retain custody or finish cleanup before another mask is admitted');
});
