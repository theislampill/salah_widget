import test from 'node:test';
import assert from 'node:assert/strict';
import {NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';

// Received predecessor controls; only the import is relocated to the canonical owner.
// Current execution is source verification, not a new independent review or native proof.
const clear='linear-gradient(#fff,#fff)';
const mask=name=>name==='clear'?clear:'url("data:image/png;base64,'+name+'")';
const flush=async()=>{for(let i=0;i<9;i++)await Promise.resolve();};
const done=()=>({retire:()=>true,retired:()=>true});

function fixture(stable=true){
 const images=[],tiles=[],events=[],ready=[],errors=[];
 let mutation=null;
 class Element{
  constructor(tag){this.tag=tag;this.attributes=new Map();this.children=[];this.parentNode=null;this.style={};}
  setAttribute(key,value){this.attributes.set(key,String(value));events.push([this.tag,key,String(value)]);if(this.tag==='image'&&key==='href')tiles.push(this);mutation?.(this,key,String(value));}
  append(child){if(child.parentNode)child.remove();child.parentNode=this;this.children.push(child);events.push(['append',child.tag]);}
  remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}events.push(['remove',this.tag]);}
 }
 const card=new Element('card');card.ownerDocument={createElementNS:(ns,tag)=>{assert.equal(ns,'http://www.w3.org/2000/svg');return new Element(tag);}};
 const imageFactory=()=>{const image={decode(){return new Promise((resolve,reject)=>Object.assign(this,{resolve,reject}));}};images.push(image);return image;};
 const publication=new NativeSolarMaskPublication(imageFactory,stable?{card,canvas:{width:325,height:530},owner:'fixture'}:null);
 const prepare=(name,context={name})=>{
  assert.equal(typeof publication.prepare,'function','optional actual-class preparation API must exist');
  return publication.prepare(mask(name),(stage,seen)=>ready.push({stage,context:seen}),
   (error,seen)=>errors.push({error,context:seen}),context);
 };
 const settle=async index=>{images[index].resolve();if(stable)tiles[index].onload();await flush();return ready.at(-1).stage;};
 const load=async name=>{assert.equal(prepare(name),true);if(name!=='clear'&&publication.pending)await settle(images.length-1);return ready.at(-1).stage;};
 const writer=(write=()=>true,current=()=>true,owns=()=>true)=>({owns,current,write});
 const show=async name=>{const stage=await load(name),receipt=stage.commit(writer());assert.equal(receipt.status,'committed');assert.equal(receipt.complete(done()),true);return receipt;};
 return {publication,card,images,tiles,events,ready,errors,prepare,settle,load,writer,show,
  hook:value=>{mutation=value;},get opaque(){return publication.surface.opaque;}};
}

test('changed masks prepare only after HTML and SVG readiness in either order',async()=>{
 const h=fixture(),p=h.publication;
 assert.equal(h.prepare('a'),true);assert.equal(h.prepare('busy'),false);
 assert.equal(h.images[0].crossOrigin,'anonymous');assert.equal(h.tiles[0].attributes.get('crossorigin'),'anonymous');
 h.images[0].resolve();await flush();assert.equal(h.ready.length,0);assert.equal(p.displayed,null);
 h.tiles[0].onload();await flush();assert.equal(h.ready.length,1);assert.equal(p.displayed,null);assert.equal(h.tiles[0].attributes.get('opacity'),'0');
 assert.equal(h.prepare('b'),true);h.tiles[1].onload();await flush();assert.equal(h.ready.length,1);
 h.images[1].resolve();await flush();assert.equal(h.ready.length,2);assert.equal(p.displayed,null);
 assert.equal(h.ready[0].stage.current(),false);assert.equal(h.ready[1].stage.current(),true);
 assert.equal(h.tiles[0].parentNode,null,'unused completed cache was released before a new decode');
});

test('cached mask preparation never changes displayed or activates a new receipt',async()=>{
 const h=fixture(),prior=await h.show('a'),p=h.publication,shown=p.displayed;
 const stage=await h.load('a');
 assert.equal(h.images.length,1);assert.equal(p.displayed,shown);assert.equal(prior.current(),true);
 assert.equal(stage.current(),true);assert.equal(stage.abort(),true);assert.equal(stage.current(),false);
 assert.equal(stage.commit(h.writer()),null);assert.equal(prior.current(),true);
 const next=await h.load('a');assert.equal(h.images.length,1);assert.equal(next.current(),true);
});

