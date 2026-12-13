const test=require('node:test');
const assert=require('node:assert/strict');
const {fresh,colony,forecast,advance,arrive,population,capacity,outlook,canSignal}=require('./sim');

function layout(...counts){
  const c=colony([]);
  const modules=counts.flatMap((n,i)=>Array(n).fill(i));
  assert.ok(modules.length<=10);
  c.plots.splice(0,modules.length,...modules);
  return c;
}

test('Synthetic Aurelia/Nivalis fixture keeps its original milestone after losses',()=>{
  const g=fresh();
  g.colonies=[layout(1,1,0,2),null,layout(2,1,1,5)];
  g.routes=[2];
  for(let t=1;t<=28;t++){
    advance(g);
    assert.equal(g.won,t>=10);
    if(t===11)assert.deepEqual(forecast(g).list.map(s=>s?.food),[0,undefined,0]);
    if(t===27)assert.equal(g.colonies[2].pop,118);
  }
  assert.equal(g.colonies[2].pop,116);
  assert.deepEqual(capacity(g).map(s=>s?.food),[0,undefined,-8]);
});

// Replayed via the browser from New Game. No fabricated resources or hidden planets.
function campaign(){
  const g=fresh();
  function build(i,m){
    const c=g.colonies[i],j=c.plots.indexOf(null);
    assert.ok(c.alloy>=3&&j>=0);
    c.plots[j]=m;
    c.alloy-=3;
  }
  arrive(g,0,[0,1,2],0);
  build(0,3);build(0,0);
  while(g.sol<5)advance(g);
  g.colonies[0].alloy+=4; // salvage ark
  build(0,3);build(0,1);
  while(g.sol<8)advance(g);
  build(0,3);
  assert.ok(population(g)>=18);
  arrive(g,1,[0,1,2],0);
  build(1,3);build(1,0);
  g.routes=[1];
  advance(g);
  build(1,3);
  while(g.sol<15){
    advance(g);
    if(g.sol===10)g.colonies[1].alloy+=4;
  }
  return g;
}

test('Playable campaign warns at victory. Spending three alloy on a farm averts the loss',()=>{
  const g=campaign(),before=structuredClone(g);
  assert.ok(g.won);
  assert.equal(population(g),104);
  assert.equal(forecast(g).list[1].food,1);
  assert.equal(capacity(g)[1].food,-1);
  const report=outlook(g);
  assert.deepEqual(g,before);
  assert.equal(report.loss[1],58);
  assert.equal(report.frames[42].colonies[1].food,0);
  assert.equal(report.frames[43].colonies[1].pop,58);
  for(let k=0;k<64;k++){
    advance(g);
    assert.deepEqual(report.frames[k+1].colonies[1],{pop:g.colonies[1].pop,food:g.colonies[1].food,alloy:g.colonies[1].alloy});
  }
  before.colonies[1].plots[8]=1;
  before.colonies[1].alloy-=3;
  assert.equal(capacity(before)[1].food,1);
  assert.equal(outlook(before).loss[1],null);
});

test('A trade route funded from inventory eventually stalls, including exact-zero boundary',()=>{
  const g=fresh();
  g.colonies=[layout(1,1),layout(1,1),null];g.routes=[1];
  const report=outlook(g);
  assert.equal(capacity(g)[1].alloy,-1);
  assert.equal(report.pause[1],g.sol+7);
  assert.equal(report.frames[6].colonies[1].alloy,0);
  assert.deepEqual(report.frames[6].active,[1]);
  assert.deepEqual(report.frames[7].active,[]);
  assert.equal(report.pause[2],null);
});

test('Forecast honors route priority and power loss while capacity budgets both commitments',()=>{
  const g=fresh();
  g.colonies=[layout(),layout(1,1,1),layout(1,1,1)];
  g.routes=[2,1];g.colonies[0].food=4;
  const r=outlook(g);
  assert.equal(r.pause[1],2);
  assert.equal(r.pause[2],3);
  assert.equal(r.loss[0],3);
  assert.equal(capacity(g)[0].food,-8);
  g.colonies[2]=layout(0,2);
  assert.equal(outlook(g).loss[2],2);
  assert.equal(outlook(g).pause[2],2);
});

