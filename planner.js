"use strict";

// The capacity budget assumes every configured exchange is paid. The timeline
// separately simulates stock limits and route priority with no future actions.
function supplyRisk(s){
  if(s.power<0)return 'Blackout';
  if(s.food<0)return 'Food '+s.food;
  if(s.alloy<0)return 'Alloy '+s.alloy;
  if(s.food===0)return 'No food surplus';
  if(s.power===0)return 'No spare power';
  return '';
}

function supplyNotice(game){
  const budgets=capacity(game);
  const deficit=budgets.findIndex(s=>s&&(s.food<0||s.power<0||s.alloy<0));
  const i=deficit>=0?deficit:budgets.findIndex(s=>s&&supplyRisk(s));
  if(i<0)return '';
  return worlds[i].name+' · '+supplyRisk(budgets[i])+' at capacity';
}

function emptyPlot(c){
  return [3,6,2,7,1,8,0,9,4,5].find(j=>c.plots[j]===null);
}

function supplyChart(report,i,k){
  const data=report.frames.map(r=>r.colonies[i].food);
  const max=Math.max(...data,1);
  const y=n=>76-Math.round(n*70/max);
  const points=data.map((value,j)=>j*6+','+y(value)).join(' ');
  const loss=report.loss[i];
  return `<svg class="reservesChart" viewBox="0 0 384 82" preserveAspectRatio="none" role="img" aria-label="Stored food, from ${data[0]} to ${data.at(-1)} over 64 sols">
    <path d="M0 6H384 M0 41H384 M0 76H384 M96 0V76 M192 0V76 M288 0V76" stroke="#ffffff20" fill="none"/>
    <polygon points="0,76 ${points} 384,76" fill="#72fddd23"/>
    <polyline points="${points}" stroke="#85f6dd" stroke-width="2" fill="none"/>
    ${loss?`<path stroke="#ff9068" stroke-width="2" stroke-dasharray="4 3" d="M${(loss-report.frames[0].sol)*6} 0v81"/>`:''}
    <path stroke="#ffb566" d="M${k*6} 0v80"/>
    <circle cx="${k*6}" cy="${y(data[k])}" r="4" fill="#ffb566"/>
  </svg>`;
}

function supplyReading(report,i,k){
  const frame=report.frames[k], c=frame.colonies[i];
  return `<div class="bar"><small>Food reserves</small><strong>Sol ${frame.sol}</strong></div>
    ${supplyChart(report,i,k)}
    <div class="stats">${stat('Residents',c.pop)}${stat('Food',c.food)}${stat('Alloy',c.alloy)}</div>`;
}

