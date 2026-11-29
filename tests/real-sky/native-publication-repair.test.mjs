import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';

// Received predecessor controls; only the import is relocated to the canonical owner.
// Current execution is source verification, not a new independent review or native proof.
const CLEAR='linear-gradient(#fff,#fff)';
const mask=name=>name==='clear'?CLEAR:`url("data:image/png;base64,${name}")`;
const flush=async()=>{for(let i=0;i<9;i++)await Promise.resolve();};
const complete=()=>({retire:()=>true,retired:()=>true});
const emit=(caseId,values)=>console.log(JSON.stringify({caseId,...values}));

// Author repair controls: actual owner, controlled readiness/DOM faults and
// original monotonic owner deadlines. These are not native/browser evidence.
function harness(){
 const events=[],images=[],ready=[],errors=[];let hook=null,serial=0;
 class Element{
  constructor(tag){this.tag=tag;this.id=++serial;this.attributes=new Map();this.children=[];this.parentNode=null;this.style={};}
  change(op,data,action){const event={op,node:this.id,...data};hook?.('before',event,this);action();events.push(event);hook?.('after',event,this);}
  setAttribute(key,value){this.change('set',{key,value:String(value)},()=>this.attributes.set(key,String(value)));}
  append(child){child.change('append',{parent:this.id},()=>{if(child.parentNode)child.parentNode.children=child.parentNode.children.filter(n=>n!==child);child.parentNode=this;this.children.push(child);});}
  remove(){this.change('remove',{},()=>{if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;});}
 }
 const card=new Element('card');card.ownerDocument={createElementNS:(_ns,tag)=>new Element(tag)};
 const factory=()=>{const image={decode(){return new Promise((resolve,reject)=>Object.assign(image,{resolve,reject}));}};images.push(image);return image;};
 const p=new NativeSolarMaskPublication(factory,{card,canvas:{width:325,height:530},owner:'v2-repair'});
 const request=name=>p.prepare(mask(name),stage=>ready.push(stage),error=>errors.push(error));
 const load=async name=>{assert.equal(request(name),true);if(p.pending){p.pending.image.resolve();p.pending.tile.onload();await flush();}return ready.at(-1);};
 const owner=(write=()=>true,current=()=>true,owns=()=>true)=>({write,current,owns});
 const show=async name=>{const s=await load(name),r=s.commit(owner());assert.equal(r.status,'committed');assert.equal(r.complete(complete()),true);return r;};
 const tiles=()=>p.surface.mask.children.filter(n=>n.tag==='image');
 return {p,events,images,ready,errors,request,load,owner,show,tiles,newElement:tag=>new Element(tag),hook:value=>{hook=value;}};
}

test('R01 original predecessor eligibility is last before a controlled restoration effect',async()=>{
 const h=harness();await h.show('a');const s=await h.load('b');let armed=false,ownerCalls=0,start,deadline;
 const checks=[],effects=[];let withdrawals=0;
 const r=s.commit(h.owner(()=>true,()=>true,()=>{
  if(armed&&++ownerCalls===5)while(performance.now()<=deadline+5){}
  return true;
 }));
 start=performance.now();deadline=start+200;armed=true;
 const answer=r.abort({current:()=>{const now=performance.now();checks.push(now-start);return now<=deadline;},
  restore:c=>c.restore(()=>{effects.push(performance.now()-start);}),
  withdraw:c=>c.withdraw(()=>{withdrawals++;})});
 emit('R01',{deadlineRelativeMs:200,ownerCalls,checksRelativeMs:checks,effectsRelativeMs:effects,withdrawals,answer,status:r.status});
 assert.equal(answer,true);assert.equal(withdrawals,1);assert.equal(effects.length,0,'an ownership observation must not permit an expired predecessor restoration');
 assert.equal(h.p.completed,null);h.p.dispose();
});