test('The signal is optional and requires occupied housing and local recurring supplies',()=>{
  const g=fresh();
  g.colonies=[layout(2,2,1,3),layout(2,2,1,2),layout(2,1,1,1)];
  g.routes=[1,2];
  for(const [i,c] of g.colonies.entries())c.pop=capacity(g)[i].beds;
  g.won=true;
  assert.equal(population(g),180);
  assert.equal(canSignal(g),false);
  g.gate=true;
  assert.ok(canSignal(g));
  for(const change of [
    s=>s.routes.pop(),
    s=>s.colonies[1].pop--,
    s=>s.colonies[1].plots[4]=null, // inventory-only trade
    s=>s.colonies[1].plots[3]=null, // insufficient food
  ]){
    const other=structuredClone(g);
    change(other);
    assert.equal(canSignal(other),false);
  }
  for(let i=0;i<100;i++)advance(g);
  assert.ok(canSignal(g));
});

test('Convoy priority sends the scarce shipment to the chosen partner and explains holds',()=>{
  const g=fresh();
  g.colonies=[layout(),layout(1,1,1),layout(1,1,1)];
  g.routes=[1,2];
  g.colonies[0].food=4;
  const original=structuredClone(g);
  assert.deepEqual(forecast(g).active,[1]);
  assert.equal(forecast(g).held[2],'food');
  assert.deepEqual(g,original);
  g.routes.reverse();
  assert.deepEqual(forecast(g).active,[2]);
  assert.equal(forecast(g).held[1],'food');
  g.colonies[2]=layout(1,1);
  g.colonies[2].alloy=0;
  assert.equal(forecast(g).held[2],'alloy');
  assert.deepEqual(forecast(g).active,[1]);
  g.colonies[2]=layout(0,2);
  assert.equal(forecast(g).held[2],'power');
});

test('A last resident can have no rations left without a visible population drop',()=>{
  const g=fresh();
  g.colonies[0]=layout();
  Object.assign(g.colonies[0],{pop:1,food:0});
  const report=outlook(g);
  assert.equal(report.loss[0],null);
  assert.equal(report.shortage[0],2);
  assert.equal(report.frames[1].colonies[0].pop,1);
});

const {waitPlan,waitUntil}=require('./sim');
test('Federation wait stops before the first resident loss even when the warning is distant',()=>{
  const g=campaign(),copy=structuredClone(g);
  const plan=waitPlan(g,64);
  assert.deepEqual(g,copy);
  assert.deepEqual(plan,{turns:42,reason:'Vesper shortage'});
  assert.equal(waitUntil(g,64).turns,42);
  assert.equal(g.sol,57);
  assert.equal(g.colonies[1].food,0);
  assert.equal(g.colonies[1].pop,60);
  assert.equal(waitUntil(g,1).turns,0);
  assert.equal(g.sol,57);
});

test('Federation wait is opt-in, bounded, and stops before an unfunded trade',()=>{
  const g=campaign();
  g.colonies[1].plots[3]=null;
  g.colonies[1].alloy=2;
  const copy=structuredClone(g);
  for(const n of [0,65,NaN,-1,2.5])assert.equal(waitUntil(g,n).turns,0);
  assert.deepEqual(g,copy);
  g.won=false;
  assert.equal(waitUntil(g,5).turns,0);
  g.won=true;
  assert.deepEqual(waitUntil(g,6),{turns:2,reason:'Vesper route paused'});
  assert.equal(g.sol,17);
  assert.equal(g.colonies[1].alloy,0);
  assert.equal(waitUntil(g,2).turns,0);
});

test('Waiting stops when the gate can be built or first contact becomes possible',()=>{
  const g=campaign();
  g.colonies[1].plots[8]=1;g.colonies[1].alloy-=3;
  arrive(g,2,[0,1,2],0);
  g.colonies[2].plots[2]=3;g.colonies[2].plots[6]=0;
  g.colonies[2].alloy=0;
  g.routes.push(2);
  const copy=structuredClone(g);
  assert.deepEqual(waitUntil(g,64),{turns:8,reason:'Gate ready'});
  for(let k=0;k<8;k++)advance(copy);
  assert.deepEqual(g,copy);
  g.gate=true;
  g.colonies[2].pop=28;
  assert.deepEqual(waitUntil(g,6),{turns:2,reason:'First contact ready'});
  assert.equal(waitUntil(g,1).turns,1);
});

