'use strict';
// Keep r001d-harness' actual native-script adapter and all product bytes. Model only the DOM
// descriptors used for independent emergency suppression. A normal write can fail via an
// instance override, while the saved platform setter still changes the same backing DOM value.
const vm=require('node:vm');
const {load}=require('./r001d-harness.cjs');

function mountDom(sandbox){
  const nodes=new WeakMap(), styles=new WeakMap(), observers=new WeakMap(), styleWrites=new WeakMap();
  function attr(el,name,value){
    const attrs=nodes.get(el).attrs, before=attrs.get(name);
    if(value===undefined) attrs.delete(name); else attrs.set(name,value);
    const observe=observers.get(el);
    if(observe && value!==before) observe(name,before,value);
  }
  class Node {}
  Object.defineProperty(Node.prototype,'textContent',{get(){return nodes.get(this).text;},
    set(value){nodes.get(this).text=String(value??'');}});
  class Element extends Node {
    getAttribute(key){return nodes.get(this).attrs.get(key)??null;}
    hasAttribute(key){return nodes.get(this).attrs.has(key);}
    setAttribute(key,value){attr(this,key,String(value));}
    removeAttribute(key){attr(this,key,undefined);}
  }
  class HTMLElement extends Element {}
  for(const name of ['title','id']){
    Object.defineProperty(HTMLElement.prototype,name,{get(){return Element.prototype.getAttribute.call(this,name)||'';},
      set(value){Element.prototype.setAttribute.call(this,name,value);}});
  }
  class CSSStyleDeclaration {
    setProperty(key,value){
      const beforeWrite=styleWrites.get(this);if(beforeWrite)beforeWrite(key,value);
      styles.get(this).setProperty(key,value);
    }
    getPropertyValue(key){return styles.get(this).getPropertyValue(key);}
    removeProperty(key){return styles.get(this).removeProperty(key);}
  }
  for(const name of ['visibility','display']){
    Object.defineProperty(CSSStyleDeclaration.prototype,name,{
      get(){return CSSStyleDeclaration.prototype.getPropertyValue.call(this,name);},
      set(value){CSSStyleDeclaration.prototype.setProperty.call(this,name,value);}
    });
  }
  const dataAttribute=key=>'data-'+key.replace(/[A-Z]/g,m=>'-'+m.toLowerCase());
  function tag(el){
    if(!el || nodes.has(el)) return el;
    const attrs=new Map();
    const data=el.dataset;
    for(const [key,v] of Object.entries(data)) attrs.set(dataAttribute(key),String(v));
    el.dataset=new Proxy({},{
      get(obj,key){if(typeof key!=='string'||Object.hasOwn(obj,key)) return Reflect.get(obj,key);
        return attrs.get(dataAttribute(key));},
      set(obj,key,v){if(typeof key!=='string'||Object.hasOwn(obj,key))return Reflect.set(obj,key,v);
        attr(el,dataAttribute(key),String(v)); return true;},
      deleteProperty(obj,key){attr(el,dataAttribute(key),undefined);return Reflect.deleteProperty(obj,key);}
    });
    nodes.set(el,{text:el.textContent||'',attrs});
    for(const key of ['textContent','getAttribute','hasAttribute','setAttribute','removeAttribute']) delete el[key];
    Object.setPrototypeOf(el,HTMLElement.prototype);
    const style=el.style;
    styles.set(style,{setProperty:style.setProperty.bind(style),getPropertyValue:style.getPropertyValue.bind(style),
      removeProperty:style.removeProperty.bind(style)});
    for(const key of ['setProperty','getPropertyValue','removeProperty']) delete style[key];
    Object.setPrototypeOf(style,CSSStyleDeclaration.prototype);
    return el;
  }
  Object.assign(sandbox,{Node,Element,HTMLElement,CSSStyleDeclaration});
  for(const key of ['querySelector','getElementById','createElement']){
    const original=sandbox.document[key];
    sandbox.document[key]=(...args)=>tag(original(...args));
  }
  return {tag,watchAttribute:(el,observe)=>observers.set(el,observe),watchStyleWrite:(el,observe)=>styleWrites.set(el.style,observe)};
}
function loadPublisher(options){
  // The existing VM fixture creates its context synchronously. Install these platform types
  // before config.js and the inline runtime capture descriptors, and restore Node's API before
  // loadPublisher returns/yields. No product function or source text is replaced here.
  const createContext=vm.createContext;
  let dom;
  vm.createContext=function(sandbox,...args){dom=mountDom(sandbox);return createContext(sandbox,...args);};
  try{
    const h=load(options), select=h.select;
    h.select=selector=>dom.tag(select(selector)); h.watchAttribute=dom.watchAttribute; h.watchStyleWrite=dom.watchStyleWrite; return h;
  }finally{vm.createContext=createContext;}
}
module.exports={loadPublisher};

