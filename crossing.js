'use strict';
let survey;
function crossing(){
  if(!g.contact){map();return}
  running=false;clearControls();
  const p=g.pelagos,c=p?.city;
  const scans=p?.charts??[0,0];
  const title=c?shores[c.site].name:'Ocean moon';
  const counts=shores.map((w,i)=>`${w.name} ${samples(scans[i])}/6`).join(' · ');
  page('ocean',`<header><div class="row">${btn(expedition?'← Deck':'← Kepler','map')}${c?btn('Convoy','book'):'<b>Pelagos</b>'}</div><small>${title}</small></header>`+
    (c?outpost(p):`<section class="port stack"><small>Beyond the gate · 04</small>
      <h1>Pelagos</h1>
      <p>${p?counts:'Follow the signal across a sea of floating lanterns. Fly high to chart Sail Ridge or low to find Lantern Reef.'}</p>
      <div class="row">${btn(p?'Survey again':'Survey flight','scanBrief','primary')}${btn('Landing sites','sites')}</div></section>`));
}
function scanBrief(){
  popup('Skim the tides',`<small>Pelagos · 15 second crossing</small>
    <p>Hold <b>Climb</b> (W / ↑) or <b>Dive</b> (S / ↓). Release early to coast. Fly the center of the skimmer between a pair of bars in each column.</p>
    <p><strong class="gold">Upper · Sail Ridge</strong> has powerful tides.<br><b>Lower · Lantern Reef</b> grows more food.</p>
    <p>Map 3 different columns in a band to settle there. Map 5 for +1 food per farm. Repeat flights keep earlier discoveries.</p>
    ${btn('Begin sweep','sweep','primary')}${btn('Landing sites','sites')}`);
}
function sweep(){
  if(!g.contact)return;
  clearControls();survey=newSurvey();acc=0;running=true;
  page('survey',`<header><div class="row">${btn('Ⅱ Pause','settings')}<b>Pelagos</b></div></header>
    <div id="scanHud"></div><div class="controls row">
      <button data-key="KeyS">↓ Dive</button><button data-key="KeyW" class="primary">↑ Climb</button></div>`);
  surveyHud();
}
function surveyHud(){
  const s=survey;
  const feedback=s.index&&s.time-scanTime(s.index-1)<1.1?s.flash:'Column '+Math.min(6,s.index+1)+' / 6';
  $('#scanHud').innerHTML='<span class="gold">Ridge '+samples(s.charts[0])+'</span><span>'+feedback+'</span><b>Reef '+samples(s.charts[1])+'</b>';
}
function surveyFrame(dt){
  acc+=dt;
  while(acc>=1/60){
    acc-=1/60;
    if(!flySurvey(survey,keys,1/60))continue;
    running=false;clearControls();
    const before=g.pelagos?.charts??[0,0];
    const added=survey.charts.map((bits,i)=>samples(bits&~before[i]));
    recordSurvey(g,survey);save();crossing();
    tone(660,.4);
    sites('New readings · Ridge +'+added[0]+' · Reef +'+added[1]);
    return;
  }
  surveyHud();
}
function sites(message){
  if(!g.contact)return;
  const p=g.pelagos;
  popup('Landing sites',`<small>${message||'Survey · 3 to settle · 5 to boost farms'}</small>
    ${shores.map((w,i)=>{
      const bits=p?.charts[i]??0,n=samples(bits);
      return `<section class="shore stack">
        <div class="bar"><strong>${w.name} · ${n}/6</strong><span class="${i?'good':'gold'}">${Array.from({length:6},(_,j)=>bits&(1<<j)?'◆':'◇').join(' ')}</span></div>
        <p>Turbine ${w.power.join(' / ')} per tide<br>Farm +${w.food+Number(n>=5)} food ${n>=5?'· boosted':''}</p>
        ${!p?.city?btn(n<3?'Chart '+(3-n)+' more':'Settle '+w.name,'chooseSite:'+i,n>=3?'primary':'',n<3):p.city.site===i?'<b>Outpost established</b>':''}
      </section>`;
    }).join('')}
    ${btn('Survey again','scanBrief')}${btn(p?.city?'Return to outpost':'Return to orbit','close')}`);
}
function chooseSite(i){
  popup(shores[i].name,`<p>Found your permanent Pelagos outpost here with six residents and six building pads. You can keep surveying for better farms.</p>
    <p>Pelagos runs on local tides. Your three Kepler colonies and their forecasts stay unchanged.</p>
    ${btn('Found outpost','found:'+i,'primary')}${btn('Compare sites','sites')}`);
}
function outpost(p){
  const c=p.city,r=tideBudget(p);
  const issue=r.dark?'Blackout next tide · add turbines':r.starved?'Hunger next tide · add farms':
    r.beacon&&r.beds===30&&r.cyclePower<0?'Grid short '+(-r.cyclePower)+' charge per cycle · add power':
    r.beacon&&r.beds===30&&r.cycleFood<0?'Need '+(-r.cycleFood)+' more food per cycle · add farms':'';
  return `<div class="stats">${stat('People',c.pop+'/'+r.beds)}${stat('Charge',c.charge+' '+signed(r.power))}${stat('Food',c.food+' '+signed(r.food))}${stat('Parts',c.stock)}</div>
    <section class="port stack">
      <div class="bar"><small>${shores[c.site].name} · ${c.day+1} / ${tides[c.day%4]}</small>
      <b>${c.linked?btn('Dive · '+samples(p.finds||0)+'/3','subBay','bayLink'):c.streak+'/4 tides'}</b></div>
      <p class="${issue?'bad':''}">${issue||(c.linked?(p.finds===7?'The choir follows the relay home.':p.finds===3?'A moving signal calls from the trench.':'A second signal rises from the deep.'):!c.plots.includes(0)?'Choose a pad. Start with a turbine and a kelp farm.':'Keep 30 people fed with a powered beacon for 4 tides.')}</p>
      ${scoutMask(g)?btn(chartTitle(),'chart','gateLink'):''}
      <div class="pads">${c.plots.map((m,j)=>btn(m===null?'+ '+(j+1):['Power','Kelp','House','Relay'][m],'pad:'+j,m===null?'':'on')).join('')}</div>
      <div class="row">${btn('Tide plan','tideInfo')}${btn('Survey','scanBrief')}${btn('Next tide →','tide','primary')}</div>
    </section>`;
}
function pad(j){
  const p=g.pelagos,c=p.city,r=tideBudget(p),w=shores[c.site];
  const desc=['+'+w.power.join('/')+' charge','+'+r.yieldPerFarm+' food · −1 charge','+12 beds · −1 charge','Send signal · −1 charge'];
  popup('Pad '+(j+1),`<small>${c.plots[j]===null?'Build · 2 parts':'Replace · 1 part'} · ${c.stock} available</small>
    ${installations.map((name,m)=>{
      const copy=structuredClone(p),ok=install(copy,j,m);
      return btn(name+' · '+desc[m],'place:'+j+':'+m,'',!ok);
    }).join('')}
    <p>Each tide brings one part. Building resets relay progress. Two houses and one beacon maximum. Occupied homes cannot be replaced.</p>`);
}
function tideInfo(){
  const p=g.pelagos,r=tideBudget(p);
  popup('Tide plan',`<small>After each local tide · no new builds</small>
    <div class="tidetable"><b>Phase</b><b>People</b><b>Charge</b><b>Food</b>
    ${tidePlan(p).map(d=>`<span>${d.phase}</span><span>${d.pop}</span><span>${d.charge}</span><span>${d.food}</span>${d.risk?'<strong class="bad">'+d.risk+'</strong>':''}`).join('')}</div>
    <div class="bar"><small>4 tides at 30 people</small><span>Charge ${signed(r.cyclePower)} · Food ${signed(r.cycleFood)}</span></div>
    ${p.finds?'<p>Recovered · '+[p.finds&1?'Garden +1 food when powered':'',p.finds&2?'Vents +1 charge':''].filter(Boolean).join(' · ')+'</p>':''}
    <p>Store up to 12 charge and 18 food. Blackouts stop farms. Every six residents eat one food. A shortage costs three people. Otherwise three arrive if there is room.</p>
    <p>Reach 30, then run the beacon for four tides without rebuilding. Both cycle totals must be zero or better. Kepler time stays still.</p>
    ${btn('Back to outpost','close','primary')}`);
}
const oceanActions={
  crossing,scanBrief,sweep,sites,chooseSite,pad,tideInfo,
  found(i){if(settle(g,i)){save();crossing()}},
  place(j,m){if(install(g.pelagos,j,m)){save();crossing();tone(620)}},
  tide(){
    const p=g.pelagos,c=p.city,linked=c.linked;
    const r=tideStep(p);save();crossing();
    if(!linked&&c.linked){
      tone(880,1);
      popup('The ocean answers',`<small>${shores[c.site].name} · tide ${c.day}</small><p>Thirty voices above the water. Thousands below. The lights on the sea floor blink your message back.</p>${btn('Open dive bay','subBay','primary')}${btn('Watch the relay','close')}`);
    }else if(r.dark||r.starved)notify((r.dark?'Blackout':'Hunger')+' · '+c.pop+' people remain');
  }
};