test('clear preparation is synchronous but committed is distinct from complete',()=>{
 const h=fixture(),p=h.publication,context={kind:'clear'};
 assert.equal(h.prepare('clear',context),true);assert.equal(h.images.length,0);assert.equal(h.ready[0].context,context);
 const stage=h.ready[0].stage;assert.equal(p.displayed,null);
 let writes=0;const receipt=stage.commit(h.writer(control=>control.write(()=>{writes++;})));
 assert.equal(writes,1);assert.equal(receipt.status,'committed');assert.equal(receipt.current(),false);
 assert.equal(p.displayed.mask,clear);assert.equal(p.completed,null);assert.equal(stage.commit(h.writer()),null);
 assert.equal(receipt.complete(done()),true);assert.equal(receipt.current(),true);assert.equal(p.completed,receipt);
 assert.equal(receipt.complete(done()),false);assert.equal(receipt.abort({withdraw:()=>true}),false);
});

test('complete handoff activates only after sky, Moon, mask and outgoing retirement',async()=>{
 const h=fixture(),p=h.publication,prior=await h.show('a');
 const oldTile=h.tiles[0],stage=await h.load('b'),sequence=[];
 let outgoing=true,sky='a',moon='a',receipt;
 receipt=stage.commit(h.writer(control=>{
  assert.equal(prior.current(),false);assert.equal(p.displayed.mask,mask('a'));
  return control.write(()=>{sky='b';sequence.push('sky');})&&control.write(()=>{moon='b';sequence.push('moon');});
 }));
 assert.deepEqual([sky,moon],['b','b']);assert.equal(p.surface.visible,h.tiles[1]);
 assert.equal(receipt.current(),false);assert.equal(oldTile.attributes.get('opacity'),'0');assert(oldTile.parentNode);
 assert.equal(h.prepare('third'),false,'unfinished completion retains only predecessor and candidate resources');
 assert.equal(h.images.length,2);
 assert.equal(receipt.complete({retire:control=>{
  assert.equal(receipt.current(),false);assert.equal(p.displayed.mask,mask('b'));assert(oldTile.parentNode);
  return control.write(()=>{outgoing=false;sequence.push('retire-refined');});
 },retired:()=>!outgoing}),true);
 assert.deepEqual(sequence,['sky','moon','retire-refined']);assert.equal(receipt.current(),true);assert.equal(oldTile.parentNode,null);
 assert.equal(p.surface.mask.children.filter(node=>node.tag==='image').length,1);
 outgoing=true;assert.equal(receipt.current(),false,'observed outgoing ownership revokes completion without acting');
});

test('a retirement callback true does not establish retirement when outgoing remains',async()=>{
 const h=fixture(),p=h.publication;await h.show('a');const stage=await h.load('b');
 const receipt=stage.commit(h.writer());
 assert.equal(receipt.complete({retire:()=>true,retired:()=>false}),false);
 assert.equal(receipt.status,'failed');assert.equal(receipt.current(),false);assert.equal(p.completed,null);
 assert(h.tiles[0].parentNode);assert.equal(h.prepare('third'),false);
 assert.equal(receipt.abort({withdraw:control=>control.withdraw(()=>{})}),true);
 assert.equal(p.displayed,null);assert.equal(p.transaction,null);
});

test('partial writer failure retains custody and restores exact prior bytes and mask',async()=>{
 const h=fixture(),p=h.publication,prior=await h.show('a');let sky='a',moon='a';
 const stage=await h.load('b');
 const receipt=stage.commit(h.writer(control=>control.write(()=>{sky='b';})&&control.write(()=>{moon='partial-b';throw Error('Moon write failed');})));
 assert.equal(receipt.status,'failed');assert.equal(receipt.errors[0].message,'Moon write failed');assert.equal(receipt.failureCount,1);
 assert.deepEqual([sky,moon],['b','partial-b']);assert.equal(p.displayed.mask,mask('a'));assert.equal(prior.current(),false);
 assert.equal(receipt.current(),false);assert.equal(h.tiles[1].attributes.get('opacity'),'0');assert.equal(h.prepare('third'),false);
 assert.equal(receipt.abort({current:()=>true,restore:control=>control.restore(()=>{sky='a';})&&control.restore(()=>{moon='a';}),withdraw:()=>assert.fail('eligible exact restoration was available')}),true);
 assert.deepEqual([sky,moon],['a','a']);assert.equal(p.displayed.mask,mask('a'));assert.equal(prior.current(),true);
 assert.equal(h.tiles[1].parentNode,null);assert.equal(p.decoded,p.displayed);
});

