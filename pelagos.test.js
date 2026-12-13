'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {newSurvey,flySurvey,samples,recordSurvey,settle,install,tideStep,tidePlan,tideBudget,lanes}=require('./pelagos');
function pass(path){
  const s=newSurvey();
  for(let n=0;n<180;n++){
    const d=lanes(s.index)[path[s.index]]-s.height-s.speed*.3;
    for(let k=0;k<6;k++)if(flySurvey(s,{KeyW:d>2,KeyS:d< -2},1/60))return s;
  }
  assert.fail('Survey did not finish');
}
function begin(i){
  const g={contact:23};
  assert.ok(recordSurvey(g,pass('000111')));
  assert.ok(settle(g,i));
  return g.pelagos;
}
test('Food and charge reserves cannot disguise a failing grid or missing farm',()=>{
  for(const [i,plots] of [[1,[0,1,1,2,2,3]],[0,[0,0,0,2,2,3]]]){
    const p=begin(i);
    Object.assign(p.city,{plots,pop:30,food:60,charge:12});
    for(let j=0;j<4;j++)tideStep(p);
    assert.equal(p.city.streak,0);
    assert.equal(p.city.linked,undefined);
  }
});
test('Only first contact and finished surveys unlock sites. A repeat pass cannot double count',()=>{
  const g={};
  const s=pass('010101');
  assert.deepEqual(s.charts,[21,42]);
  assert.equal(recordSurvey(g,s),false);
  assert.deepEqual(g,{});
  g.contact=23;
  assert.equal(recordSurvey(g,newSurvey()),false);
  assert.ok(recordSurvey(g,s));recordSurvey(g,s);
  assert.deepEqual(g.pelagos.charts.map(samples),[3,3]);
  assert.ok(settle(g,1));assert.equal(settle(g,0),false);
  const before=tideBudget(g.pelagos).yieldPerFarm;
  recordSurvey(g,pass('111111'));
  assert.equal(tideBudget(g.pelagos).yieldPerFarm,before+1);
});
for(const [site,layout] of [[0,[0,1,1,2,2,3]],[1,[0,1,0,2,2,3]]]){
  test('Reachable stable outpost, four-step preview and reload on site '+site,()=>{
    const p=begin(site);
    for(let j=0;j<6;j++){
      assert.ok(install(p,j,layout[j]));
      if(j>=2&&j<5){tideStep(p);tideStep(p)}
    }
    const before=structuredClone(p),plan=tidePlan(p);
    assert.deepEqual(p,before);
    for(const {food,charge,pop} of plan){
      tideStep(p);
      assert.deepEqual([p.city.food,p.city.charge,p.city.pop],[food,charge,pop]);
    }
    assert.equal(p.city.pop,30);assert.equal(p.city.streak,0);
    const restored=JSON.parse(JSON.stringify(p));
    for(let k=0;k<80;k++)tideStep(restored);
    assert.equal(restored.city.linked,14);
    assert.equal(restored.city.pop,30);assert.equal(restored.city.food,18);
    assert.equal(install(restored,3,0),false);
    assert.ok(install(restored,5,0));assert.equal(restored.city.streak,0);
    assert.equal(restored.city.linked,14);
  });
}
test('No parts exploit, safe house limits and no unrecoverable starvation',()=>{
  const p=begin(1);
  for(const j of [0,1])assert.ok(install(p,j,2));
  assert.equal(install(p,2,2),false);
  assert.ok(install(p,2,3));assert.equal(install(p,2,3),false);
  assert.equal(install(p,0,1),false);
  for(let i=0;i<12;i++)tideStep(p);
  assert.equal(p.city.pop,3);
  assert.ok(install(p,0,0));assert.ok(install(p,1,1));assert.ok(install(p,3,0));
  for(let i=0;i<8;i++)tideStep(p);
  assert.equal(p.city.pop,6);
});
test('Missing every band leaves both sites locked, then partial coverage opens just one',()=>{
  const g={contact:23};
  const s=newSurvey();
  while(!flySurvey(s,{},1/60)){}
  assert.ok(recordSurvey(g,s));
  assert.deepEqual(g.pelagos.charts,[0,0]);
  assert.equal(settle(g,0),false);
  recordSurvey(g,pass('000000'));
  assert.equal(settle(g,1),false);
  assert.ok(settle(g,0));
});
test('Only the additional Pelagos field changes in the original expedition',()=>{
  const sim=require('./sim');
  const game=structuredClone(require('./qa/pelagos/first-contact.json'));
  const old=structuredClone(game),forecast=sim.outlook(game);
  recordSurvey(game,pass('111111'));settle(game,1);
  for(let i=0;i<30;i++)tideStep(game.pelagos);
  assert.deepEqual(sim.outlook(game),forecast);
  delete game.pelagos;
  assert.deepEqual(game,old);
});
