'use strict';
let expedition=null,transit;

// Only the temporary game is reachable through the pilot activities.
// Keep the original object (including unsaved, memory-only progress) intact.
function deck(){
  transit=null;scout=null;ferry=null;
  expedition??={game:g,id};
  g={...fresh(),gate:true,contact:1,won:true,colonies:worlds.map(()=>colony([0,1,2],12)),
    pelagos:{charts:[7,56],finds:3,records:[null,null,null],
      city:{site:1,plots:[0,1,0,2,2,3],day:14,stock:8,food:10,charge:12,pop:30,streak:4,linked:14}}};
  id=0;
  crossing();
  popup('Flight Deck',`<small>Practice · temporary world</small>
    <p>Try any craft. Returning to the deck resets practice. Your expedition and records stay untouched.</p>
    ${btn('Gate convoy · steer the rings','book','primary')}
    ${btn('Survey · skim the tides','scanBrief')}
    ${btn('Petrel · dive for samples','subBay')}
    ${btn('Star scout · find Rill','demoScout')}
    ${btn('Rill · orbital habitat','demoRing')}
    ${btn('Return to title','home')}`,false);
}
function cargoLedger(game,i){
  const k=game.colonies[i],p=game.pelagos.city;
  return `<div class="ledger"><span>${worlds[i].name}</span><span>${k.alloy} alloy · ${k.food} food</span>
    <span>Pelagos</span><span>${p.stock} parts · ${p.food} food</span></div>`;
}
function gateForecast(copy){
  const report=outlook(copy),impact=gateImpact(tidePlan(g.pelagos),tidePlan(copy.pelagos));
  const alerts=[];
  worlds.forEach((w,i)=>{
    if(report.shortage[i])alerts.push(w.name+' shortage S'+report.shortage[i]);
    if(report.pause[i])alerts.push(w.name+' trade stops S'+report.pause[i]);
  });
  if(!alerts.length&&!impact.before&&!impact.after)return '<small>Stable for 64 sols / 4 tides</small>';
  const fate=event=>event?event.reason+' +'+event.turn:'Clear (4)';
  const ocean=impact.before||impact.after?
    '<p class="'+(impact.after?'bad':'good')+'">Tides · '+fate(impact.before)+' → '+fate(impact.after)+'</p>':'';
  return ocean+(alerts.length?'<p class="bad">'+alerts.join(' · ')+'</p>':'');
}
function book(i=id,k=0,r=0){
  const q=quoteConvoy(g,i,k,r);
  if(!q.pay)return;
  const y=modal.open?modal.scrollTop:0;
  const p=g.pelagos,l=freight[k],copy=convoyPreview(g,i,k,r);
  const pick=(label,a,b,c)=>btn(label,'book:'+a+':'+b+':'+c,a===i&&b===k&&c===r?'on':'');
  const unit=name=>name==='stock'?'parts':name;
  popup(expedition?'Practice convoy':'Gate convoy',`<div class="booking">
    <div class="row">${worlds.map((w,j)=>pick(w.name,j,k,r)).join('')}</div>
    ${cargoLedger(g,i)}
    <small>To Pelagos</small><div class="row">${pick('Fabricators',i,0,r)}${pick('Rations',i,1,r)}</div>
    <small>To ${worlds[i].name}</small><div class="row">${pick('Spare parts',i,2,r)}${pick('Sea harvest',i,3,r)}</div>
    <div class="row">${corridors.map((path,j)=>pick(path.name+'<br>'+(j?'Moving · 6/7':'Wide · 5/7'),i,k,j)).join('')}</div>
    <p>${l.take} ${unit(l.from)} → <b>${l.give} ${unit(l.to)}</b> · ${r?'No fee':!q.cost?'Lumen covers escort':'Escort +'+q.cost+' '+(l.back?'part':'alloy')}</p>
    ${copy?gateForecast(copy):'<p class="bad">'+q.block+'</p>'}
    ${btn('Fly to '+(l.back?worlds[i].name:'Pelagos')+' →','depart:'+i+':'+k+':'+r,'primary',!!q.block)}
    <small>${expedition?'Reset via Deck':(p.pact==='swift'?'Swift':worlds[i].name)+' cooldown · '+q.turns+' sol'+(q.turns===1?'':'s')} · Best ${p.rings?.[r]||0}/7 · ${p.trips||0} trips</small>
    </div>`);
  modal.scrollTop=y;
}
function depart(i,k,r){
  const craft=startTransit(g,i,k,r);
  if(!craft){crossing();return}
  transit=craft;running=false;clearControls();acc=0;
  const path=corridors[r];
  page('transit',`<header><div class="row">${btn('Ⅱ Pause','settings')}<b>${path.name}</b></div></header>
    <div id="gateHud"></div><div id="helm"></div>
    <div class="controls row"><button data-key="KeyA">↶ Left</button><button data-key="KeyD">Right ↷</button></div>`);
  popup(path.name,`<small>${expedition?'Practice · ':''}${freight[k].name} → ${freight[k].back?worlds[i].name:'Pelagos'}</small>
    <p>Hold A / D, ← / → or the turn buttons. Rotate the gold ship into the mint arc before the ring reaches you. Release early to coast. The dotted arc previews the next opening.</p>
    <p>Catch <b>${path.need} of 7</b> rings · ${path.interval}s each. ${r?'Openings drift as you approach.':'Wide openings stay fixed.'} A miss costs no cargo.</p>
    ${btn('Enter gate','pilot','primary')}${btn('Change course','rebook')}`,false);
}
function transitFrame(dt){
  acc+=dt;
  const s=transit;
  while(acc>=1/60&&running){
    acc-=1/60;
    const n=s.checks.length;
    transitStep(s,keys,1/60);
    if(s.checks.length>n)tone(s.checks[n].hit?490+n*55:125,.18);
    if(s.state==='flying')continue;
    running=false;
    const hits=s.checks.filter(c=>c.hit).length;
    const before=cargoLedger(g,s.world);
    if(settleTransit(g,s)){
      save();
      popup(expedition?'Practice complete':'Cargo delivered',`<small>${hits}/7 rings · ${freight[s.kind].name}</small>
        <small>Departure</small>${before}<small>Arrival</small>${cargoLedger(g,s.world)}
        <p>${expedition?'Temporary balances only.':worlds[s.world].name+' reopens on sol '+g.colonies[s.world].gateReady+'.'}</p>
        ${expedition?btn('Flight Deck','deck','primary'):btn('Pelagos','crossing','primary')+btn(worlds[s.world].name,'world:'+s.world)}`,false);
    }else if(s.state==='arrived'){
      popup('Terminal unavailable','<p>Conditions changed. No cargo moved.</p>'+btn('Return to port','crossing'),false);
    }else{
      popup('Convoy recalled',`<p>${hits} of ${s.checks.length} caught. All cargo returned. Release earlier to brake.</p>
        ${btn('Try again','depart:'+s.world+':'+s.kind+':'+s.route,'primary')}${btn('Change course','rebook')}${btn('Return to port','crossing')}`,false);
    }
  }
}
const portalActions={book,deck,depart,rebook(){
  const {world,kind,route}=transit;
  crossing();book(world,kind,route);
}};

