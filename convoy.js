'use strict';
// One gate terminal per Kepler colony. The two directions use the same
// exchange ratios so a round trip can never manufacture supplies.
const freight=[
  {name:'Fabricators',from:'alloy',take:6,to:'stock',give:3},
  {name:'Rations',from:'food',take:8,to:'food',give:8},
  {name:'Spare parts',from:'stock',take:3,to:'alloy',give:6,back:true},
  {name:'Sea harvest',from:'food',take:8,to:'food',give:8,back:true}
];
const corridors=[
  {name:'Lantern Arc',width:54,interval:2.4,need:5,angles:[-44,32,102,26,-62,-144,-68]},
  {name:'Rift Cut',width:34,interval:1.8,need:6,angles:[66,-32,-154,110,8,132,-112]}
];
function quoteConvoy(game,world,kind,route){
  const city=game.pelagos?.city,partner=game.colonies[world],load=freight[kind];
  if(!game.contact||!game.gate||!city||!partner||!load||!corridors[route]||
    ![world,kind,route].every(Number.isInteger))return {block:'No gate terminal'};
  const from=load.back?city:partner,to=load.back?partner:city;
  const pact=game.pelagos.pact,turns=pact==='swift'?1:2;
  const fee=load.back?'stock':'alloy',cost=route===0&&pact!=='lumen'?(load.back?1:2):0;
  const pay={[load.from]:load.take};
  if(cost)pay[fee]=(pay[fee]||0)+cost;
  const delay=Math.max(0,(partner.gateReady||0)-game.sol);
  if(!Number.isFinite(to[load.to])||Object.keys(pay).some(k=>!Number.isFinite(from[k])))
    return {pay,cost,fee,turns,block:'Check terminal stores'};
  const missing=Object.keys(pay).find(k=>from[k]<pay[k]);
  const block=delay?'Gate ready in '+delay+' Kepler sol'+(delay===1?'':'s'):
    missing?'Need '+pay[missing]+' '+(missing==='stock'?'parts':missing)+' at origin':
    to===city&&load.to==='food'&&city.food+load.give>18?'Pelagos needs 8 free food spaces':'';
  return {pay,cost,fee,turns,block};
}
function transferCargo(game,world,kind,route){
  const q=quoteConvoy(game,world,kind,route);
  if(q.block)return false;
  const city=game.pelagos.city,partner=game.colonies[world],load=freight[kind];
  const from=load.back?city:partner,to=load.back?partner:city;
  for(const k of Object.keys(q.pay))from[k]-=q.pay[k];
  to[load.to]+=load.give;
  partner.gateReady=game.sol+q.turns;
  return true;
}
function convoyPreview(game,world,kind,route){
  const copy=structuredClone(game);
  return transferCargo(copy,world,kind,route)?copy:null;
}
function startTransit(game,world,kind,route){
  if(quoteConvoy(game,world,kind,route).block)return null;
  return {owner:game,world,kind,route,time:0,angle:0,spin:0,checks:[],state:'flying'};
}
const wrapDegrees=a=>((a%360+540)%360)-180;
function ringAngle(ship,j){
  const path=corridors[ship.route];
  const drift=ship.route?15*Math.sin(ship.time*1.8+j):0;
  return wrapDegrees(path.angles[j]+drift);
}
function transitStep(ship,keys,dt){
  if(ship.state!=='flying')return;
  const path=corridors[ship.route],j=ship.checks.length;
  ship.time+=dt;
  const helm=Number(!!keys.KeyD)-Number(!!keys.KeyA);
  ship.spin+=(helm*132-ship.spin)*Math.min(1,dt*6);
  ship.angle=wrapDegrees(ship.angle+ship.spin*dt);
  if(ship.time+1e-8<(j+1)*path.interval)return;
  const error=wrapDegrees(ship.angle-ringAngle(ship,j));
  ship.checks.push({error,hit:Math.abs(error)<=path.width});
  const hits=ship.checks.filter(c=>c.hit).length;
  if(hits+path.angles.length-ship.checks.length<path.need)ship.state='missed';
  else if(ship.checks.length===path.angles.length)ship.state='arrived';
}
function settleTransit(game,ship){
  if(ship.owner!==game||ship.state!=='arrived'||!transferCargo(game,ship.world,ship.kind,ship.route))return false;
  ship.state='paid';
  const p=game.pelagos;
  p.trips=(p.trips||0)+1;
  const hits=ship.checks.filter(c=>c.hit).length;
  p.rings??=[0,0];
  p.rings[ship.route]=Math.max(hits,p.rings[ship.route]);
  return true;
}
// Values are offsets into the four-tide forecast, not absolute Kepler sols.
function gateImpact(before,after){
  const first=plan=>{
    const i=plan.findIndex(t=>t.risk);
    return i<0?null:{turn:i+1,reason:plan[i].risk};
  };
  return {before:first(before),after:first(after)};
}
if(typeof module!=='undefined')module.exports={gateImpact,freight,corridors,quoteConvoy,convoyPreview,startTransit,ringAngle,transitStep,settleTransit,wrapDegrees};
