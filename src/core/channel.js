import {Experiment,runToCompletion} from './experiment.js';
import {summary} from './statistics.js';
export function computationChannel(emit){
 let experiment=null,paused=false,token=0;
 const send=(type,payload)=>emit({type,payload});
function pump(myToken){
 if(myToken!==token||paused||!experiment||experiment.done)return;
 try{const s=experiment.step();send('progress',s);if(!s.done)setTimeout(()=>pump(myToken),0);}
 catch(e){send('error',e.message);}
}
return ({data})=>{
 try{
  if(data.type==='start'){token++;paused=false;experiment=new Experiment(data.config);pump(token);}
  if(data.type==='pause'){paused=true;token++;}
  if(data.type==='resume'){token++;paused=false;pump(token);}
  if(data.type==='cancel'){token++;paused=true;if(experiment)send('cancelled',{...experiment.snapshot(),cancelled:true});}
  if(data.type==='study'){
   token++;const t=token;const results=[];const count=Math.max(1,Math.min(1000,Number(data.repetitions)||100));let i=0;
   function next(){if(t!==token)return;try{
    const config={...data.config,mode:'ideal',challenge:false,renderLimit:1,seed:`${data.config.seed}:replicate:${i}`};
    const r=runToCompletion(config);results.push({seed:r.seed,n:r.n,crossings:r.crossings,pi:r.pi,ciLow:r.ciLow,ciHigh:r.ciHigh,backend:r.backend,workMs:r.workMs});
    i++;send('study-progress',{completed:i,total:count});if(i<count)setTimeout(next,0);else send('study',results);
   }catch(e){send('error',e.message);}}
   next();
  }
  if(data.type==='manual')send('manual',summary(data.n,data.c,data.config));
 }catch(e){send('error',e.message);}
};

}
