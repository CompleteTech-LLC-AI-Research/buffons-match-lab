import {coefficient} from '../core/geometry.js';
import {F,PI} from '../core/fixed.js';
export const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export function compactCount(s){const n=BigInt(s||0);if(n<1000000n)return n.toLocaleString('en-US');if(n<1000000000n)return (Number(n)/1e6).toFixed(n%1000000n===0n?0:2)+' million';if(n<1000000000000n)return (Number(n)/1e9).toFixed(n%1000000000n===0n?0:2)+' billion';return Number(n).toExponential(2).replace('e+','e');}
export function sci(value,places=3){if(value===null||value===undefined)return '—';const n=Number(value);if(!Number.isFinite(n))return '∞';if(n===0)return '0';return Math.abs(n)<.0001||Math.abs(n)>1e6?n.toExponential(places).replace('e+','e'):n.toPrecision(places+2);}
const svgStart=(label)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 850 230" role="img" aria-label="${escapeHTML(label)}"><defs><clipPath id="plotclip"><rect x="54" y="13" width="775" height="180"/></clipPath></defs>`;
const text=(x,y,t,anchor='start',fill='#96a087')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="9" font-family="ui-monospace,Consolas,monospace">${escapeHTML(t)}</text>`;
export function chartSVG(result,kind='convergence',log=true,comparisons=[]){
 if(!result)return svgStart('No experiment yet')+text(425,100,'Run an experiment to plot measured results.','middle')+'</svg>';
 if(kind==='orientation'||kind==='position')return histogramSVG(result,kind);
 if(kind==='parameter')return parameterSVG(result);
 const history=result.history.filter(p=>p.pi!==null&&(BigInt(p.n)>=10n||BigInt(result.n)<10n));
 if(!history.length)return svgStart('No finite estimates')+text(425,100,'No finite π estimate yet (zero crossings).','middle')+'</svg>';
 const left=54,top=13,width=775,height=180;
 const errorMode=kind==='error',nMax=Math.max(2,Number(result.n)),nMin=Math.max(1,Math.min(...history.map(p=>Number(p.n))));
 const xVal=n=>log?Math.log10(Math.max(1,n)):n,xmin=log?Math.floor(Math.log10(nMin)):0,xmax=Math.max(xmin+1,xVal(nMax));
 const x=n=>left+(xVal(Number(n))-xmin)/(xmax-xmin)*width;
 let values=history.map(p=>Number(errorMode?p.error:p.pi)).filter(v=>Number.isFinite(v)&&(errorMode?v>0:true));
 if(!values.length)values=[errorMode?1e-6:3];
 let ymin,ymax;
 if(errorMode){ymin=Math.floor(Math.log10(Math.min(...values)*.5));ymax=Math.ceil(Math.log10(Math.max(...values)*1.5));if(ymin===ymax)ymax++;}
 else{ymin=Math.max(0,Math.min(Math.PI-.25,...values)*.92);ymax=Math.max(Math.PI+.25,...values)*1.08;}
 const y=v=>top+height*(1-((errorMode?Math.log10(Math.max(Number.MIN_VALUE,Number(v))):Number(v))-ymin)/(ymax-ymin));
 let s=svgStart(errorMode?'Observed absolute error and reference N to the minus one half scaling':'Observed π estimates with model interval and reference π');
 for(let i=0;i<=4;i++){const yy=top+i*height/4,val=ymax-i*(ymax-ymin)/4;s+=`<line x1="${left}" y1="${yy}" x2="${left+width}" y2="${yy}" stroke="#e8ecdf" stroke-width=".8"/>`+text(left-9,yy+3,errorMode?'1e'+val.toFixed(1):val.toFixed(2),'end');}
 for(let i=0;i<=5;i++){const xx=left+width*i/5,val=xmin+(xmax-xmin)*i/5;s+=text(xx,213,log?'1e'+Number(val.toFixed(1)):sci(val,1),'middle');}
 s+=text(left+width/2,228,'INCLUDED TRIALS N','middle');
 s+='<g clip-path="url(#plotclip)">';
 if(!errorMode){
  s+=`<line x1="${left}" y1="${y(Math.PI)}" x2="${left+width}" y2="${y(Math.PI)}" stroke="#b2af8c" stroke-dasharray="5 5"/>`;
  const valid=history.filter(p=>p.low&&p.high);
  if(valid.length>1){const lower=valid.map(p=>`${x(p.n)},${y(p.low)}`).join(' '),upper=[...valid].reverse().map(p=>`${x(p.n)},${y(p.high)}`).join(' ');s+=`<polygon points="${lower} ${upper}" fill="#a4ba851c"/>`;}
 }else{
  const p=Number(result.expectedP),K=coefficient(result.config.lengthMm,result.config.spacingMm).toNumber(),amplitude=K*Math.sqrt((1-p)/(p*p*p));
  {let path='';for(let i=0;i<100;i++){const nn=log?10**(xmin+(xmax-xmin)*i/99):Math.max(1,nMax*i/99);path+=`${i?'L':'M'}${x(nn)} ${y(amplitude/Math.sqrt(nn))} `;}s+=`<path d="${path}" fill="none" stroke="#b6ad83" stroke-dasharray="5 5"/>`;}
 }
 if(!errorMode)for(const comp of comparisons.slice(-3)){
  const pts=comp.history.filter(p=>p.pi&&Number(p.n)<=nMax).map(p=>`${x(p.n)},${y(p.pi)}`).join(' ');s+=`<polyline points="${pts}" fill="none" stroke="#bdc4b1" stroke-width="1" opacity=".45"/>`;
 }
 const pts=history.filter(p=>Number(errorMode?p.error:p.pi)>0).map(p=>`${x(p.n)},${y(errorMode?p.error:p.pi)}`).join(' ');
 s+=`<polyline points="${pts}" fill="none" stroke="#648850" stroke-width="2" stroke-linejoin="round"/>`;
 const last=history.at(-1),lastValue=errorMode?last.error:last.pi;
 s+=`<circle cx="${x(last.n)}" cy="${y(lastValue)}" r="4" fill="#62844f" stroke="#fffdf5" stroke-width="2"/></g>`;
 if(!errorMode)s+=text(left+width-6,Math.max(23,Math.min(184,y(Math.PI)-7)),'π reference','end','#ada47a');
 return s+'</svg>';
}
function histogramSVG(r,kind){
 const h=kind==='orientation'?r.orientationHistogram:r.positionHistogram,total=h.reduce((a,b)=>a+b,0),max=Math.max(1,...h)*1.2;
 let s=svgStart(`${kind} histogram; ${total} measured trials`);const x0=54,y0=13,w=775,height=180;
 if(total===0)return s+text(425,100,'Aggregate draws have no individual landing observations. See the illustrative parameter-space sample.','middle')+'</svg>';
 for(let i=0;i<=4;i++){const y=y0+height*i/4;s+=`<line x1="${x0}" y1="${y}" x2="${x0+w}" y2="${y}" stroke="#e8ecdf"/>`+text(x0-8,y+3,sci(max*(1-i/4),1),'end');}
 h.forEach((v,i)=>{const bh=v/max*height;s+=`<rect x="${x0+i*w/h.length+3}" y="${y0+height-bh}" width="${w/h.length-7}" height="${bh}" fill="#8ca775" rx="2"/>`;});
 const target=y0+height*(1-total/h.length/max);s+=`<line x1="${x0}" x2="${x0+w}" y1="${target}" y2="${target}" stroke="#b9ab80" stroke-dasharray="5 5"/>`;
 s+=text(x0,215,'0')+text(x0+w,215,kind==='orientation'?'π radians':'1 line-spacing unit','end')+text(x0+w/2,228,`${total.toLocaleString()} INCLUDED OBSERVATIONS · 18 BINS`,'middle');return s+'</svg>';
}
function parameterSVG(r){
 let s=svgStart('Actual recorded or explicitly illustrative theta versus nearest-line-distance samples');const c=r.config,x0=54,y0=13,w=775,h=180,ratio=c.lengthMm/c.spacingMm;
 let curve=`${x0},${y0+h} `;for(let i=0;i<=160;i++)curve+=`${x0+i/160*w},${y0+h*(1-Math.min(1,ratio*Math.sin(Math.PI*i/160)))} `;curve+=`${x0+w},${y0+h}`;
 s+=`<polygon points="${curve}" fill="#8eaf7026" stroke="#95ad7d" stroke-width="1"/>`;
 for(const p of r.samples.slice(0,4000)){s+=`<circle cx="${x0+p.theta/Math.PI*w}" cy="${y0+h*(1-p.distance/(c.spacingMm/2000))}" r="1.8" fill="${p.cross?'#b69559':'#aab4a0'}" opacity=".65"/>`;}
 s+=text(x0-8,y0+4,'D/2','end')+text(x0-8,y0+h,'0','end')+text(x0,215,'0')+text(x0+w/2,228,'ORIENTATION θ','middle')+text(x0+w,215,'π','end');return s+'</svg>';
}
export function summarizeStudy(rows){
 const valid=rows.filter(r=>r.pi!==null),errors=valid.map(r=>F.of(r.pi).sub(PI).toNumber());let mean=0,m2=0;
 errors.forEach((x,i)=>{const d=x-mean;mean+=d/(i+1);m2+=d*(x-mean);});
 const sorted=valid.map(r=>F.of(r.pi)).sort((a,b)=>a.raw<b.raw?-1:a.raw>b.raw?1:0),q=p=>sorted.length?sorted[Math.min(sorted.length-1,Math.floor(p*(sorted.length-1)))].toString(45):null;
 const covered=rows.filter(r=>r.ciLow&&F.of(r.ciLow).raw<=PI.raw&&(!r.ciHigh||F.of(r.ciHigh).raw>=PI.raw)).length;
 return {replicates:rows.length,finiteEstimates:valid.length,undefinedEstimates:rows.length-valid.length,mean:valid.length?PI.add(F.of(mean)).toString(45):null,median:q(.5),minimum:q(0),maximum:q(1),q05:q(.05),q95:q(.95),variance:valid.length>1?m2/(valid.length-1):null,rmse:errors.length?Math.sqrt(errors.reduce((a,b)=>a+b*b,0)/errors.length):null,coverage:covered/rows.length,errors,conditioning:'Estimate moments exclude undefined (zero-crossing) runs; coverage uses all runs. Median and quantiles use lower empirical order statistics.'};
}
export function studyHistogram(errors){
 if(!errors.length)return '';const min=Math.min(...errors),max=Math.max(...errors),range=max-min||1e-12,bins=new Array(24).fill(0);
 for(const e of errors)bins[Math.min(23,Math.floor((e-min)/range*24))]++;
 const highest=Math.max(...bins);let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 105" role="img" aria-label="Distribution of signed estimation errors">';
 bins.forEach((v,i)=>s+=`<rect x="${8+i*16}" y="${78-v/highest*60}" width="13" height="${v/highest*60}" fill="#97af80"/>`);
 return s+`<text x="8" y="100" fill="#7d8e6e" font-size="9">${sci(min,2)}</text><text x="392" y="100" text-anchor="end" fill="#7d8e6e" font-size="9">${sci(max,2)} · Δπ</text></svg>`;
}