function supply(i=id,proposal=-1,offset,swap){
  if(!g.colonies[0])return;
  if(!g.colonies[i])i=0;
  const draft=structuredClone(g);
  const c=draft.colonies[i],j=swap??emptyPlot(c);
  const refit=swap!==undefined;
  const cost=refit?1:3;
  const suffix=refit?':'+j:'';
  const old=c.plots[j];
  if(proposal>=0&&!applyBuild(draft,i,j,proposal))proposal=-1;
  const report=outlook(draft),budgets=capacity(draft),full=budgets[i];
  const now=forecast(draft).list[i],loss=report.loss[i];
  const stalls=draft.routes.filter(x=>report.pause[x]).sort((a,b)=>report.pause[a]-report.pause[b]);
  const first=stalls[0];
  const risk=supplyRisk(full);
  const next=report.shortage[i]??report.pause[first]??g.sol+64;
  const previous=modal.querySelector('#horizon');
  const k=offset??(previous?Number(previous.value):next-g.sol);
  const tabs=draft.colonies.map((world,n)=>{
    if(!world)return '';
    const alert=supplyRisk(budgets[n])||report.shortage[n];
    return btn(worlds[n].name+(alert?' !':''),'supply:'+n,i===n?'on':'');
  }).join('');
  const editor=j===undefined?'<p>All plots filled. Select a building in the colony to preview a refit.</p>':
    g.colonies[i].alloy<cost?'<p>Build previews unlock at '+cost+' alloy.</p>':
    `<div class="trials" role="group" aria-label="Test a build without spending alloy">
      <div class="bar"><small>${refit?'Replace '+modules[old]+' #'+(j+1):'Preview'} · ${cost} alloy</small><span>${g.colonies[i].alloy} on hand</span></div>
      <div class="row">${['Current',...modules].map((m,n)=>btn(m,'trial:'+i+':'+(n-1)+suffix,n-1===proposal?'on':'',refit&&n-1===old)).join('')}</div>
    </div>`;
  popup('Supply outlook',`
    <section class="planner">
      <div class="row worldTabs">${tabs}</div>
      ${proposal<0?reliefButton(i,report):""}
      ${editor}
      <div class="budget">
        <div><small>Net / sol</small><small>Food</small><small>Alloy</small><small>Power</small></div>
        <div><span>Now · ${c.pop}</span>${signed(now.food)}${signed(now.alloy)}${signed(now.power)}</div>
        <div><span>Full · ${full.beds}</span>${signed(full.food)}${signed(full.alloy)}${signed(full.power)}</div>
      </div>
      <p>Full assumes every bed occupied and every selected route paid.</p>
      <div class="projection">
        <div id="reading">${supplyReading(report,i,k)}</div>
        <input id="horizon" type="range" min="0" max="64" step="1" value="${k}" aria-label="Forecast offset in sols">
        <div class="bar"><small>Now · ${g.sol}</small><small>+64 sols · ${g.sol+64}</small></div>
      </div>
      <div class="prediction" role="status">
        ${report.shortage[i]&&!loss?`<b class="bad">Food or power shortfall on sol ${report.shortage[i]}.</b>`:loss?`<b class="bad">Population drops on sol ${loss}.</b>`:risk?`<b class="bad">${risk} at capacity.</b> No losses in 64 sols.`:'<b>No population loss in 64 sols.</b>'}
        ${first?`<p class="bad">${worlds[first].name} trade first pauses on sol ${report.pause[first]}. ${report.cause[first]}.</p>`:''}
        <p>Assumes no further changes or ark aid.</p>
      </div>
      ${proposal>=0?btn((refit?'Refit as ':'Build ')+modules[proposal]+' on '+worlds[i].name+' · '+cost+' alloy','adopt:'+i+':'+proposal+suffix,'primary'):
        `<div class="row planActions">${btn('Trade routes','routes')}${btn('Visit '+worlds[i].name,'inspect:'+i,'primary')}</div>`}
      ${g.won&&proposal<0?btn('Plan wait to sol '+(g.sol+k),'confirmWait:'+i,'planWait',k===0):''}
      ${g.gate?btn(g.contact?'View transmission':'First contact','signal'):''}
    </section>`);
  const slider=$('#horizon');
  slider.oninput=()=>{
    $('#reading').innerHTML=supplyReading(report,i,Number(slider.value));
    const when=g.sol+Number(slider.value);
    slider.setAttribute('aria-valuetext','Sol '+when);
    const wait=modal.querySelector('.planWait');
    if(wait){
      wait.disabled=Number(slider.value)===0;
      wait.textContent='Plan wait to sol '+when;
    }
  };
  slider.setAttribute('aria-valuetext','Sol '+(g.sol+k));
  modal.querySelectorAll('.trials button').forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('on'))));
}
function trial(i,m,swap){
  const scroll=modal.scrollTop;
  supply(i,m,undefined,swap);
  modal.querySelector('.trials button.on')?.focus({preventScroll:true});
  modal.scrollTop=scroll;
}

function signal(){
  if(g.contact){
    popup('First contact',`<small>Transmission received · Sol ${g.contact}</small>
      <p>“We heard your gate before we saw your sun. Look north.”</p>
      <p>Above all three worlds, a ribbon of light begins to move in time with the reply.</p>
      ${btn('Cross to Pelagos →','crossing','primary')}
      ${btn('See the lights','inspect:'+id,'primary')}`);
    return;
  }
  const full=capacity(g);
  const rows=full.map((s,i)=>{
    const c=g.colonies[i];
    const reason=c.pop<36?'Reach 36 people':c.pop<s.beds?'Fill '+(s.beds-c.pop)+' beds':supplyRisk(s);
    return btn(worlds[i].name+' · '+(reason||'Ready'),'supply:'+i,reason?'':'good');
  });
  popup('First contact',`<small>Optional · Deep space relay</small>
    <p>Send a reply from a federation that can keep every settlement supplied indefinitely.</p>
    <p>Fill all beds, with at least 36 people per world. Keep both routes open, spare power, a food surplus and no alloy deficit on each world.</p>
    <div class="bar"><b>${population(g)} / 180 people</b><b>${g.routes.length} / 2 routes</b></div>
    ${rows.join('')}
    ${btn('Transmit through gate','transmit','primary',!canSignal(g))}`);
}

