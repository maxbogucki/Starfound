"use strict";
const worlds = [
  {name:'Aurelia', biome:'Sunlit highlands', farm:9, mine:1, solar:6, gravity:7, color:180, art:'surface'},
  {name:'Vesper', biome:'Ember canyons', farm:2, mine:5, solar:5, gravity:5, color:14, art:'vesper'},
  {name:'Nivalis', biome:'Crystal tundra', farm:3, mine:3, solar:4, gravity:3, color:254, art:'nivalis'}
];
const openings=[[0,1,2],[0,3]];
const modules = ['Solar','Farm','Mine','Habitat'];
const effects = i => [`+${worlds[i].solar} power`,`+${worlds[i].farm} food · −2 power`,`+${worlds[i].mine} alloy · −2 power`,'+24 beds · −1 power'];
function fresh(){
  return {sol:1, colonies:[null,null,null], routes:[], won:false, flights:0, upgrades:0};
}
function colony(cargo,bonus=0){
  const plots=Array(10).fill(null);
  cargo.forEach((m,j)=>plots[[4,5,3,6][j]]=m);
  return {plots,pop:10,food:20,alloy:6+bonus};
}
function housing(c){
  return 12+24*c.plots.filter(m=>m===3).length;
}
function canRecycle(c,j){
  const old=c.plots[j];
  return old!=null&&(old!==3||c.pop<=housing(c)-24);
}
// A refit has exactly the same cost and housing restrictions as recycling
// and then building, with no intermediate change visible to the save.
function applyBuild(g,i,j,m){
  const c=g.colonies[i];
  if(!c||!Number.isInteger(j)||j<0||j>=c.plots.length||
     !Number.isInteger(m)||!modules[m]||m===c.plots[j])return false;
  const replace=c.plots[j]!==null;
  const cost=replace?1:3;
  if(c.alloy<cost||(replace&&!canRecycle(c,j)))return false;
  c.plots[j]=m;
  c.alloy-=cost;
  return true;
}
function stats(c,i,full=false){
  const count=m=>c.plots.filter(x=>x===m).length;
  const w=worlds[i], power=2+w.solar*count(0)-2*(count(1)+count(2))-count(3);
  const beds=housing(c);
  const consumption=Math.ceil((full?beds:c.pop)/10);
  return {power,beds,food:(power<0?0:w.farm*count(1))-consumption,alloy:power<0?0:w.mine*count(2)};
}
function exchange(x,y){
  x.food-=3; y.food+=3; x.alloy++; y.alloy--;
}
// Budget every selected contract at full occupancy, independent of current
// stock. A deficit on either side makes this plan unsustainable.
function capacity(g){
  const list=g.colonies.map((c,i)=>c&&stats(c,i,true));
  for(const i of g.routes)exchange(list[0],list[i]);
  return list;
}
function canSignal(g){
  if(!g.gate||!g.routes.includes(1)||!g.routes.includes(2)||population(g)<180)return false;
  return capacity(g).every((s,i)=>s&&s.beds>=36&&s.beds===g.colonies[i].pop&&
    s.power>0&&s.food>0&&s.alloy>=0);
}
function forecast(g){
  const list=g.colonies.map((c,i)=>c&&stats(c,i));
  const active=[],held={};
  for(const i of g.routes){
    const a=g.colonies[0], b=g.colonies[i], x=list[0], y=list[i];
    const reason=x.power<0||y.power<0?'power':a.food+x.food<3?'food':b.alloy+y.alloy<1?'alloy':null;
    if(reason){
      held[i]=reason;
      continue;
    }
    exchange(x,y);
    active.push(i);
  }
  return {list,active,held};
}
function holdMessage(g,i,status=forecast(g)){
  const reason=status.held[i];
  if(!reason)return '';
  const source=reason==='food'||(reason==='power'&&status.list[0].power<0)?0:i;
  return worlds[source].name+' needs '+reason;
}
const population=g=>g.colonies.reduce((n,c)=>n+(c?.pop||0),0);
function advance(g){
  const status=forecast(g);
  const {list,active}=status;
  const shortages=[];
  g.sol++;
  g.colonies.forEach((c,i)=>{
    if(!c)return;
    const s=list[i];
    c.alloy+=s.alloy;
    c.food+=s.food;
    if(c.food<0||s.power<0){
      shortages.push(i);
      c.pop=Math.max(1,c.pop-2);
    }
    else c.pop=Math.min(s.beds,c.pop+4);
    c.food=Math.max(0,c.food);
  });
  const next=forecast(g);
  if(population(g)>=100 && active.length && next.active.length &&
    next.list.every(s=>!s||(s.power>0&&s.food>0)))g.won=true;
  return {active,shortages,status};
}
// Forecast by stepping a copy. Frame 0 is the current sol. Every later
// frame records actual transfers on the turn ending at that sol.
function outlook(g){
  const copy=structuredClone(g);
  const frames=[],loss=[null,null,null],pause=[null,null,null],shortage=[null,null,null];
  const cause={};
  const snapshot=active=>({
    sol:copy.sol,active,
    colonies:copy.colonies.map(c=>c&&({pop:c.pop,food:c.food,alloy:c.alloy}))
  });
  frames.push(snapshot([]));
  for(let k=1;k<=64;k++){
    const {active,shortages,status}=advance(copy);
    for(const i of shortages)shortage[i]??=copy.sol;
    for(const i of copy.routes){
      if(active.includes(i)||pause[i])continue;
      pause[i]=copy.sol;
      cause[i]=holdMessage(copy,i,status);
    }
    copy.colonies.forEach((c,i)=>{
      if(c&&c.pop<frames[k-1].colonies[i].pop)loss[i]??=copy.sol;
    });
    frames.push(snapshot(active));
  }
  return {frames,loss,pause,shortage,cause};
}
function gateStatus(g){
  const {active,list}=forecast(g);
  const conditions=g.colonies.map((c,i)=>!!c&&c.alloy>=15&&c.food>=20&&list[i].power>=2);
  return {active,list,conditions,ready:active.length===2&&conditions.every(Boolean)};
}

