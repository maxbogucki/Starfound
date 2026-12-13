"use strict";
const scene=document.querySelector('#scene'), pen=scene.getContext('2d');
function logo(){
  const canvas=document.querySelector('#logo'), c=canvas.getContext('2d');
  const letters=[
    [126,255,192,192,254,127,3,3,255,254],
    [255,255,24,24,24,24,24,24,24,24],
    [60,126,231,195,195,255,255,195,195,195],
    [254,255,195,195,255,254,220,206,199,195],
    [255,255,192,192,254,254,192,192,192,192],
    [126,255,195,195,195,195,195,195,255,126],
    [195,195,195,195,195,195,195,195,255,126],
    [195,227,243,251,219,223,207,199,195,195],
    [252,254,199,195,195,195,195,199,254,252]
  ];
  canvas.width=164;canvas.height=25;
  for(let d=4;d>=0;d--)letters.forEach((glyph,i)=>glyph.forEach((row,y)=>{
    c.fillStyle=d>2?'#532547':d?'#bd5145':['#fffef0','#fffef0','#fffced','#fff8de','#fff2cf','#ffe7b7','#ffda9b','#ffc57f','#ffac64','#ff9654'][y];
    for(let x=0;x<8;x++)if(row&(128>>x))c.fillRect(2*(i*9+x)+Math.floor((9-y)/3),y*2+d,2,2);
  }));
}
function planet(canvas,i){
  const c=canvas.getContext('2d');
  canvas.width=canvas.height=80;
  for(let x=-35;x<=35;x++)for(let y=-35;y<=35;y++){
    const r=Math.hypot(x,y);
    if(r>34)continue;
    const z=Math.sqrt(1156-r*r);
    const cloud=Math.sin(y*.6+Math.sin(x*.2)+Math.cos(z*.42))+Math.sin(x*.32+y*.4)+.4*Math.sin(y*3+x);
    const light=Math.round((z-x-y)/8)*7;
    c.fillStyle='hsl('+(worlds[i].color+(cloud>0?12:-12))+' 72% '+(r>33?76:Math.max(12,20+light+Math.round(cloud)*7))+'%)';
    c.fillRect(x+40,y+40,1,1);
  }
}
const ink='#17132e', white='#fff1d5', steel='#8188ae', orange='#ff8740', cyan='#67fff2';
function box(x,y,w,h,color){
  pen.fillStyle=color;pen.fillRect(Math.round(x),Math.round(y),w,h);
}
function ship(x,y,angle,burn,t){
  pen.save();pen.translate(x,y-15);pen.rotate(angle);
  if(burn){
    box(-4,10,8,8,orange);box(-2,12,4,10+Math.floor(Math.sin(t*50)*4), '#ffe37f');box(-2,10,4,6,white);
  }
  for(const d of [-1,1]){
    box(d*9-2,3,4,12,ink);box(d*9-1,4,2,8,white);box(d*9-4,13,8,2,ink);
    box(d*7-3,-3,6,10,ink);box(d*7-2,-2,4,7,orange);
  }
  box(-7,-10,14,21,ink);box(-5,-14,10,6,ink);box(-3,-16,6,3,ink);
  box(-6,-9,12,16,steel);box(-6,-9,10,15,white);box(-4,-13,8,5,white);
  box(-5,-8,10,6,ink);box(-4,-7,6,3,'#3077a3');box(-4,-7,3,2,cyan);
  box(-6,1,12,3,orange);box(-5,8,10,2,steel);
  pen.restore();
}
function building(m,x,y,t,powered){
  const light=powered?'#ffe685':'#564466';
  pen.save();pen.translate(Math.round(x),Math.round(y));
  box(-19,-5,38,6,ink);box(-18,-4,36,2,steel);
  if(m===0){
    box(-3,-23,6,18,ink);box(-2,-20,2,15,white);
    for(let i=0;i<3;i++){
      box(-18+i,-28+6*i,36,7,white);
      for(let j=0;j<5;j++)box(-17+i+j*7,-27+i*6,6,5,['#343471','#425fc1','#4d90dd'][i])
    }
  }else if(m===1){
    for(let i=-17;i<=17;i++){
      const h=Math.round(Math.sqrt(324-i*i));
      box(i,-h-6,1,h+2,ink);box(i,-h-4,1,h, i%8===0?white:i<0?'#64d4cf':'#249496');
      box(i,-5-Math.round(3+2*Math.sin(i*2)),1,5,i%2?'#417751':'#a8e269');
    }
    box(-12,-16,5,2,white);box(-5,-12,10,9,ink);box(-3,-10,6,6,light);
  }else{
    const h=m===2?21:32;
    box(-14,-h,28,h-4,ink);box(-12,-h+2,24,h-7,steel);
    box(-12,-h+2,18,h-7,white);box(-14,-h+3,28,3,orange);
    for(let k=0;k<(m===2?1:3);k++){
      box(-11,-h+7+k*7,22,5,ink);
      for(let j=0;j<4;j++)box(-10+j*5,-h+8+k*7,3,2,light);
    }
    box(-6,-h-5,12,5,ink);box(-5,-h-4,10,3,white);
    if(m===2){
      for(let j=0;j<2;j++){
        box(j*12-10,-35,6,15,ink);box(j*12-9,-34,4,12,steel);
        box(j*12-10,-32,6,3,orange);
        if(powered)for(let k=0;k<4;k++){
          let a=(t*8+k*5)%20;box(j*12-10+a*.4,-38-a,4,4,'#ffdcb868');
        }
      }
    }else{
      box(6,-46,1,14,ink);box(5,-47,3,3,t%1<.5?orange:white);
    }
  }
  pen.restore();
}
const compact=()=>matchMedia('(max-width:680px) and (orientation:portrait)').matches;
function coords(i){
  return compact()?[.18+i*.32,165/innerHeight]:[[.58,.39],[.84,.27],[.75,.72]][i];
}
function paint(mode,g,id,f,t){
  const w=scene.width,h=scene.height,y=h*.76;
  pen.clearRect(0,0,w,h);
  if(mode==='map'||mode==='home'){
    for(let i=0;i<(mode==='map'?380:65);i++){
      const a=.5+.45*Math.sin(t*2+i);
      pen.globalAlpha=a;
      const x=(i*71.67%1)*w,b=(i*i*21.3431%1)*h*(mode==='map'?1:.4);
      box(x,b,1,1,white);
      if(i%9===0&&a>.84){box(x-1,b,3,1,white);box(x,b-1,1,3,white)}
    }
    pen.globalAlpha=1;
    if(mode==='home')return;
    if(g.gate){
      const x=w*.70,y=h*.48;
      for(let i=0;i<260;i++){
        const a=i*.25+t*.6,r=(15+Math.sin(i*38+t)*4+i%13)*Math.min(w,h)/300;
        box(x+Math.cos(a)*r,y+Math.sin(a)*r,2,2,[white,cyan,'#9a7aff'][i%3]);
      }
    }
    for(let i=1;i<3;i++){
      const [ax,ay]=coords(0),[bx,by]=coords(i);
      const route=g.routes.includes(i);
      for(let k=0;k<60;k+=route?1:3)box(w*(ax+(bx-ax)*k/60),h*(ay+(by-ay)*k/60),2,1,route?cyan:steel);
      if(route){
        const p=(Math.sin(t)+1)/2;
        box(w*(ax+(bx-ax)*p),h*(ay+(by-ay)*p),4,4,white);
      }
    }
    return;
  }
  if(mode==='flight'||mode==='return'){
    const scale=Math.min(1,innerHeight/600);
    const ceiling=innerHeight<=520?110*h/innerHeight+32*scale:108;
    const x=w*(.5+f.x/200),alt=y-f.h*Math.min(h*.0044,Math.max(.2,(y-ceiling)/115));
    if(mode==='flight'&&f.mission){
      const m=f.mission,cx=w*(.5+m.center/200),radius=w*.06;
      const gy=y-48*Math.min(h*.0044,Math.max(.2,(y-ceiling)/115));
      const tint=f.assisted||m.gate===false||f.time>reliefLoads[m.kind].limit?steel:m.gate?cyan:orange;
      for(let j=-1;j<=1;j+=2){
        const edge=cx+j*radius;
        box(edge-2,gy-7,5,15,ink);box(edge-1,gy-6,3,13,tint);
        box(edge+(j<0?0:-5),gy-1,6,3,white);
      }
      for(let j=-3;j<=3;j++)box(cx+j*radius/4,gy,2,1,tint);
    }
    box(.425*w,y,.15*w,6,ink);box(.425*w,y,.15*w,2,cyan);
    for(let j=-1;j<=1;j+=2){
      box(.5*w+j*.075*w,y-13,2,14,ink);box(.5*w+j*.075*w-1,y-14,4,4,t%1<.5?orange:white);
    }
    for(let k=0;k<8;k++)box(w/2,y-k*7-5,1,3,cyan);
    pen.save();
    pen.translate(x,alt);pen.scale(scale,scale);
    ship(0,0,f.angle,f.burn,t);
    pen.restore();
    return;
  }
  if(g.contact){
    // A shared light wave marks the received transmission on every horizon.
    for(let x=0;x<w;x+=2){
      const phase=x/w*9+t*.45+id;
      const crest=h*(.417+.055*Math.sin(phase)+.022*Math.sin(phase*2.7));
      const length=h*(.047+.035*Math.cos(phase*3+.5*t));
      for(let j=0;j<5;j++){
        pen.globalAlpha=.42-.08*j;
        box(x,crest-length*(j+1)/5,2,Math.ceil(length/5),j<2?cyan:'#aa8cff');
      }
    }
    pen.globalAlpha=1;
  }
  const c=g.colonies[id],power=stats(c,id).power>=0;
  const factor=w*.096/42;
  box(0,y-3,w,5,ink);box(0,y-2,w,1,steel);
  c.plots.forEach((m,j)=>{
    if(m===null)return;
    pen.save();pen.translate(w*(.068+.096*j),y);pen.scale(factor,factor);
    building(m,0,0,t,power);pen.restore();
  });
  for(let j=0;j<Math.min(20,c.pop/3);j++){
    const x=w*(.5+.43*Math.sin(t*.1+j*17)), b=y+2+Math.floor(Math.sin(j+t*9));
    box(x-1,b-4,3,6,orange);box(x-2,b-7,5,4,white);box(x-1,b-6,3,2,ink);
  }
}