// The pilot flies on the outer rail. Each incoming aperture grows to meet it.
function transitArt(){
  const s=transit,path=corridors[s.route],n=s.checks.length,j=Math.min(n,6);
  const t=s.time,remaining=Math.max(0,(j+1)*path.interval-t);
  const target=ringAngle(s,j),error=wrapDegrees(target-s.angle);
  const aligned=Math.abs(error)<=path.width;
  const hud=$('#gateHud'),helm=$('#helm');
  if(hud.dataset.count!==String(n)){
    hud.dataset.count=n;
    hud.innerHTML=`<span>Goal ${path.need} · ${s.checks.filter(a=>a.hit).length} hit</span>`+
      path.angles.map((_,i)=>'<i class="'+(i<n?s.checks[i].hit?'hit':'miss':i===j?'now':'')+'"></i>').join('')+
      '<span>'+freight[s.kind].name+'</span>';
  }
  const top=hud.getBoundingClientRect().bottom,bottom=$('.controls').getBoundingClientRect().top;
  const y=(top+bottom)/2,scale=scene.height/innerHeight;
  const R=Math.min(innerWidth,bottom-top)*.39*scale;
  helm.style.top=y+'px';
  const cue=aligned?'ALIGNED':(error<0?'L ':'R ')+Math.round(Math.abs(error))+'°';
  const label=cue+'\n'+remaining.toFixed(1)+'s';
  if(helm.textContent!==label)helm.textContent=label;
  helm.style.color=aligned?cyan:white;
  const rad=Math.PI/180,phase=1-remaining/path.interval;
  pen.save();pen.translate(scene.width/2,y*scale);pen.scale(R/100,R/100);
  const glow=pen.createRadialGradient(0,0,0,0,0,180);
  ['#09081f','#151336',s.route?'#712774':'#40378b','#19183f','#0d0c28','#06081b'].forEach((c,i)=>glow.addColorStop(i/5,c));
  pen.fillStyle=glow;pen.fillRect(-2000,-2000,4000,4000);
  function arc(radius,start,end,color,width){
    pen.beginPath();pen.arc(0,0,radius,(start-90)*rad,(end-90)*rad);
    pen.strokeStyle=color;pen.lineWidth=width;pen.stroke();
  }
  for(let i=0;i<150;i++){
    const a=i*2.4,r=33+300*((i*.618+(still?0:t*.21))%1)**2;
    pen.save();pen.rotate(a);
    pen.fillStyle=i%5?'#bbb6ff88':'#ffe7ae';
    pen.fillRect(0,r,.7,i%4?1:r*.065);pen.restore();
  }
  for(let i=0;i<12;i++){
    const r=31+142*((i+phase)/12)**2;
    arc(r,0,360,'#b39aff40',.7);
  }
  for(let i=0;i<24;i++){
    pen.save();pen.rotate(i*Math.PI/12);
    pen.fillStyle='#c0bcff29';pen.fillRect(0,34,.55,143);
    pen.fillStyle='#d6cfff';pen.fillRect(-.65,106,1.3,i%3?2:5);pen.restore();
  }
  for(let i=0;i<6;i++){
    const a=i*60+(still?0:t*28);
    arc(32,a,a+49,'#a0aaff',1);
    arc(35,a,a+28,'#efbfff',2);
  }
  if(j<6){
    const ahead=ringAngle(s,j+1);
    for(let a=-path.width;a<path.width;a+=9)arc(113,ahead+a,ahead+a+4,'#eee3ff',2.7);
  }
  if(n&&t-n*path.interval<.32){
    arc(100,0,360,s.checks[n-1].hit?'#67fff24d':'#ff76994d',12);
  }
  const lo=target-path.width,hi=target+path.width,ring=37+63*phase;
  arc(100,0,360,'#101328',8);
  arc(100,0,360,'#9086c0',1);
  arc(100,lo,hi,'#177c80',8);arc(100,lo,hi,cyan,2);
  arc(ring,hi,lo+360,'#ff7699',2.2);arc(ring,lo,hi,cyan,4);
  for(const edge of [lo,hi]){
    pen.save();pen.rotate(edge*rad);
    pen.fillStyle='#75fff759';pen.fillRect(-1,-106,2,106-ring);
    pen.fillStyle=cyan;pen.fillRect(-1.5,-108,3,16);pen.restore();
  }
  // Gold tug with flanking freight pods and twin plasma trails.
  pen.rotate(s.angle*rad);pen.translate(0,-100);
  for(const d of [-1,1]){
    pen.save();pen.scale(d,1);
    box(4,5,3,9+Math.sin(t*29)*2,'#ff7137');box(4,4,2,7,'#fff5ac');
    box(2,-2,8,7,ink);box(4,-5,4,10,orange);box(4,-4,3,6,'#ffe095');
    box(5,-3,2,2,s.kind%2?cyan:steel);
    pen.restore();
  }
  box(-4,-7,8,13,ink);box(-3,-8,6,12,'#ffb336');box(-2,-11,4,6,white);
  box(-2,-5,4,4,ink);box(-1,-5,2,3,cyan);box(-2,2,4,2,white);
  pen.restore();
}