test('R02 original source eligibility is last before the stable mask mutation',async()=>{
 const h=harness();await h.show('a');const old=h.p.surface.visible,s=await h.load('b'),tile=h.p.decoded.tile;
 const start=performance.now(),deadline=start+200,checks=[];let ownerCalls=0;
 const before=h.events.length;
 const r=s.commit(h.owner(()=>true,()=>{const now=performance.now();checks.push(now-start);return now<=deadline;},()=>{
  if(++ownerCalls===5)while(performance.now()<=deadline+5){}
  return true;
 }));
 const effects=h.events.slice(before);
 emit('R02',{deadlineRelativeMs:200,ownerCalls,checksRelativeMs:checks,effects,status:r.status});
 assert.equal(r.status,'failed');assert.equal(effects.length,0,'no mask write may start after a later owner observation spent eligibility');
 assert.equal(h.p.surface.visible,old);assert.equal(tile.attributes.get('opacity'),'0');
 assert.equal(r.abort({withdraw:c=>c.withdraw(()=>{})}),true);h.p.dispose();
});

for(const timing of ['before','after'])test(`R03 ${timing} cancellation removal failure retains cleanup and a safe explicit retry`,async()=>{
 const h=harness();await h.show('a');const old=h.p.surface.visible,s=await h.load('b'),r=s.commit(h.owner()),visible=h.p.surface.visible;
 let fired=false;const failure=Error(`cancel-${timing}`);
 h.hook((when,event,node)=>{if(!fired&&when===timing&&event.op==='remove'&&node===old){fired=true;throw failure;}});
 assert.throws(()=>h.p.cancel(),error=>error===failure);h.hook(null);
 assert.equal(h.p.cancellationPending,true);assert.equal(h.p.cancellationError,failure);
 assert.equal(r.owns(),false);assert.equal(r.current(),false);assert.equal(r.status,'cancelled');assert.equal(r.errors.at(-1),failure);
 const loads=h.images.length;assert.equal(h.request('blocked'),false);assert.equal(h.images.length,loads);assert(h.tiles().length<=2);
 const before=h.events.length;assert.equal(h.p.retryCancellation(),true);const retryEvents=h.events.slice(before);
 assert.equal(h.p.cancellationPending,false);assert.equal(h.p.cancellationError,null);assert.equal(old.parentNode,null);
 assert.equal(h.p.surface.visible,visible);assert.equal(visible.attributes.get('opacity'),'1');
 assert(retryEvents.every(event=>event.op==='remove'&&event.node===old.id),'retry must not repaint or remove another resource');
 if(timing==='after')assert.equal(retryEvents.length,0,'already removed predecessor needs no repeated mutation');
 const successor=await h.show('c'),beforeOld=h.events.length;
 assert.equal(r.complete(complete()),false);assert.equal(r.abort({withdraw:()=>assert.fail('old cleanup called')}),false);
 assert.equal(h.events.length,beforeOld);assert.equal(successor.current(),true);assert.equal(h.tiles().length,1);
 emit(`R03-${timing}`,{retryEvents,oldFailureRetained:r.errors.map(e=>e.message),successorCurrent:successor.current()});h.p.dispose();
});

for(const timing of ['before','after'])test(`R04 ${timing} pending-decode cancellation cleanup failure blocks another load`,async()=>{
 const h=harness();await h.show('a');const visible=h.p.surface.visible;h.request('pending');const pending=h.p.pending,late=pending.tile.onload;
 let fired=false;const failure=Error(`pending-cancel-${timing}`);
 h.hook((when,event,node)=>{if(!fired&&when===timing&&event.op==='remove'&&node===pending.tile){fired=true;throw failure;}});
 assert.throws(()=>h.p.cancel(),error=>error===failure);h.hook(null);
 assert.equal(h.p.cancellationPending,true);assert.equal(h.p.cancellationError,failure);assert.equal(h.request('third'),false);
 late();pending.image.resolve();await flush();assert.equal(h.ready.length,1,'cancelled readiness cannot publish its stage');
 assert.equal(h.p.retryCancellation(),true);assert.equal(pending.tile.parentNode,null);assert.equal(h.p.surface.visible,visible);
 assert.equal(visible.attributes.get('opacity'),'1');assert.equal(h.errors.length,0);
 const successor=await h.show('c');assert.equal(successor.current(),true);assert.equal(h.tiles().length,1);
 emit(`R04-${timing}`,{successorCurrent:successor.current(),imageLoads:h.images.length});h.p.dispose();
});