// Observe a fault at the ordinary concrete sink setter. Prototype-based emergency writes still
// reach the same backing value. The controller reuses one warmed VM across matrix cells.
function writerFaultMatrix(h){
  const sinks=new Map(), card=h.select('.c');
  let injected=null;
  function route(id,value,apply){
    if(!injected || injected.id!==id || (injected.hits && injected.mode!=='persistent')) return apply(value);
    injected.hits++;
    if(injected.mode==='after') apply(value);
    if(injected.mode==='partial') apply('unconfirmed');
    throw Error('injected '+injected.mode+' at '+id);
  }
  function register(id,read,force){sinks.set(id,{id,read,force});}
  for(const [selector,keys] of [['#wi',['textContent','title','role','aria-label','aria-describedby']],
    ['#wt',['textContent']],['#weather-information',['textContent']],['.buckle',['aria-describedby']]]){
    const el=h.select(selector), nodeProto=h.ctx.Node.prototype, elementProto=h.ctx.Element.prototype;
    const named=new Map();
    for(const key of keys){
      const id=selector+'.'+key;
      if(key==='textContent'||key==='title'){
        const proto=key==='textContent'?nodeProto:h.ctx.HTMLElement.prototype;
        const property=Object.getOwnPropertyDescriptor(proto,key);
        const get=()=>property.get.call(el), set=v=>property.set.call(el,v);
        Object.defineProperty(el,key,{configurable:true,get,set:v=>route(id,v,set)});
        register(id,get,set);
      }
      if(key!=='textContent'){
        named.set(key,id);
        if(key!=='title'){
          const get=()=>elementProto.getAttribute.call(el,key);
          const set=v=>v===null?elementProto.removeAttribute.call(el,key):elementProto.setAttribute.call(el,key,v);
          register(id,get,set);
        }
      }
    }
    for(const op of ['setAttribute','removeAttribute']){
      el[op]=function(key,value){
        const id=named.get(key),set=v=>v===null?elementProto.removeAttribute.call(this,key):elementProto.setAttribute.call(this,key,v);
        return id?route(id,op==='removeAttribute'?null:value,set):elementProto[op].call(this,key,value);
      };
    }
  }
  const styleKeys=['--rain-slant','--rain-angle','--snow-slant','--rain-op'];
  const css=h.ctx.CSSStyleDeclaration.prototype;
  for(const key of styleKeys) register(key,()=>css.getPropertyValue.call(card.style,key),v=>css.setProperty.call(card.style,key,v));
  card.style.setProperty=function(key,value){return route(key,value,v=>css.setProperty.call(this,key,v));};
  card.style.removeProperty=function(key){return route(key,null,v=>v===null?css.removeProperty.call(this,key):css.setProperty.call(this,key,v));};
  const dataKeys=['data-rain-light','data-precip-motion','data-precip-type','data-precip','data-lightning'];
  const elem=h.ctx.Element.prototype;
  for(const key of dataKeys){
    const prop=key.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase());
    const get=()=>elem.getAttribute.call(card,key),set=v=>elem.setAttribute.call(card,key,v);
    Object.defineProperty(card.dataset,prop,{configurable:true,get,set:v=>route(key,v,set)});
    register(key,get,set);
  }
  const particles=h.ctx.document.querySelectorAll('.wfx .drop,.wfx .flake');
  for(const [i,particle] of particles.entries()){
    const style=particle.style,id='particle-origin:'+i;
    const get=()=>css.getPropertyValue.call(style,'display'),set=v=>css.setProperty.call(style,'display',v);
    Object.defineProperty(style,'display',{configurable:true,get,set:v=>route(id,v,set)});
    style.setProperty=function(key,value){return key==='display'?route(id,value,set):css.setProperty.call(this,key,value);};
    style.removeProperty=function(key){return key==='display'?route(id,null,set):css.removeProperty.call(this,key);};
    register(id,get,set);
  }
  return {sinks,arm(id,mode){injected={id,mode,hits:0};return injected;},disarm(){injected=null;}};
}
module.exports.writerFaultMatrix=writerFaultMatrix;
