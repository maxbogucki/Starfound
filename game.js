"use strict";
const $=s=>document.querySelector(s);
const ui=$('#ui'), modal=$('#modal'), sound=$('#sound'), saveSlot='starfound-v1';
let g=fresh(),id=0,mode='home',cargo=[],f,keys={},running=false,muted=true,audio,timer,still=false;
let saved=false, memory=false;
try{
  const data=JSON.parse(localStorage.getItem(saveSlot));
  if(data&&Array.isArray(data.colonies)&&data.colonies.length===3&&data.routes){
    readLog(data.pelagos);
    g=data;saved=true;
  }
}catch{memory=true}
function save(){
  if(expedition)return;
  g.vesper ||= population(g)>=18;
  g.nivalis ||= !!g.routes.length&&population(g)>=50;
  saved=true;
  try{localStorage.setItem(saveSlot,JSON.stringify(g))}
  catch{memory=true;notify('Storage unavailable · session only')}
}
const icons={
  play:'M5 3h3v2h3v2h3v2h3v2h3v2h-3v2h-3v2h-3v2H8v2H5z',
  book:'M1 4h9v1h4V4h9v16h-9v1h-4v-1H1zm2 2v12h7V7H8V6zm18 0h-5v1h-2v11h7z',
  sound:'M1 9h5V7h3V5h3V3h2v18h-2v-2H9v-2H6v-2H1zm15-1h2v2h2v4h-2v2h-2zm3-5h2v2h2v14h-2v2h-2v-3h2V6h-2z',
  mute:'M1 9h5V7h3V5h3V3h2v18h-2v-2H9v-2H6v-2H1zm15 0h2v2h2V9h2v2h-2v2h2v2h-2v-2h-2v2h-2v-2h2v-2h-2z',
  gear:'M9 1h6v3l2 1 2-2 3 4-2 2 1 1h2v5h-3l-1 2 2 2-4 3-2-2-1 1v2H9v-3l-2-1-2 2-3-4 2-2-1-1H1V9h3l1-2-2-2 4-3 2 2zm0 8v6h6V9z',
  arrow:'M7 4h3v3h3v3h3v4h-3v3h-3v3H7v-4h3v-3h3v-2h-3V8H7z',
  plus:'M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z'
};
const icon=n=>`<svg aria-hidden="true" class="${n}" viewBox="0 0 24 24"><path fill-rule="evenodd" d="${icons[n]}"/></svg>`;
function tone(freq=440,duration=.12){
  if(muted||!audio)return;
  const o=audio.createOscillator(),v=audio.createGain();
  o.type='triangle';o.frequency.value=freq;o.connect(v);v.connect(audio.destination);
  v.gain.value=.09;v.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+duration);
  o.start();o.stop(audio.currentTime+duration);
}
function soundIcon(){
  sound.innerHTML=icon(muted?'mute':'sound');
  sound.setAttribute('aria-label',muted?'Enable sound':'Mute sound');
}
soundIcon();$('#settings').innerHTML=icon('gear');
sound.onclick=()=>{
  audio??=new AudioContext();audio.resume();muted=!muted;soundIcon();tone(660);
};
$('#settings').onclick=settings;
function notify(s){
  const e=$('#toast');e.innerText=s;e.style.display='block';
  clearTimeout(timer);timer=setTimeout(()=>e.style.display='none',3300);
}
const btn=(name,action,style='',disabled=false)=>`<button data-act="${action}" class="${style}" ${disabled?'disabled':''}>${name}</button>`;
const stat=(name,val)=>`<span><small>${name}</small><span>${val}</span></span>`;
const signed=n=>`<b class="${n<0?'bad':''}">${n>=0?'+':''}${n}</b>`;
function page(name,html){
  mode=name;document.body.className=name;
  $('#sky').style.backgroundImage=['flight','colony'].includes(name)?'url('+worlds[id].art+'.png)':'';
  ui.innerHTML=html;ui.scrollTop=0;$('#toast').style.display='none';
}
function popup(title,html,close=true){
  clearControls();
  modal.innerHTML=`<div class="stack"><div class="bar"><h2>${title}</h2>${close?btn('×','close'):''}</div>${html}</div>`;
  if(!modal.open)modal.showModal();
}
function settings(){
  if(mode==='ferry'){
    popup('Approach paused','<p>The port is holding position. Press again to steer. Recall returns the cargo.</p>'+btn('Resume','close','primary')+btn('Recall ferry','destination'),false);
    return;
  }
  if(mode==='scout'){
    popup('Scout paused','<p>Clock frozen. Press again to fly. Recall keeps all completed bearings.</p>'+btn('Resume','close','primary')+btn('Recall scout','chart'),false);
    return;
  }
  if(mode==='transit'){
    popup('Gate paused','<p>Clock frozen. Press again to steer. Recall returns all cargo.</p>'+btn('Resume','close','primary')+btn('Recall convoy','rebook'),false);
    return;
  }
  if(mode==='dive'){
    popup('Dive paused','<p>Battery and currents are frozen. Towing Petrel leaves any sample behind.</p>'+btn('Resume','close','primary')+btn('Tow to port','tow'),false);
    return;
  }
  if(mode==='survey'){
    popup('Survey paused','<p>Controls released. Completed surveys are safe. Leaving now discards this pass.</p>'+btn('Resume','close','primary')+btn('Return to Pelagos','crossing'));
    return;
  }
  const airborne=mode==='flight'&&f.mission&&running;
  popup(mode==='flight'?'Paused':'Settings',`
    ${mode==='flight'?'<p>Controls released. Press again after resuming.</p>':''}
    ${btn('Ambient motion · '+(still?'Off':'On'),'motion')}
    ${btn('Flight manual','manual')}
    ${airborne&&f.twin?btn(f.twin.practice?'End practice':'Abort · costs 1 sol',f.twin.practice?'twinBoard':'abortTwin'):mode==='flight'?(airborne?btn('Abort to map · costs 1 sol','abortRelief'):btn('Abort to map','map')):''}
    ${mode!=='home'&&!airborne?btn('Title screen','home'):''}
    ${btn(mode==='flight'?'Resume':'Done','close','primary')}`);
}
function manual(){
  popup('Flight manual',`
    <p><b>01 / Set a course</b><br>Start on Aurelia. Industry produces supplies but needs a habitat. Migration uses a spare bay for four settlers and lifts faster. Build a farm with your starting alloy.</p>
    <p><b>02 / Land on the beacon</b><br>Hold W or ↑ for thrust. A and D tilt while thrusting. Space guides you toward the pad. Auto flies the approach. Land upright at 8 or less downward speed and at most 6 sideways. Flying solo earns 3 extra alloy.</p>
    <p><b>03 / Settle</b><br>Select a plot to build or recycle. Each sol adds 4 people up to your bed limit. Every 10 people need 1 food. Blackouts halt production. Starvation or a blackout costs 2 people per sol.</p>
    <p><b>04 / Connect</b><br>At 18 residents, fly to Vesper. Trade 3 Aurelia food for 1 alloy each sol. Reach 100 people with active trade and positive power and food flow everywhere to win.</p>
    <p><b>05 / Look ahead</b><br>Outlook tests your supply plan for 64 sols. Test a build before spending. Select a building to preview a refit. After federation, choose a date to wait in orbit. After the star gate, fill at least 180 beds across three self-sufficient colonies to make first contact.</p>
    <p><b>06 / Fly relief</b><br>Find a threatened settlement in Outlook. Move food or repair alloy from a neighbor. Your pad shares a three-sol cooldown with regular resupply. Bonuses come from orbital caches. A miss costs one sol and returns all cargo.</p>
    <p><b>07 / Cross the gate</b><br>After settling Pelagos, fly supplies between shores. Each terminal recharges in two Kepler sols. Practice convoys, surveys and dives in Flight Deck from the title screen.</p>
    ${btn('Got it','close','primary')}`);
}
function home(){
  transit=null;scout=null;ferry=null;
  if(expedition){g=expedition.game;id=expedition.id;expedition=null}
  running=false;
  page('home',`<div class="title"><canvas id="logo" role="img" aria-label="Starfound"></canvas>
    <div class="menu">${btn(icon('play')+(saved?'Continue':'New Game')+icon('arrow'),saved?'map':'new','primary')}
    ${btn(icon('arrow')+'Twin Suns · Rescue','twinBoard')}
    ${saved?btn(icon('plus')+'New Game','reset'):''}
    ${btn(icon('book')+'Flight Manual','manual')}
    ${btn(icon('play')+'Flight Deck','deck')}</div></div>
    <footer><span>STARFOUND &nbsp; / &nbsp; V.1.0</span><span>${memory?'SESSION ONLY':saved?'SOL '+g.sol+' · '+population(g)+' RESIDENTS':'✦ &nbsp; KEPLER SECTOR'}</span></footer>`);
  logo();
}
const header=html=>`<header><div class="row">${html}</div><span class="label">SOL ${g.sol} · ${population(g)}${g.won?' people':' / 100'}</span></header>`;
const unlocked=i=>i===0||!!g.colonies[i]||(i===1?g.vesper:g.nivalis);
function supplyButton(){
  const n=cooldown(g,id);
  return btn(n?'Resupply in '+n+' sol'+(n===1?'':'s'):'Resupply','cargo','',n>0);
}
function map(){
  if(expedition){deck();return}
  running=false;
  const w=worlds[id],c=g.colonies[id];
  const report=outlook(g),budgets=capacity(g);
  const warnings=worlds.map((_,i)=>mapWarning(i,report,budgets[i]));
  page('map',header(btn('← Menu','home')+btn('Trade routes','routes'))+
    worlds.map((p,i)=>{
      const [x,y]=coords(i);
      return `<button class="planet ${warnings[i]?'danger':''} ${id===i?'on':''}" data-act="world:${i}" style="left:${100*x}%;top:${100*y}%"><canvas></canvas><span>${p.name}${unlocked(i)?'':' ◇'}</span>${warnings[i]?'<strong>'+warnings[i]+'</strong>':''}</button>`;
    }).join('')+`
    <section class="mapInfo panel stack">
      <small>Kepler sector &nbsp; / &nbsp; 0${id+1}</small><h1>${w.name}</h1>
      ${g.contact?btn('Through the gate · Pelagos →','crossing','gateLink'):''}
      ${g.pelagos?.city?btn('Gate convoy','book'):''}
      ${scoutMask(g)?btn(chartTitle(),'chart','gateLink'):''}
      ${warnings[id]?btn(warnings[id]+' · Open outlook','supply:'+id,'attention'):''}
      ${c?reliefButton(id,report):''}
      <p>${w.biome} · ${['High','Medium','Low'][id]} gravity</p>
      <div class="bar">${stat('Farm','+'+w.farm)}${stat('Mine','+'+w.mine)}${stat('Solar','+'+w.solar)}</div>
      <hr>
      ${c?btn('Visit colony · '+c.pop+' residents','visit','primary'):''}
      ${unlocked(id)?(c?supplyButton():btn('Plan descent →','cargo','primary')):`<p>Requires ${id===1?'18 residents':'50 residents and a trade route'}.</p>`}
      <small>${g.won?'Federation established':'Expedition goal · '+population(g)+'/100'}</small>
      <p>${g.won?(g.gate?(g.contact?'The signal has been answered.':'The gate is online. Build a self-sufficient federation to reply.'):'Settle Nivalis and link all three worlds to assemble the star gate.'):!g.colonies[0]?'Land on Aurelia to establish your first colony.':!g.colonies[1]?'Grow to 18 residents and settle Vesper.':!g.routes.length?'Open a trade route with Aurelia.':'At 100 residents, end a sol with trade active now and forecast to continue. Keep food flow and power positive everywhere.'}</p>
      ${c&&!warnings[id]?btn('Supply outlook','supply'):''}
      ${g.won?btn(g.gate?(g.contact?'View transmission':'First contact'):'Star gate project',g.gate?'signal':'gate'):''}
      ${btn('Twin Suns · Rescue campaign','twinBoard')}
    </section>`);
  document.querySelectorAll('.planet canvas').forEach(planet);
}
function manifest(){
  if(mode==='flight')map();
  const relief=!!g.colonies[id],first=!relief&&id===0;
  const max=relief?Number(g.colonies[id].plots.includes(null)):3+Number(g.upgrades>0);
  const {start,rate,after,brake}=preview(g,id,cargo);
  const preset=first?openings.findIndex(load=>load.length===cargo.length&&load.every(m=>cargo.includes(m))):-1;
  const warning=rate.power<0?'Blackout on arrival. Add solar or remove a consumer.':
    rate.food<0?'Rations are shrinking. Build a farm before stores run out.':
    after.pop===rate.beds?'Growth stops at '+rate.beds+'. Build a habitat for 3 alloy.':
    !rate.alloy?'Add a mine for local construction.':'Food and construction supplies are flowing.';
  const previous=modal.scrollTop;
  popup('Cargo bay',`<div class="bar"><small>${worlds[id].name} · ${cargo.length}/${max} modules</small><small>${cargo.length<3?'Light':'Heavy'} load</small></div>
    ${first?`<div class="presets">${['Industry','Migration'].map((name,i)=>btn(name+'<small>'+['Food + alloy','4 extra settlers'][i]+'</small>','preset:'+i,preset===i?'on':'')).join('')}</div>`:''}
    <div class="modules">${modules.map((m,j)=>`<div class="bar cargo"><div>${m}<small>${effects(id)[j]}</small></div><div class="row">
    ${btn('−','minus:'+j,'',!cargo.includes(j))}${cargo.filter(n=>n===j).length}${btn('+','plus:'+j,'',cargo.length>=max)}</div></div>`).join('')}</div>
    <div class="outlook" aria-live="polite">
      <div class="bar"><small>Braking distance</small><strong>${brake} units</strong></div>
      <p>To slow from ↓20 to ↓8 upright. ${cargo.length<3?'Extra lift available.':'Drop to 2 modules for more lift.'}</p>
      <hr>
      <div class="bar"><small>Arrival → 3 sols · no builds</small><span>${signed(rate.power)} power</span></div>
      <div class="stats">${stat('People',start.pop+' → '+after.pop)}${stat('Food',start.food+' → '+after.food)}${stat('Alloy',start.alloy+' → '+after.alloy)}</div>
      <p class="${rate.power<0||rate.food<0?'bad':''}">${warning}</p>
    </div>
    ${relief?'<p>10 food and 3 alloy included. Deliveries every three sols.</p>':first?'<p class="manifestNote">A habitat with a free bay brings 4 extra settlers.</p>':''}
    ${btn('Begin approach →','launch','primary')}`);
  modal.scrollTop=previous;
  modal.querySelectorAll('.cargo button').forEach(b=>{
    const [op,m]=b.dataset.act.split(':');
    b.setAttribute('aria-label',(op==='minus'?'Remove ':'Add ')+modules[m]);
  });
}
function startRelief(i,from,kind){
  const craft=dispatch(g,i,from,kind);
  if(!craft){relief(i,from,kind);return}
  id=i;flight(craft);
}
function flight(craft){
  f=craft??launch(id,cargo,g.upgrades);running=false;acc=0;clearControls();
  const pause=btn('Ⅱ Pause','settings')+worlds[id].name;
  page('flight',(f.twin?'<header><div class="row">'+pause+'</div><span class="label">'+(f.twin.practice?'Practice':'Twin Suns · Sol '+run.state.sol)+'</span></header>':header(pause))+
    '<div class="stats" id="hud"></div><div class="hint" id="cue"></div>'+
    (f.mission?'<div class="relay"></div>':'')+
    `<div class="controls row">
      <button data-key="KeyA" aria-label="Tilt left">◀</button><button data-key="KeyD" aria-label="Tilt right">▶</button>
      <button data-key="Space">Assist</button>${btn('Auto','auto')}<button data-key="KeyW" class="primary">↑ Thrust</button></div>`);
  hud();
  if(f.twin){twinBrief();return}
  if(f.mission){
    const load=reliefLoads[f.mission.kind];
    popup(load.name,`<small>${worlds[f.mission.from].name} → ${worlds[id].name} · ${load.limit}s</small>
      <p>Land manually on time for <b>+6 food</b>. Cross the amber gate at altitude 48 and land on time without Assist or Auto for <b>+12 more</b>.</p>
      <p>Steer while thrusting (A/D + W). Level out over the pad at ↓ 8 or less and drift ≤ 6. Manual landing earns 3 alloy.</p>
      <p>Late or guided flights deliver the base cargo. A crash or abort costs one sol. The receiving pad closes for three sols.</p>
      ${btn('Take control','pilot','primary')}${btn('Auto land','auto')}${btn('Change load','relief:'+id+':'+f.mission.from+':'+f.mission.kind)}`,false);
    return;
  }
  popup('Final approach',`<p>Hold <b>Thrust</b> (W) and steer with ◀ ▶ (A/D). Release to coast. Hold Assist (Space) for guidance or choose Auto.<br><br>Land upright on the pad at <b>↓ 8 or less</b> and drift ≤ 6.</p>
    <p>Land manually for <b>+3 alloy</b>. A missed landing delays every colony by one sol.</p>
    ${btn('Take control','pilot','primary')}${btn('Auto land','auto')}`,false);
}
function hud(){
  if(f.mission){
    const m=f.mission,left=reliefLoads[m.kind].limit-f.time;
    const gap=m.center-f.x;
    const aim=Math.abs(gap)<=12?'Aligned':gap>0?'Right →':'← Left';
    const stage=f.assisted?'Guided':m.gate===null?'Gate 48 · '+aim:m.gate?'Gate cleared':'Gate missed';
    $('.relay').innerHTML=left < -1e-8?'Late · cargo safe':
      '<span>'+Math.max(0,left).toFixed(1)+'s</span>'+stage+(f.assisted?'<b>Base load</b>':'<b>Cache +'+reliefReward(f).food+'</b>');
  }
  const margin=f.h-brakeHeight(f,f.v);
  const cue=f.fuel<=0?'Out of fuel':f.auto?'Auto · flying to pad':keys.Space?'Assist · guiding to pad':
    f.v>8&&margin<Math.max(8,f.v*.8)?'Brake now · hold thrust':
    Math.abs(f.vx)>6?'Reduce drift · thrust '+(f.vx>0?'left':'right'):
    Math.abs(f.x)>15?'Thrust '+(f.x<0?'right →':'left ←')+' toward the beacon':
    Math.abs(f.angle)>.38?'Release steering · level out':f.v>8?'Slow to ↓ 8 · pulse thrust':f.v<0?'Rising · release thrust':'Aligned · keep ↓ speed under 8';
  $('#cue').textContent=cue;
  $('#cue').classList.toggle('bad',(f.v>8&&margin<8)||f.fuel<=0);

  $('#hud').innerHTML=stat('Altitude',Math.ceil(Math.max(f.h,0)))+stat('↓ speed','<b class="'+(f.v>8?'bad':'good')+'">'+f.v.toFixed(1)+'</b>')+stat('Drift','<b class="'+(Math.abs(f.vx)>6?'bad':'good')+'">'+f.vx.toFixed(1)+'</b>')+stat('Fuel',Math.ceil(f.fuel))+stat('Pad',Math.abs(f.x)<=15?'Aligned':f.x<0?'Right →':'← Left');
}
function finish(result){
  if(f.twin){twinFinish(result);return}
  running=false;clearControls();
  if(result==='Docked'){
    if(f.mission){
      const load=reliefLoads[f.mission.kind],reward=reliefReward(f);
      const previousLoss=outlook(g).shortage[id];
      if(!deliver(g,f)){map();notify('Request changed · cargo returned');return}
      save();tone(880,.7);
      const nextLoss=outlook(g).shortage[id];
      popup(reward.precision?'Precision rescue':'Relief delivered',`
        <small>${f.time.toFixed(1)}s / ${load.limit}s · ${reward.timely?'On time':'Late'}</small>
        <p>${worlds[f.mission.from].name} sent ${load.food} food and ${load.alloy} alloy to ${worlds[id].name}.</p>
        <p>${reward.food?'Orbital cache · <b>+'+reward.food+' food</b>':reward.timely?'Base cargo delivered.':'Cache window closed.'} ${reward.alloy?'<b>Manual · +3 alloy</b>':'Guided landing.'}</p>
        ${previousLoss&&nextLoss>previousLoss?'<b>+'+(nextLoss-previousLoss)+' sols before shortage</b>':''}
        <p>${nextLoss?'Next shortage on sol '+nextLoss+'.':'No shortage in the next 64 sols.'} ${forecast(g).list[id].power<0?'Build solar to restore power.':''}</p>
        ${btn('Recover craft & enter colony','recover','primary')}`,false);
      return;
    }
    const bonus=f.assisted?0:3;
    arrive(g,id,cargo,bonus);save();tone(880,.7);
    popup('Touchdown',`<p>${worlds[id].name} received ${cargo.length} modules. ${bonus?'<b>Manual landing · +3 alloy</b>':'Guided landing complete.'}</p>
      <p>Kestrel · ${g.flights} successful flights · ${Math.ceil(f.fuel)} fuel left</p>${btn('Recover craft & enter colony','recover','primary')}`,false);
  }else{
    tone(110,.7);tick();
    const tip=result==='Lost contact'?'Stay inside the flight zone. Ease off when climbing.':
      result==='Missed the pad'?'Missed by '+Math.ceil(Math.abs(f.x)-15)+' units. Thrust '+(f.x<0?'right':'left')+' earlier, then countersteer.':
      f.v>8?'Downward speed '+f.v.toFixed(1)+' exceeded 8. Brake earlier with thrust.':
      Math.abs(f.vx)>6?'Drift '+Math.abs(f.vx).toFixed(1)+' exceeded 6. Countersteer while thrusting.':'Too much tilt. Release steering sooner to land upright.';
    if(f.mission){
      const {from,kind}=f.mission,block=reliefBlock(g,id,from,kind);
      popup(result,`<p>${tip}</p><p>One sol passed. Cargo stayed on ${worlds[from].name}. ${block||distress(g,id)}</p>
        ${block?'':btn('Retry relief','dispatch:'+id+':'+from+':'+kind,'primary')}
        ${btn('Review supplies','reviewRelief')}${btn('Star map','map')}`,false);
      return;
    }
    popup(result,`<p>${tip}</p><p>Retrieval took one sol. Crew and cargo are safe.</p>
      ${btn('Retry approach','launch','primary')}${btn('Adjust cargo','manifest')}${btn('Star map','map')}`,false);
  }
}
function recover(){
  mode='return';ui.innerHTML='<div class="hint">Kestrel returning to orbit</div>';
  tone(170,.8);
  f.angle=0;f.h=0;f.burn=true;
}
function colonyHint(c,s,blocked){
  if(s.power<0)return 'Blackout · add solar or recycle a building';
  if(s.food<0)return 'Food falling · add a farm';
  if(!g.won&&population(g)>=100&&blocked.length)return blocked.join(' · ');
  if(g.won){
    if(g.contact)return 'First contact · signal received on sol '+g.contact;
    if(!g.gate&&gateStatus(g).ready)return 'Star gate ready · open the map';
    if(!g.gate&&!g.colonies[2])return 'Explore Nivalis to complete the network';
    if(g.routes.length<2)return 'Open both trade routes';
    if(g.gate&&canSignal(g))return 'First contact ready · open the map';
    if(g.gate&&c.pop===s.beds&&population(g)<180)return 'Plan for 180 people · check Outlook before expanding';
    return 'Open Outlook to test changes or advance time';
  }
  if(!g.colonies[1]&&population(g)>=18)return 'Vesper unlocked · open the star map';
  if(g.colonies[1]&&!g.routes.length)return 'Link your worlds in Trade';
  if(c.pop>=s.beds||s.beds===12&&id===0&&c.pop===10)return 'Add a habitat for 24 more beds';
  return 'Select a plot to build or recycle';
}
function visit(){
  const c=g.colonies[id],s=forecast(g).list[id];
  const blocked=forecast(g).list.map((v,i)=>v&&(v.power<=0||v.food<=0)?worlds[i].name+' needs more '+(v.power<=0?'power':'food'):null).filter(Boolean);
  const vacant=emptyPlot(c);
  const warning=supplyNotice(g);
  const hint=colonyHint(c,s,blocked);
  page('colony',header(btn('← Map','map')+worlds[id].name)+
    `<div class="stats">${stat('Population',c.pop+'/'+s.beds)}${stat('Power',signed(s.power))}
    ${stat('Food',c.food+' '+signed(s.food))}${stat('Alloy',c.alloy+' '+signed(s.alloy))}</div>
    <div class="hint">${hint}</div>
    ${vacant!==undefined?btn('+ Build · 3 alloy','plot:'+vacant,'quickBuild'):''}
    <div class="plots">${c.plots.map((m,j)=>`<button class="${m===null?'empty':''}" data-act="plot:${j}" aria-label="Plot ${j+1} · ${modules[m]||'Build'}">${m===null?'+':''}</button>`).join('')}</div>
    <div class="dock stack"><div class="bar"><small>Sol ${g.sol} · ${population(g)} people</small><small class="${warning?'bad':''}">${warning||(g.contact?'First contact':g.won?'Federation established':forecast(g).active.length+' routes active')}</small></div>
    <div class="row">${btn(warning?'Outlook !':'Outlook','supply',warning?'attention':'')}${btn('Trade','routes')}${btn('Hangar','hangar')}${btn('Next sol →','next','primary')}</div></div>`);
}
function plot(j){
  const c=g.colonies[id],m=c.plots[j];
  if(m===null)popup('Build · plot '+(j+1),`<p>3 alloy per module · ${c.alloy} available</p>
    ${modules.map((name,i)=>{
      const planned=structuredClone(g);
      planned.colonies[id].plots[j]=i;
      const rate=forecast(planned).list[id];
      const full=capacity(planned)[id];
      return btn('<span>'+name+'<small>'+effects(id)[i]+'</small></span><span>'+(rate.power<0?'<b class="bad">Blackout</b>':'Food '+signed(full.food)+'<small>at '+full.beds+' beds</small>')+'</span>','build:'+j+':'+i,'optionBuild',c.alloy<3);
    }).join('')}
    ${c.alloy<3?'<p>Advance a sol to mine alloy, recycle a module or fly a resupply mission.</p>':''}`);
  else{
    const occupied=!canRecycle(c,j);
    popup(modules[m]+' · plot '+(j+1),`<p>${effects(id)[m]}</p>
      ${occupied?'<p>This habitat is occupied.</p>':`
        <p>Refit this plot for 1 alloy. Recycling the old module covers the other 2.</p>
        ${btn(c.alloy?'Preview refit':'Need 1 alloy to refit','refit:'+j,'primary',c.alloy<1)}
        ${btn('Recycle · recover 2 alloy','remove:'+j)}`}`);
  }
}
function routes(){
  const economy=forecast(g);
  const {list,held}=economy;
  const partners=[...g.routes,...[1,2].filter(i=>!g.routes.includes(i))];
  const both=g.routes.length===2;
  popup('Trade routes',`<p>Aurelia ships <b>3 food</b> for <b>1 alloy</b> per partner each sol. The first route gets priority when supplies run low.</p>
    ${partners.map((i,n)=>{
      const linked=g.routes.includes(i);
      const status=!linked?'':held[i]?'Paused':'Active';
      return `<section class="convoy">
        <div class="bar"><strong>${both?(n+1)+' · ':''}${worlds[i].name}</strong><b class="${held[i]?'bad':''}">${status}</b></div>
        ${held[i]?'<p class="bad">'+holdMessage(g,i,economy)+'</p>':''}
        <div class="row">${btn(!g.colonies[i]?'Unsettled':linked?'Close route':'Open route','route:'+i,'',!g.colonies[i])}
          ${both&&n===1?btn('Send first ↑','prioritize'):''}</div>
      </section>`;
    }).join('')}
    ${list.map((s,i)=>s?`<div class="bar">${worlds[i].name} <span>Food ${signed(s.food)} · Alloy ${signed(s.alloy)}</span></div>`:'').join('')}
    ${g.colonies[0]?btn('Supply outlook','supply'):''}
    ${btn('Done','close','primary')}`);
}
function refreshRoutes(){
  save();
  if(mode==='map')map();else visit();
  routes();
}
function hangar(){
  popup('Kestrel Mk '+(1+g.upgrades),`<p>${g.flights} recoveries · ${100+22*g.upgrades} fuel · ${g.upgrades?4:3} cargo slots</p>
    ${g.upgrades<2?btn((g.upgrades?'Extra fuel':'Expanded hold + fuel')+' · 6 alloy','upgrade','',g.colonies[id].alloy<6):'<b>Fully upgraded</b>'}
    ${g.relief?'<small>'+g.relief+' relief flight'+(g.relief===1?'':'s')+' · '+(g.precision||0)+' precision</small>':''}
    ${reliefButton(id)}${supplyButton()}${btn('Star map','map','primary')}`);
}
function tick(){
  advance(g);save();
}
function next(){
  tick();visit();
  if(g.won&&!g.celebrated){
    g.celebrated=true;save();
    [330,415,494,660].forEach((n,i)=>setTimeout(()=>tone(n,.8),i*150));
    popup('A federation rises',`<small>Sol ${g.sol} · ${population(g)} people · ${g.flights} flights</small><p>Your settlements are powered, fed and trading. This milestone is yours to keep as the colonies grow.</p>
      ${supplyNotice(g)?'<p class="bad">'+supplyNotice(g)+'</p>':''}
      ${btn('Supply outlook','supply')}${btn('Keep exploring','close','primary')}`);
  }else if(g.sol%5===0&&!g.won){
    popup('Drifting ark',`<p>A passing ark offers a choice. Welcome up to 8 settlers into free beds on ${worlds[id].name}, or salvage supplies for your next expansion.</p>
      ${btn('Welcome settlers','welcome','',g.colonies[id].pop===stats(g.colonies[id],id).beds)}
      ${btn('Salvage · +4 alloy','salvage')}`);
  }
}
function gate(){
  const {active,list,conditions,ready}=gateStatus(g);
  popup(g.gate?'Beyond Kepler':'Star gate project',g.gate?
    '<p>The gate hums above Aurelia. A signal answers from beyond the sector.</p><b>Signal decoded · You are not alone.</b>'+btn('Return to map','close','primary'):
    `<p>Link both routes and reserve 2 spare power per world. Each colony contributes 15 alloy and 20 food.</p>
    ${worlds.map((w,i)=>{
      const c=g.colonies[i];
      return '<div class="'+(conditions[i]?'good':'bad')+'">'+w.name+' · '+(c?c.alloy+' alloy / '+c.food+' food / '+list[i].power+' power':'Unsettled')+'</div>';
    }).join('')}
    <small>${active.length}/2 active routes</small>${btn('Ignite gate','ignite','primary',!ready)}`);
}
const actions={
  ...orbitActions,...chartActions,...portalActions,...oceanActions,...diveActions,
  twinBoard,
  sortie(i){twinFly(i,false)},
  drill(i){twinFly(i,true)},
  abortTwin(){if(mode==='flight'&&running&&f.twin)twinFinish('Aborted')},
  confirmTwins(){popup('Restart Twin Suns?',btn('Keep flying','twinBoard')+btn('Reset both calls','restartTwins','primary'))},
  restartTwins(){run=twinStart();attempts=[];checkpoint();twinBoard()},
  relief(i,from,kind){if(mode==='flight')map();relief(i,from,kind)},
  dispatch:startRelief,
  abortRelief(){
    if(mode!=='flight'||!running||!f.mission)return;
    tick();map();notify('Aborted · one sol passed · cargo returned');
  },
  reviewRelief(){visit();supply(id)},
  gate,supply,signal,trial,confirmWait,runWait,
  inspect(i){id=i;visit()},
  refit(j){supply(id,-1,undefined,j)},
  adopt(i,m,j=emptyPlot(g.colonies[i])){
    id=i;
    actions.build(j,m);
  },
  transmit(){
    if(!canSignal(g)||g.contact)return;
    g.contact=g.sol;
    save();
    if(mode==='map')map();else visit();
    [294,440,588,659,880].forEach((n,i)=>setTimeout(()=>tone(n,1),190*i));
    signal();
  },
  ignite(){
    if(!g.won||g.gate||!gateStatus(g).ready)return;
    g.gate=true;
    for(const c of g.colonies){c.alloy-=15;c.food-=20}
    save();map();tone(220,2);notify('Star gate online · First contact unlocked');
  },
  close(){if(mode==='flight'&&!running)running=true},
  settings,manual,home,map,visit,recover,hangar,plot,routes,next,launch:flight,
  motion(){still=!still;settings()},
  world(i){id=i;map()},
  reset(){popup('New game?',`<p>This replaces your local expedition on sol ${g.sol}.</p>${btn('Keep expedition','close')}${btn('Replace save','new')}`)},
  new(){g=fresh();id=0;save();map()},
  cargo(){cargo=g.colonies[id]?[]:[0,1,2];manifest()},
  manifest,
  preset(i){cargo=[...openings[i]];manifest()},
  plus(i){cargo.push(i);manifest()},
  minus(i){cargo.splice(cargo.indexOf(i),1);manifest()},
  pilot(){running=true},
  auto(){
    running=true;f.auto=!f.auto;f.assisted=true;
    $('[data-act=auto]').classList.toggle('on',f.auto);
  },
  build(j,m){
    if(!applyBuild(g,id,j,m))return;
    save();visit();tone(790);
    notify(modules[m]+' built · '+g.colonies[id].alloy+' alloy left');
  },
  remove(j){
    const c=g.colonies[id];
    if(!canRecycle(c,j))return;
    c.plots[j]=null;c.alloy+=2;save();visit();
  },
  prioritize(){g.routes.reverse();refreshRoutes()},
  route(i){
    g.routes=g.routes.includes(i)?g.routes.filter(j=>j!==i):[...g.routes,i];
    refreshRoutes();
  },
  upgrade(){g.upgrades++;g.colonies[id].alloy-=6;save();visit();hangar()},
  welcome(){const c=g.colonies[id];c.pop=Math.min(c.pop+8,stats(c,id).beds);save();visit()},
  salvage(){g.colonies[id].alloy+=4;save();visit()}
};
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-act]');
  if(!button)return;
  const [action,...args]=button.dataset.act.split(':');
  const editingCargo=['preset','plus','minus'].includes(action);
  if(modal.open&&!editingCargo&&action!=='trial'&&action!=='book')modal.close();
  tone();actions[action](...args.map(Number));
  if(editingCargo&&e.detail===0){
    const edited=modal.querySelector('[data-act="'+button.dataset.act+'"]');
    (edited.disabled?edited.closest('.cargo')?.querySelector('button:enabled'):edited)?.focus({preventScroll:true});
  }
});
modal.oncancel=e=>{
  if((mode==='flight'||mode==='dive'||mode==='transit'||mode==='scout'||mode==='ferry')&&!running)e.preventDefault();
};
// Inputs belong to individual pointers or physical keys. Lifting one thumb
// must not release another thumb (or a keyboard key) on the same control.
const held=new Map();
function syncControls(){
  keys=Object.fromEntries([...held.values()].map(k=>[k,true]));
  document.querySelectorAll('[data-key]').forEach(b=>{
    const active=!!keys[b.dataset.key];
    b.classList.toggle('on',active);
    b.setAttribute('aria-pressed',String(active));
  });
  if(keys.Space)f.assisted=true;
}
function clearControls(){
  held.clear();
  syncControls();
  if(f)f.burn=false;
}
function interrupt(){
  if((mode==='flight'||mode==='survey'||mode==='dive'||mode==='transit'||mode==='scout'||mode==='ferry')&&running&&!modal.open)settings();
}
function release(source){
  if(held.delete(source))syncControls();
}
ui.onpointerdown=e=>{
  const k=e.target.dataset.key;
  if(!k||!running||modal.open||e.button!==0)return;
  e.target.setPointerCapture(e.pointerId);
  held.set(e.pointerId,k);
  syncControls();
};
ui.onpointerup=e=>release(e.pointerId);
ui.onpointercancel=ui.onlostpointercapture=e=>{
  if(held.has(e.pointerId))interrupt();
};
window.onkeydown=e=>{
  if(modal.open||e.repeat)return;
  if(e.code==='Escape'){e.preventDefault();settings();return}
  if((mode==='dive'||mode==='transit'||mode==='scout'||mode==='ferry')&&running){
    const k=({ArrowUp:'KeyW',ArrowLeft:'KeyA',ArrowRight:'KeyD',ArrowDown:'KeyS'})[e.code]||e.code;
    if(['KeyA','KeyD','KeyW','KeyS'].includes(k)){
      e.preventDefault();held.set(e.code,k);syncControls();
    }
    return;
  }
  if(mode==='survey'&&running){
    const lift=({ArrowUp:'KeyW',ArrowDown:'KeyS'})[e.code]||e.code;
    if(lift==='KeyW'||lift==='KeyS'){e.preventDefault();held.set(e.code,lift);syncControls()}
    return;
  }
  if(mode!=='flight'||!running)return;
  const k=({ArrowUp:'KeyW',ArrowLeft:'KeyA',ArrowRight:'KeyD'})[e.code]||e.code;
  if(['KeyA','KeyD','KeyW','Space'].includes(k)){
    e.preventDefault();held.set(e.code,k);syncControls();
  }
};
window.onkeyup=e=>release(e.code);
window.onblur=interrupt;
document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()});
function resize(){
  scene.width=Math.max(280,Math.round(innerWidth/2.4));
  scene.height=Math.round(scene.width*innerHeight/innerWidth);
  if(mode==='map')map();
}
let last=0,acc=0;
function frame(ms){
  const dt=Math.min(.08,(ms-last)/1000);last=ms;
  if(mode==='flight'&&running&&!modal.open){
    acc+=dt;
    while(acc>=1/60){
      acc-=1/60;
      const result=step(f,keys,1/60);
      if(f.twin?.practice)recordPractice(f,result);
      if(result){finish(result);break}
    }
    if(Math.floor(ms/70)!==Math.floor((ms-dt*1000)/70))hud();
  }
  if(mode==='return'&&!modal.open){
    f.h+=(35+f.h*1.7)*dt;
    if(f.h>190)visit();
  }
  if(mode==='ferry'){
    if(running&&!modal.open)ferryFrame(dt);
    if(mode==='ferry'){orbitArt();requestAnimationFrame(frame);return}
  }
  if(mode==='habitat'){orbitArt();requestAnimationFrame(frame);return}
  if(mode==='scout'){
    if(running&&!modal.open)scoutFrame(dt);
    if(mode==='scout'){scoutArt();requestAnimationFrame(frame);return}
  }
  if(mode==='transit'){
    if(running&&!modal.open)transitFrame(dt);
    transitArt();requestAnimationFrame(frame);return;
  }
  if(mode==='dive'){
    if(running&&!modal.open)diveFrame(dt);
    diveArt();requestAnimationFrame(frame);return;
  }
  if(mode==='survey'&&running&&!modal.open)surveyFrame(dt);
  if(mode==='survey'||mode==='ocean')ocean(still?0:ms/1000);
  else paint(mode,g,id,f,still?0:ms/1000);
  requestAnimationFrame(frame);
}
window.onresize=resize;
resize();home();requestAnimationFrame(frame);
