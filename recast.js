import { asset, M } from "./data.js";
import { animate } from "./motion.js";
import { sample, sound } from "./sound.js";

const clamp=t=>Math.max(0,Math.min(1,t)), tau=Math.PI*2;
// Fracture along the perpendicular bisectors of scattered sites. Denser near
// the impact point, but all cells share their edges before the explosion.
function fracture(w,h,count,random){
  const sites=Array.from({length:count},(_,i)=>{
    const k=i<count*.22?.48:1;
    return [(random()-.5)*w*k,(random()-.5)*h*k];
  });
  return sites.map(([x,y])=>{
    let polygon=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]];
    for(const [u,v] of sites){
      const dx=u-x,dy=v-y;
      if(!dx&&!dy)continue;
      const half=(u*u+v*v-x*x-y*y)/2;
      const dist=([a,b])=>a*dx+b*dy-half;
      const clipped=[];
      let a=polygon.at(-1),da=dist(a);
      for(const b of polygon){
        const db=dist(b);
        if((da>0)!==(db>0)){
          const t=da/(da-db);
          clipped.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
        }
        if(db<=0)clipped.push(b);
        a=b;da=db;
      }
      polygon=clipped;
    }
    const path=new Path2D();
    for(const [a,b] of polygon)path.lineTo(a-x,b-y);
    path.closePath();
    const angle=Math.atan2(y,x)+(random()-.5)*1.1;
    const speed=85+random()*155;
    return {x,y,path,angle,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed*.84-94,
      spin:(random()-.5)*9, tilt:2+random()*7,depth:.64+random()*.69,
      life:.68+.32*random(),phase:Math.hypot(x,y)/h,glint:random()};
  });
}
function texture(card,w,h){
  const canvas=document.createElement("canvas");
  canvas.width=w*2;canvas.height=h*2;
  const g=canvas.getContext("2d");
  g.scale(2,2);
  const img=new Image();
  const paint=()=>{
    g.fillStyle=card.color==="黑"?"#153455":card.color==="红"?"#812f33":"#714413";
    g.fillRect(0,0,w,h);
    if(img.naturalWidth){
      const sw=img.naturalWidth,sh=img.naturalHeight,scale=Math.max((w-10)/sw,(h*.72)/sh);
      g.drawImage(img,(sw-(w-10)/scale)/2,(sh-h*.72/scale)/2,(w-10)/scale,h*.72/scale,5,5,w-10,h*.72);
    }
    g.strokeStyle="#edc78c";g.lineWidth=2;g.strokeRect(1,1,w-2,h-2);
    g.fillStyle="#fff1ca";g.textAlign="center";g.font="bold 17px serif";
    g.fillText(M[card.id].n,w/2,h*.85,w-8);
    g.font="12px serif";g.fillText(M[card.id].type,w/2,h*.94);
  };
  img.onload=paint;
  img.src=asset(card.id);
  paint();
  return canvas;
}
function bloom(ctx,radius,color,opacity){
  const glow=ctx.createRadialGradient(0,0,0,0,0,radius);
  glow.addColorStop(0,"white");glow.addColorStop(.17,color);glow.addColorStop(1,"transparent");
  ctx.globalAlpha=clamp(opacity);ctx.fillStyle=glow;
  ctx.fillRect(-radius,-radius,radius*2,radius*2);
}
function render(ctx,card,t,eco){
  const {x,y,w,h,bits,dust,face}=card;
  ctx.save();
  ctx.translate(x,y);
  ctx.lineJoin="round";
  if(t<0){
    const p=clamp(1+t*2.6);
    ctx.globalCompositeOperation="lighter";
    ctx.strokeStyle="#ffc873";
    ctx.lineWidth=eco?1.4:.85;
    for(const part of bits){
      const intensity=clamp((p-part.phase*.98-part.glint*.34)*6);
      if(!intensity)continue;
      ctx.globalAlpha=intensity*(.22+p*.34);
      ctx.translate(part.x,part.y);
      ctx.stroke(part.path);
      ctx.translate(-part.x,-part.y);
    }
    bloom(ctx,105,"#ffb848",p*p*.85);
  } else {
    const u=clamp(t),fade=clamp(1-u);
    const r=24+170*(1-(1-u)**3);
    ctx.save();
    ctx.scale(1,.58);
    ctx.globalCompositeOperation="lighter";
    ctx.strokeStyle="#76e9ff";ctx.lineWidth=1.5+4*fade**6;ctx.globalAlpha=fade**4;
    ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.stroke();
    ctx.restore();
    for(const part of bits){
      const f=clamp((u-part.phase*.057)/part.life);
      if(f>=1)continue;
      const d=(1-(1-f)**2.4)*part.depth;
      const scale=part.depth*(1-.84*f*f);
      const tilt=Math.cos(part.tilt*f);
      ctx.save();
      ctx.translate(part.x+part.vx*d,part.y+part.vy*d+280*f*f);
      ctx.rotate(part.spin*f);
      ctx.scale(scale*tilt,scale);
      ctx.globalAlpha=1-f**2.6;
      ctx.clip(part.path);
      if(tilt>0)ctx.drawImage(face,-w/2-part.x,-h/2-part.y,w,h);
      else {
        ctx.fillStyle=part.glint<.33?"#ce9350":"#32708a";
        ctx.fill(part.path);
      }
      ctx.globalCompositeOperation="lighter";
      ctx.fillStyle=part.glint<.45?"#ffe387":"#a4f7ff";
      ctx.globalAlpha=fade*(.09+Math.pow(Math.cos(f*9+part.glint),12)*.67);
      ctx.fill(part.path);
      ctx.lineWidth=1.8;ctx.strokeStyle="#ffe6ae";ctx.globalAlpha=fade*.95;ctx.stroke(part.path);
      ctx.restore();
    }
    ctx.globalCompositeOperation="lighter";
    bloom(ctx,220,"#ffbd45",fade**9);
    bloom(ctx,100,"#58ddff",fade**3*.72);
    ctx.save();ctx.scale(1,.045+fade**6*.09);
    bloom(ctx,300,"#ffc359",fade**7);
    ctx.restore();
    for(const spark of dust){
      const f=clamp(u/spark.life);
      if(f>=1)continue;
      const d=spark.speed*(1-(1-f)**3);
      const px=spark.x*d,py=spark.y*d+f*f*85;
      ctx.globalAlpha=(1-f)*(.7+.3*Math.sin(spark.speed+u*17));
      ctx.strokeStyle=spark.tint;
      ctx.lineWidth=spark.width;
      const tail=1+spark.len*(1-f)**3;
      ctx.beginPath();ctx.moveTo(px,py);
      ctx.lineTo(px-spark.x*tail,py-spark.y*tail-3*f);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function shatter(row,a,ms,eco,locate,source,active){
  if(!row)return;
  row.style.animation="none";
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const impact=ms*.49;
  const layer=document.createElement("canvas");
  layer.className="recastBurst";
  layer.setAttribute("aria-hidden","true");
  const scale=eco? .75:Math.min(1.5,devicePixelRatio||1);
  layer.width=1600*scale;layer.height=900*scale;
  const ctx=layer.getContext("2d");
  if(!ctx)return;
  ctx.scale(scale,scale);
  const count=Math.max(20,Math.min(eco?48:96,Math.floor((eco?144:360)/a.qty)));
  let seed=(a.cards[0].uid||17)+a.qty;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const cards=[...row.children].map((node,i)=>{
    const [x,y,w]=locate(node),h=node.offsetHeight;
    const [sx,sy,sw]=a.origins?.[i]||source;
    const bits=reduce?[]:fracture(w,h,count,random);
    const dust=Array.from({length:reduce?0:Math.round(count*1.35)},()=>{
      const angle=random()*tau;
      return {x:Math.cos(angle),y:Math.sin(angle)*.8-.23,speed:80+random()*240,
        width:.7+random()*1.75,len:4+random()*24,life:.35+random()*.65,
        tint:random()<.35?"#8deaff":"#ffcf72"};
    });
    return {node,x,y,w,h,sx,sy,sw,bits,dust,face:texture(a.cards[i],w,h)};
  });
  row.parentNode.append(layer);
  sound("moveCard");
  for(const {node,x,y,w,sx,sy,sw} of cards){
    const entry=reduce?"none":"translate("+(sx-x)+"px,"+(sy-y)+"px) scale("+(sw?sw/w:.32)+")";
    animate(node,[
      {transform:entry,opacity:0},
      {opacity:1,offset:.23},
      {transform:"none",offset:.5},
      {transform:"none",filter:"brightness(1)",offset:.8},
      {transform:"none",filter:"brightness(1.7)"}
    ],{duration:impact,easing:"cubic-bezier(.24,.5,.52,1)",fill:"forwards"});
  }
  const start=performance.now();
  let hit=false,last=0;
  const frame=now=>{
    if(!row.isConnected||!active())return;
    const elapsed=now-start,t=(elapsed-impact)/(ms*.49);
    if(!hit && t>=0){
      hit=true;
      sample("recast42");
      row.style.visibility="hidden";
      layer.dataset.impact="true";
    }
    if(t>=1){layer.remove();return}
    if(t>-.4 && (!eco || now-last>=31 || t>=0 && t<.05)){
      last=now;
      ctx.clearRect(0,0,1600,900);
      for(const card of cards)render(ctx,card,t,eco);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
