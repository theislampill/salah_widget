// Optional, unreferenced provider/lookup adapter. No host or builder installs it.
// It has no parent slots, publication ownership map, or renderer cleanup API.
export const nativeCompositionBridgeSchema='native-composition-bridge/1';
const bridgeSelectionSchema='native-composition-selection/1';
const bridgeSlot='SalahNativeComposition';
const bridgeExports=['NativeCompositionPublication','captureNativeSelectedFrame','captureNativeComposition'];
const bridgeInstalling=new WeakSet(),bridgeReadingHosts=new WeakSet();
const bridgeOwn=Object.getOwnPropertyDescriptor,bridgeApply=Reflect.apply;
const bridgeObject=value=>(typeof value==='object'&&value!==null)||typeof value==='function';
const bridgeData=(object,key)=>{
 const descriptor=bridgeOwn(object,key);
 return descriptor&&Object.hasOwn(descriptor,'value')?descriptor:null;
};
function bridgeSource(api){
 if(!bridgeObject(api))return null;
 const schema=bridgeData(api,'nativeCompositionSelectionSchema');
 if(schema?.value!==bridgeSelectionSchema)return null;
 const methods={};
 for(const name of bridgeExports){const descriptor=bridgeData(api,name);if(typeof descriptor?.value!=='function')return null;methods[name]=descriptor.value;}
 return methods;
}
function bridgeSameSource(api,methods){
 const fresh=bridgeSource(api);return !!fresh&&bridgeExports.every(name=>fresh[name]===methods[name]);
}
const bridgeSameDocument=(root,doc)=>root.document===doc&&doc.defaultView===root;
function bridgeRead(root,doc){
 const slot=bridgeData(root,bridgeSlot);
 if(!slot||slot.writable||slot.configurable||!bridgeObject(slot.value))return null;
 const api=slot.value;
 if(!Object.isFrozen(api))return null;
 const fields={};
 for(const name of ['bridgeSchema','schema','document','sourceAPI',...bridgeExports,'current','allocateSolarSurfaceOwner']){
  const descriptor=bridgeData(api,name);if(!descriptor)return null;fields[name]=descriptor.value;
 }
 if(fields.bridgeSchema!==nativeCompositionBridgeSchema||fields.schema!==bridgeSelectionSchema||fields.document!==doc||
  !bridgeObject(fields.sourceAPI)||![...bridgeExports,'current','allocateSolarSurfaceOwner'].every(name=>typeof fields[name]==='function'))return null;
 return {api,fields};
}

/** Install once for this document, using the caller's exact verified module
 * namespace/export object. Exports are copied by identity, never wrapped.
 * Refusal returns null and never replaces an existing slot. A successful slot
 * is permanent: navigation/staleness makes current() false, not reinstallable.
 */
export function installNativeCompositionBridge(root,doc,sourceAPI){
 if(!bridgeObject(root)||!bridgeObject(doc)||bridgeInstalling.has(root))return null;
 bridgeInstalling.add(root);
 try{
  const methods=bridgeSource(sourceAPI);if(!methods||!bridgeSameDocument(root,doc))return null;
  if(bridgeOwn(root,bridgeSlot)){
   const existing=bridgeRead(root,doc);
   return existing&&existing.fields.sourceAPI===sourceAPI&&bridgeExports.every(name=>existing.fields[name]===methods[name])&&
    bridgeApply(existing.fields.current,existing.api,[])===true?existing.api:null;
  }
  let api=null,reading=false,serial=0;
  const current=()=>{
   if(reading)return false;
   reading=true;
   try{
    if(!bridgeSameDocument(root,doc)||!bridgeSameSource(sourceAPI,methods))return false;
    const slot=bridgeData(root,bridgeSlot);
    return !!slot&&!slot.writable&&!slot.configurable&&slot.value===api&&bridgeSameDocument(root,doc)&&bridgeSameSource(sourceAPI,methods);
   }catch{return false;}finally{reading=false;}
  };
  const allocateSolarSurfaceOwner=kind=>{
   if(kind!=='preview'&&kind!=='refined')throw new TypeError('Selected solar surface kind must be preview or refined');
   if(!current())throw new Error('Native composition bridge is not current');
   if(serial===Number.MAX_SAFE_INTEGER)throw new RangeError('Selected solar surface identity exhausted');
   serial++;
   return 'selected-'+kind+'-'+serial;
  };
  api=Object.freeze({bridgeSchema:nativeCompositionBridgeSchema,schema:bridgeSelectionSchema,document:doc,sourceAPI,
   ...methods,current,allocateSolarSurfaceOwner});
  // Reentrant observations may have changed either source or installed slot.
  if(!bridgeSameDocument(root,doc)||!bridgeSameSource(sourceAPI,methods)||bridgeOwn(root,bridgeSlot))return null;
  Object.defineProperty(root,bridgeSlot,{value:api,writable:false,configurable:false,enumerable:false});
  return current()?api:null;
 }catch{return null;}finally{bridgeInstalling.delete(root);}
}

/** Missing gate alone is legacy. An explicit unknown/accessor/inherited gate,
 * or selected mode without the originally current provider, refuses. Native
 * hooks use an own frozen data property; lookup never invokes a gate accessor.
 */
export function selectNativeCompositionBridge(root,doc,host){
 const refuse=reason=>Object.freeze({mode:'refused',reason});
 if(!bridgeObject(host))return refuse('host-unavailable');
 if(bridgeReadingHosts.has(host))return refuse('selection-read-reentry');
 bridgeReadingHosts.add(host);
 try{
  const gate=bridgeOwn(host,'compositionSelection');
  if(!gate)return Reflect.has(host,'compositionSelection')?refuse('selection-gate-invalid'):Object.freeze({mode:'legacy'});
  if(!Object.hasOwn(gate,'value')||gate.value!==bridgeSelectionSchema)return refuse('selection-gate-invalid');
  if(!bridgeObject(root)||!bridgeObject(doc))return refuse('document-unavailable');
  const bridge=bridgeRead(root,doc);if(!bridge)return refuse('bridge-unavailable');
  if(bridgeApply(bridge.fields.current,bridge.api,[])!==true)return refuse('bridge-not-current');
  const finalGate=bridgeData(host,'compositionSelection'),finalSlot=bridgeData(root,bridgeSlot);
  if(finalGate?.value!==gate.value||finalGate.get!==gate.get||finalGate.set!==gate.set||finalSlot?.value!==bridge.api||finalSlot.writable||finalSlot.configurable)
   return refuse('selection-changed');
  return Object.freeze({mode:'selected',api:bridge.api});
 }catch{return refuse('selection-observation-failed');}finally{bridgeReadingHosts.delete(host);}
}
