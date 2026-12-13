const test=require('node:test');
const assert=require('node:assert/strict');
const {fresh,arrive,advance,forecast,launch,step,cooldown}=require('./sim');

function fly(f,input){
  for(let frame=0;frame<1800;frame++){
    const result=step(f,input(f),1/60);
    if(result)return result;
  }
  assert.fail('Approach timed out');
}

for(let i=0;i<3;i++){
  test('Guidance with every cargo mass on world '+i,()=>{
    for(let n=0;n<=4;n++){
      const f=launch(i,Array(n),0);
      f.auto=true;
      assert.equal(fly(f,()=>({})),'Docked');
      assert.ok(f.fuel>0);
    }
  });
  test('Manual inputs and uncontrolled descent on world '+i,()=>{
    const f=launch(i,[0,1,2],0);
    assert.equal(fly(f,({x,vx,v,h})=>{
      const d=-x-vx*2.5;
      return {KeyW:v>Math.min(11,3+h*.2),KeyA:d<-3,KeyD:d>3};
    }),'Docked');
    assert.equal(f.assisted,false);
    assert.equal(fly(launch(i,[],0),()=>({})),'Missed the pad');
  });
}
test('Blackouts, starvation and relief cooldown',()=>{
  const g=fresh();
  arrive(g,0,[1,2],0);
  const c=g.colonies[0];
  c.food=0;
  advance(g);
  assert.equal(c.pop,8);
  assert.equal(c.alloy,6);
  assert.equal(c.food,0);
  assert.ok(arrive(g,0,[0],0));
  const snapshot=structuredClone(g);
  assert.equal(arrive(g,0,[0],0),false);
  assert.deepEqual(g,snapshot);
  for(let i=3;i>0;i--){
    assert.equal(cooldown(g,0),i);
    advance(g);
  }
  assert.ok(arrive(g,0,[],0));
});
test('Two trade partners cannot spend the same reserves',()=>{
  const g=fresh();
  for(let i=0;i<3;i++)arrive(g,i,[],0);
  g.routes=[1,2];
  g.colonies[0].food=4;
  assert.deepEqual(forecast(g).active,[1]);
  advance(g);
  assert.deepEqual(g.colonies.map(c=>c.food),[0,22,19]);
  assert.deepEqual(g.colonies.map(c=>c.alloy),[7,5,6]);
});
test('Victory needs trade and a surplus, and permits an empty third world',()=>{
  const g=fresh();
  for(let i=0;i<2;i++){
    arrive(g,i,[0,1,2],0);
    const c=g.colonies[i];
    c.plots.splice(0,3,3,3,0);
    c.pop=60;
  }
  g.colonies[1].plots[7]=1;
  advance(g);
  assert.equal(g.won,false);
  g.routes=[1];
  advance(g);
  assert.equal(forecast(g).list[0].food,0);
  assert.equal(g.won,false);
  g.colonies[0].plots[7]=1;
  advance(g);
  assert.equal(g.won,true);
});

const {preview,openings}=require('./sim');
test('Aurelia loadouts exchange early housing for steady supplies and match real landings',()=>{
  const g=fresh(),snapshot=structuredClone(g);
  const industry=preview(g,0,openings[0]),settlers=preview(g,0,openings[1]);
  assert.ok(industry.brake>settlers.brake);
  assert.equal(industry.after.pop,12);
  assert.equal(industry.after.alloy,9);
  assert.equal(settlers.after.pop,26);
  assert.equal(settlers.after.food,13);
  assert.deepEqual(g,snapshot);
  for(const cargo of openings){
    const run=fresh(),p=preview(run,0,cargo);
    arrive(run,0,cargo,0);
    assert.deepEqual(run.colonies[0],p.start);
    for(let j=0;j<3;j++)advance(run);
    assert.deepEqual(run.colonies[0],p.after);
    // Habitat for industry, farm and mine for the fast expansion.
    const c=run.colonies[0];
    for(const m of cargo.includes(3)?[1,2]:[3]){
      c.plots[c.plots.indexOf(null)]=m;c.alloy-=3;
    }
    for(let j=0;j<8;j++)advance(run);
    assert.ok(c.pop>=18&&c.food>0&&c.alloy>=0);
  }
});
test('Preview catches blackouts and models relief without spawning settlers',()=>{
  const g=fresh();
  const p=preview(g,0,[1,2]);
  assert.equal(p.after.pop,4);
  arrive(g,0,[0,3],0);
  const relief=preview(g,0,[1]);
  assert.equal(relief.start.pop,14);
  assert.equal(relief.start.food,30);
  assert.equal(relief.start.alloy,9);
  assert.equal(preview(g,1,[0,3]).start.pop,10);
});

test('Either opening can reach a trading federation without manual bonuses or relief',()=>{
  for(const cargo of openings){
    const g=fresh();
    arrive(g,0,cargo,0);
    const build=(i,m)=>{
      const c=g.colonies[i],slot=c.plots.indexOf(null);
      assert.ok(slot>=0&&c.alloy>=3);
      c.plots[slot]=m;c.alloy-=3;
    };
    if(cargo.includes(3)){
      build(0,1);build(0,2);
    }else build(0,3);
    while(g.colonies[0].pop<18&&g.sol<=3)advance(g);
    assert.ok(g.colonies[0].pop>=18);
    arrive(g,1,[0,1,2],0);
    g.routes.push(1);
    build(1,3);build(1,0);
    const queues=[[0,1,3],[1,3]];
    for(let t=0;t<20&&!g.won;t++){
      for(const [i,queue] of queues.entries()){
        if(queue.length&&g.colonies[i].alloy>=3)build(i,queue.shift());
      }
      advance(g);
      assert.ok(g.colonies.every(c=>!c||c.food>0));
    }
    assert.ok(g.won);
  }
});
test('Both opening masses can land under direct control and auto guidance',()=>{
  for(const cargo of openings){
    for(const auto of [false,true]){
      const f=launch(0,cargo,0);
      f.auto=auto;
      assert.equal(fly(f,({x,vx,v,h})=>{
        const d=-x-vx*2.5;
        return {KeyW:v>Math.min(11,3+h*.2),KeyA:d<-3,KeyD:d>3};
      }),'Docked');
      assert.ok(f.fuel>0);
    }
  }
});
