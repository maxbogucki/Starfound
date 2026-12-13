'use strict';
let ferry=null;
function destination(){
  if(!rillLine(g))return;
  if(g.rill){habitat();return}
  if(mode==='ferry')crossing();
  popup('Orbit Rill',`<div class="ringMenu">
    <small>${expedition?'Practice · ':''}One habitat · choose a moon</small>
    ${moons.map((m,i)=>`<button data-act="approach:${i}"><canvas width="72" height="72"></canvas><span><b>${m.name}</b><br>${m.sky}<br>${i?'Long eclipse · rich gardens':'Bright orbit · dry gardens'}</span></button>`).join('')}
    <p>Deliver a founding crew. Four sockets must feed and power 16 people for a full cycle. Your first successful docking fixes the location.</p>
    ${btn('Back to chart','chart')}</div>`);
  modal.querySelectorAll('canvas').forEach((c,i)=>c.getContext('2d').drawImage(moonDisc(i),0,0,72,72));
}
function approach(i){
  const q=rillQuote(g,i),l=q.line;
  if(!l)return;
  const m=moons[i],before=g.rill;
  const after=structuredClone(g);
  if(!q.block){
    if(l.unit==='food')after.colonies[0].food-=l.price;
    else after.pelagos.city.stock-=l.price;
  }
  const risk=l.unit==='food'&&!q.block?outlook(after):null;
  const warning=risk&&(risk.shortage.some(Boolean)||risk.pause.some(Boolean));
  popup(m.name,`<div class="ringMenu">
    <small>${expedition?'Practice · ':''}${l.name} · ${l.source} → Rill</small>
    <p>${before?'Supply run':'First dock · 4 crew and 4 starter kits'}<br><b>+${l.kits} kits</b> for ${l.price} ${l.label} · ${q.stock} available. Reload takes ${l.wait} orbit${l.wait===1?'':'s'}.</p>
    <p>Array output · ${m.light.join(' / ')}<br>Garden · ${m.yield} food per orbit</p>
    ${warning?'<p class="bad">Kepler shortage or trade pause projected within 64 sols. Check Outlook before sending.</p>':''}
    <p>Hold ↓ to lower orbit and catch up, ↑ to rise and fall back. Follow the cues. Coast onto the mint track and hold D to latch.</p>
    ${q.block?'<p class="bad">'+q.block+'</p>':'<small>Only docking spends cargo</small>'}
    ${btn(before?'Fly supplies':'Fly founding crew','flyRing:'+i,'primary',!!q.block)}
    ${btn('Manual · earn 1 bonus kit','manualRing:'+i,'',!!q.block)}
    ${btn(before?'Return to habitat':'Compare moons','destination')}</div>`);
}
function manualRing(i){
  popup('Precision latch',`<p>Fly without steering cues. If the port is ahead, lower your orbit. If behind, raise it. Return to lane 68 and coast before latching.</p>
    <p>Hold D or Latch inside 13° and 5 lanes at drift 9 or less. A gold lock within 5°, 2.5 lanes and drift 5 recovers one extra kit from the port.</p>
    <p>One Bioloop uses the hub heat exchanger to add 1 power and 2 food. It costs 3 kits to build.</p>
    ${btn('Fly manual','flyRing:'+i+':1','primary')}${btn('Back','approach:'+i)}`);
}
function flyRing(i,manual=0){
  const flight=launchFerry(g,i,manual===1);
  if(!flight){destination();return}
  ferry=flight;
  running=true;clearControls();acc=0;
  page('ferry',`<header><div class="row">${btn('Ⅱ Pause','settings')}<b>${moons[i].name}</b></div></header>
    <div id="match"></div><div id="burnCue"></div>
    <div class="controls row"><button data-key="KeyS">↓ Lower</button><button data-key="KeyW">↑ Raise</button><button data-key="KeyD">Latch · D</button></div>`);
}
function ferryFrame(dt){
  acc+=dt;
  while(acc>=1/60&&running){
    ferryStep(ferry,keys,1/60);acc-=1/60;
    if(ferry.status==='flying')continue;
    running=false;
    const i=ferry.i,first=!g.rill;
    if(berthFerry(g,ferry)){
      save();tone(840,.55);habitat();
      const line=rillLine(g);
      popup(first?'First orbit':'Supply docked',`<small>${moons[i].name} · ${ferry.time.toFixed(1)} seconds</small>
        <p>${line.name} delivered ${line.kits} kits. ${ferry.bonus?'Precision salvage +1 kit. ':''}${line.source} spent ${line.price} ${line.label}. You have ${g.rill.kits} kits.</p>
        ${first?'<p>Choose an empty socket. Start with an array and a garden. Add quarters when you can support more crew.</p>':''}
        ${btn('Open habitat','close','primary')}`,false);
    }else{
      const why=ferry.status==='outside'?'You crossed the red limit. Release a little earlier to coast.':ferry.status==='late'?'Port window closed. Match the gold ship to the mint port.':'The supply offer changed.';
      popup('Crew recovered',`<p>${why} All supplies returned.</p>${btn('Retry','flyRing:'+i+':'+Number(ferry.manual),'primary')}${btn('Back','destination')}`,false);
    }
  }
}
function habitat(){
  const h=g.rill;
  if(!h||!rillLine(g))return;
  running=false;clearControls();
  const b=ringBudget(h),plan=ringPlan(h),risk=plan.find(x=>x.risk);
  const hint=risk?risk.risk+' on orbit '+risk.orbit:b.cycle<0?'Add an array · power shortfall':b.margin<0?'Add a garden · food shortfall':b.beds<16?'Add quarters for 16 crew':h.founded?'Habitat established · orbit '+h.founded:'Stable at 16 · '+h.streak+'/4 orbits';
  page('habitat',`<header><div class="row">${btn(expedition?'← Deck':'← Pelagos',expedition?'deck':'crossing')}<b>${moons[h.site].name}</b></div></header>
    <div id="orbitalStats">${stat('Crew',h.pop+'/'+b.beds)}${stat('Charge',h.charge+' '+signed(b.power))}${stat('Food',h.food+' '+signed(b.food))}${stat('Kits',h.kits)}</div>
    <section class="ringDock"><div class="bar"><small>${expedition?'Practice · ':''}Orbit ${h.orbit} · ${rillLine(g).name}</small><b class="${risk?'bad':''}">${hint}</b></div>
    <div class="sockets">${h.modules.map((m,j)=>btn((j+1)+' '+(units[m]||'+'),'socket:'+j,m===null?'':'on')).join('')}</div>
    <div class="row">${btn('Forecast','orbitalPlan')}${btn(h.ready>h.orbit?'Supply +'+(h.ready-h.orbit):'Supply','approach:'+h.site)}${btn('Orbit →','orbitTurn','primary')}</div></section>`);
}
function socket(j){
  const h=g.rill,moon=moons[h.site];
  const details=['Output '+moon.light.join('/'),moon.yield+' food · −1 power','12 extra beds · −1 power','+1 power · +2 food · one per hub'];
  popup('Socket '+(j+1),`<div class="ringMenu"><small>${h.modules[j]===null?'Build':'Refit'} · ${h.kits} stored</small>
    ${units.map((u,m)=>{
      const copy=structuredClone(h),ok=refitRing(copy,j,m);
      const b=ringBudget(copy);
      return btn(u+' · '+kitCost(h,j,m)+(kitCost(h,j,m)===1?' kit · ':' kits · ')+details[m]+(ok?'<br>Cycle power '+signed(b.cycle)+' · Full food '+signed(b.margin):''),'fit:'+j+':'+m,'',!ok);
    }).join('')}
    <p>The hub draws 1 power. Keep occupied quarters. Bioloop uses one extra kit. Any change restarts the stability count.</p>
    ${btn('Back','close')}</div>`);
}
function orbitalPlan(){
  const h=g.rill,b=ringBudget(h);
  popup('Four orbits',`<div class="ringMenu"><small>Cycle power ${signed(b.cycle)} · Food at 16 ${signed(b.margin)} / orbit</small>
    <div class="tidetable"><b>Orbit</b><b>Crew</b><b>Charge</b><b>Food</b>
    ${ringPlan(h).map(x=>'<span>'+x.orbit+'</span><span>'+x.pop+'</span><span>'+x.charge+'</span><span>'+x.food+'</span>'+(x.risk?'<strong class="bad">'+x.risk+'</strong>':'')).join('')}</div>
    <p>Hold 16 crew for four orbits with both margins at zero or higher. Charge caps at 8 and food at 16. Blackouts stop gardens. Shortages cost two crew. Local orbits leave Kepler and Pelagos clocks unchanged.</p>
    ${btn('Back to habitat','close','primary')}</div>`);
}
const orbitActions={manualRing,destination,approach,flyRing,socket,orbitalPlan,
  demoRing(){if(expedition){g.pelagos.finds=7;g.pelagos.fixes=7;crossing();pacts()}},
  fit(j,m){if(refitRing(g.rill,j,m)){save();habitat();tone(580)}},
  orbitTurn(){
    const was=g.rill.founded;
    ringTurn(g.rill);save();habitat();
    if(!was&&g.rill.founded){
      tone(740,.65);
      popup('A new home',`<p>16 residents completed a full cycle above ${moons[g.rill.site].name}. The habitat is self-sufficient. You can keep operating the station.</p>${btn('View habitat','close','primary')}`);
    }
  }
};

