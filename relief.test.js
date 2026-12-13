'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {colony,fresh,dispatch,deliver,reliefReward,distress,advance,arrive,step,outlook,waitUntil,cooldown,applyBuild}=require('./sim');
const campaign=()=>structuredClone(require('./qa/supply/before-win.json'));
function fly(f,control){
  for(let n=0;n<300;n++){
    const keys=control(f);
    for(let k=0;k<6;k++){
      const result=step(f,keys,1/60);
      if(result)return result;
    }
  }
  assert.fail('Approach timed out');
}
function steer(f){
  const correction=f.x*.65+f.vx*1.7;
  return {KeyA:correction>1,KeyD:correction< -1,KeyW:f.v>Math.min(12,4+f.h*.3)};
}
for(let i=0;i<3;i++)for(let kind=0;kind<2;kind++){
  test('Manual cache and guided touchdown on world '+i+', cargo '+kind,()=>{
    const g=fresh(),source=(i+1)%3;
    g.colonies[i]=colony([]);
    g.colonies[source]=colony([0,1,2]);
    g.colonies[source].food=32;
    const f=dispatch(g,i,source,kind),auto=structuredClone(f);
    assert.equal(fly(f,steer),'Docked');
    assert.deepEqual(reliefReward(f),{timely:true,precision:true,food:18,alloy:3});
    auto.auto=true;
    assert.equal(fly(auto,()=>({})),'Docked');
    assert.deepEqual(reliefReward(auto),{timely:true,precision:false,food:0,alloy:0});
  });
}
test('Legacy federation save reaches a last-sol rescue, survives reload and respects both pad locks',()=>{
  const g=campaign();
  waitUntil(g,64);
  assert.equal(g.sol,57);
  assert.equal(distress(g,1),'Shortage on sol 58');
  const snapshot=structuredClone(g),f=dispatch(g,1,0,0);
  assert.equal(fly(f,steer),'Docked');
  assert.deepEqual(g,snapshot);
  assert.ok(deliver(g,f));
  const restored=JSON.parse(JSON.stringify(g));
  assert.equal(restored.colonies[0].food,snapshot.colonies[0].food-24);
  assert.equal(restored.colonies[1].food,42);
  assert.equal(restored.precision,1);
  assert.equal(restored.relief,1);
  assert.equal(restored.flights,3);
  assert.equal(outlook(restored).shortage[1],100);
  assert.equal(deliver(restored,f),false);
  assert.equal(arrive(restored,1,[],0),false);
  assert.deepEqual(restored,g);
  for(let k=0;k<3;k++)advance(restored);
  assert.equal(cooldown(restored,1),0);
  assert.ok(restored.won);
  assert.equal(restored.colonies[1].pop,60);
  assert.ok(arrive(restored,1,[],0));
  assert.equal(dispatch(restored,1,0,1),null);
});
test('A failed run spends no cargo and retry must still be affordable',()=>{
  const g=campaign(),before=structuredClone(g);
  const f=dispatch(g,1,0,1);
  assert.notEqual(fly(f,()=>({})),'Docked');
  assert.deepEqual(g,before);
  advance(g);
  const retry=dispatch(g,1,0,1);
  assert.equal(retry.time,0);
  assert.equal(retry.mission.gate,null);
  g.colonies[0].alloy=5;
  assert.equal(dispatch(g,1,0,1),null);
  assert.equal(deliver(g,retry),false);
});
test('Heavy cargo pays for a blackout repair and a farm without an orbital building',()=>{
  const g=campaign(),c=g.colonies[1];
  c.plots[6]=null;c.alloy=0;
  const f=dispatch(g,1,0,1);
  f.auto=true;
  assert.equal(fly(f,()=>({})),'Docked');
  assert.ok(deliver(g,f));
  assert.equal(g.colonies[0].alloy,10);
  assert.equal(g.colonies[0].food,151);
  assert.equal(c.food,45);
  assert.ok(applyBuild(g,1,6,0));
  assert.ok(applyBuild(g,1,0,1));
  assert.equal(c.alloy,0);
  assert.equal(distress(g,1),'');
});
test('A late payload arrives without a cache. Guidance, a missed gate and a closed window each disqualify precision',()=>{
  const g=campaign(),f=dispatch(g,1,0,0);
  assert.equal(fly(f,steer),'Docked');
  f.time=14;assert.ok(reliefReward(f).precision);
  f.mission.gate=false;assert.equal(reliefReward(f).food,6);
  f.mission.gate=true;f.assisted=true;assert.equal(reliefReward(f).food,0);
  f.time+=1/60;
  assert.ok(deliver(g,f));
  assert.equal(g.colonies[1].food,61);
  assert.equal(g.colonies[1].alloy,29);
  assert.equal(g.precision,undefined);
});
test('No self-transfer, empty-world request or unaffordable shipment',()=>{
  const g=campaign();
  for(const args of [[1,1,0],[2,0,1],[1,2,1],[1,0,2],[0,1,0]])assert.equal(dispatch(g,...args),null);
  g.colonies[0].food=23;
  assert.equal(dispatch(g,1,0,0),null);
  assert.ok(dispatch(g,1,0,1));
});
test('A reverse flight cannot farm the same orbital cache or recycle newly arrived stock immediately',()=>{
  const g=campaign();
  g.colonies[0].plots[8]=null;
  g.colonies[0].food=24;
  const f=dispatch(g,1,0,0);
  assert.equal(fly(f,steer),'Docked');
  assert.ok(deliver(g,f));
  assert.ok(distress(g,0));
  assert.equal(dispatch(g,0,1,0),null);
  for(let n=0;n<3;n++)advance(g);
  assert.ok(dispatch(g,0,1,0));
});