test('expired predecessor forces owned withdrawal without restoration',async()=>{
 const h=fixture(),p=h.publication;await h.show('a');const stage=await h.load('b');let current=true,restores=0,withdraws=0;
 const receipt=stage.commit(h.writer(()=>true,()=>current));current=false;
 assert.equal(receipt.complete(done()),false);assert.equal(receipt.current(),false);
 assert.equal(receipt.abort({current:()=>false,restore:()=>{restores++;return true;},withdraw:control=>control.withdraw(()=>{withdraws++;})}),true);
 assert.equal(restores,0);assert.equal(withdraws,1);assert.equal(p.displayed,null);assert.equal(p.completed,null);
});

test('cancel between preparation and commit refuses the old stage and reuses readiness only',async()=>{
 const h=fixture(),p=h.publication,stage=await h.load('a');let writes=0;
 p.cancel();assert.equal(stage.current(),false);assert.equal(stage.commit(h.writer(()=>{writes++;return true;})),null);
 const fresh=await h.load('a');assert.equal(h.images.length,1);assert.equal(writes,0);assert.equal(p.displayed,null);
 const receipt=fresh.commit(h.writer());assert.equal(receipt.complete(done()),true);assert.equal(receipt.current(),true);
});

test('cancel after commit fences old completion and rollback from a successor',async()=>{
 const h=fixture(),p=h.publication;await h.show('a');const stage=await h.load('b'),old=stage.commit(h.writer());
 p.cancel();const successor=await h.show('clear'),events=h.events.length;let staleCalls=0;
 assert.equal(old.complete({retire:()=>{staleCalls++;return true;},retired:()=>true}),false);
 assert.equal(old.abort({current:()=>true,restore:()=>{staleCalls++;return true;},withdraw:()=>{staleCalls++;return true;}}),false);
 assert.equal(staleCalls,0);assert.equal(h.events.length,events);assert.equal(successor.current(),true);assert.equal(p.displayed.mask,clear);
});

for(const boundary of ['writer','retirement'])test('reentrant successor prevents old '+boundary+' continuation and rollback',async()=>{
 const h=fixture(),p=h.publication;await h.show('a');const stage=await h.load('b');let successor,lateWrites=0,old;
 const replace=()=>{
  p.cancel();h.prepare('clear');successor=h.ready.at(-1).stage.commit(h.writer());assert.equal(successor.complete(done()),true);
 };
 if(boundary==='writer')old=stage.commit(h.writer(control=>{
  control.write(()=>replace());return control.write(()=>{lateWrites++;});
 }));
 else{
  old=stage.commit(h.writer());assert.equal(old.complete({retire:control=>{control.write(()=>replace());return control.write(()=>{lateWrites++;});},retired:()=>true}),false);
 }
 assert.equal(lateWrites,0);assert.equal(old.current(),false);assert.equal(old.owns(),false);
 const before=h.events.length;assert.equal(old.abort({withdraw:()=>{lateWrites++;return true;}}),false);
 assert.equal(h.events.length,before);assert.equal(successor.current(),true);assert.equal(p.displayed.mask,clear);
});

test('external parent ownership loss refuses cleanup until the new owner cancels',async()=>{
 const h=fixture(),p=h.publication,stage=await h.load('a');let owner=true,called=0;
 const receipt=stage.commit(h.writer(()=>true,()=>true,()=>owner));owner=false;
 assert.equal(receipt.complete(done()),false);assert.equal(receipt.abort({withdraw:()=>{called++;return true;}}),false);
 assert.equal(called,0);assert.equal(h.prepare('clear'),false);
 p.cancel();const fresh=await h.show('clear');assert.equal(fresh.current(),true);
});

test('partial SVG write can restore both touched tile opacities without trusting visible pointer',async()=>{
 const h=fixture(),p=h.publication,prior=await h.show('a'),stage=await h.load('b');let fail=true;
 h.hook((node,key)=>{if(fail&&node===h.opaque&&key==='opacity'){fail=false;throw Error('opaque write failed after mutation');}});
 const receipt=stage.commit(h.writer());h.hook(null);
 assert.equal(receipt.status,'failed');assert.equal(p.surface.visible,h.tiles[0]);assert.equal(h.tiles[1].attributes.get('opacity'),'1');
 assert.equal(receipt.abort({current:()=>true,restore:control=>control.restore(()=>{}),withdraw:()=>false}),true);
 assert.equal(h.tiles[0].attributes.get('opacity'),'1');assert.equal(h.tiles[1].parentNode,null);
 assert.equal(p.surface.visible,h.tiles[0]);assert.equal(prior.current(),true);
});

