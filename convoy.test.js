'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {quoteConvoy,convoyPreview,startTransit,transitStep,ringAngle,wrapDegrees,settleTransit}=require('./convoy');
const {advance,outlook}=require('./sim');
const {tidePlan,tideStep}=require('./pelagos');
const old=site=>structuredClone(require('./qa/deep/'+site+'.json'));
function fly(game,i,k,r,steer=true){
  const s=startTransit(game,i,k,r);
  assert.ok(s);
  for(let n=0;n<150&&s.state==='flying';n++){
    const error=wrapDegrees(ringAngle(s,s.checks.length)-s.angle-.16*s.spin);
    const keys={KeyA:steer&&error< -7,KeyD:steer&&error>7};
    for(let j=0;j<8;j++)transitStep(s,keys,1/60);
  }
  return s;
}
for(const site of ['ridge','reef']){
  for(const route of [0,1]){
    test(site+' route '+route+' supports all loads and preserves existing milestones',()=>{
      for(let k=0;k<4;k++){
        const g=old(site);
        Object.assign(g.pelagos,{finds:7,records:[14,17,20]});
        if(k===1)g.pelagos.city.food=10;
        const before=structuredClone(g),copy=convoyPreview(g,0,k,route);
        const s=fly(g,0,k,route);
        assert.deepEqual(g,before);
        assert.equal(s.state,'arrived');
        assert.ok(settleTransit(g,s));
        assert.equal(settleTransit(g,s),false);
        assert.equal(g.pelagos.trips,1);
        assert.equal(g.pelagos.rings[route],7);
        const a=before.colonies[0],b=before.pelagos.city;
        a.gateReady=before.sol+2;
        a.alloy+=[-6,0,6,0][k]-(k<2&&!route?2:0);
        b.stock+=[3,0,-3,0][k]-(k>=2&&!route?1:0);
        a.food+=[0,-8,0,8][k];b.food+=[0,8,0,-8][k];
        assert.deepEqual(copy,before);
        assert.deepEqual(outlook(g),outlook(copy));
        assert.deepEqual(tidePlan(g.pelagos),tidePlan(copy.pelagos));
        Object.assign(before.pelagos,{trips:1,rings:route?[0,7]:[7,0]});
        assert.deepEqual(g,before);
      }
    });
    test(site+' route '+route+' misses recall everything',()=>{
      const g=old(site),s=fly(g,0,0,route,false);
      assert.equal(s.state,'missed');assert.ok(!settleTransit(g,s));
      assert.deepEqual(g,old(site));
    });
  }
}
test('Kepler sol cooldown is local and survives reload and tide changes',()=>{
  let g=old('ridge');
  assert.ok(settleTransit(g,fly(g,0,0,1)));
  g=JSON.parse(JSON.stringify(g));tideStep(g.pelagos);
  assert.match(quoteConvoy(g,0,2,0).block,/2 Kepler sols/);
  assert.ok(startTransit(g,1,2,0));
  advance(g);assert.equal(startTransit(g,0,2,0),null);
  advance(g);assert.ok(startTransit(g,0,2,0));
});
test('stale bookings, full stores, missing fees and unbuilt terminals cannot ship',()=>{
  const g=old('reef'),c=g.pelagos.city;
  assert.equal(convoyPreview(g,0,1,1),null);
  c.food=10;const s=fly(g,0,1,0);
  c.food++;const before=structuredClone(g);
  assert.ok(!settleTransit(g,s));assert.deepEqual(g,before);
  c.stock=0;
  assert.equal(startTransit(g,0,3,0),null);
  assert.ok(startTransit(g,0,3,1));
  g.colonies[0].alloy=6;
  assert.equal(startTransit(g,0,0,0),null);
  assert.ok(startTransit(g,0,0,1));
  for(const field of ['gate','contact','pelagos'])assert.equal(startTransit({...g,[field]:null},0,0,1),null);
  delete g.pelagos.city;assert.equal(startTransit(g,0,0,1),null);
});
test('shipping the last food out of a failing port changes the projected tide',()=>{
  const g=old('reef'),city=g.pelagos.city;
  city.plots[1]=0;city.food=8;
  const p=convoyPreview(g,1,3,1);
  assert.equal(tidePlan(g.pelagos)[0].risk,'');
  assert.equal(tidePlan(p.pelagos)[0].risk,'Hunger');
  tideStep(p.pelagos);assert.equal(p.pelagos.city.pop,27);
});
test('a detached practice flight can never pay into a different game',()=>{
  const practice=old('reef'),campaign=old('reef');
  const ship=fly(practice,0,0,1);
  assert.equal(settleTransit(campaign,ship),false);
  assert.deepEqual(campaign,old('reef'));
  assert.ok(settleTransit(practice,ship));
});
test('invalid corridors and broken balances are rejected before launch',()=>{
  const g=old('ridge');
  for(const r of [undefined,2,'0',-1])assert.equal(startTransit(g,0,0,r),null);
  delete g.colonies[0].alloy;
  assert.equal(startTransit(g,0,0,1),null);
  assert.equal(startTransit(g,0,2,1),null);
});
test('the gate compares a real failing outpost with and without rations',()=>{
  const {install}=require('./pelagos'),{gateImpact}=require('./convoy');
  const g=old('reef');
  assert.ok(install(g.pelagos,1,0));
  for(let i=0;i<3;i++)tideStep(g.pelagos);
  const original=structuredClone(g),copy=convoyPreview(g,0,1,1);
  const impact=gateImpact(tidePlan(g.pelagos),tidePlan(copy.pelagos));
  assert.deepEqual(g,original);
  assert.deepEqual(impact,{before:{turn:1,reason:'Hunger'},after:{turn:3,reason:'Hunger'}});
  tideStep(g.pelagos);tideStep(copy.pelagos);
  assert.equal(g.pelagos.city.pop,27);assert.equal(copy.pelagos.city.pop,30);
});