// A cached pixel surface keeps the moons identical in the selector and in orbit.
const discs=[];
function moonDisc(i){
  if(discs[i])return discs[i];
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d');
  for(let y=-64;y<64;y++)for(let x=-64;x<64;x++){
    const z=Math.sqrt(63*63-x*x-y*y);
    if(!Number.isFinite(z))continue;
    const wave=Math.sin(x*.12+Math.sin(y*.25)+z*.16)+Math.cos(x*.061-y*.18);
    const belt=Math.sin(y*.32+wave*1.5+x*.07);
    const ice=i&&(Math.abs(y)>(40+wave*5)||Math.abs(wave)<.06);
    const lit=(z*.42-x*.67-y*.6)/64;
    const l=lit<-.07?13+wave*2:Math.min(92,34+lit*32+belt*7+wave*6+(ice?24:0));
    ctx.fillStyle='hsl('+(i?(ice?183:202+Math.floor(wave*9)):Math.floor(18+wave*6+belt*5))+' 70% '+(Math.round(l/4)*4)+'%)';
    ctx.fillRect(x+64,y+64,1,1);
  }
  discs[i]=c;return c;
}
function orbitalHub(h){
  const colors=['#6684ff','#71efab','#ffc06d','#e2aaff'];
  for(let j=0;j<4;j++){
    const m=h.modules[j];
    pen.save();pen.rotate(j*Math.PI/2);
    box(-5,-56,10,43,ink);box(-3,-55,6,40,steel);box(0,-54,2,36,white);
    pen.translate(0,-56);pen.rotate(-j*Math.PI/2);
    box(-17,-12,34,24,ink);box(-15,-10,30,20,steel);box(-13,-8,26,16,ink);
    if(m===0){
      for(let x=-2;x<=2;x++)for(let y=-1;y<2;y++)box(5*x-2,y*5-2,4,4,y===0?'#99ceff':colors[m]);
    }else if(m===1){
      for(let x=-10;x<=10;x+=5){
        const height=13-Math.abs(x)*.5;
        box(x-2,6-height,4,height,colors[m]);box(x-2,6-height,4,3,white);
      }
    }else if(m===2){
      for(let x=-1;x<=1;x++){box(x*8-3,-7,6,14,white);box(x*8-3,-3,6,7,colors[m]);box(x*8-2,0,4,2,ink)}
    }else if(m===3){
      for(const x of [-8,0,8]){
        box(x-3,-6,6,12,colors[m]);box(x-2,-4,4,8,ink);box(x-1,-3,2,6,cyan);
      }
    }else{box(-5,-1,10,2,steel);box(-1,-5,2,10,steel)}
    pen.restore();
  }
  box(-13,-14,26,28,ink);box(-10,-12,20,24,white);box(-8,-8,16,16,steel);
  box(-6,-4,12,8,h.founded?'#ffbb56':cyan);box(-4,-2,8,4,ink);
}
function orbitArt(){
  const fly=mode==='ferry',f=ferry,h=g.rill,i=fly?f.i:h.site;
  const w=scene.width,v=scene.height,px=v/innerHeight;
  const top=$(fly?'#match':'#orbitalStats'),base=$(fly?'.controls':'.ringDock');
  if(fly){
    const aim=68-Math.max(-19,Math.min(19,.48*f.gap)),error=aim-f.radius-.18*f.velocity;
    const cue=f.manual?(goldReady(f)?'GOLD · D':dockable(f)?'LATCH · D':'Drift '+Math.ceil(Math.abs(f.velocity))):
      dockable(f)?'LATCH · D':Math.abs(error)<2.5?'COAST':error<0?'↓ LOWER':'↑ RAISE';
    const label=(f.manual?(f.gap>0?'Ahead ':'Behind '):'Gap ')+Math.ceil(Math.abs(f.gap))+'° · Lane '+Math.round(f.radius)+' / 68 · '+Math.max(0,26-f.time).toFixed(1)+'s';
    if(top.textContent!==label)top.textContent=label;
    const marker=$('#burnCue');
    if(marker.textContent!==cue)marker.textContent=cue;
    marker.style.color=goldReady(f)?'#ffcb60':f.notice>f.time?'#ffae8b':cyan;
  }
  const a=top.getBoundingClientRect().bottom*px,b=base.getBoundingClientRect().top*px;
  const scale=Math.min(w,Math.max(1,b-a))/(fly?220:179);
  pen.save();pen.imageSmoothingEnabled=false;
  const sky=pen.createLinearGradient(0,0,w,v);
  sky.addColorStop(0,'#080b22');sky.addColorStop(.55,i?'#14324d':'#392039');sky.addColorStop(1,'#08091e');
  pen.fillStyle=sky;pen.fillRect(0,0,w,v);
  for(let k=1;k<280;k++)box((k*171.33)%w,(k*k*1.773)%v,1,k%18?1:2,k%3?'#9ba8d088':white);
  pen.translate(w/2,(a+b)/2);pen.scale(scale,scale);
  if(!fly){
    pen.drawImage(moonDisc(i),-131,-73,148,148);
    pen.translate(12,0);
    pen.lineWidth=3;pen.strokeStyle=ink;pen.beginPath();pen.arc(0,0,56,0,Math.PI*2);pen.stroke();
    pen.strokeStyle=steel;pen.lineWidth=1;pen.stroke();orbitalHub(h);
    pen.restore();return;
  }
  $('#burnCue').style.top=((a+b)/2/px)+'px';
  pen.drawImage(moonDisc(i),-32,-32,64,64);
  const rad=Math.PI/180,port=(f.time*moons[i].rate-90)*rad,angle=port-f.gap*rad;
  function lane(r,color,width,start=0,end=2*Math.PI){
    pen.beginPath();pen.arc(0,0,r,start,end);pen.lineWidth=width;pen.strokeStyle=color;pen.stroke();
  }
  pen.setLineDash([2,3]);lane(38,'#ff786c',1);lane(98,'#ff786c',1);pen.setLineDash([]);
  lane(68,'#93acc8',.75);lane(f.radius,'#ffae6199',1);
  lane(68,'#58ffdc55',10,port-13*rad,port+13*rad);
  lane(68,cyan,2,port-13*rad,port+13*rad);
  pen.save();pen.rotate(port);
  box(51,-2,34,4,ink);box(52,-1,32,2,white);
  for(const x of [51,78]){
    box(x,-9,7,18,ink);for(let j=-7;j<=5;j+=4)box(x+1,j,5,3,'#7b98ff');
  }
  box(63,-6,10,12,ink);box(65,-4,6,8,cyan);pen.restore();
  pen.rotate(angle);pen.translate(f.radius,0);
  box(-7,-5,14,9,ink);box(-6,-4,12,6,orange);box(-3,-5,6,12,'#ffcd61');
  box(-2,2,4,3,white);box(-2,-2,4,3,ink);
  for(const x of [-5,4])box(x,-8,2,4,cyan);
  pen.restore();
}
