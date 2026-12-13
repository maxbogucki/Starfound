'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {signPact}=require('./scout');
const {rillLine,rillQuote,launchFerry,dockable,ferryStep,berthFerry,refitRing,ringBudget,ringTurn,ringPlan}=require('./rill');
const chart=()=>structuredClone(require('./qa/star/proof/chart.json'));
const signed=p=>{const game=chart();assert.ok(signPact(game,p));return game};
function fly(game,i){
  const f=launchFerry(game,i);
  assert.ok(f);
  for(let n=0;n<220&&f.status==='flying';n++){
    const target=68-Math.max(-19,Math.min(19,.48*f.gap));
    const error=target-f.radius-.18*f.velocity;
    for(let k=0;k<8;k++)ferryStep(f,{KeyW:error>1.6,KeyS:error< -1.6,KeyD:dockable(f)},1/60);
  }
  assert.equal(f.status,'docked');
  return f;
}
for(const pact of ['lumen','swift'])for(const i of [0,1]){
  test(pact+' arrival, construction and stable habitation at moon '+i,()=>{
    let g=signed(pact);
    const expected=structuredClone(g);
    const f=fly(g,i);
    assert.ok(!berthFerry(structuredClone(g),f));
    assert.ok(berthFerry(g,f));assert.ok(!berthFerry(g,f));
    assert.equal(g.rill.kits,pact==='swift'?6:8);
    assert.equal(g.rill.ready,pact==='swift'?1:3);
    assert.equal(launchFerry(g,i),null);
    assert.equal(launchFerry(g,1-i),null);
    g=JSON.parse(JSON.stringify(g));
    const h=g.rill,layout=i?[0,1,0,2]:[0,1,1,2];
    layout.slice(0,3).forEach((m,j)=>assert.ok(refitRing(h,j,m)));
    if(pact==='swift'){
      assert.ok(!refitRing(h,3,2));ringTurn(h);
      assert.ok(berthFerry(g,fly(g,i)));expected.colonies[0].food-=8;
    }else expected.pelagos.city.stock-=2;
    assert.ok(refitRing(h,3,2));
    const plan=ringPlan(h);
    for(let n=0;n<20;n++){
      const b=ringTurn(h);assert.ok(!b.dark&&!b.hungry);
      if(n<4)assert.deepEqual(plan[n],{orbit:h.orbit,pop:h.pop,food:h.food,charge:h.charge,risk:''});
    }
    assert.equal(h.pop,16);assert.equal(h.streak,4);assert.ok(h.founded);
    assert.ok(!refitRing(h,3,0));
    delete g.rill;assert.deepEqual(g,expected);
  });
}
test('no dock before a confirmed pact, or with empty donor stores',()=>{
  const g=chart();assert.equal(rillLine(g),null);
  assert.ok(signPact(g,'lumen'));
  for(const i of [-1,2,'0',null])assert.equal(launchFerry(g,i),null);
  const f=fly(g,1);g.pelagos.city.stock=1;
  assert.match(rillQuote(g,1).block,/Pelagos/);
  assert.ok(!berthFerry(g,f));assert.equal(g.rill,undefined);
  g.pelagos.city.stock=8;g.pelagos.fixes=3;assert.equal(rillLine(g),null);
  delete g.pelagos;assert.equal(launchFerry(g,0),null);
});
test('holding latch alone, leaving orbit and replaying a stale flight never charge stores',()=>{
  const g=signed('swift'),original=structuredClone(g);
  for(const key of ['KeyD','KeyW','KeyS']){
    const f=launchFerry(g,0);
    for(let i=0;i<1600;i++)ferryStep(f,{[key]:true},1/60);
    assert.equal(f.status,key==='KeyD'?'late':'outside');
    assert.ok(!berthFerry(g,f));assert.deepEqual(g,original);
  }
  const stale=fly(g,0);
  assert.ok(berthFerry(g,fly(g,0)));ringTurn(g.rill);
  assert.ok(!berthFerry(g,stale));assert.equal(g.rill.runs,1);
});
test('a dark station can be recovered with the next shipment',()=>{
  const g=signed('lumen');berthFerry(g,fly(g,1));const h=g.rill;
  [1,1,1,2].forEach((m,j)=>assert.ok(refitRing(h,j,m)));
  assert.ok(ringPlan(h).some(v=>v.risk==='Dark'));
  for(let n=0;n<6;n++)ringTurn(h);
  assert.ok(!h.founded);assert.ok(!refitRing(h,0,0));
  assert.ok(berthFerry(g,fly(g,1)));
  assert.ok(refitRing(h,0,0)&&refitRing(h,2,0));
  for(let n=0;n<16;n++)ringTurn(h);
  assert.ok(h.founded);assert.ok(ringBudget(h).cycle>=0);
});
test('precision alignment earns a single local salvage kit only when docking manually',()=>{
  for(const manual of [true,false]){
    const g=signed('lumen'),f=launchFerry(g,0,manual);
    Object.assign(f,{gap:3,radius:69,velocity:1});
    ferryStep(f,{KeyD:true},1/60);assert.ok(berthFerry(g,f));
    assert.equal(g.rill.kits,manual?9:8);
    assert.ok(!berthFerry(g,f));assert.equal(g.pelagos.city.stock,6);
  }
});
for(const i of [0,1])test('a single hybrid unit makes an alternate layout sustainable on moon '+i,()=>{
  const g=signed('lumen');berthFerry(g,fly(g,i));const h=g.rill;
  assert.ok(refitRing(h,0,0)&&refitRing(h,1,1)&&refitRing(h,2,2));
  assert.ok(!refitRing(h,3,3));
  for(let k=0;k<3;k++)ringTurn(h);
  assert.ok(berthFerry(g,fly(g,i)));assert.ok(refitRing(h,3,3));
  assert.equal(h.kits,3);assert.ok(!refitRing(h,1,3));
  for(let k=0;k<16;k++)ringTurn(h);
  assert.ok(h.founded);assert.equal(h.pop,16);
});
test('a gold cue lasts through a short input delay while still inside the port',()=>{
  const g=signed('lumen');
  for(const frames of [6,17]){
    const f=launchFerry(g,0,true);
    Object.assign(f,{gap:4.8,radius:70,velocity:0});
    for(let n=0;n<frames;n++)ferryStep(f,{},1/60);
    assert.ok(f.gap>5);
    ferryStep(f,{KeyD:true},1/60);
    assert.equal(f.status,'docked');assert.equal(f.bonus,frames===6?1:0);
  }
});