test('reentrant successor inside a mask mutation prevents all following old mask effects',async()=>{
 const h=fixture(),p=h.publication;await h.show('a');const stage=await h.load('b');let successor,fired=false;
 h.hook((node,key,value)=>{
  if(!fired&&node===h.tiles[1]&&key==='opacity'&&value==='1'){
   fired=true;h.hook(null);p.cancel();h.prepare('clear');successor=h.ready.at(-1).stage.commit(h.writer());assert.equal(successor.complete(done()),true);
  }
 });
 const old=stage.commit(h.writer());
 assert.equal(fired,true);assert.equal(old.current(),false);assert.equal(successor.current(),true);
 assert.equal(p.displayed.mask,clear);assert.equal(h.opaque.attributes.get('opacity'),'1');assert.equal(p.surface.visible,null);
 assert.equal(p.surface.mask.children.filter(node=>node.tag==='image').length,0);
});

test('failed and cancelled dual readiness never invokes prepared callbacks',async()=>{
 const h=fixture(),p=h.publication,context={id:'bad'};
 h.prepare('bad',context);h.tiles[0].onerror();h.images[0].resolve();await flush();
 assert.equal(h.ready.length,0);assert.equal(h.errors.length,1);assert.equal(h.errors[0].context,context);assert.equal(p.displayed,null);
 h.prepare('obsolete');const late=h.tiles[1].onload;p.cancel();late();h.images[1].resolve();await flush();
 assert.equal(h.ready.length,0);assert.equal(h.errors.length,1);assert.equal(p.pending,null);
});

test('unknown or expired original currentness rejects before any writer or receipt',async()=>{
 const h=fixture();let writes=0;
 for(const current of [()=>false,()=>{throw Error('unknown original authority');}]){
  const stage=await h.load('clear');assert.equal(stage.commit(h.writer(()=>{writes++;return true;},current)),null);
  assert.equal(stage.current(),false);assert.equal(h.publication.transaction,null);
 }
 assert.equal(writes,0);assert.equal(h.publication.displayed,null);
});

test('asynchronous write steps are rejected and retain a failed custody receipt',async()=>{
 const h=fixture(),stage=await h.load('clear');
 const receipt=stage.commit(h.writer(control=>control.write(()=>Promise.resolve(true))));
 assert.equal(receipt.status,'failed');assert.match(receipt.errors[0].message,/synchronous/);assert.equal(receipt.current(),false);
 assert.equal(receipt.abort({withdraw:control=>control.withdraw(()=>{})}),true);
});

test('failed exact restoration falls through to owned withdrawal and keeps both failures',async()=>{
 const h=fixture();await h.show('a');const stage=await h.load('b');let withdrawals=0;
 const receipt=stage.commit(h.writer(()=>{throw Error('primary failure');}));
 assert.equal(receipt.abort({current:()=>true,restore:control=>control.restore(()=>{throw Error('restoration failure');}),withdraw:control=>control.withdraw(()=>{withdrawals++;})}),true);
 assert.equal(withdrawals,1);assert.deepEqual(receipt.errors.map(e=>e.message),['primary failure','restoration failure']);assert.equal(receipt.failureCount,2);
 assert.equal(h.publication.completed,null);
});

test('stale prepared callback exception does not invoke an old failure writer',()=>{
 const h=fixture(),p=h.publication;assert.equal(typeof p.prepare,'function');let old,lateErrors=0;
 p.prepare(clear,stage=>{old=stage;p.cancel();h.prepare('clear');throw Error('obsolete ready callback');},()=>{lateErrors++;});
 assert.equal(old.current(),false);assert.equal(lateErrors,0);assert.equal(h.ready.at(-1).stage.current(),true);assert.equal(p.displayed,null);
});

test('legacy publication stays available and revokes an earlier optional completion receipt',async()=>{
 const h=fixture(),prior=await h.show('a'),p=h.publication;let writes=0;
 assert.equal(p.publish(clear,()=>{writes++;return true;},assert.fail),true);
 assert.equal(writes,1);assert.equal(p.displayed.mask,clear);assert.equal(prior.current(),false);assert.equal(p.completed,null);
});

test('non-stable masks use the same prepared, committed and complete receipt boundary',async()=>{
 const h=fixture(false),stage=await h.load('a'),p=h.publication;
 assert.equal(stage.mask,mask('a'));assert.equal(p.displayed,null);assert.equal(h.tiles.length,0);
 const receipt=stage.commit(h.writer());assert.equal(p.displayed.mask,mask('a'));assert.equal(receipt.current(),false);
 assert.equal(receipt.complete(done()),true);assert.equal(receipt.current(),true);
 p.dispose();assert.equal(receipt.current(),false);assert.equal(h.prepare('clear'),false);
});
