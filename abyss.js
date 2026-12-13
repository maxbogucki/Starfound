'use strict';
let sub;
function subBay(){
  const p=g.pelagos;
  if(!p?.city?.linked)return;
  const found=p.finds||0;
  popup('Bathyscaphe bay',`<div class="bay">
    <small>Petrel · ${samples(found)} / 3 discoveries</small>
    <p>Slip through the gaps, coast inside the glowing ring, then bring the sample back to the surface cradle.</p>
    ${diveSites.map((s,i)=>{
      const done=found&(1<<i);
      return canDive(p,i)?`<section style="--signal:${s.color}">
        <div class="bar"><strong>${s.name}</strong><small>${done?(p.records[i]?'Best '+p.records[i].toFixed(2)+'s':'Recovered'):s.seconds+' battery'}</small></div>
        <p>${s.route} · ${s.reward}</p>
        ${btn(done?'Dive again':'Dive →','launchSub:'+i,done?'':'primary')}
      </section>`:'<small>Third signal · recover both samples first</small>';
    }).join('')}
    ${btn('Back to port','close')}</div>`);
}
function launchSub(i){
  const craft=launchDive(g.pelagos,i);
  if(!craft)return;
  sub=craft;running=false;acc=0;clearControls();
  page('dive',`<header><div class="row">${btn('Ⅱ Pause','settings')}<b>Petrel</b></div><small>${diveSites[i].name}</small></header>
    <div id="depth"></div>
    <div class="controls row">
      <button data-key="KeyA" aria-label="West">←</button><button data-key="KeyD" aria-label="East">→</button>
      <button data-key="KeyW" aria-label="Rise">↑ Rise</button><button data-key="KeyS" aria-label="Dive">↓ Dive</button></div>`);
  diveHud();
  popup(diveSites[i].name,`<small>${diveSites[i].route} · ${sub.battery} battery</small>
    <p>Steer with arrows or WASD. Release to coast. Pass between the cyan edges. ${i===2?'The ray moves. Wait near the middle of the trench.':''}</p>
    <p>Slow inside the ring until the scan completes. Return to the striped cradle at the top and stop there.</p>
    <p>Thrust drains power faster. A tow recovers Petrel but leaves the sample behind. No tides pass.</p>
    ${btn('Cast off','pilot','primary')}${btn('Back to bay','leaveDive')}`,false);
}
function leaveDive(){
  crossing();subBay();
}
function diveHud(){
  const d=sub;
  const cue=nearTarget(d)?d.hold?(d.sample?'Docking':'Scanning')+' '+Math.floor(d.hold/.55*100)+'%':'Release controls':
    d.bump>d.time?'Rock · find a gap':d.sample?'Return ↑ to cradle':diveSites[d.i].name;
  $('#depth').innerHTML=`<span>${Math.round(d.z)} m</span><b>${cue}</b><span class="${d.battery<8?'bad':'gold'}">⚡ ${Math.ceil(d.battery)}</span>`;
}
function diveFinish(){
  running=false;clearControls();
  const d=sub,p=g.pelagos,site=diveSites[d.i],known=!!(p.finds&(1<<d.i));
  if(landDive(p,d)){
    save();tone(850,.7);
    popup(known?'Back in port':'Discovery recovered',`
      <small>${site.name} · ${d.time.toFixed(2)}s · ${Math.floor(d.battery)} battery left</small>
      <p>${known?'Best return · '+p.records[d.i].toFixed(2)+'s. Upgrades apply once.':site.reward}</p>
      ${p.finds===3?'<b>Two voices overlap. A third signal is moving below the vents.</b>':''}
      ${btn('See settlement','crossing','primary')}${btn('Return to bay','leaveDive')}`,false);
  }else{
    tone(160,.5);
    popup('Petrel recovered',`<p>${d.battery?'Winch engaged.':'Battery depleted.'} ${d.sample?'The sample slipped away during the tow.':'No discovery on this pass.'} Your outpost is unchanged.</p>
      ${btn('Retry dive','launchSub:'+d.i,'primary')}${btn('Back to bay','leaveDive')}${btn('See settlement','crossing')}`,false);
  }
}
function diveFrame(dt){
  acc+=dt;
  while(acc>=1/60){
    acc-=1/60;
    const before=sub.sample;
    diveStep(sub,keys,1/60);
    if(!before&&sub.sample)tone(660,.4);
    if(sub.status!=='out'){diveFinish();return}
  }
  diveHud();
}
const diveActions={subBay,launchSub,leaveDive,tow(){
  if(mode==='dive'&&running&&sub.status==='out'){sub.status='tow';diveFinish()}
}};

