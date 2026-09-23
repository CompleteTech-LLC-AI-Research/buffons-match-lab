/** Dependency-free Canvas preview. It is explicitly NOT advertised as the WebGL renderer. */
import {displayPose,textureCanvas,hash01} from './common.js';
import {rotateVector} from '../core/geometry.js';
export class CanvasBoard {
 constructor(host,onPick){
  this.host=host;this.onPick=onPick;this.canvas=document.createElement('canvas');this.canvas.setAttribute('aria-label','Interactive match board, Canvas preview');this.canvas.tabIndex=0;host.append(this.canvas);
  this.ctx=this.canvas.getContext('2d');this.mode='Canvas preview';this.azimuth=.08;this.elevation=.76;this.zoom=1;this.dirty=true;this.hits=[];
  this.paper=textureCanvas('paper');this.wood=textureCanvas('wood');this.lab=textureCanvas('lab');
  this.resizeObserver=new ResizeObserver(()=>{this.resize();});this.resizeObserver.observe(host);this.resize();
  let down=null;
  this.canvas.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,a:this.azimuth,el:this.elevation};this.canvas.setPointerCapture(e.pointerId);});
  this.canvas.addEventListener('pointermove',e=>{if(!down||this.config?.camera==='top')return;this.azimuth=down.a+(e.clientX-down.x)*.005;this.elevation=Math.max(.28,Math.min(1.45,down.el+(e.clientY-down.y)*.005));this.dirty=true;});
  this.canvas.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5)this.pick(e);down=null;});
  this.canvas.addEventListener('wheel',e=>{e.preventDefault();this.zoom=Math.max(.5,Math.min(3,this.zoom*Math.exp(-e.deltaY*.001)));this.dirty=true;},{passive:false});
  this.canvas.addEventListener('keydown',e=>{if(e.key==='+'||e.key==='=')this.zoom*=1.1;else if(e.key==='-')this.zoom/=1.1;else if(e.key==='ArrowLeft')this.azimuth-=.1;else if(e.key==='ArrowRight')this.azimuth+=.1;else return;e.preventDefault();this.dirty=true;});
 }
 resize(){this.w=this.host.clientWidth||800;this.h=this.host.clientHeight||480;const dpr=Math.min(2,devicePixelRatio||1);this.canvas.width=this.w*dpr;this.canvas.height=this.h*dpr;this.canvas.style.width=this.w+'px';this.canvas.style.height=this.h+'px';this.dpr=dpr;this.dirty=true;}
 setConfig(c){const previous=this.config?.camera;this.config=c;if(c.camera!==previous){this.zoom=c.camera==='macro'?1.75:1;this.elevation=c.camera==='top'?Math.PI/2:.76;this.azimuth=.08;}this.dirty=true;}
 update(result){this.setConfig(result.config);this.result=result;this.dirty=true;}
 project(x,y,z){
  const c=this.config,W=c.boardWidthMm/1000,D=c.boardDepthMm/1000;
  if(c.mode==='physics'&&c.tiltDeg){const t=c.tiltDeg*Math.PI/180,xx=x*Math.cos(t)-y*Math.sin(t);y=x*Math.sin(t)+y*Math.cos(t);x=xx;}
  const co=Math.cos(this.azimuth),si=Math.sin(this.azimuth),vx=x*co-z*si,depth=x*si+z*co;
  const elev=this.elevation,vy=y*Math.cos(elev)-depth*Math.sin(elev),vz=y*Math.sin(elev)+depth*Math.cos(elev);
  const scale=Math.min(this.w/(W*1.21),this.h/(D*Math.sin(elev)+W*.15+.1))*this.zoom;
  const perspective=1/(1-vz/(Math.max(W,D)*3));
  return {x:this.w/2+vx*scale*perspective,y:this.h*.50-vy*scale*perspective,scale:scale*perspective};
 }
 polygon(points,fill,stroke){const g=this.ctx;g.beginPath();points.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.strokeStyle=stroke;g.stroke();}}
 render(){
  if(!this.dirty||!this.config)return;this.dirty=false;const g=this.ctx,c=this.config,W=c.boardWidthMm/1000,D=c.boardDepthMm/1000;
  g.setTransform(this.dpr,0,0,this.dpr,0,0);g.clearRect(0,0,this.w,this.h);
  const bg=g.createRadialGradient(this.w*.45,this.h*.3,5,this.w*.5,this.h*.5,this.w*.8);bg.addColorStop(0,'#26322f');bg.addColorStop(1,'#101a18');g.fillStyle=bg;g.fillRect(0,0,this.w,this.h);
  const corners=[[-W/2,-D/2],[W/2,-D/2],[W/2,D/2],[-W/2,D/2]],top=corners.map(([x,z])=>this.project(x,0,z)),bottom=corners.map(([x,z])=>this.project(x,-.012,z));
  g.save();g.shadowColor='rgba(0,0,0,.5)';g.shadowBlur=25;g.shadowOffsetY=16;this.polygon(bottom,'#715a3b');g.restore();
  this.polygon([top[1],top[2],bottom[2],bottom[1]],'#705638');this.polygon([top[2],top[3],bottom[3],bottom[2]],'#7d6444');
  const boardColor=c.surface==='lab'?'#d4d8d0':c.surface==='wood'?'#85643f':'#bda073';this.polygon(top,boardColor,'rgba(240,217,169,.4)');
  g.save();this.polygon(top);g.clip();g.globalAlpha=c.surface==='wood'?.32:.23;
  const pat=g.createPattern(c.surface==='wood'?this.wood:c.surface==='lab'?this.lab:this.paper,'repeat');g.fillStyle=pat;g.fillRect(0,0,this.w,this.h);g.globalAlpha=1;
  const spacing=c.spacingMm/1000;let index=0;g.lineCap='round';
  for(let x=Math.ceil(-W/2/spacing)*spacing;x<=W/2&&index<1000;x+=spacing,index++){
   const a=this.project(x,.0001,-D/2),b=this.project(x,.0001,D/2);g.strokeStyle=c.surface==='lab'?'rgba(54,68,58,.62)':'rgba(50,38,27,.58)';g.lineWidth=Math.max(.6,c.lineWidthMm/1000*a.scale);g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
   g.strokeStyle='rgba(56,39,22,.12)';g.lineWidth=.4;g.beginPath();g.moveTo(a.x+.7,a.y);g.lineTo(b.x+.7,b.y);g.stroke();
  }
  g.restore();
  const ruler=this.project(-W/2+.025,0,D/2-.017);g.fillStyle='rgba(55,42,24,.66)';g.font='10px ui-monospace, monospace';g.fillText(`${c.lengthMm} mm MATCH  /  ${c.spacingMm} mm LINE SPACING`,ruler.x,ruler.y);
  this.hits=[];
  let samples=this.result?.samples||[];
  const limit=Math.min(samples.length,c.quality==='performance'?1200:5000);samples=samples.slice(0,limit);
  if(c.overlay==='centers'){this.drawDensity(samples);}
  else{
   const sorted=samples.map(s=>({s,p:displayPose(s,c)})).sort((a,b)=>a.p.z-b.p.z);
   for(const {s,p} of sorted)this.drawMatch(s,p);
  }
  if(c.overlay==='parameter')this.drawParameter(samples);
  const caption=`CANVAS PREVIEW · ${samples.length.toLocaleString()} displayed${(this.result?.samples.length||0)>limit?' · preview cap':''}`;
  g.fillStyle='rgba(8,17,15,.72)';g.fillRect(14,this.h-34,Math.min(this.w-28,caption.length*6.2+22),23);g.fillStyle='#c0cec3';g.font='10px ui-monospace, monospace';g.fillText(caption,24,this.h-18);
 }
 drawMatch(s,p){
  const g=this.ctx,c=this.config,L=c.lengthMm/1000,r=c.headRadiusMm/1000,shaftEnd=L/2-2*r;
  const point=(local)=>{const d=rotateVector({x:local,y:0,z:0},p.q);return this.project(p.x+d.x,p.y+d.y,p.z+d.z);};
  const a=point(-L/2),b=point(shaftEnd),head=point(L/2-r),tail=this.project(p.x,p.y,p.z);
  const width=Math.max(1,c.shaftWidthMm/1000*tail.scale),highlight=c.overlay==='crossings'&&s.cross;
  g.lineCap='butt';g.save();g.shadowColor=`rgba(26,16,7,${s.q?.w !== undefined ? .36 : .42})`;g.shadowBlur=2+Math.min(8,p.y*100);g.shadowOffsetY=2+p.y*15;g.strokeStyle=highlight?'#e7a957':'#6f4b26';g.lineWidth=width+1;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();g.restore();
  const grad=g.createLinearGradient(a.x,a.y-width,b.x,b.y+width);grad.addColorStop(0,highlight?'#f9d69a':'#e5c995');grad.addColorStop(.35,'#d0aa70');grad.addColorStop(.65,'#ecd5a5');grad.addColorStop(1,'#c19c60');
  g.strokeStyle=grad;g.lineWidth=width;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
  if(width>1.5){g.strokeStyle='rgba(94,58,23,.3)';g.lineWidth=.35;g.beginPath();g.moveTo(a.x+.4,a.y);g.lineTo(b.x+.4,b.y);g.stroke();}
  const rr=Math.max(1.65,r*head.scale),headGrad=g.createRadialGradient(head.x-rr*.25,head.y-rr*.4,.1,head.x,head.y,rr);headGrad.addColorStop(0,highlight?'#f8c979':'#b45f48');headGrad.addColorStop(.45,highlight?'#d89e4e':'#91412e');headGrad.addColorStop(1,highlight?'#886126':'#592418');
  g.fillStyle=headGrad;g.beginPath();g.ellipse(head.x,head.y,rr,rr*.91,0,0,Math.PI*2);g.fill();
  if(highlight){g.fillStyle='#fff0cf';g.font='bold 8px sans-serif';g.fillText('×',head.x-2,head.y+2);}
  this.hits.push({a,b:head,s});
 }
 drawDensity(samples){
  const g=this.ctx,c=this.config;g.save();g.globalCompositeOperation='screen';
  for(const s of samples){const p=displayPose(s,c),v=this.project(p.x,0,p.z),r=14;const grad=g.createRadialGradient(v.x,v.y,0,v.x,v.y,r);grad.addColorStop(0,'rgba(96,194,163,.18)');grad.addColorStop(1,'rgba(96,194,163,0)');g.fillStyle=grad;g.fillRect(v.x-r,v.y-r,r*2,r*2);}
  g.restore();
 }
 drawParameter(samples){
  const g=this.ctx,c=this.config,w=Math.min(320,this.w-40),h=170,x=this.w-w-20,y=20;
  g.fillStyle='rgba(13,27,23,.94)';g.fillRect(x,y,w,h);g.fillStyle='#b6cbbd';g.font='11px sans-serif';g.fillText('PARAMETER SPACE  ·  x ≤ (L/2) sin θ',x+14,y+20);
  const px=x+26,py=y+34,pw=w-42,ph=h-60,ratio=c.lengthMm/c.spacingMm;
  g.beginPath();g.moveTo(px,py+ph);for(let i=0;i<=100;i++){const t=i/100;g.lineTo(px+t*pw,py+ph*(1-Math.min(1,ratio*Math.sin(t*Math.PI))));}g.lineTo(px+pw,py+ph);g.closePath();g.fillStyle='rgba(111,187,148,.18)';g.fill();
  for(const s of samples.slice(0,1200)){g.fillStyle=s.cross?'rgba(228,185,114,.85)':'rgba(180,209,193,.4)';g.fillRect(px+s.theta/Math.PI*pw,py+ph*(1-s.distance/(c.spacingMm/2000)),2,2);}
  g.fillStyle='#abc1b0';g.fillText('0',px,py+ph+16);g.fillText('θ',px+pw/2,py+ph+16);g.fillText('π',px+pw-5,py+ph+16);
 }
 pick(e){const rect=this.canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;let best=null,dist=10;
  for(const h of this.hits){const dx=h.b.x-h.a.x,dy=h.b.y-h.a.y,t=Math.max(0,Math.min(1,((x-h.a.x)*dx+(y-h.a.y)*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(x-h.a.x-t*dx,y-h.a.y-t*dy);if(d<dist){dist=d;best=h.s;}}
  if(best)this.onPick(best);
 }
 async png(){this.dirty=true;this.render();return new Promise(resolve=>this.canvas.toBlob(resolve,'image/png'));}
 dispose(){this.resizeObserver.disconnect();this.canvas.remove();}
}
