'use strict';
// Explicit post-review R002F-A2 rebind. Run after the deterministic builder;
// this changes only this candidate's admission, transport and delegated-owner pins.
// Historical input records remain byte-identical. All three current split pins
// bind their rebuilt bodies; Moon gains only the selected-cloud display input.
const fs=require('node:fs'),crypto=require('node:crypto');
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
const entry=fs.readFileSync('index.html','utf8');
const scripts=[...entry.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
const one=id=>{const rows=scripts.filter(s=>new RegExp('(?:^|\\s)id="'+id+'"(?:\\s|$)').test(s[1]));if(rows.length!==1)throw Error('Expected one '+id);return rows[0];};
const split={
 'first-paint':sha(one('native-first-paint-code')[2]),
 'moon-initial':sha(one('moon-initial-code')[2]),
 'moon-refinement':sha(one('moon-refinement-code')[2])
};
let legacy=entry;
for(const id of ['moon-initial-code','moon-refinement-code'])legacy=legacy.replace(one(id)[0],'');
legacy=legacy.replace('</body>','<script>if(location.protocol==="file:")window.__SALAH_MOON_OFFLINE__=true;</script><script src="moon/moon-host.js"></script></body>');
const wrapper='function lunarPresentation(solarElevation){ const presented=moonSurfacePresentable(); _moonLightSurface=presented; return nativeLunarPresentation(moonSky,solarElevation,!presented); }';
const owners=scripts.filter(s=>s[2].includes(wrapper));if(owners.length!==1)throw Error('Expected one delegated native owner');
const pins={split,authored:sha(fs.readFileSync('src/native/index.html')),legacy:sha(legacy),parent:sha(entry),nativeBody:sha(owners[0][2])};
const contractPath='tests/native-script-contract.js',before=fs.readFileSync(contractPath,'utf8');
const marker='    // R002F-A2 displayed-state candidate:',nextMarker='    // R002F-A2 owner policy';
const start=before.indexOf(marker),end=before.indexOf(nextMarker,start);
if(start<0||end<0||before.indexOf(marker,start+1)>=0)throw Error('Expected one isolated candidate block');
const block=before.slice(start,end);
if(block.split('Object.freeze({').length!==3)throw Error('Expected two candidate admission records');
const key=profile=>new RegExp("'[0-9a-f]{64}'(:Object\\.freeze\\(\\{\\n      profile:'"+profile+"')");
const rebound=block.replace(key('current-authored-native'),"'"+pins.authored+"'$1")
 .replace(key('retained-legacy-moon-structural-control'),"'"+pins.legacy+"'$1")
 .replace(/parentSha256:'[0-9a-f]{64}'/,"parentSha256:'"+pins.parent+"'");
let after=before.slice(0,start)+rebound+before.slice(end);
for(const [id,value] of Object.entries(split)){
 const pin=new RegExp("'"+id+"':'[0-9a-f]{64}'");
 if((after.match(new RegExp(pin.source,'g'))??[]).length!==1)throw Error('Expected one '+id+' pin');
 after=after.replace(pin,"'"+id+"':'"+value+"'");
}
fs.writeFileSync(contractPath,after);
const transportPath='tests/r0017-transport.cjs',transport=fs.readFileSync(transportPath,'utf8');
const transportPin=/(assert\.equal\(sourceProfiles\.legacyMoon\.sourceSha256,')[0-9a-f]{64}/;
if((transport.match(new RegExp(transportPin.source,'g'))??[]).length!==1)throw Error('Expected one legacy transport pin');
const parentPin=/(parentCommit:'candidate',parentSha256:')[0-9a-f]{64}/;
if((transport.match(new RegExp(parentPin.source,'g'))??[]).length!==1)throw Error('Expected one candidate transport parent');
fs.writeFileSync(transportPath,transport.replace(transportPin,'$1'+pins.legacy).replace(parentPin,'$1'+pins.parent));
const docsPath='tests/rlgwo-docs-contract.cjs';let docs=fs.readFileSync(docsPath,'utf8');
for(const [input,message,value] of [['body','delegated native script changed',pins.nativeBody],['source','delegated current generated entry changed',pins.parent]]){
 const pattern=new RegExp('(assert\\.equal\\(digest\\('+input+'\\),")[0-9a-f]{64}("[,]\''+message+'\'\\);)');
 if((docs.match(new RegExp(pattern.source,'g'))??[]).length!==1)throw Error('Expected one '+message+' pin');
 docs=docs.replace(pattern,'$1'+value+'$2');
}
fs.writeFileSync(docsPath,docs);
process.stdout.write(JSON.stringify(pins,null,2)+'\n');
