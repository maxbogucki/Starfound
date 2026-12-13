'use strict';
// Independent orbital clock. The old star chart and both surface economies
// remain authoritative for eligibility and payment.
const moons=[
  {name:'Solenne',sky:'Amber dunes',light:[6,6,4,4],yield:2,offset:78,rate:21},
  {name:'Vey',sky:'Glacial ocean',light:[4,3,1,0],yield:4,offset:-92,rate:16}
];
const charters={
  lumen:{name:'Lumen',source:'Pelagos',unit:'stock',label:'parts',price:2,kits:4,wait:3},
  swift:{name:'Swift',source:'Aurelia',unit:'food',label:'food',price:4,kits:2,wait:1}
};
function rillLine(game){
  const p=game.pelagos;
  return game.gate&&game.contact&&p?.city?.linked&&p.finds===7&&p.fixes===7&&
    Object.hasOwn(charters,p.pact)?charters[p.pact]:null;
}
function rillQuote(game,i){
  const line=rillLine(game),h=game.rill;
  if(!line||!Number.isInteger(i)||!moons[i]||(h&&h.site!==i))return {block:'No berth'};
  const store=line.unit==='food'?game.colonies[0]:game.pelagos.city;
  const stock=store?.[line.unit],wait=h?Math.max(0,h.ready-h.orbit):0;
  const block=wait?'Courier returns in '+wait+' orbit'+(wait===1?'':'s'):
    !Number.isFinite(stock)||stock<line.price?'Need '+line.price+' '+line.label+' at '+line.source:'';
  return {line,store,stock,block};
}
function launchFerry(game,i,manual=false){
  const q=rillQuote(game,i);
  if(q.block)return null;
  return {owner:game,i,manual:manual===true,pact:game.pelagos.pact,sequence:game.rill?.runs||0,
    radius:68,velocity:0,gap:moons[i].offset,time:0,status:'flying',notice:0};
}
function dockable(f){
  return f.status==='flying'&&Math.abs(f.gap)<=13&&Math.abs(f.radius-68)<=5&&Math.abs(f.velocity)<=9;
}
function cleanLatch(f){
  return f.manual&&Math.abs(f.gap)<=5&&Math.abs(f.radius-68)<=2.5&&Math.abs(f.velocity)<=5;
}
function goldReady(f){
  return dockable(f)&&f.manual&&(cleanLatch(f)||f.time<=f.goldUntil);
}
function ferryStep(f,input,dt){
  if(f.status!=='flying')return;
  f.time+=dt;
  // Inner lanes gain phase, outer lanes lose it. There is no passive
  // recentering, so matching the port takes a deliberate second burn.
  const helm=Number(!!input.KeyW)-Number(!!input.KeyS);
  f.velocity+=(helm*23-f.velocity)*Math.min(1,dt*5);
  f.radius+=f.velocity*dt;
  f.gap=((f.gap+1.08*(f.radius-68)*dt+540)%360)-180;
  // Allow a short reaction after the gold flash, never outside normal capture.
  if(cleanLatch(f))f.goldUntil=f.time+.18;
  if(f.radius<38||f.radius>98)f.status='outside';
  else if(f.time>=26)f.status='late';
  else if(input.KeyD){
    if(dockable(f)){f.bonus=Number(goldReady(f));f.status='docked'}
    else f.notice=f.time+.5;
  }
}
function berthFerry(game,f){
  if(f.owner!==game||f.status!=='docked'||f.pact!==game.pelagos?.pact||f.sequence!==(game.rill?.runs||0))return false;
  const q=rillQuote(game,f.i);
  if(q.block)return false;
  const h=game.rill??={site:f.i,orbit:0,pop:4,charge:8,food:10,kits:4,modules:[null,null,null,null],runs:0,streak:0};
  q.store[q.line.unit]-=q.line.price;
  h.kits+=q.line.kits+f.bonus;h.ready=h.orbit+q.line.wait;h.runs++;
  f.status='paid';return true;
}
const units=['Array','Garden','Quarters','Bioloop'];
function kitCost(h,j,m){
  return (h.modules[j]===null?2:1)+Number(m===3);
}
function refitRing(h,j,m){
  if(!Number.isInteger(j)||j<0||j>=4||!Number.isInteger(m)||!units[m])return false;
  const old=h.modules[j],cost=kitCost(h,j,m);
  if(old===m||h.kits<cost||(old===2&&h.pop>4)||(m>=2&&h.modules.includes(m)))return false;
  h.modules[j]=m;h.kits-=cost;h.streak=0;
  return true;
}
function ringBudget(h){
  const moon=moons[h.site],count=m=>h.modules.filter(x=>x===m).length;
  const loop=count(3),arrays=count(0),gardens=count(1),beds=count(2)?16:4;
  const draw=1+gardens+count(2),power=moon.light[h.orbit%4]*arrays+loop-draw;
  const dark=h.charge+power<0;
  const output=moon.yield*gardens+2*loop;
  const food=(dark?0:output)-Math.ceil(h.pop/4);
  return {beds,power,food,dark,hungry:h.food+food<0,cycle:arrays*moon.light.reduce((a,b)=>a+b)-4*(draw-loop),
    margin:output-4};
}
function ringTurn(h){
  const b=ringBudget(h);
  h.charge=Math.max(0,Math.min(8,h.charge+b.power));
  h.food=Math.max(0,Math.min(16,h.food+b.food));
  h.pop=b.dark||b.hungry?Math.max(2,h.pop-2):Math.min(b.beds,h.pop+4);
  h.orbit++;
  h.streak=h.pop===16&&!b.dark&&!b.hungry&&b.cycle>=0&&b.margin>=0?Math.min(4,h.streak+1):0;
  if(h.streak===4)h.founded??=h.orbit;
  return b;
}
function ringPlan(h){
  const copy=structuredClone(h);
  return Array.from({length:4},()=>{
    const b=ringTurn(copy);
    return {orbit:copy.orbit,pop:copy.pop,food:copy.food,charge:copy.charge,risk:b.dark?'Dark':b.hungry?'Hunger':''};
  });
}
if(typeof module!=='undefined')module.exports={moons,rillLine,rillQuote,launchFerry,dockable,cleanLatch,ferryStep,berthFerry,refitRing,ringBudget,ringTurn,ringPlan};
