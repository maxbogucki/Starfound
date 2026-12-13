'use strict';
// Local coordinates are in chart units. The probe needs two calibration
// locks per baseline. Its last fix is the origin of the measured bearing.
const baselines=[
  {name:'Jade wake',source:'Glow nursery',color:'#73fdd4',via:[-64,29],end:[-60,-51],limit:23,drift:0},
  {name:'Cinder sail',source:'Ember vents',color:'#ffb470',via:[57,33],end:[70,-24],limit:21,drift:8},
  {name:'Choir echo',source:'The choir',color:'#edaaff',via:[-50,-9],end:[27,67],limit:25,drift:12}
];
const beacon={x:14,y:-30};
function scoutMask(game){
  const p=game.pelagos;
  if(!game.contact||!game.gate||!p?.city?.linked)return 0;
  return [1,2,3,7].includes(p.finds)?p.finds:0;
}
function chartBits(game){
  const bits=game.pelagos?.fixes;
  return Number.isInteger(bits)&&bits>=0&&bits<=7?bits&scoutMask(game):0;
}
function sightLine(i){
  const [x,y]=baselines[i].end,angle=Math.atan2(beacon.y-y,beacon.x-x);
  return {x,y,dx:Math.cos(angle),dy:Math.sin(angle)};
}
function starFix(game){
  const bits=chartBits(game);
  const lines=baselines.map((_,i)=>sightLine(i)).filter((_,i)=>bits&(1<<i));
  if(lines.length<2)return null;
  const [a,b]=lines;
  const d=((b.x-a.x)*b.dy-(b.y-a.y)*b.dx)/(a.dx*b.dy-a.dy*b.dx);
  return {x:Math.round(a.x+a.dx*d),y:Math.round(a.y+a.dy*d),confirmed:bits===7};
}
function startScout(game,i){
  if(!Number.isInteger(i)||!baselines[i]||!(scoutMask(game)&(1<<i)))return null;
  return {owner:game,i,x:0,y:76,vx:0,vy:0,t:0,lock:0,stage:0,status:'search'};
}
function scoutTarget(s){
  const b=baselines[s.i], [x,y]=s.stage?b.end:b.via;
  // The first calibration buoy drifts. The final station is anchored.
  return {x:x+(s.stage?0:b.drift*Math.sin(s.t*.9)),y};
}
function scoutStep(s,keys,dt){
  if(s.status!=='search')return;
  s.t+=dt;
  const b=baselines[s.i],d=Math.hypot(s.x,s.y);
  const pull=4400/Math.max(d,20)**2;
  const ax=Number(!!keys.KeyD)-Number(!!keys.KeyA),ay=Number(!!keys.KeyS)-Number(!!keys.KeyW);
  const thrust=66/Math.max(1,Math.hypot(ax,ay));
  s.vx+=(ax*thrust-1.85*s.vx-pull*s.x/Math.max(1,d))*dt;
  s.vy+=(ay*thrust-1.85*s.vy-pull*s.y/Math.max(1,d))*dt;
  s.x+=s.vx*dt;s.y+=s.vy*dt;
  const r=Math.hypot(s.x,s.y);
  if(r<17||r>98||s.t>=b.limit){
    s.status=r<17?'eclipse':r>98?'drift':'timeout';
    return;
  }
  const target=scoutTarget(s);
  const stable=Math.hypot(s.x-target.x,s.y-target.y)<=12&&Math.hypot(s.vx,s.vy)<=13;
  s.lock=stable?s.lock+dt:Math.max(0,s.lock-dt*2);
  if(s.lock>=.75){
    if(s.stage)s.status='fixed';
    else{s.stage=1;s.lock=0}
  }
}
function recordFix(game,s){
  if(s.owner!==game||s.status!=='fixed'||!(scoutMask(game)&(1<<s.i)))return false;
  s.status='logged';
  const p=game.pelagos;
  p.fixes=chartBits(game)|(1<<s.i);
  return true;
}
function signPact(game,name){
  const p=game.pelagos;
  if(!starFix(game)?.confirmed||p.pact!=null||!['lumen','swift'].includes(name))return false;
  p.pact=name;
  return true;
}
if(typeof module!=='undefined')module.exports={baselines,scoutMask,chartBits,sightLine,starFix,startScout,scoutTarget,scoutStep,recordFix,signPact};
