'use strict';

// Inert literal protocol-shaped source controls. No Playwright dependency or I/O.
const intent=Object.freeze({contextCommandId:11,pageCommandIds:Object.freeze([22])});
function trace() {
  const sessionId='session-A', frameId='frame-A';
  const url='http://127.0.0.1:43991/index.html?health=1';
  return [
    ['send',{id:11,method:'Browser.createBrowserContext',params:{removeOnDetach:true}}],
    ['receive',{id:11,sessionId:'',result:{browserContextId:'ctx-A'}}],
    ['send',{id:22,method:'Browser.newPage',params:{browserContextId:'ctx-A'}}],
    ['receive',{method:'Browser.attachedToTarget',params:{sessionId,targetInfo:{type:'page',targetId:'target-A',browserContextId:'ctx-A'}}}],
    ['receive',{sessionId,method:'Page.frameAttached',params:{frameId,parentFrameId:null}}],
    ['receive',{sessionId,method:'Page.navigationCommitted',params:{frameId,navigationId:'',url:'about:blank',name:''}}],
    ['receive',{sessionId,method:'Page.eventFired',params:{frameId,name:'DOMContentLoaded'}}],
    ['receive',{sessionId,method:'Page.eventFired',params:{frameId,name:'load'}}],
    ['receive',{sessionId,method:'Page.ready',params:{}}],
    ['receive',{id:22,sessionId:'',result:{targetId:'target-A'}}],
    ['send',{id:33,sessionId,method:'Page.navigate',params:{frameId,url}}],
    ['receive',{sessionId,method:'Page.navigationStarted',params:{frameId,navigationId:'navigation-A'}}],
    ['receive',{sessionId,method:'Network.requestWillBeSent',params:{requestId:'request-A',frameId,navigationId:'navigation-A',url,method:'GET',headers:[],cause:'TYPE_DOCUMENT',isIntercepted:true}}],
    ['receive',{sessionId,method:'Network.responseReceived',params:{requestId:'request-A',status:200,statusText:'OK',headers:[{name:'Content-Type',value:'text/html'}],fromServiceWorker:false,timing:{startTime:17,domainLookupStart:0,domainLookupEnd:0,connectStart:0,secureConnectionStart:0,connectEnd:0,requestStart:18,responseStart:19}}}],
    ['receive',{sessionId,method:'Page.navigationCommitted',params:{frameId,navigationId:'navigation-A',url,name:''}}],
    ['receive',{sessionId,method:'Page.eventFired',params:{frameId,name:'DOMContentLoaded'}}],
    ['receive',{sessionId,method:'Network.requestFinished',params:{requestId:'request-A',transferSize:31,encodedBodySize:31,responseEndTime:20,protocolVersion:'http/1.1'}}],
    ['receive',{sessionId,method:'Page.eventFired',params:{frameId,name:'load'}}],
    ['receive',{id:33,sessionId,result:{navigationId:'navigation-A'}}],
    ['send',{id:44,sessionId,method:'Network.getResponseBody',params:{requestId:'request-A'}}],
    ['receive',{id:44,sessionId,result:{base64body:'PGh0bWw+PC9odG1sPg==',evicted:false}}],
    ['send',{id:55,sessionId,method:'Page.close',params:{runBeforeUnload:false}}],
    ['receive',{method:'Browser.detachedFromTarget',params:{targetId:'target-A'}}],
    ['receive',{id:55,sessionId,result:{}}],
  ];
}
module.exports=Object.freeze({intent,trace});