const {applyBuild,canRecycle,holdMessage}=require('./sim');
test('A full colony can preview a refit without selling its module first',()=>{
  const g=fresh();
  g.colonies=[layout(2,2,1,2),layout(2,1,5,2),null];
  g.routes=[1];
  const c=g.colonies[1];
  c.pop=60;c.alloy=1;
  const initial=structuredClone(g);
  const draft=structuredClone(g);
  assert.equal(canRecycle(c,8),false);
  assert.equal(applyBuild(draft,1,3,1),true);
  assert.deepEqual(g,initial);
  assert.equal(draft.colonies[1].alloy,0);
  assert.equal(draft.colonies[1].plots.filter(m=>m===null).length,0);
  assert.equal(applyBuild(g,1,3,1),true);
  assert.deepEqual(g,draft);
  assert.equal(applyBuild(g,1,4,1),false);
  assert.deepEqual(g,draft);
});

test('Refits preserve occupied beds, reject duplicate purchases and charge normal build cost on empty plots',()=>{
  const g=fresh();
  g.colonies[0]=layout(1,1,1,2);
  const c=g.colonies[0];
  c.pop=37;
  const before=structuredClone(g);
  for(const [j,m] of [[3,1],[4,2],[0,0],[-1,1],[10,0],[0,4]]){
    assert.equal(applyBuild(g,0,j,m),false);
    assert.deepEqual(g,before);
  }
  c.pop=36;
  assert.ok(applyBuild(g,0,3,1));
  assert.equal(c.alloy,5);
  assert.ok(applyBuild(g,0,5,3));
  assert.equal(c.alloy,2);
  assert.equal(applyBuild(g,0,6,3),false);
});

test('Pause reports identify the supplying world and can be resolved before the next turn',()=>{
  const g=fresh();
  g.won=true;
  g.colonies=[layout(),layout(1,1),null];
  g.routes=[1];
  g.colonies[0].food=0;
  assert.equal(holdMessage(g,1),'Aurelia needs food');
  g.colonies[0].food=10;g.colonies[1].alloy=0;
  assert.equal(holdMessage(g,1),'Vesper needs alloy');
  assert.equal(waitPlan(g,1).turns,0);
  g.colonies[1].alloy=3;
  assert.ok(applyBuild(g,1,2,2));
  assert.equal(holdMessage(g,1),'');
  assert.equal(waitPlan(g,1).turns,1);
  g.colonies[0]=layout(0,2);
  assert.equal(holdMessage(g,1),'Aurelia needs power');
  g.colonies[0]=layout(1,1);
  g.colonies[1]=layout(0,2);
  assert.equal(holdMessage(g,1),'Vesper needs power');
});

test('Golden saves from the prior build advance identically from federation to first loss',()=>{
  const start=structuredClone(require('./qa/supply/before-win.json'));
  const expected=require('./qa/supply/before-loss.json');
  const original=structuredClone(start);
  assert.equal(outlook(start).loss[1],58);
  assert.deepEqual(start,original);
  assert.equal(waitUntil(start,64).turns,42);
  advance(start);
  assert.deepEqual(start,expected);
});

test('The current first-contact rules support up to 276 residents without draining stock',()=>{
  // Once both trades are budgeted, occupancy limits are independent by world.
  // Enumerate module counts rather than all permutations of ten plots.
  const g=fresh();
  g.won=g.gate=true;
  g.routes=[1,2];
  g.colonies=g.colonies.map(()=>layout(2,2,1,2));
  for(let i=0;i<3;i++){
    let best=null;
    for(let habitats=1;habitats<=10;habitats++){
      for(let panels=0;panels<=10-habitats;panels++){
        for(let farms=0;farms<=10-habitats-panels;farms++){
          for(let mines=0;mines<=10-habitats-panels-farms;mines++){
            const c=layout(panels,farms,mines,habitats);
            g.colonies[i]=c;
            const budget=capacity(g)[i];
            if(budget.food<=0||budget.power<=0||budget.alloy<0)continue;
            c.pop=budget.beds;
            c.food=0;c.alloy=0;
            if(!best||best.pop<c.pop)best=c;
          }
        }
      }
    }
    assert.ok(best);
    g.colonies[i]=best;
  }
  assert.deepEqual(g.colonies.map(c=>c.pop),[132,60,84]);
  for(let k=0;k<512;k++){
    assert.ok(canSignal(g));
    const result=advance(g);
    assert.deepEqual(result.active,[1,2]);
    assert.deepEqual(result.shortages,[]);
  }
});