function ray(x,y,scale,t){
  pen.save();pen.translate(x,y);pen.scale(scale,scale);
  for(let i=-16;i<=16;i++){
    const k=Math.abs(i),flap=Math.sin(t*2)*k*.33;
    const h=Math.max(1,Math.ceil((16-k)*.55));
    box(i,k*.23+flap-h,1,h+1,'#4a337e');
    box(i,k*.23+flap-h,1,1,'#ffbaff');
    if(k%3===1)box(i,k*.23+flap-h*.6,1,1,cyan);
  }
  for(let n=0;n<11;n++)box(Math.sin(n*.35+t)*n*.34,n,1,1,'#e1adff');
  box(-2,-6,1,1,white);box(2,-6,1,1,white);
  pen.restore();
}
function diveArt(){
  const d=sub,w=scene.width,h=scene.height,t=d.time;
  const top=$('#depth').getBoundingClientRect().bottom*h/innerHeight;
  const bottom=$('.controls').getBoundingClientRect().top*h/innerHeight;
  const X=x=>w*(.5+x/200),Y=z=>top+(bottom-top)*z/125;
  const scale=Math.min(w/310,(bottom-top)/192,1.35);
  const sea=pen.createLinearGradient(0,top,0,bottom);
  ['#239caa','#12617c','#143762','#102049','#110f30'].forEach((c,i)=>sea.addColorStop(i/4,c));
  pen.fillStyle=sea;pen.fillRect(0,0,w,h);
  // Shafts of sunlight and distant basalt chimneys
  for(let n=0;n<9;n++){
    const x=w*(n*.14+.03*Math.sin(t*.3+n));
    pen.fillStyle='#83ffed0d';pen.beginPath();pen.moveTo(x,top);pen.lineTo(x+w*.06,top);
    pen.lineTo(x-w*.08,Y(93));pen.lineTo(x-w*.2,Y(96));pen.fill();
  }
  for(let n=0;n<31;n++){
    const x=n*w/30;
    const y=Y(87+17*Math.sin(n*2.61)+16*Math.sin(n*.54));
    box(x,y,Math.ceil(w/26),h-y,'#11173e77');
    box(x+2,y-2,Math.ceil(w/34),3,'#29588044');
  }
  for(let n=0;n<154;n++){
    const z=(n*32.123+125-(t*(1+n%4))%125)%125;
    box((n*37.43+w+Math.sin(t+n)*3)%w,Y(z),1+(n%11===0),1,n%3?'#aaffff55':'#b7f9ffac');
  }
  for(let n=0;n<13;n++){
    const x=(w*3+n*9+Math.cos(n)*7-t*10)%(w+65)-30,y=Y(26+Math.sin(n*.9+t)*3);
    box(x,y,5,2,'#15435e');box(x+5,y-1,2,4,'#15435e');box(x,y,1,1,cyan);
  }
  for(const b of shelves){
    let l=-100;
    for(const [r,next] of [...b.gaps,[100,100]]){
      const a=X(l),end=X(r),y=Y(b.top),height=Y(b.bottom)-y;
      box(a,y,end-a,height,'#0c1028');
      for(let x=a;x<end-2;x+=3){
        const cut=Math.sin(x*.32)*2;
        box(x,y+cut,3,Math.ceil(height*.4),x%9<4?'#213057':'#253960');
        box(x,y+cut,3,2,'#42839a');
        box(x,y+height-1,2,2+Math.floor(Math.sin(x*.7)**2*3),'#0b1028');
        if(Math.floor(x)%13<3){
          for(let k=0;k<6;k++)box(x+Math.sin(k*.3+t+x)*1.6,y-k,1,2,'#28ac9b');
          box(x+Math.sin(1.5+t+x)*1.6,y-6,2,2,'#b1f4ae');
        }
      }
      for(const edge of [a,end-2])box(edge,y,2,height,'#68ead9');
      l=next;
    }
  }
  for(let x=0;x<w;x+=3)box(x,Y(122)-Math.sin(x*.16)*2,3,h,'#080d24');
  // Fan corals, rising plumes and a bioluminescent floor.
  for(let j=0;j<25;j++){
    const u=((j*71)%197)-98,base=Y(122);
    if(Math.abs(u)<22||Math.abs(u-48)<14)continue;
    const x=X(u),len=(5+j%10)*scale;
    for(let k=-2;k<=2;k++){
      const tip=x+k*scale*3+Math.sin(t+j)*scale;
      pen.strokeStyle=j%2?'#713167':'#195878';pen.lineWidth=scale*1.8;
      pen.beginPath();pen.moveTo(x,base);pen.lineTo(tip,base-len+Math.abs(k)*2);pen.stroke();
      box(tip-1,base-len+Math.abs(k)*2,2,2,j%2?'#f890cf':'#58f0ef');
    }
  }
  for(let j=0;j<26;j++){
    const v=(j*7+t*4)%23;
    box(X(48+6*Math.cos(j+v*.3)),Y(112-v),2,2,'#ffb95c80');
  }
  const dock=Y(5);
  box(X(-11),dock,w*.11,5,ink);
  for(let j=-10;j<11;j+=4)box(X(j),dock,w*.01,3,orange);
  for(const side of [-1,1])box(X(side*11)-1,dock,3,8,cyan);
  const target=diveTarget(d),gx=X(target.x),gy=Y(target.z);
  const color=d.sample?cyan:diveSites[d.i].color;
  const halo=pen.createRadialGradient(gx,gy,0,gx,gy,26*scale);
  halo.addColorStop(0,color+'66');halo.addColorStop(1,color+'00');
  pen.fillStyle=halo;pen.fillRect(gx-30*scale,gy-30*scale,60*scale,60*scale);
  if(!d.sample){
    if(d.i===2)ray(gx,gy,scale,t);
    else for(let k=-3;k<=3;k++){
      const x=gx+k*3*scale,base=gy+9*scale;
      const len=(10+Math.cos(k*4+t)*4)*scale;
      box(x,base-len,2,len,d.i?'#f8754c':'#23b5ac');
      box(x-1,base-len,4,4,color);
    }
  }
  pen.save();pen.strokeStyle=color;pen.lineWidth=1.6;pen.setLineDash([4,3]);pen.lineDashOffset=-t*5;
  pen.beginPath();pen.ellipse(gx,gy,w*.05,Y(10)-top,0,0,Math.PI*2);pen.stroke();pen.restore();
  const x=X(d.x),y=Y(d.z);
  for(let n=0;n<8;n++){
    const age=(n*.14+t*.92)%1;
    box(x-(13+age*18)*scale*d.heading,y-(age*age*8+Math.sin(n*3+t)*2)*scale,2,2,'#b8fffb88');
  }
  pen.save();pen.translate(x,y);pen.scale(scale*d.heading,scale);pen.rotate(d.vz*.009);
  pen.fillStyle='#fffbba27';pen.beginPath();pen.moveTo(6,0);pen.lineTo(43,-12);pen.lineTo(43,12);pen.fill();
  box(-12,-4,21,9,ink);box(-10,-6,16,13,ink);box(-9,-5,15,11,orange);
  box(-7,-7,8,3,white);box(-11,-3,4,7,steel);box(-14,-4,2,9,white);
  box(-6,5,13,2,steel);box(0,-4,9,9,ink);box(1,-3,7,7,cyan);box(2,-2,3,2,white);
  box(9,-1,2,3,'#fff899');box(-8,-2,5,2,ink);
  if(d.sample)box(-6,6,7,4,diveSites[d.i].color);
  pen.restore();
  if(d.hold>0){box(x-13,y-15,26,4,ink);box(x-12,y-14,24*d.hold/.55,2,cyan)}
}
