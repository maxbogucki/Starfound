'use strict';
let scout=null;
const partners=[
  {id:'lumen',name:'Lumen Guild',offer:'Free escorts on Lantern Arc. Save 2 alloy going out or 1 part returning. 2 sols to recharge. Rill gets 4 kits for 2 Pelagos parts every 3 orbits.'},
  {id:'swift',name:'Swift Union',offer:'Reopen terminals in 1 sol on either route. Escorts still cost extra. Rill gets 2 kits for 4 Aurelia food every orbit.'}
];
function chartTitle(){
  const partner=partners.find(a=>a.id===g.pelagos.pact);
  return partner?'Rill · '+partner.name:'Star chart · '+samples(chartBits(g))+'/3 bearings';
}
function chart(){
  if(mode==='scout')crossing();
  const bits=chartBits(g),fix=starFix(g),p=g.pelagos;
  if(!scoutMask(g))return;
  const partner=partners.find(a=>a.id===p.pact);
  const signal=!fix?'The song below Pelagos points to a star. Scout two bearings to locate it and a third to confirm.':
    !fix.confirmed?'Intersection found. Take the final bearing to confirm Rill.':
    'Rill confirmed · '+fix.x+' east, '+(-fix.y)+' north. '+(partner?partner.name+' is your partner.':'Two trading houses answer your call.');
  popup(fix?.confirmed?'Rill system':'Hidden signal',`<div class="atlas">
    ${expedition?'<small>Practice · progress resets on exit</small>':''}
    <canvas width="420" height="180" id="atlas" aria-label="Star chart with ${samples(bits)} bearings"></canvas>
    <p>${signal}</p>
    ${baselines.map((b,i)=>btn('<span style="color:'+b.color+'">0'+(i+1)+' '+b.name+'</span><span>'+(!(scoutMask(g)&(1<<i))?'Dive · '+b.source:bits&(1<<i)?'✓ Replay':'Scout →')+'</span>',(scoutMask(g)&(1<<i))?'scout:'+i:'subBay')).join('')}
    ${partner?btn(g.rill?'Visit '+moons[g.rill.site].name:'Settle Rill','destination','primary'):''}
    ${fix?.confirmed?btn(p.pact?chartTitle():'Choose trade partner','pacts',partner?'':'primary'):''}
    ${expedition?btn('Reset practice','deck'):btn('Back to Pelagos','crossing')}
  </div>`);
  drawAtlas(bits,fix);
}
function drawAtlas(bits,fix){
  const c=$('#atlas').getContext('2d');
  c.fillStyle='#080d24';c.fillRect(0,0,420,180);
  for(let i=0;i<180;i++){
    c.fillStyle=i%4?'#7281aa':'#fdf9df';
    c.fillRect(i*173%420,(i*i*3+i*7)%179,1.4,1.4);
  }
  c.translate(210,86);
  c.strokeStyle='#26335b';c.lineWidth=1;
  for(let i=1;i<7;i++){
    c.beginPath();c.arc(0,0,i*34,0,Math.PI*2);c.stroke();
  }
  c.font='bold 13px monospace';
  baselines.forEach((b,i)=>{
    const a=sightLine(i),lit=bits&(1<<i);
    c.fillStyle=c.strokeStyle=lit?b.color:'#7d86a7';
    c.fillRect(a.x-3,a.y-3,6,6);
    c.fillText('0'+(i+1),a.x+(a.x<0?-27:10),a.y+4);
    if(lit){
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(a.x+300*a.dx,a.y+300*a.dy);c.stroke();
    }
  });
  if(fix){
    c.translate(fix.x,fix.y);c.shadowColor='#ffd490';c.shadowBlur=12;c.fillStyle='#ffdeaa';
    c.fillText(fix.confirmed?'✦ RILL':'?',-4,-10);
    c.fillRect(-7,-1,14,2);c.fillRect(-1,-7,2,14);c.fillRect(-3,-3,6,6);
  }
}
function pacts(){
  if(!starFix(g)?.confirmed)return;
  const chosen=g.pelagos.pact;
  popup(expedition?'Practice pact':'Rill · trade pact',`<div class="atlas">
    <p>${chosen?'Your active partner':expedition?'Try one partner. Reset at Flight Deck to try the other.':'One permanent partner per expedition. Existing cooldowns stay unchanged.'}</p>
    ${partners.map((a,i)=>chosen&&chosen!==a.id?'':'<section><b>'+a.name+'</b><p>'+a.offer+'</p>'+(!chosen?btn('Review agreement','contract:'+i):'')+'</section>').join('')}
    ${chosen?btn(g.rill?'Visit habitat':'Settle Rill','destination','primary')+btn('Load convoy','book'):''}${btn('Star chart','chart')}</div>`);
}
function contract(i){
  const a=partners[i];
  if(!a||!starFix(g)?.confirmed||g.pelagos.pact)return;
  popup(a.name,`<p>${a.offer}</p><p>${expedition?'Temporary until you return to Flight Deck.':'Permanent for this expedition. The other offer closes when you sign.'}</p>
    ${btn('Keep comparing','pacts')}${btn('Sign with '+a.name,'sign:'+i,'primary')}`,false);
}
function launchScout(i){
  const mission=startScout(g,i);
  if(!mission)return;
  scout=mission;running=false;clearControls();acc=0;
  const b=baselines[i];
  page('scout',`<header><div class="row">${btn('Ⅱ Pause','settings')}<b>${b.name}</b></div></header>
    <div id="fixHud"></div><div class="controls row">
    <button data-key="KeyA" aria-label="Left">←</button><button data-key="KeyD" aria-label="Right">→</button>
    <button data-key="KeyW">↑ Up</button><button data-key="KeyS">↓ Down</button></div>`);
  popup(b.name,`<small>${b.source} · ${b.limit}s</small>
    <p>Use arrows, WASD or touch. Guide the gold scout into the glowing circle, then coast at speed 13 or less for 0.75s. ${b.drift?'The first buoy drifts.':''}</p>
    <p>The white cross estimates where you’ll coast to a stop. Lock both stations. Avoid the red core and stay inside the dashed rim. A recall costs no supplies.</p>
    ${btn('Launch scout','pilot','primary')}${btn('Star chart','chart')}`,false);
}
function scoutFrame(dt){
  acc+=dt;
  while(acc>=1/60&&running){
    const stage=scout.stage;
    scoutStep(scout,keys,1/60);acc-=1/60;
    if(stage!==scout.stage)tone(600,.3);
    if(scout.status==='search')continue;
    running=false;
    if(recordFix(g,scout)){
      save();tone(860,.5);chart();return;
    }
    const reason={eclipse:'Lost in shadow. Give the core a wider berth.',drift:'Outside the rim. Release earlier to coast.',timeout:'Signal faded. Try a diagonal approach.'};
    popup('Scout recovered','<p>'+reason[scout.status]+'</p>'+btn('Retry','scout:'+scout.i,'primary')+btn('Star chart','chart'),false);
  }
}
const chartActions={chart,pacts,contract,scout:launchScout,
  demoScout(){if(expedition){g.pelagos.finds=7;crossing();chart()}},
  sign(i){if(signPact(g,partners[i]?.id)){save();crossing();pacts()}}
};

