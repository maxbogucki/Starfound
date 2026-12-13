'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {step,stats}=require('./sim');
const {twinLaunch,twinResolve,twinScore,twinStart,twinReplay}=require('./twins');

function fly(run,i,auto=false,practice=false){
  const f=twinLaunch(run,i,practice);
  assert.ok(f);
  f.auto=auto;
  for(let j=0;j<200;j++){
    const turn=f.x*.65+f.vx*1.7;
    const keys=auto?{}:{KeyA:turn>1,KeyD:turn< -1,KeyW:f.v>Math.min(12,4+f.h*.3)};
    for(let frame=0;frame<6;frame++){
      const result=step(f,keys,1/60);
      if(result){assert.equal(result,'Docked');return f}
    }
  }
  assert.fail('Flight did not land');
}
for(const first of [1,2])for(const guided of [true,false]){
  test('Reachable '+(guided?'guided':'precision')+' campaign starting at '+first,()=>{
    const run=twinStart(),history=[];
    for(const i of [first,3-first]){
      const f=fly(run,i,guided);
      assert.ok(twinResolve(run,f,true));
      history.push({i,ok:true,assisted:f.assisted,time:f.time,gate:f.mission.gate});
      assert.deepEqual(twinReplay(JSON.parse(JSON.stringify(history))),run);
      assert.equal(twinResolve(run,f,true),false);
      assert.equal(twinLaunch(run,i),null);
    }
    assert.equal(run.days.length,6);
    assert.deepEqual(twinScore(run),guided?(first===1?[240,144]:[240,216]):[360,216]);
    assert.equal(stats(run.state.colonies[2],2).power,1);
    assert.equal(stats(run.state.colonies[2],2).food,-1);
    assert.deepEqual(twinStart().legs,[]);
  });
}
test('Both practice legs and misses are isolated from live progression',()=>{
  const run=twinStart(),before=structuredClone(run);
  for(const i of [1,2]){
    const f=fly(run,i,false,true);
    assert.equal(twinResolve(run,f,true),false);
    assert.equal(twinResolve(run,f,false),false);
    assert.deepEqual(run,before);
  }
});
test('Six missed landings close the shift. A stale leg cannot charge twice',()=>{
  const run=twinStart();
  for(let j=0;j<6;j++){
    const f=twinLaunch(run,1);
    assert.ok(twinResolve(run,f,false));
    assert.equal(twinResolve(run,f,false),false);
  }
  assert.equal(twinLaunch(run,2),null);
  assert.equal(run.misses,6);
  assert.deepEqual(twinScore(run),[0,0]);
});
test('Late arrival takes three sols. Final leg never projects beyond sol six',()=>{
  const run=twinStart();
  const late=fly(run,2,true);late.time=12.1;
  assert.ok(twinResolve(run,late,true));
  assert.equal(run.days.length,3);
  assert.ok(twinResolve(run,twinLaunch(run,1),false));
  assert.ok(twinResolve(run,fly(run,1),true));
  assert.deepEqual(twinScore(run),[56+60,216]);
});
test('Replay rejects duplicate, malformed or out-of-range attempts',()=>{
  const a={i:1,time:10,gate:true,assisted:false,ok:true};
  for(const input of [null,{},[null],[a,a],[{...a,time:NaN}],[{...a,i:0}],[{...a,gate:'yes'}],Array(9).fill(a)])assert.equal(twinReplay(input),null);
});
test('A blocked construction does not spend cargo or leave half a repair',()=>{
  const run=twinStart();
  run.state.colonies[2].plots[1]=1;
  const f=fly(run,2),before=structuredClone(run);
  assert.equal(twinResolve(run,f,true),false);
  assert.deepEqual(run,before);
});