test('R05 reentrant cancellation cannot reopen admission during its unfinished cleanup',async()=>{
 const h=harness();await h.show('a');const old=h.p.surface.visible,s=await h.load('b'),r=s.commit(h.owner());let fired=false,reentered,admitted;
 h.hook((when,event,node)=>{if(!fired&&when==='before'&&event.op==='remove'&&node===old){
  fired=true;reentered=h.p.cancel();admitted=h.request('clear');
 }});
 assert.equal(h.p.cancel(),true);h.hook(null);
 assert(fired);assert.equal(reentered,false);assert.equal(admitted,false);assert.equal(h.p.cancellationPending,false);
 const successor=await h.show('clear'),before=h.events.length;
 assert.equal(r.abort({withdraw:()=>assert.fail('stale recovery')}),false);assert.equal(h.events.length,before);assert.equal(successor.current(),true);
 emit('R05',{reentered,admitted,successorCurrent:successor.current()});h.p.dispose();
});

test('R06 cancellation never removes the still-visible tile or its same-mask reuse',async()=>{
 const h=harness();await h.show('a');const visible=h.p.surface.visible;
 for(const name of ['a','b']){
  const s=await h.load(name),r=s.commit(h.owner(()=>false)),before=h.events.length;
  assert.equal(h.p.cancel(),true);const removed=h.events.slice(before).filter(event=>event.op==='remove');
  assert(removed.every(event=>event.node!==visible.id));assert.equal(h.p.surface.visible,visible);assert.equal(visible.parentNode,h.p.surface.mask);
  assert.equal(h.p.cancellationPending,false);assert.equal(r.owns(),false);assert(h.tiles().length<=2);
 }
 const successor=await h.show('c');assert.equal(successor.current(),true);assert.equal(h.tiles().length,1);h.p.dispose();
});

test('R07 changed tile custody remains blocked and is never removed by an old cleanup',async()=>{
 const h=harness();await h.show('a');const old=h.p.surface.visible,s=await h.load('b'),r=s.commit(h.owner()),visible=h.p.surface.visible;
 const successorParent=h.newElement('foreign-owner');successorParent.append(old);
 const before=h.events.length;assert.throws(()=>h.p.cancel(),/changed custody/);
 assert.equal(h.events.length,before);assert.equal(h.p.cancellationPending,true);assert.equal(h.request('c'),false);
 assert.throws(()=>h.p.retryCancellation(),/changed custody/);assert.equal(h.events.length,before);assert.equal(old.parentNode,successorParent);
 assert.equal(h.p.surface.visible,visible);assert.equal(visible.attributes.get('opacity'),'1');assert.equal(r.owns(),false);
 old.remove(); // The actual foreign custodian releases its own tile.
 const afterRelease=h.events.length;assert.equal(h.p.retryCancellation(),true);assert.equal(h.events.length,afterRelease);
 assert.equal(h.p.cancellationPending,false);const successor=await h.show('c');assert.equal(successor.current(),true);h.p.dispose();
});

test('R08 repeated failed cleanup preserves causes and custody until a successful retry',async()=>{
 const h=harness();await h.show('a');const old=h.p.surface.visible,s=await h.load('b'),r=s.commit(h.owner());let failures=0;
 h.hook((when,event,node)=>{if(when==='before'&&event.op==='remove'&&node===old)throw Error(`cleanup failure ${++failures}`);});
 assert.throws(()=>h.p.cancel(),/cleanup failure 1/);assert.equal(h.request('third'),false);
 assert.throws(()=>h.p.retryCancellation(),/cleanup failure 2/);assert.equal(h.request('third'),false);
 assert.equal(h.p.cancellationPending,true);assert.equal(h.tiles().length,2);assert.equal(r.failureCount,2);
 assert.deepEqual(r.errors.map(error=>error.message),['cleanup failure 1','cleanup failure 2']);
 assert.equal(h.p.cancellationError.message,'cleanup failure 2');h.hook(null);
 assert.equal(h.p.retryCancellation(),true);assert.equal(h.p.cancellationPending,false);assert.equal(h.tiles().length,1);
 assert.deepEqual(r.errors.map(error=>error.message),['cleanup failure 1','cleanup failure 2']);h.p.dispose();
});
