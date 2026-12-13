'use strict';
const rescueKey='starfound-twin-suns-v1';
let attempts=[],best=0,run=twinStart(),temporary=false,returnWorld=0,returnPage='home';
try{
  const record=JSON.parse(localStorage.getItem(rescueKey));
  if(record){
    const restored=twinReplay(record.attempts);
    if(restored){run=restored;attempts=record.attempts}
    if(Number.isInteger(record.best)&&record.best>=0&&record.best<=576)best=record.best;
  }
}catch{temporary=true}
function checkpoint(){
  if(run.days.length===shiftLength)best=Math.max(best,twinScore(run).reduce((a,b)=>a+b));
  try{localStorage.setItem(rescueKey,JSON.stringify({attempts,best}))}
  catch{temporary=true}
}
function mapWarning(i,report,budget){
  if(!budget)return '';
  const date=report.shortage[i];
  if(date)return 'SOS · '+(date===g.sol+1?'next sol':'sol '+date);
  if(report.pause[i])return 'Trade · '+report.pause[i];
  return [budget.food,budget.power,budget.alloy].some(n=>n<0)?'At risk':'';
}
function twinBoard(){
  if(mode!=='flight'){
    returnWorld=id;returnPage=mode;
  }
  running=false;
  id=returnWorld;
  if(returnPage==='home')home();else map();
  const complete=run.days.length===shiftLength;
  const totals=twinScore(run),score=totals[0]+totals[1];
  const call=i=>{
    const west=i===1;
    const name=worlds[i].name;
    const leg=run.legs.find(l=>l.i===i);
    const c=run.state.colonies[i];
    return `<section class="call ${west?'ember':'ice'}">
      <div class="bar"><strong>${name}</strong><small>${leg?'Leg '+(run.legs.indexOf(leg)+1)+' · Sol '+(leg.day+1):complete?'Unreached':'SOS · '+c.pop+' people'}</small></div>
      ${leg?`<p>${leg.time.toFixed(1)}s · ${leg.precision?'Precision':leg.assisted?'Guided':'Manual'} · ${reliefLoads[i-1].food+leg.food} food${west?'':' · Power restored'}</p>`:
      `<p>${west?'Empty stores · guided cargo lasts four sols.':'Blackout · power and food last from landing onward.'}</p>`}
      ${!complete&&!leg?`<div class="row">${btn((west?'Ration dash · 14s':'Repair convoy · 12s'),'sortie:'+i,'primary')}${btn('Practice','drill:'+i)}</div>`:''}
    </section>`;
  };
  const row=(n,label)=>`<div class="timeline"><span>${label}</span>${Array.from({length:6},(_,j)=>{
    const people=run.days[j]?.[n];
    return '<b class="'+(people===undefined?'pending':people?'safe':'short')+'">'+(people??'·')+'</b>';
  }).join('')}</div>`;
  const last=run.legs.at(-1);
  const advice=run.misses?'Missed approaches cost '+run.misses+' sol'+(run.misses===1?'':'s')+'.':
    run.legs[0]?.precision?'Beat the clock manually on Vesper to stretch its rations.':
    'Hit the gate manually on time on the first leg to skip the wait.';
  popup(complete?'Impact report':'Twin Suns',`<div class="twins">
    <div class="bar"><small>Rescue campaign · ${run.days.length}/6 sols</small><small>${temporary?'Session only':'Best '+best+'/576'}</small></div>
    ${complete?`<h3>${score===576?'Perfect rescue':score+' / 576 resident-sols'}</h3>
      <p>${score===576?'All 96 people had food and power for six sols.':(576-score)+' resident-sols missed. '+advice}</p>`:
      last?`<p>${worlds[last.i].name} received the first shipment. ${last.precision?'Precision saved two sols. Launch again immediately.':(last.time<=reliefLoads[last.i-1].limit+1e-8?2:3)+' sols passed before the next launch.'}</p>`:
      '<p>One ship. Six sols. A colony scores zero while hungry or dark. Choose who waits. Separate save.</p>'}
    ${!complete&&!last?'<p>First landing to next launch · <b>0 sols for precision</b>, 2 on time, 3 late. A miss costs a sol.</p>':''}
    ${run.days.length||last?`<div class="coverage"><small>People fed and powered each sol</small>${row(0,'Vesper')}${row(1,'Nivalis')}<p>${score} resident-sols covered · 1 point per person per sol</p></div>`:''}
    ${call(1)}${call(2)}
    ${complete?btn('Fly again','restartTwins','primary'):attempts.length?btn('Restart campaign','confirmTwins'):''}
    ${btn(returnPage==='home'?'Title screen':'Return to map','close')}
  </div>`);
  modal.scrollTop=0;
}
function twinFly(i,practice){
  const craft=twinLaunch(run,i,practice);
  if(!craft){twinBoard();return}
  if(practice)craft.trace=[{x:craft.x,h:craft.h,time:0}];
  id=i;flight(craft);
}
function twinBrief(){
  const practice=f.twin.practice,load=reliefLoads[id-1];
  popup(practice?'Pilot practice':load.name,`
    <small>Twin Suns · ${worlds[id].name} · ${load.limit}s</small>
    <p>Hold thrust (W) while steering (A/D). Cross the amber gate at altitude 48, then land level on the pad at ↓ 8 or less and drift ≤ 6.</p>
    <p>Beat the clock without Auto or Assist for 6 food. Hit the gate too for 12 more${!run.legs.length?' and an immediate second launch':''}.</p>
    <p>${practice?'Practice is free. Retry without changing either save.':'A miss or abort costs one sol. '+(run.legs.length?'Landing ends the run and simulates the remaining sols.':'A guided landing takes two sols to turn around.')}</p>
    ${btn('Take control','pilot','primary')}${btn('Auto land','auto')}${btn('Back to calls','twinBoard')}`,false);
}
function twinFinish(result){
  running=false;clearControls();
  const ok=result==='Docked',practice=f.twin.practice,reward=reliefReward(f);
  if(!practice){
    const a={i:f.i,ok,time:f.time,assisted:f.assisted,gate:f.mission.gate===true};
    if(!twinResolve(run,f,ok)){twinBoard();return}
    attempts.push(a);checkpoint();
  }
  const tip=result==='Aborted'?'Returned to orbit.':!ok?result==='Lost contact'?'Stay within the flight zone.':Math.abs(f.x)>15?'Thrust '+(f.x<0?'right':'left')+' earlier to reach the pad.':f.v>8?'Brake earlier. Pulse thrust to stay under 8.':'Counter drift and level out before landing.':
    f.assisted?'Try without guidance for the cache.':!reward.timely?'Start braking later to beat the clock.':!reward.precision?'Aim between the amber posts on the first pass.':'Gate and clock cleared.';
  tone(ok?880:110,.45);
  popup(practice?'Practice · '+result:ok?'Shipment landed':result,`
    <small>${worlds[f.i].name} · ${f.time.toFixed(1)}s · ${f.mission.gate?'Gate hit':'Gate not hit'}</small>
    ${practice?practicePath(f):''}
    <p>↓ ${f.v.toFixed(1)} · drift ${Math.abs(f.vx).toFixed(1)} · ${Math.round(Math.abs(f.x))} from center</p>
    <p>${tip}</p>
    <b>${practice?'Practice only · no time spent':ok?'Delivered '+(reliefLoads[f.i-1].food+reward.food)+' food'+(f.i===2?' · Grid restored':''):'One sol passed · cargo retained'}</b>
    ${practice?btn('Practice again','drill:'+f.i)+btn('Start live leg','sortie:'+f.i,'primary'):''}
    ${btn(run.days.length===shiftLength?'Impact report':'Return to calls','twinBoard',practice?'':'primary')}`,false);
}