// Waiting is only available after victory, when ark choices have ended.
// Stop BEFORE harm, but include a turn that unlocks a new objective.
function waitPlan(g,turns){
  if(!g.won||!Number.isInteger(turns)||turns<1||turns>64)return {turns:0,reason:''};
  const draft=structuredClone(g);
  const watchGate=!g.gate&&!gateStatus(g).ready;
  const watchSignal=g.gate&&!g.contact&&!canSignal(g);
  for(let n=1;n<=turns;n++){
    const {shortages,active}=advance(draft);
    if(shortages.length)return {turns:n-1,reason:worlds[shortages[0]].name+' shortage'};
    const stalled=g.routes.find(i=>!active.includes(i));
    if(stalled)return {turns:n-1,reason:worlds[stalled].name+' route paused'};
    if(watchGate&&gateStatus(draft).ready)return {turns:n,reason:'Gate ready'};
    if(watchSignal&&canSignal(draft))return {turns:n,reason:'First contact ready'};
  }
  return {turns,reason:''};
}
function waitUntil(g,turns){
  const plan=waitPlan(g,turns);
  for(let i=0;i<plan.turns;i++)advance(g);
  return plan;
}
function cooldown(g,i){
  return Math.max(0,(g.colonies[i]?.nextDelivery||0)-g.sol);
}
function arrive(g,i,cargo,bonus){
  if(cooldown(g,i))return false;
  let c=g.colonies[i];
  if(!c){
    c=g.colonies[i]=colony(cargo,bonus);
    // A spare bay on the first flight fits a passenger cabin.
    if(i===0&&cargo.includes(3)&&cargo.length<3)c.pop+=4;
  }
  else{
    c.nextDelivery=g.sol+3;
    c.alloy+=bonus+3;
    c.food+=10;
    for(const m of cargo.slice(0,1)){
      const slot=c.plots.indexOf(null);
      if(slot>=0)c.plots[slot]=m;
    }
  }
  g.flights++;
  return true;
}
// A flight reserves nothing. The donor and the destination are checked again
// at touchdown, so aborting, retrying or reloading cannot duplicate a load.
const reliefLoads=[
  {name:'Ration dash',food:24,alloy:0,bays:1,limit:14},
  {name:'Repair convoy',food:8,alloy:6,bays:3,limit:12}
];
function distress(g,i,report=outlook(g)){
  if(!g.colonies[i]||g.colonies.filter(Boolean).length<2)return '';
  if(report.shortage[i])return 'Shortage on sol '+report.shortage[i];
  const s=capacity(g)[i];
  if(s.power<0)return 'Power deficit';
  if(s.food<0)return 'Food deficit at capacity';
  if(s.alloy<0)return 'Alloy deficit at capacity';
  return '';
}
function reliefBlock(g,i,from,kind){
  const donor=g.colonies[from],load=reliefLoads[kind];
  if(![i,from,kind].every(Number.isInteger)||!load||!donor||from===i||!distress(g,i))return 'No request';
  const n=cooldown(g,i);
  if(n)return 'Landing pad busy for '+n+' sol'+(n===1?'':'s');
  if(cooldown(g,from))return worlds[from].name+' unloading · '+cooldown(g,from)+' sols left';
  if(donor.food<load.food||donor.alloy<load.alloy)return worlds[from].name+' lacks cargo';
  return '';
}
function dispatch(g,i,from,kind){
  if(reliefBlock(g,i,from,kind))return null;
  const load=reliefLoads[kind],f=launch(i,Array(load.bays),g.upgrades);
  f.mission={from,kind,center:Math.round(f.x*.55),gate:null};
  return f;
}
function reliefReward(f){
  const {kind,gate}=f.mission;
  const timely=f.time<=reliefLoads[kind].limit+1e-8;
  const precision=timely&&gate===true&&!f.assisted;
  return {timely,precision,food:(timely&&!f.assisted?6:0)+(precision?12:0),alloy:f.assisted?0:3};
}
function deliver(g,f){
  const {from,kind}=f.mission,i=f.i;
  if(reliefBlock(g,i,from,kind))return false;
  const donor=g.colonies[from],c=g.colonies[i],load=reliefLoads[kind],reward=reliefReward(f);
  donor.food-=load.food;
  donor.alloy-=load.alloy;
  c.food+=load.food+reward.food;
  c.alloy+=load.alloy+reward.alloy;
  c.nextDelivery=g.sol+3;
  g.flights++;
  g.relief=(g.relief||0)+1;
  if(reward.precision)g.precision=(g.precision||0)+1;
  return true;
}
// Abstract arcade units. Positive height is up, positive speed is down.
function launch(i,cargo,level){
  return {i,x:[-25,34,-40][i],h:100,v:5,vx:0,angle:0,fuel:100+level*22,
    thrust:22-cargo.length*1.5+(cargo.length<3?3:0),auto:false,assisted:false,burn:false,time:0};
}
function step(f,keys,dt){
  f.time+=dt;
  if(f.auto||keys.Space)f.assisted=true;
  const gravity=worlds[f.i].gravity;
  const assist=f.auto||keys.Space;
  let tilt=(+!!keys.KeyD- +!!keys.KeyA)*.69;
  if(assist)tilt=Math.max(-.58,Math.min(.58,(-f.x*.66-f.vx*1.75)/gravity));
  f.angle+=(tilt-f.angle)*Math.min(1,dt*7);
  const target=f.auto?Math.min(13,3+f.h*.32):5;
  f.burn=f.fuel>0 && (assist?f.v>target:!!keys.KeyW);
  if(f.burn){
    f.fuel=Math.max(0,f.fuel-11*dt);
    f.v-=f.thrust*Math.cos(f.angle)*dt;
    f.vx+=f.thrust*Math.sin(f.angle)*dt;
  }
  f.v+=gravity*dt;
  f.vx*=Math.exp(-.25*dt);
  f.x+=f.vx*dt;
  f.h-=f.v*dt;
  if(f.mission&&f.mission.gate===null&&f.h<=48){
    f.mission.gate=Math.abs(f.x-f.mission.center)<=12;
  }
  if(Math.abs(f.x)>92||f.h>115)return 'Lost contact';
  if(f.h<=0){
    if(Math.abs(f.x)>15)return 'Missed the pad';
    if(f.v>8||Math.abs(f.vx)>6||Math.abs(f.angle)>.38)return 'Hard landing';
    return 'Docked';
  }
}
// Measure the altitude spent braking upright with the same integrator as play.
function brakeHeight(f,speed){
  const probe={...f,x:0,h:100,angle:0,v:speed,vx:0,auto:false};
  while(probe.v>8){
    if(probe.fuel<=0||step(probe,{KeyW:true},1/60))return Infinity;
  }
  return Math.ceil(100-probe.h);
}
function preview(g,i,cargo){
  const copy=structuredClone(g);
  arrive(copy,i,cargo,0);
  const start=structuredClone(copy.colonies[i]), rate=forecast(copy).list[i];
  for(let j=0;j<3;j++)advance(copy);
  return {start,rate,after:copy.colonies[i],brake:brakeHeight(launch(i,cargo,g.upgrades),20)};
}
if(typeof module!=='undefined')module.exports={fresh,colony,stats,forecast,advance,arrive,launch,step,population,cooldown,preview,openings,brakeHeight,capacity,outlook,canSignal,gateStatus,waitPlan,waitUntil,applyBuild,canRecycle,holdMessage,distress,reliefLoads,reliefBlock,dispatch,reliefReward,deliver};
