'use strict';
// Isolated six-sol scenario. The simulation, cargo and flight controls are
// shared with the expedition. Nothing in this file writes the expedition.
const economy=typeof module==='undefined'?
  {fresh,colony,advance,dispatch,deliver,applyBuild,reliefReward}:require('./sim');
const shiftLength=6;
function twinStart(){
  const state=economy.fresh();
  state.colonies=[economy.colony([0,1]),economy.colony([0,3,3]),economy.colony([2,3])];
  const [base,west,north]=state.colonies;
  base.food=32;
  west.pop=60;north.pop=36;
  west.food=north.food=west.alloy=north.alloy=0;
  return {state,legs:[],days:[],misses:0};
}
function twinTarget(run,i){
  return (i===1||i===2)&&run.days.length<shiftLength&&!run.legs.some(l=>l.i===i);
}
function twinLaunch(run,i,practice=false){
  if(!twinTarget(run,i))return null;
  const craft=economy.dispatch(run.state,i,0,i-1);
  if(!craft)return null;
  craft.twin={practice,day:run.days.length,leg:run.legs.length};
  return craft;
}
function twinAdvance(run,n){
  while(n-->0&&run.days.length<shiftLength){
    const {shortages}=economy.advance(run.state);
    run.days.push([1,2].map(i=>shortages.includes(i)?0:run.state.colonies[i].pop));
  }
}
function twinResolve(run,craft,docked){
  const tag=craft.twin,i=craft.i;
  if(!tag||tag.practice||tag.day!==run.days.length||tag.leg!==run.legs.length||!twinTarget(run,i))return false;
  if(!docked){
    run.misses++;
    twinAdvance(run,1);
    return true;
  }
  const reward=economy.reliefReward(craft);
  const arrival=structuredClone(run.state);
  if(!economy.deliver(arrival,craft))return false;
  if(i===2){
    // The repair crew spends the six alloy on solar and a greenhouse.
    if(!economy.applyBuild(arrival,2,0,0)||!economy.applyBuild(arrival,2,1,1))return false;
  }
  run.state=arrival;
  run.legs.push({i,time:craft.time,precision:reward.precision,assisted:craft.assisted,food:reward.food,day:run.days.length});
  twinAdvance(run,run.legs.length===2?shiftLength:reward.precision?0:reward.timely?2:3);
  return true;
}
function twinScore(run){
  return [0,1].map(n=>run.days.reduce((sum,day)=>sum+day[n],0));
}
if(typeof module!=='undefined')module.exports={twinStart,twinLaunch,twinResolve,twinScore,twinTarget};

// Store only completed attempts. Replay them against the fixed scenario so a
// reload cannot replace the expedition or resume with partially paid cargo.
function twinReplay(history){
  if(!Array.isArray(history)||history.length>shiftLength+2)return null;
  const run=twinStart();
  for(const a of history){
    if(!a||![1,2].includes(a.i)||typeof a.ok!=='boolean'||
       typeof a.assisted!=='boolean'||typeof a.gate!=='boolean'||
       !Number.isFinite(a.time)||a.time<0)return null;
    const craft=twinLaunch(run,a.i);
    if(!craft)return null;
    craft.assisted=a.assisted;craft.time=a.time;craft.mission.gate=a.gate;
    if(!twinResolve(run,craft,a.ok))return null;
  }
  return run;
}
if(typeof module!=='undefined')module.exports.twinReplay=twinReplay;