// Sample the actual practice path, including pauses between burns. The
// flight recorder is per-attempt and never enters either save.
function recordPractice(craft,finished){
  if(!craft.twin?.practice)return;
  const points=craft.trace;
  if(finished||craft.time-points.at(-1).time>=.08){
    points.push({x:craft.x,h:craft.h,time:craft.time,burn:craft.burn});
  }
}
function practicePath(craft){
  const point=p=>(150+p.x*1.5).toFixed(1)+','+(121-p.h).toFixed(1);
  const segments=craft.trace.slice(1).map((p,j)=>
    '<path d="M'+point(craft.trace[j])+' L'+point(p)+'" stroke="'+(p.burn?'#ffad60':'#85f6dd')+'"/>').join('');
  const gate=150+craft.mission.center*1.5;
  return `<div class="trace"><div class="bar"><small>Flight path</small><span><b>Coast</b> · <small>Thrust</small></span></div>
    <svg viewBox="0 0 300 130" role="img" aria-label="Your descent relative to the gate and landing pad">
      <path d="M0 73H300 M150 0V121 M0 121H300" stroke="#525476" stroke-dasharray="3 4"/>
      <path d="M${gate-18} 66v14 M${gate+18} 66v14" stroke="#ffad60" stroke-width="3"/>
      <path d="M127.5 121h45" stroke="#85f6dd" stroke-width="4"/>
      <g stroke-width="2.2" stroke-linecap="round">${segments}</g>
      <circle cx="${150+craft.x*1.5}" cy="${121-craft.h}" r="3.5" fill="#fff"/>
    </svg></div>`;
}
