'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {nativeSteady}=require('../tools/qa/r002f_native_steady.cjs');
test('constant valid weather preserves main native paint and the weather-facts base DOM across 12 scenes',async()=>{
 const main=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/r002f-native-steady-main.json'),'utf8'));
 const expected=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/r002f-native-steady-weather-facts.json'),'utf8'));
 assert.equal(main.commit,'004339e4741a4478c49dc963489f4ad50f3cf20d');
 assert.equal(expected.commit,'1ca9cc10358a4545bb4f4be401ff5ec913d98544');
 const actual=await nativeSteady(path.join(__dirname,'..'));
 assert.deepEqual(actual,expected.rows,'All 151 native frames per scene retain exact painter, motion, authority and full DOM hashes from the chosen base');
 const painted=rows=>rows.map(({scene,frames,commands,uniqueCommands,final})=>({scene,frames,commands,uniqueCommands,final}));
 assert.deepEqual(painted(actual),painted(main.rows),'Main painter commands and final motion/scalar state are exact; the prerequisite factual publisher intentionally adds DOM diagnostics');
});
