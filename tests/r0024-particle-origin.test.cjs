const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./weather-no-timetable-fixture.cjs');
const source=fs.readFileSync(path.join(__dirname,'../src/native/index.html'),'utf8');

test('snow starts at the existing cloud deck inside the card',()=>{
  const css=source.match(/\.wfx \.flake\{([^}]+)\}/)[1];assert.match(css,/(?:^|;)top:19%/);
});

test('snow uses the same cloud columns and withdrawal as rain',async()=>{
  const h=await fixture(),container=h.select('#wxfx');
  const children=['drop','drop','flake','flake'].map((kind,index)=>{
    const node=h.ctx.document.createElement('div');node.className=kind;
    node.style.left=index%2===0?'10%':'90%';container.appendChild(node);return node;
  });
  const query=h.ctx.document.querySelectorAll;
  h.ctx.document.querySelectorAll=selector=>selector==='.wfx .drop,.wfx .flake'?children:query(selector);
  for(const [code,type] of [[73,'snow'],[63,'rain'],[0,'none']]){
    const amount=code===0?0:2;
    h.ctx.__currentForOrigin=h.payload({weather_code:code,precipitation:amount,rain:code===63?2:0,snowfall:code===73?2:0}).current;
    h.run(`weather=admitWeatherRecord(__currentForOrigin,{lat,lon,units,zone:tz,retrievedAt:Date.now(),target:currentWeatherTarget()});
      render();_colDens=new Float32Array([5,0]);tieRainToClouds();`);
    const card=h.select('.c');
    assert.equal(card.dataset.precipType,type);
    assert.equal(card.dataset.precip,type==='none'?'off':'on');
    const expected=type==='none'?['','','','']:['','none','','none'];
    assert.deepEqual(children.map(node=>node.style.display||''),expected,'both species retain the same supported origin and both clear on withdrawal');
  }
});
