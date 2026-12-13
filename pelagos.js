'use strict';
// Pelagos runs on local tides. Kepler's economy remains a three-world system.
const shores=[
  {name:'Sail Ridge',power:[6,5,4,6],food:3},
  {name:'Lantern Reef',power:[4,2,1,3],food:5}
];
const tides=['Flood','High','Ebb','Low'];
const installations=['Turbine','Kelp farm','House','Beacon'];
function newSurvey(){
  return {time:0,height:50,speed:0,index:0,charts:[0,0],flash:''};
}
function lanes(j){
  return [[78,64,81,67,72,80][j],[25,35,18,30,20,34][j]];
}
const scanTime=j=>2.5+j*2.3;
function flySurvey(s,keys,dt){
  s.time+=dt;
  const lift=Number(!!keys.KeyW)-Number(!!keys.KeyS);
  s.speed+=(lift*92-2.7*s.speed+8*Math.sin(1.8*s.time))*dt;
  s.height+=s.speed*dt;
  if(s.height<4||s.height>96){
    s.height=Math.max(4,Math.min(96,s.height));s.speed=0;
  }
  const j=s.index;
  if(j<6&&s.time>=scanTime(j)){
    const channel=lanes(j).findIndex(y=>Math.abs(y-s.height)<=10);
    if(channel>=0)s.charts[channel]|=1<<j;
    s.flash=channel<0?'Missed band':shores[channel].name+' · charted';
    s.index++;
  }
  return s.time>=scanTime(5)+.85;
}
function samples(bits){
  let count=0;
  for(let j=0;j<6;j++)if(bits&(1<<j))count++;
  return count;
}
function recordSurvey(game,s){
  if(!game.contact||s.index!==6)return false;
  const p=game.pelagos??={charts:[0,0]};
  for(let i=0;i<2;i++)p.charts[i]|=s.charts[i];
  return true;
}
function settle(game,i){
  const p=game.pelagos;
  if(!game.contact||!p||p.city||![0,1].includes(i)||samples(p.charts[i])<3)return false;
  p.city={site:i,plots:Array(6).fill(null),day:0,stock:6,food:9,charge:6,pop:6,streak:0};
  return true;
}
function install(p,j,m){
  const c=p.city;
  if(!c||!Number.isInteger(j)||j<0||j>=6||!Number.isInteger(m)||!installations[m])return false;
  const old=c.plots[j],cost=old===null?2:1;
  if(m===2&&tideBudget(p).beds>=30)return false;
  if(old===m||c.stock<cost||old===2&&c.pop>tideBudget(p).beds-12||m===3&&c.plots.includes(3))return false;
  c.plots[j]=m;c.stock-=cost;c.streak=0;
  return true;
}
function tideBudget(p){
  const c=p.city,w=shores[c.site],phase=c.day%4;
  const count=m=>c.plots.filter(x=>x===m).length;
  const turbines=count(0),farms=count(1),homes=count(2),beacon=count(3);
  const garden=Number(!!(p.finds&1)),vent=Number(!!(p.finds&2));
  const output=w.power[phase]*turbines+vent;
  const draw=farms+homes+beacon;
  const power=output-draw;
  const dark=c.charge+power<0;
  const yieldPerFarm=w.food+Number(samples(p.charts[c.site])>=5);
  const food=(dark?0:yieldPerFarm*farms+garden)-Math.ceil(c.pop/6);
  const beds=6+homes*12;
  const cyclePower=w.power.reduce((sum,n)=>sum+n*turbines+vent-draw,0);
  const cycleFood=4*(yieldPerFarm*farms+garden-5);
  return {cyclePower,cycleFood,power,food,beds,dark,starved:c.food+food<0,beacon,output,draw,yieldPerFarm};
}
function tideStep(p){
  const c=p.city,r=tideBudget(p);
  const ready=r.beacon&&c.pop===30&&r.cyclePower>=0&&r.cycleFood>=0;
  c.day++;c.stock++;
  c.charge=Math.max(0,Math.min(12,c.charge+r.power));
  c.food=Math.min(18,Math.max(0,c.food+r.food));
  c.pop=r.dark||r.starved?Math.max(3,c.pop-3):Math.min(r.beds,c.pop+3);
  c.streak=ready&&!r.dark&&!r.starved?Math.min(4,c.streak+1):0;
  if(c.streak===4)c.linked??=c.day;
  return r;
}
function tidePlan(p){
  const copy=structuredClone(p);
  return tides.map(()=>{
    const phase=tides[copy.city.day%4],r=tideStep(copy);
    const {food,charge,pop}=copy.city;
    return {phase,food,charge,pop,risk:r.dark?'Blackout':r.starved?'Hunger':''};
  });
}
if(typeof module!=='undefined')module.exports={newSurvey,flySurvey,samples,recordSurvey,settle,install,tideStep,tidePlan,tideBudget,lanes,scanTime};