function confirmWait(i){
  const requested=Number($('#horizon').value);
  const {turns,reason}=waitPlan(g,requested);
  const target=g.sol+turns;
  const report=outlook(g);
  const frame=report.frames[turns];
  const held=g.routes.find(n=>report.pause[n]===target+1);
  const limit=turns<requested;
  popup('Wait in orbit',`
    <small>All colonies · Sol ${g.sol} → ${target}</small>
    <p>${limit?'The first decision comes before sol '+(g.sol+requested)+'.':'All colonies advance together.'} Waiting stops before a shortage or missed shipment, and when a new objective is ready.</p>
    ${reason?`<b>${reason==='Gate ready'||reason==='First contact ready'?reason+' on sol '+target:'Stop before sol '+(target+1)+' · '+reason}</b>`:''}
    ${held&&limit?'<p>'+report.cause[held]+'. Check trade priority or add production.</p>':''}
    <div class="budget">
      <div><small>Sol ${target}</small><small>People</small><small>Food</small><small>Alloy</small></div>
      ${frame.colonies.map((c,j)=>c?`<div><span>${worlds[j].name}</span><span>${c.pop}</span><span>${c.food}</span><span>${c.alloy}</span></div>`:'').join('')}
    </div>
    ${turns?btn('Advance '+turns+' sol'+(turns===1?'':'s'),'runWait:'+i+':'+requested,'primary'):''}
    ${held&&limit?btn('Trade routes','routes'):''}
    ${btn('Back to outlook','supply:'+i+':-1:'+requested)}`);
}

function runWait(i,requested){
  const plan=waitUntil(g,requested);
  if(!plan.turns)return;
  id=i;
  save();visit();
  notify('Sol '+g.sol+' · '+(plan.reason||'Wait complete'));
}

function reliefButton(i,report){
  if(!distress(g,i,report))return '';
  const n=cooldown(g,i);
  return btn(n?'Relief pad · '+n+' sol'+(n===1?'':'s')+' left':'Fly relief to '+worlds[i].name+' →','relief:'+i,'attention',!!n);
}
function relief(i,from,kind=0){
  const reason=distress(g,i);
  if(!reason){supply(i);return}
  const sources=worlds.map((_,n)=>n).filter(n=>n!==i&&g.colonies[n]);
  from??=sources.find(n=>!reliefBlock(g,i,n,kind))??sources[0];
  const donor=g.colonies[from],load=reliefLoads[kind];
  const block=reliefBlock(g,i,from,kind);
  const draft=structuredClone(g);
  let preview='';
  if(!block){
    // Show the guaranteed manifest only. Neither timing nor skill is assumed.
    const probe=dispatch(draft,i,from,kind);
    probe.assisted=true;probe.time=load.limit+1;
    deliver(draft,probe);
    const report=outlook(draft);
    preview=[from,i].map(n=>{
      const c=draft.colonies[n],date=report.shortage[n];
      return '<div><strong>'+worlds[n].name+'</strong><span>'+c.food+' food · '+c.alloy+' alloy</span>'+
        (date?'<span class="bad">Shortage on sol '+date+'</span>':'<span class="good">Clear for 64 sols</span>')+'</div>';
    }).join('');
    const stall=draft.routes.filter(n=>report.pause[n]).sort((a,b)=>report.pause[a]-report.pause[b])[0];
    preview='<small>After landing · before bonuses</small><div class="reliefForecast">'+preview+'</div>'+
      (stall?'<p class="bad">'+worlds[stall].name+' trade pauses on sol '+report.pause[stall]+'.</p>':'');
  }
  popup('Relief flight',`<div class="dispatch">
    <div class="bar"><b>→ ${worlds[i].name}</b><span class="bad">${reason}</span></div>
    <small>Send from · ${donor.food} food · ${donor.alloy} alloy</small>
    <div class="row">${sources.map(n=>btn(worlds[n].name,'relief:'+i+':'+n+':'+kind,n===from?'on':'')).join('')}</div>
    <div class="loads">${reliefLoads.map((l,k)=>btn('<strong>'+l.name+'</strong><span>'+l.food+' food'+(l.alloy?' · '+l.alloy+' alloy':'')+'</span><span>'+(k?'Heavy':'Light')+' · '+l.limit+'s</span>','relief:'+i+':'+from+':'+k,k===kind?'on':'')).join('')}</div>
    ${block?'<p class="bad">'+block+'</p>':preview}
    <p>Land manually in ${load.limit}s for 6 bonus food. Cross the amber gate on that run for another 12. Late or guided flights deliver the base load.</p>
    ${btn('Launch · '+load.name,'dispatch:'+i+':'+from+':'+kind,'primary',!!block)}
    ${btn('Back to outlook','supply:'+i)}
  </div>`);
}
