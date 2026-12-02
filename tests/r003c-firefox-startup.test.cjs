'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const { prepareFirefoxStartup, firefoxPolicyReadback, requireFirefoxReadback, captureFirefoxReadback } =
  require('./r003c-firefox-startup.cjs');

function temporary(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'r003c-firefox-config-test-'));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  return root;
}

function observed(prepared) {
  return { ready:true, url:'about:policies', policy:{active:true, disableAppUpdate:true, appUpdateAllowed:false},
    preferences:Object.fromEntries(Object.entries(prepared.identity.requestedPrefs).map(([name,value]) =>
      [name,{value,type:typeof value,locked:false,hasUserValue:true}])),
    profile:{directory:'/tmp/owned-firefox-profile',processId:123,processType:0,defaultProcessType:0,version:'150.0.2',buildId:'test'},
    serviceTrace:{source:'Services.console.getMessageArray',available:true,messages:[]} };
}

test('Firefox startup creates an isolated prelaunch update policy without modifying inherited environment', t => {
  const scratch = temporary(t), env = {PATH:'fixture-path',PLAYWRIGHT_FIREFOX_POLICIES_JSON:'/unrelated/policies.json'};
  const before = {...env}, prepared = prepareFirefoxStartup(scratch,env);
  assert.deepEqual(env,before);
  assert.equal(prepared.launchOptions.env.PATH,'fixture-path');
  assert.equal(prepared.launchOptions.env.PLAYWRIGHT_FIREFOX_POLICIES_JSON,prepared.identity.policyFile);
  assert.equal(path.dirname(prepared.identity.policyFile),scratch);
  assert.deepEqual(JSON.parse(fs.readFileSync(prepared.identity.policyFile,'utf8')),{policies:{DisableAppUpdate:true}});
  assert.match(prepared.identity.policySha256,/^[a-f\d]{64}$/);
});

test('Firefox startup does not redirect service URLs or defer their timers to claim isolation', t => {
  const prepared = prepareFirefoxStartup(temporary(t),{});
  const prefs = prepared.launchOptions.firefoxUserPrefs;
  assert.ok(Object.keys(prefs).every(name => !/(?:url|server|timer|interval)/i.test(name)));
  assert.equal(prefs['media.gmp-manager.updateEnabled'],false);
  assert.equal(prefs['app.update.log'],true);
  assert.equal(prefs['app.update.log.file'],undefined);
  assert.equal(prefs['media.gmp.log.dump'],true);
  assert.equal(prefs['browser.policies.loglevel'],'debug');
});

test('Firefox policy files are never reused or overwritten within one scratch child', t => {
  const scratch = temporary(t), first = prepareFirefoxStartup(scratch,{});
  assert.throws(() => prepareFirefoxStartup(scratch,{}),/EEXIST/);
  assert.deepEqual(JSON.parse(fs.readFileSync(first.identity.policyFile,'utf8')),{policies:{DisableAppUpdate:true}});
});

test('requested policy bytes alone cannot establish an effective Firefox policy', t => {
  const prepared = prepareFirefoxStartup(temporary(t),{});
  assert.throws(() => requireFirefoxReadback(prepared.identity,prepared),/effective Firefox startup readback/);
});

for (const [name,change] of [
  ['inactive policy',r => {r.policy.active=false;}],
  ['disabled flag missing',r => {r.policy.disableAppUpdate=undefined;}],
  ['application updates still allowed',r => {r.policy.appUpdateAllowed=true;}],
  ['different selected policy path',r => {r.preferences['browser.policies.alternatePath'].value='/stale/policies.json';}],
  ['effective GMP preference differs',r => {r.preferences['media.gmp-manager.updateEnabled'].value=true;}],
  ['missing process identity',r => {delete r.profile.processId;}]
]) {
  test('effective Firefox startup readback rejects ' + name,t => {
    const prepared=prepareFirefoxStartup(temporary(t),{}),reading=observed(prepared);change(reading);
    assert.throws(() => requireFirefoxReadback(reading,prepared),error =>
      error instanceof Error && error.firefoxReadback===reading && /effective Firefox startup readback/.test(error.message));
  });
}

test('effective Firefox readback validates all owned preferences and retains its service diagnostics', t => {
  const prepared=prepareFirefoxStartup(temporary(t),{}),reading=observed(prepared);
  reading.serviceTrace.messages.push({message:'AUS:SVC test service trace'});
  assert.equal(requireFirefoxReadback(reading,prepared),reading);
});

test('Firefox readback uses the browser policy and preference services, not requested values', () => {
  const prefs = {'browser.policies.alternatePath':'/effective/policies.json','media.gmp-manager.updateEnabled':false};
  const Services = {
    policies:{ACTIVE:2,status:2,getActivePolicies:() => ({DisableAppUpdate:true}),isAllowed:name => name!=='appUpdate'},
    prefs:{PREF_BOOL:128,PREF_INT:64,PREF_STRING:32,getPrefType:name => typeof prefs[name]==='boolean'?128:32,
      getBoolPref:name=>prefs[name],getStringPref:name=>prefs[name],getIntPref:name=>prefs[name],
      prefIsLocked:()=>false,prefHasUserValue:()=>true},
    dirsvc:{get:()=>({path:'/effective/profile'})},
    appinfo:{processID:91,processType:0,PROCESS_TYPE_DEFAULT:0,version:'150.0.2',appBuildID:'b1',OS:'WINNT'},
    console:{getMessageArray:()=>[{message:'AUS:SVC update trace',timeStamp:5},{message:'unrelated page console'}]}
  };
  const reading=vm.runInNewContext('('+firefoxPolicyReadback.toString()+')('+JSON.stringify(Object.keys(prefs))+')',
    {Services,Ci:{nsIFile:{}},location:{href:'about:policies'},document:{readyState:'complete'}});
  assert.equal(reading.policy.disableAppUpdate,true);
  assert.equal(reading.policy.appUpdateAllowed,false);
  assert.equal(reading.preferences['browser.policies.alternatePath'].value,'/effective/policies.json');
  assert.equal(reading.preferences['media.gmp-manager.updateEnabled'].value,false);
  assert.equal(reading.profile.processId,91);
  assert.equal(reading.profile.processType,0);
  assert.equal(reading.profile.defaultProcessType,0);
  assert.equal(reading.serviceTrace.messages.length,1);
  assert.equal(reading.serviceTrace.messages[0].message,'AUS:SVC update trace');
});

test('Firefox readback reports unavailable privileged services rather than inventing effectiveness', () => {
  const reading=vm.runInNewContext('('+firefoxPolicyReadback.toString()+')([])',
    {location:{href:'about:policies'},document:{readyState:'complete'}});
  assert.equal(reading.ready,true);
  assert.match(reading.unmeasured,/Services/);
  assert.equal(reading.policy,undefined);
});

test('Firefox capture visits only its local policy page and preserves failure diagnostics', async t => {
  const prepared=prepareFirefoxStartup(temporary(t),{}),reading=observed(prepared),visited=[];
  const page={goto:async url=>visited.push(url),evaluate:async()=>reading};
  assert.equal(await captureFirefoxReadback(page,prepared),reading);
  assert.deepEqual(visited,['about:policies']);
  reading.policy.appUpdateAllowed=true;
  await assert.rejects(captureFirefoxReadback(page,prepared),error=>error.firefoxReadback===reading);
});