function scoutArt(){
  const s=scout,b=baselines[s.i],target=scoutTarget(s),hud=$('#fixHud');
  const speed=Math.hypot(s.vx,s.vy),near=Math.hypot(s.x-target.x,s.y-target.y)<=12;
  const hint=near?(speed>13?'Slow down':'Lock '+Math.floor(s.lock/.75*100)+'%'):s.stage?'02 · Station':'01 · Buoy';
  const status=hint+'  /  Speed '+Math.ceil(speed)+'  /  '+Math.max(0,b.limit-s.t).toFixed(1)+'s';
  if(hud.textContent!==status)hud.textContent=status;
  const w=scene.width,h=scene.height,px=h/innerHeight;
  const top=hud.getBoundingClientRect().bottom*px,bot=$('.controls').getBoundingClientRect().top*px;
  const scale=Math.min(w,bot-top)/212,t=still?0:s.t;
  pen.save();
  pen.translate(w/2,(top+bot)/2);pen.scale(scale,scale);
  const shade=pen.createRadialGradient(0,0,0,0,0,161);
  shade.addColorStop(0,'#89394f');shade.addColorStop(.23,'#352043');
  shade.addColorStop(.55,'#192049');shade.addColorStop(1,'#070b21');
  pen.fillStyle=shade;pen.fillRect(-800,-800,1600,1600);
  for(let i=0;i<450;i++){
    const x=i*131.8%440-220,y=i*i*1.31%420-210;
    box(x,y,i%9?.6:1.3,1,i%5?'#b8d4fc88':white);
  }
  function orbit(x,y,r,color,width=1,start=0,end=Math.PI*2){
    pen.beginPath();pen.arc(x,y,r,start,end);
    pen.strokeStyle=color;pen.lineWidth=width;pen.stroke();
  }
  pen.setLineDash([3,3]);orbit(0,0,98,Math.hypot(s.x,s.y)>89?'#ff696c':'#a7baf0');
  for(const r of [36,57,78])orbit(0,0,r,'#8caeee3b',.6);
  pen.setLineDash([]);
  for(let i=0;i<30;i++){
    const a=i*2.4+t*(1+i%4)*.4;
    orbit(0,0,18+i*.38,i%2?'#ffc37280':'#fa487a77',.8,a,a+.7);
  }
  pen.beginPath();pen.arc(0,0,17,0,Math.PI*2);pen.fillStyle='#09081b';pen.fill();
  orbit(0,0,17,'#ff5f61',2);orbit(0,0,15,'#ffbd82',.8);
  if(!s.stage){
    const [x,y]=b.end;orbit(x,y,5,b.color+'88');box(x-1,y-1,2,2,b.color);
  }
  const {x,y}=target;
  pen.setLineDash([1,3]);pen.beginPath();pen.moveTo(s.x,s.y);pen.lineTo(x,y);
  pen.lineWidth=1;pen.strokeStyle=b.color;pen.stroke();pen.setLineDash([]);
  orbit(x,y,12,b.color,1.3);orbit(x,y,14+Math.sin(t*4),b.color+'60');
  if(s.lock)orbit(x,y,15,white,2.4,-Math.PI/2,-Math.PI/2+2*Math.PI*s.lock/.75);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+t*.5;
    box(x+12*Math.cos(a)-1,y+12*Math.sin(a)-1,2,2,white);
  }
  // A small cross marks the coasting point without further thrust or gravity.
  const cx=s.x+s.vx/1.85,cy=s.y+s.vy/1.85;
  if(speed>5){box(cx-2,cy,5,1,white);box(cx,cy-2,1,5,white)}
  pen.translate(s.x,s.y);
  pen.rotate(speed>1?Math.atan2(s.vy,s.vx)+Math.PI/2:0);
  box(-8,-2,16,6,ink);box(-7,-1,14,3,orange);
  for(const d of [-1,1]){
    box(d*6-1,-3,2,7,white);
    if(running&&Object.keys(keys).length)box(d*6-1,4,2,4+Math.sin(t*37),cyan);
  }
  box(-3,-5,6,10,ink);box(-2,-6,4,10,'#ffc04e');box(-1,-4,2,3,white);box(-1,0,2,2,steel);
  pen.restore();
}
