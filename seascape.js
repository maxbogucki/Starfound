'use strict';
// Draw the gas giant and its broken rings once per viewport.
let seasky;
function highSky(w,h){
  if(seasky?.width===w&&seasky.height===h)return seasky;
  const sky=document.createElement('canvas');
  sky.width=w;sky.height=h;
  const ctx=sky.getContext('2d'),r=Math.min(w*.24,h*.21),cx=w*.68,cy=h*.32;
  const grad=ctx.createLinearGradient(0,0,0,h*.69);
  ['#090f35','#233779','#805c95','#f79892','#ffda95'].forEach((c,j)=>grad.addColorStop(j/4,c));
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  for(let n=0;n<340;n++){
    ctx.fillStyle=n%4?'#d9efffa0':'#fff7d7';
    ctx.fillRect(n*83.31%w,n*n*11.37%(h*.51),n%13?1:2,1);
  }
  function rings(front){
    ctx.save();ctx.translate(cx,cy);ctx.rotate(-.31);
    for(let k=0;k<15;k++){
      if(k===5||k===6||k===12)continue;
      ctx.strokeStyle=['#fff8d3a0','#f6c6a582','#ffeab78c','#d88b9dcc'][k%4];
      ctx.beginPath();
      const radius=r*(1.26+k*.049);
      ctx.ellipse(0,0,radius,radius*.2,0,front?0:Math.PI,front?Math.PI:Math.PI*2);
      ctx.stroke();
    }
    ctx.restore();
  }
  rings(false);
  for(let y=-Math.floor(r);y<=r;y++){
    const width=Math.floor(Math.sqrt(r*r-y*y));
    for(let x=-width;x<=width;x++){
      const z=Math.sqrt(Math.max(0,r*r-x*x-y*y));
      const band=Math.floor(y*.5+x*.12+z*.08+Math.sin(.12*x+y*.22));
      const light=(z-x*.65-y*.6)/r;
      const l=Math.max(15,42+light*23+Math.sin(band*2)*4);
      ctx.fillStyle='hsl('+(light<.1?249:26+13*Math.cos(band))+',75%,'+l+'%)';
      ctx.fillRect(Math.round(cx+x),Math.round(cy+y),1,1);
    }
  }
  rings(true);
  seasky=sky;
  return sky;
}
function ocean(t){
  const w=scene.width,h=scene.height,sea=Math.round(h*.65);
  pen.drawImage(highSky(w,h),0,0);
  const drift=mode==='survey'?survey.time*13:0;
  for(let layer=0;layer<3;layer++){
    for(let x=0;x<w;x+=2){
      const q=x+drift*(layer+1)*.3;
      const ridge=.55*Math.sin(q*.026+layer*2)+.15*Math.cos(q*.074)+.07*Math.sin(q*.34);
      const height=Math.floor(h*(.018+Math.max(0,ridge)*(.19-layer*.045)));
      box(x,sea-height,2,height,['#ad7384','#694d76','#30365d'][layer]);
    }
  }
  box(0,sea,w,h-sea,'#134965');
  for(let y=sea;y<h;y+=2){
    const pct=(y-sea)/(h-sea);
    box(0,y,w,2,'hsl('+(172+35*pct)+',62%,'+(42-26*pct)+'%)');
    const off=Math.sin(y*581+t)*w*.04;
    box(w*.68+off-w*.08,y,w*(.07+.12*Math.sin(y*7)**2),1,y%5?'#ffd59188':'#ffedd2');
  }
  for(let j=0;j<180;j++)box(((j*53.17+t*3-drift+w*8)%w),sea+j*17.27%(h-sea),2+j%9,1,j%3?'#c1fff95c':'#12224f55');
  if(mode==='survey'){drawSkimmer(w,h);return}
  const p=g.pelagos,c=p?.city;
  if(!c)return;
  const y=h*.604,scale=Math.min(w/300,h/205,1.55);
  const power=!tideBudget(p).dark;
  const pierY=Math.min(h*.74,h*(1-174/innerHeight));
  if(c.site===0){
    for(let x=0;x<w;x+=2)box(x,y+1,2,h*.123+Math.sin(x*.12)*6,'#343053');
  }
  if(p.finds&4){
    for(let j=0;j<3;j++)ray(w*(.2+.12*j+.09*Math.sin(t*.31+j)),h*(.32+.04*Math.sin(t+j)),scale*(j===1?1.2:.72),t+j);
  }
  box(w*.035,y,w*.93,4,ink);box(w*.035,y,w*.93,1,'#ffc475');
  c.plots.forEach((m,j)=>{
    const x=w*(.12+j*.152);
    pen.save();pen.translate(x,y);pen.scale(scale,scale);
    for(const k of [-12,12])box(k,2,3,28,ink);
    if(m===1||m===2)building(m===1?1:3,0,0,t,power);
    if(m===0){
      box(-3,-33,6,33,ink);box(-2,-33,3,33,white);
      pen.translate(0,-34);pen.rotate(t*2);
      for(let i=0;i<3;i++){pen.rotate(2*Math.PI/3);box(-2,-18,4,18,ink);box(-1,-17,2,16,white);box(-1,-17,2,4,orange)}
      box(-2,-2,5,5,orange);
    }
    if(m===3){
      for(let i=0;i<7;i++){
        box(i-10,-7*(i+1),20-2*i,7,ink);
        box(i-8,-7*(i+1),16-2*i,4,power?cyan:steel);
      }
      if(c.linked)box(-1,-h,2,h-49,'#8bffedbf');
      box(-3,-54,6,6,power?white:steel);
    }
    pen.restore();
  });
  if(p.finds&1){
    for(let j=0;j<9;j++){
      const x=w*(.06+j*.032),cy=Math.max(h*.685,pierY)+Math.sin(j+t*2)*2;
      box(x-5,cy,10,2,ink);box(x-4,cy-2,8,2,'#3eaaa6');
      for(let k=-1;k<=1;k++){box(x+k*3,cy-7+k*2,1,7-k*2,'#177474');box(x+k*3-1,cy-8+k*2,3,3,cyan)}
    }
  }
  if(p.finds&2){
    for(let j=0;j<3;j++){
      const x=w*(.72+j*.08),cy=Math.max(h*.69,pierY+3);
      box(x-9,cy-4,18,5,ink);box(x-5,cy-13,10,10,steel);box(x-4,cy-11,8,6,orange);
      for(let k=0;k<5;k++)box(x+Math.sin(k*5+t*2)*3,cy-14-(k*4+t*7)%19,2,2,'#ffdc95');
    }
  }
}
function drawSkimmer(w,h){
  const s=survey,x=w*.22,y=a=>h*(.79-a*.0055),scale=Math.min(w/305,h/235,1.35);
  const colors=['#ffe1a1','#7effec'];
  for(let j=0;j<6;j++){
    const at=x+(scanTime(j)-s.time)*w*.31;
    if(at<0||at>w+8)continue;
    lanes(j).forEach((level,k)=>{
      const top=y(level+10),size=h*.11,tint=colors[k];
      box(at-6,top,12,size,'#10143788');
      for(const dy of [0,size]){
        box(at-8,top+dy-2,16,5,ink);
        box(at-7,top+dy-1,14,3,tint);
      }
      if(s.charts[k]&(1<<j))box(at-2,y(level)-2,4,4,white);
    });
  }
  const cy=y(s.height);
  for(let j=0;j<7;j++)box(x-15*scale-j*4,cy+s.speed*j*.04,3,1,cyan);
  pen.save();pen.translate(x,cy);pen.scale(scale,scale);pen.rotate(-s.speed*.011);
  box(-20,-2,9,5,orange);box(-15,-5,25,11,ink);box(8,-3,8,7,ink);
  box(-12,-3,24,6,white);box(-5,-7,10,7,ink);box(-4,-6,7,5,cyan);
  box(-13,-9,4,10,white);box(-13,-10,4,3,orange);box(-8,1,10,5,steel);
  box(-10,5,8,2,orange);box(12,-1,4,3,orange);
  pen.restore();
}
