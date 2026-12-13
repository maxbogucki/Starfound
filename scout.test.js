'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {scoutTarget,startScout,scoutStep,recordFix,starFix,signPact,chartBits}=require('./scout');
const {quoteConvoy,convoyPreview}=require('./convoy');
function setup(site='ridge'){
  const g=structuredClone(require('./qa/deep/'+site+'.json'));
  g.pelagos.finds=7;
  return g;
}
function pilot(g,i){
  const s=startScout(g,i);
  for(let k=0;k<300&&s.status==='search';k++){
    const a=scoutTarget(s),dx=a.x-s.x-.45*s.vx,dy=a.y-s.y-.45*s.vy;
    for(let j=0;j<7;j++)scoutStep(s,{KeyA:dx< -3,KeyD:dx>3,KeyW:dy< -3,KeyS:dy>3},1/60);
  }
  assert.equal(s.status,'fixed');
  assert.equal(recordFix(structuredClone(g),s),false);
  assert.ok(recordFix(g,s));
  assert.equal(recordFix(g,s),false);
}
for(const site of ['ridge','reef']){
  for(const order of [[0,1,2],[2,1,0],[0,2,1]]){
    test(site+' bearings '+order.join(' → ')+' converge after reload',()=>{
      let g=setup(site);
      const original=structuredClone(g);
      pilot(g,order[0]);assert.equal(starFix(g),null);
      pilot(g,order[1]);assert.deepEqual(starFix(g),{x:14,y:-30,confirmed:false});
      assert.ok(!signPact(g,'swift'));
      g=JSON.parse(JSON.stringify(g));
      pilot(g,order[2]);assert.deepEqual(starFix(g),{x:14,y:-30,confirmed:true});
      assert.ok(!signPact(g,'none'));pilot(g,order[0]);assert.equal(chartBits(g),7);
      delete g.pelagos.fixes;assert.deepEqual(g,original);
    });
  }
}
test('every signal needs its sample and a functioning relay',()=>{
  const g=setup();
  for(const bits of [0,1,2,3,7]){
    g.pelagos.finds=bits;
    for(let i=0;i<3;i++)assert.equal(!!startScout(g,i),!!(bits&(1<<i)));
  }
  for(const i of [-1,3,32,1.5,'0'])assert.equal(startScout(g,i),null);
  delete g.pelagos.city.linked;assert.equal(startScout(g,0),null);
  delete g.pelagos;assert.equal(startScout(g,0),null);assert.ok(!signPact(g,'swift'));
});
test('eclipse, timeout and escape lose only the active pass',()=>{
  const g=setup();pilot(g,0);const original=structuredClone(g);
  for(const [key,reason] of [['KeyW','eclipse'],['KeyS','drift'],['','timeout']]){
    const s=startScout(g,1);
    for(let n=0;n<1800;n++)scoutStep(s,{[key]:true},1/60);
    assert.equal(s.status,reason);assert.ok(!recordFix(g,s));assert.deepEqual(g,original);
  }
});
for(const pact of ['lumen','swift'])test(pact+' contract only affects future flights and cannot be replaced',()=>{
  let g=setup();for(let i=0;i<3;i++)pilot(g,i);
  const p=convoyPreview(g,0,0,0);assert.equal(p.colonies[0].alloy,17);
  g.colonies[1].gateReady=25;
  assert.ok(signPact(g,pact));g=JSON.parse(JSON.stringify(g));
  assert.ok(!signPact(g,pact==='swift'?'lumen':'swift'));
  assert.match(quoteConvoy(g,1,0,0).block,/2 Kepler/);
  assert.equal(quoteConvoy(g,0,0,1).cost,0);
  const next=convoyPreview(g,0,0,0),back=convoyPreview(g,0,2,0);
  assert.equal(next.colonies[0].gateReady,pact==='swift'?24:25);
  assert.equal(next.colonies[0].alloy,pact==='lumen'?19:17);
  assert.equal(back.pelagos.city.stock,pact==='lumen'?5:4);
  assert.equal(back.colonies[0].alloy,31);
});
test('Lumen opens an otherwise unaffordable escort without creating cargo',()=>{
  const g=setup('reef');g.colonies[0].alloy=6;g.pelagos.city.stock=3;
  for(const i of [1,0,2])pilot(g,i);
  assert.equal(convoyPreview(g,0,0,0),null);
  assert.equal(convoyPreview(g,0,2,0),null);
  assert.ok(signPact(g,'lumen'));
  const out=convoyPreview(g,0,0,0);assert.equal(out.colonies[0].alloy,0);
  assert.equal(out.pelagos.city.stock,6);
  const back=convoyPreview(out,1,2,0);
  assert.equal(back.pelagos.city.stock,3);
  assert.equal(back.colonies[1].alloy,g.colonies[1].alloy+6);
});
test('Swift can dispatch again after a single sol without changing the tide clock',()=>{
  const g=setup('reef');for(const i of [2,0,1])pilot(g,i);
  assert.ok(signPact(g,'swift'));
  const first=convoyPreview(g,0,3,1);
  assert.equal(convoyPreview(first,0,1,1),null);
  require('./sim').advance(first);
  const second=convoyPreview(first,0,1,1);
  assert.equal(second.pelagos.city.day,g.pelagos.city.day);
  assert.equal(second.pelagos.city.food,18);
  assert.equal(second.sol,g.sol+1);
});
test('mismatched discovery data cannot confirm a star or sign a pact',()=>{
  const g=setup();g.pelagos.fixes=7;
  for(const finds of [0,1,2,3,4,5,6,-1,8,'7']){
    g.pelagos.finds=finds;
    assert.ok(!starFix(g)?.confirmed);
    assert.ok(!signPact(g,'lumen'));
  }
  g.pelagos.finds=7;
  for(const bits of [-1,8,'7',null,{}]){
    g.pelagos.fixes=bits;
    assert.equal(chartBits(g),0);assert.ok(!signPact(g,'swift'));
  }
});
