import {RNG} from '../core/rng.js';
export function hash01(id,salt=0){let x=(Number(id)+salt+1)|0;x=Math.imul(x^(x>>>16),0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return ((x^(x>>>16))>>>0)/4294967296;}
export function displayPose(s,c){
 if(s.q)return {x:s.x,y:s.y,z:s.z,q:s.q};
 const L=c.lengthMm/1000,D=c.spacingMm/1000,W=c.boardWidthMm/1000,H=c.boardDepthMm/1000;
 let x=s.x,z=s.z;
 if(c.boundary==='infinite'){
  const lo=Math.ceil((-W/2+L/2-x)/D),hi=Math.floor((W/2-L/2-x)/D);
  x+=((hi>=lo)?lo+Math.floor(hash01(s.id,731)*(hi-lo+1)):0)*D;
  z=(hash01(s.id,293)-.5)*Math.max(.01,H-L);
 }
 const angle=s.theta-Math.PI/2;
 return {x,y:c.headRadiusMm/1000,z,q:{x:0,y:Math.sin(angle/2),z:0,w:Math.cos(angle/2)}};
}
export function textureCanvas(kind,size=768){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const ctx=canvas.getContext('2d');
 const rng=new RNG('materials-v1',kind),base=kind==='wood'?[88,60,38]:kind==='lab'?[207,211,204]:[181,143,96];
 const img=ctx.createImageData(size,size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const noise=(rng.uniform()-.5)*(kind==='lab'?4:18),grain=kind==='wood'?9*Math.sin(y*.11+Math.sin(x*.013)*2):0;
  const i=(y*size+x)*4;img.data[i]=base[0]+noise+grain;img.data[i+1]=base[1]+noise+grain;img.data[i+2]=base[2]+noise+grain;img.data[i+3]=255;
 }
 ctx.putImageData(img,0,0);
 if(kind!=='lab'){ctx.lineWidth=.35;for(let i=0;i<9000;i++){const x=rng.uniform()*size,y=rng.uniform()*size;ctx.strokeStyle=i%2?'rgba(48,32,15,.09)':'rgba(255,239,195,.16)';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+1+rng.uniform()*10,y+rng.uniform()*2);ctx.stroke();}}
 return canvas;
}
export function downloadBlob(data,name,type='text/plain'){
 const b=data instanceof Blob?data:new Blob([data],{type});const url=URL.createObjectURL(b);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
