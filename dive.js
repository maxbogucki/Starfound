'use strict';
// Local charts use depth increasing downwards. The launch winch returns an
// empty vehicle on a failed run. Only a docked sample changes the outpost.
const diveSites=[
  {name:'Glow nursery',x:-56,z:66,seconds:34,color:'#85f6dd',route:'West · one shelf',reward:'A floating garden adds 1 food per powered tide.'},
  {name:'Ember vents',x:48,z:110,seconds:32,color:'#ffb562',route:'East · two shelves',reward:'Vent collectors supply 1 charge every tide.'},
  {name:'The choir',x:0,z:110,seconds:28,color:'#eeaaff',route:'Deep channel · moving signal',reward:'Bring the song home to guide the sky rays.'}
];
const diveDock={x:0,z:10};
const shelves=[
  {top:37,bottom:46,gaps:[[-77,-35],[41,72]]},
  {top:81,bottom:89,gaps:[[-46,-13],[61,88]]}
];
function readLog(p){
  if(!p||!('finds' in p||'records' in p))return;
  if(!Number.isInteger(p.finds)||p.finds<0||p.finds>7)p.finds=0;
  if((p.finds&3)!==3)p.finds&=3;
  p.records=diveSites.map((_,i)=>{
    const value=p.records?.[i];
    return (p.finds&(1<<i))&&Number.isFinite(value)&&value>0?value:null;
  });
}
function canDive(p,i){
  return !!p?.city?.linked&&Number.isInteger(i)&&!!diveSites[i]&&(i!==2||(p.finds&3)===3);
}
function launchDive(p,i){
  if(!canDive(p,i))return null;
  return {...diveDock,i,vx:0,vz:0,heading:i===1?1:-1,time:0,battery:diveSites[i].seconds,
    hold:0,sample:false,status:'out',bump:0};
}
function diveTarget(d){
  if(d.sample)return diveDock;
  const s=diveSites[d.i];
  return d.i===2?{x:17*Math.sin(d.time*.48),z:s.z+3*Math.cos(d.time)}:s;
}
function flow(d){
  if(d.z<50)return 0;
  return (d.z>90?5:2)*Math.sin(.64*d.time+d.z*.045);
}
function inRock(x,z){
  return shelves.some(b=>z>b.top-3&&z<b.bottom+3&&!b.gaps.some(([l,r])=>x>=l+4&&x<=r-4));
}
function nearTarget(d){
  const goal=diveTarget(d);
  return Math.hypot(goal.x-d.x,goal.z-d.z)<=10;
}
function diveStep(d,input,dt){
  if(d.status!=='out')return;
  const dx=Number(!!input.KeyD)-Number(!!input.KeyA);
  const dz=Number(!!input.KeyS)-Number(!!input.KeyW);
  const len=Math.max(1,Math.hypot(dx,dz));
  d.time+=dt;
  d.battery=Math.max(0,d.battery-dt*(dx||dz?1:.55));
  if(!d.battery){d.status='tow';return}
  if(dx)d.heading=dx;
  d.vx+=(dx*30/len+flow(d)-d.vx)*dt*4;
  d.vz+=(dz*26/len-d.vz)*dt*4;
  const x=Math.max(-95,Math.min(95,d.x+d.vx*dt));
  const z=Math.max(5,Math.min(119,d.z+d.vz*dt));
  if(inRock(x,d.z)){d.vx=0;d.bump=d.time+.45}else d.x=x;
  if(inRock(d.x,z)){d.vz=0;d.bump=d.time+.45}else d.z=z;
  if(nearTarget(d)&&Math.hypot(d.vx,d.vz)<12){
    d.hold+=dt;
    if(d.hold>=.55){
      d.hold=0;
      if(d.sample)d.status='docked';
      else d.sample=true;
    }
  }else d.hold=0;
}
function landDive(p,d){
  if(!canDive(p,d.i)||d.status!=='docked'||!d.sample)return false;
  d.status='recovered';
  p.finds=(p.finds||0)|(1<<d.i);
  p.records??=[null,null,null];
  p.records[d.i]=Math.min(p.records[d.i]??Infinity,Math.round(d.time*100)/100);
  return true;
}
if(typeof module!=='undefined')module.exports={readLog,diveSites,diveDock,shelves,launchDive,diveStep,diveTarget,nearTarget,flow,inRock,landDive,canDive};
