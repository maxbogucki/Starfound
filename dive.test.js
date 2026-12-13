'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {launchDive,diveStep,landDive,inRock,canDive}=require('./dive');
const {settle,install,tideStep,tideBudget,tidePlan}=require('./pelagos');
function outpost(site){
  const g={contact:23,pelagos:{charts:[7,56]}},p=g.pelagos;
  assert.ok(settle(g,site));
  const plan=site?[0,1,0,2,2,3]:[0,1,1,2,2,3];
  for(let j=0;j<6;j++){
    assert.ok(install(p,j,plan[j]));
    if(j>=2&&j<5){tideStep(p);tideStep(p)}
  }
  for(let k=0;k<8;k++)tideStep(p);
  assert.equal(p.city.linked,14);
  return p;
}
function pilot(p,i,stopAtSample=false){
  const d=launchDive(p,i);
  const path=[ [[-56,20],[-56,65]], [[56,18],[56,62],[74,65],[74,106],[48,110]], [[-56,18],[-56,65],[-28,65],[-28,106],[0,110]] ][i];
  const route=[...path,...path.slice(0,-1).reverse(),[0,10]];
  let j=0;
  while(d.status==='out'){
    if(stopAtSample&&d.sample)return d;
    const [x,z]=route[j],dx=x-d.x-.23*d.vx,dz=z-d.z-.23*d.vz;
    if(j<route.length-1&&(j===path.length-1?d.sample:Math.hypot(x-d.x,z-d.z)<6))j++;
    const keys={KeyW:dz< -1.6,KeyS:dz>1.6,KeyA:dx< -1.6,KeyD:dx>1.6};
    for(let t=0;t<6;t++){
      diveStep(d,keys,1/60);
      assert.ok(!inRock(d.x,d.z));
    }
  }
  assert.equal(d.status,'docked');
  return d;
}
test('Old saves stay locked until the relay connects',()=>{
  for(const p of [undefined,{}, {city:{}}, {city:{streak:3}}])assert.equal(launchDive(p,0),null);
  const p=outpost(0);
  for(const i of [-1,2,3,'0',null])assert.equal(launchDive(p,i),null);
});
for(const site of [0,1]){
  test('Recover all discoveries after reload on site '+site,()=>{
    let p=outpost(site);
    const home=structuredClone(p.city),before=tideBudget(p);
    for(const i of [site,1-site,2]){
      const copy=structuredClone(p);
      const d=pilot(p,i);
      assert.deepEqual(p,copy);
      assert.ok(landDive(p,d));assert.equal(landDive(p,d),false);
      assert.equal(canDive(p,2),i!==site);
      p=JSON.parse(JSON.stringify(p));
      assert.equal(p.records[i],Number(d.time.toFixed(2)));
    }
    assert.equal(p.finds,7);assert.deepEqual(p.city,home);
    const after=tideBudget(p);
    assert.equal(after.cyclePower,before.cyclePower+4);
    assert.equal(after.cycleFood,before.cycleFood+4);
    assert.equal(after.power,before.power+1);assert.equal(after.food,before.food+1);
    const nextPlan=tidePlan(p),best=p.records[site];
    const d=pilot(p,site);d.time+=1;assert.ok(landDive(p,d));
    assert.deepEqual(tidePlan(p),nextPlan);assert.equal(p.records[site],best);
    for(const r of nextPlan){
      tideStep(p);
      assert.deepEqual([p.city.food,p.city.charge,p.city.pop],[r.food,r.charge,r.pop]);
    }
  });
}
test('Sample pickup is provisional, a flat battery returns the craft empty',()=>{
  const p=outpost(0),before=structuredClone(p);
  const d=pilot(p,0,true);
  assert.ok(d.sample);assert.equal(landDive(p,d),false);
  for(let j=0;j<4000;j++)diveStep(d,{},1/60);
  assert.equal(d.status,'tow');assert.equal(landDive(p,d),false);
  assert.deepEqual(p,before);
  assert.ok(landDive(p,pilot(p,0)));
});
test('Solid shelf stops a direct descent and release brakes the craft',()=>{
  const d=launchDive(outpost(1),1);
  for(let j=0;j<150;j++)diveStep(d,{KeyS:true},1/60);
  assert.ok(d.z<=34&&d.z>33);assert.ok(d.bump>d.time);
  for(let j=0;j<60;j++)diveStep(d,{KeyD:true},1/60);
  for(let j=0;j<60;j++)diveStep(d,{},1/60);
  assert.ok(Math.abs(d.vx)<1);
});
test('Damaged dive records cannot unlock a route or crash the bay',()=>{
  const {readLog}=require('./dive');
  const p=outpost(1);
  const before=structuredClone(p);
  readLog(p);assert.deepEqual(p,before);
  p.finds=-1;p.records=['bad',Infinity,null];
  readLog(p);assert.equal(canDive(p,2),false);
  assert.deepEqual(p.records,[null,null,null]);
  p.finds=3;p.records=null;
  readLog(p);assert.equal(canDive(p,2),true);
  assert.deepEqual(p.records,[null,null,null]);
  assert.ok(landDive(p,pilot(p,0)));
});
test('Garden shuts down in a blackout and vent power can restart it on the same tide',()=>{
  const p=outpost(0);
  p.city.charge=0;
  assert.equal(tideBudget(p).power,-1);
  p.finds=1;
  assert.ok(tideBudget(p).dark);assert.equal(tideBudget(p).food,-5);
  p.finds=3;
  assert.equal(tideBudget(p).power,0);assert.equal(tideBudget(p).food,2);
  assert.equal(tidePlan(p)[0].risk,'');
  assert.equal(tideStep(p).dark,false);
});
