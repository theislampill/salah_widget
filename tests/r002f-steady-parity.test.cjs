'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {steadyParity}=require('../tools/qa/r002f_steady_parity.cjs');
test('constant valid weather preserves main published scientific rasters and DOM across 24 scene/host combinations',async()=>{
 const expected=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/r002f-steady-main.json'),'utf8'));
 assert.equal(expected.commit,'004339e4741a4478c49dc963489f4ad50f3cf20d');
 const actual=await steadyParity(path.join(__dirname,'..'));
 assert.deepEqual(actual,expected.rows,'Every published raster hash, final raster hash, DOM hash and ordinary publication count is unchanged');
});
