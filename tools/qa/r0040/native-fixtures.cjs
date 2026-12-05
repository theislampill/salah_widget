'use strict';
// Passed as one init script before creating a page. Synthetic data is explicit;
// native performance/rAF clocks and browser timers are not replaced.
function installFixture(options) {
  const NativeDate=Date, originalStart=NativeDate.now(), anchor=NativeDate.parse(options.utc);
  if(!Number.isFinite(anchor))throw Error('invalid fixture UTC');
  let offset=anchor-originalStart;
  window.Date=class FixtureDate extends NativeDate {
    constructor(...args){super(...(args.length?args:[FixtureDate.now()]));}
    static now(){return NativeDate.now()+offset;}
  };
  window.__r40FixtureClock={kind:'advancing-1x-fixture-Date',anchorUtcMs:anchor,originalStartUtcMs:originalStart,
    pageTimeOrigin:performance.timeOrigin??null,measurementClock:'original-page-performance',interventions:[]};
  if(options.horizon&&!options.expiry){
    const target=NativeDate.parse(options.crossingUtc)-7500;let used=false;
    if(!Number.isFinite(target))throw Error('horizon crossing UTC required');
    window.__r40SetHorizonUtc=utc=>{if(used)throw Error('horizon anchor is one-use');if(utc!==target)throw Error('horizon anchor differs from declared crossing');
      used=true;offset=utc-NativeDate.now();window.__r40FixtureClock.interventions.push({kind:'pre-acquisition horizon fixture anchor',t:performance.now(),utcMs:utc});};
  }
  const nativeFetch=window.fetch.bind(window);
  const asLocal=ms=>new NativeDate(ms+3*3600000).toISOString().slice(0,16);
  const fixedSource=options.expiry?anchor-850000:null;
  if(options.expiry&&fixedSource%60000!==0)throw Error('expiry fixture source must be an exact minute; do not truncate its deadline');
  // A declared microscope intervention can hold the product for A/B/A pixels.
  // The marker and observer use the untouched native callback. Ordinary capture
  // never enables this hold; it is not a timer/clock replacement.
  if(typeof requestAnimationFrame==='function'){
    const raw=requestAnimationFrame.bind(window),cancel=cancelAnimationFrame.bind(window),callbacks=new Map();let serial=0;
    window.__r40OriginalRaf=raw;window.__r40HoldProduct=false;
    const schedule=(id,callback)=>{const native=raw(t=>{const entry=callbacks.get(id);if(!entry)return;
      if(window.__r40HoldProduct){entry.pending=true;return;}callbacks.delete(id);callback(t);});callbacks.set(id,{callback,native,pending:false});};
    window.requestAnimationFrame=callback=>{const id=++serial;schedule(id,callback);return id;};
    window.cancelAnimationFrame=id=>{const entry=callbacks.get(id);if(entry){cancel(entry.native);callbacks.delete(id);}};
    window.__r40ReleaseProduct=()=>{for(const [id,entry] of [...callbacks])if(entry.pending)schedule(id,entry.callback);};
  }
  window.__r40Provider=[];
  const response=(body,status=200)=>Promise.resolve(new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}}));
  window.fetch=(input,init)=>{
    const url=new URL(String(input&&input.url||input),location.href);
    if(url.hostname==='api.aladhan.com'){
      const match=/(\d{2}-\d{2}-\d{4})/.exec(url.href);const key=match?match[1]:options.prayerDay;
      const packet=options.prayers[key];if(!packet)return Promise.reject(new Error('missing declared prayer fixture '+key));
      return response(packet);
    }
    if(url.hostname==='api.rainviewer.com')return response({radar:{past:[]}});
    if(url.hostname==='api.open-meteo.com'){
      const now=Date.now(), source=fixedSource===null?Math.floor(now/900000)*900000:fixedSource;
      const status=options.expiry&&options.providerFailure&&now>=fixedSource+900000?503:200;
      window.__r40Provider.push({t:performance.now(),fixtureWallMs:now,sourceTime:asLocal(source),status});
      if(status!==200)return response({error:'synthetic provider failure at the source-age boundary'},status);
      const hour=Math.floor(now/3600000)*3600000-7200000;
      const a=value=>Array(72).fill(value),amount=options.amount;
      return response({latitude:24.47,longitude:39.61,timezone:'Asia/Riyadh',utc_offset_seconds:10800,elevation:600,
        current:{time:asLocal(source),interval:900,weather_code:options.code,precipitation:amount,rain:amount,showers:0,snowfall:0,
          temperature_2m:24,apparent_temperature:24,relative_humidity_2m:85,dew_point_2m:19,wind_speed_10m:options.wind,
          wind_direction_10m:options.direction,wind_gusts_10m:options.gust,cloud_cover:95,cloud_cover_low:95,cloud_cover_mid:95,
          cloud_cover_high:70,visibility:10000,is_day:1},
        hourly:{time:Array.from({length:72},(_,i)=>asLocal(hour+i*3600000)),temperature_2m:a(24),weather_code:a(options.code),
          precipitation:a(amount===null?null:amount*4),precipitation_probability:a(90),cloud_cover:a(95),cloud_cover_low:a(95),
          cloud_cover_mid:a(95),cloud_cover_high:a(70),wind_speed_10m:a(options.wind),wind_direction_10m:a(options.direction),
          relative_humidity_2m:a(85),dew_point_2m:a(19),visibility:a(10000)}});
    }
    if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname)&&!['data:','blob:'].includes(url.protocol))
      return Promise.reject(new TypeError('R0040 isolation: non-loopback fetch refused'));
    return nativeFetch(input,init);
  };
}
module.exports={installFixture};
