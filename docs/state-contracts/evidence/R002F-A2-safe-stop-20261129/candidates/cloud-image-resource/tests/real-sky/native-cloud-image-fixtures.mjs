// Injected source-control fixtures only. No browser, decoded pixels or native claim.
import {readFileSync} from 'node:fs';
import {deflateSync} from 'node:zlib';

export function freeze(value){
 if(value&&typeof value==='object'){
  for(const child of Object.values(value))freeze(child);
  Object.freeze(value);
 }
 return value;
}
export const defaultPlan=freeze(JSON.parse(readFileSync(new URL('./native-cloud-image-logical-plan.json',import.meta.url))).metadata.logicalPlan);
function crc(bytes){let n=0xffffffff;for(const b of bytes){n^=b;for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);}return (n^0xffffffff)>>>0;}
export function pngChunk(name,data){const type=Buffer.from(name),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length,0);type.copy(out,4);data.copy(out,8);out.writeUInt32BE(crc(Buffer.concat([type,data])),out.length-4);return out;}
export function pngBytes(width=325,height=530){
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width,0);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=6;
 // Deliberately synthetic transparent fixture, not the original cloud raster.
 const raw=Buffer.alloc((width*4+1)*height);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',ihdr),pngChunk('IDAT',deflateSync(raw)),pngChunk('IEND',Buffer.alloc(0))]);
}
const defaultPNG='data:image/png;base64,'+pngBytes().toString('base64');
export function request({plan=defaultPlan,png=defaultPNG,token=Object.freeze({})}={}){
 return Object.freeze({schema:'research-native-cloud-image-request/1',sourceToken:token,plan,projectedPNG:png});
}
export function alteredPlan(changes){return freeze({...JSON.parse(JSON.stringify(defaultPlan)),...changes});}

export class ImageDouble{
 constructor({reflectEmpty=false}={}){
  this.values={src:'',onload:null,onerror:null,isConnected:false,parentNode:null,complete:false,naturalWidth:0,naturalHeight:0};
  this.srcAttribute=null;this.reflectEmpty=reflectEmpty;
  this.writes=[];this.beforeSet=null;this.afterSet=null;this.beforeGet=null;
  for(const key of Object.keys(this.values))Object.defineProperty(this,key,{configurable:true,get:()=>{this.beforeGet?.(key);return key==='src'&&this.reflectEmpty&&this.srcAttribute===''?'https://fixture.invalid/document':this.values[key];},set:value=>{this.beforeSet?.(key,value);this.values[key]=value;if(key==='src')this.srcAttribute=value;this.writes.push({key,value});this.afterSet?.(key,value);}});
 }
 // Source-double controls, not production APIs or actual URL/browser evidence.
 setSource(value){this.srcAttribute=value;this.values.src=value??'';}
 getAttribute(name){if(name!=='src')throw Error('Unexpected attribute');this.beforeGet?.('attribute:src');return this.srcAttribute;}
 removeAttribute(name){if(name!=='src')throw Error('Unexpected attribute');this.beforeSet?.('src',null);this.setSource(null);this.writes.push({key:'src',value:null,operation:'removeAttribute'});this.afterSet?.('src',null);}
 load(width=325,height=530,event={target:this}){this.values.complete=true;this.values.naturalWidth=width;this.values.naturalHeight=height;const fn=this.values.onload;if(fn)Reflect.apply(fn,this,[event]);}
 error(event={target:this}){const fn=this.values.onerror;if(fn)Reflect.apply(fn,this,[event]);}
}
export function contextDouble(width=325,height=530){
 const calls=[];
 return {calls,canvas:{width,height,isConnected:false,parentNode:null},filter:'none',globalAlpha:1,globalCompositeOperation:'source-over',
  getTransform(){return {is2D:true,a:1,b:0,c:0,d:1,e:0,f:0};},
  drawImage(...args){calls.push(args);}};
}
export async function loadFactory(){
 let module;
 try{module=await import('../../real-sky/native-cloud-image-resource.mjs');}
 catch(error){if(error.code!=='ERR_MODULE_NOT_FOUND')throw error;module={};}
 return module.createResearchNativeCloudImageResource;
}
