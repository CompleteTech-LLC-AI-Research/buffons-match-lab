import {LocalCompute} from './core/local-worker.js';
import {DEFAULTS,PRESETS,validateConfig,parseCount,presetCount,packaging,chooseBackend} from './core/config.js';
import {probability} from './core/geometry.js';
import {RNG,newSeed} from './core/rng.js';
import {F,PI} from './core/fixed.js';
import {summary,targetProjection} from './core/statistics.js';
import {manifest,verifyManifest,csvRows} from './core/manifest.js';
import {CanvasBoard} from './render/canvas.js';
import {downloadBlob} from './render/common.js';
import {escapeHTML as esc,compactCount,sci,chartSVG,summarizeStudy,studyHistogram} from './ui/charts.js';
const $=id=>document.getElementById(id),form=$('controls');
const makeComputeWorker=()=>globalThis.__BUFFON_STANDALONE__?new LocalCompute():new Worker(new URL('./core/worker.js',import.meta.url),{type:'module'});
let baseConfig={...DEFAULTS},result=null,worker=null,physics=null,active=false,paused=false,renderer=null,chartKind='convergence',comparisons=[],studyRows=null,studyWorker=null,capabilities={three:false,rapier:false};
let physicsAccumulator=0,lastFrame=performance.now(),lastPhysicalReport=0,frames=0,lastFPS=performance.now();
const inputs=()=>Object.keys(DEFAULTS).filter(k=>form.elements.namedItem(k));
function readConfig(){
 const c={...baseConfig};for(const key of inputs()){const element=form.elements.namedItem(key);c[key]=element instanceof HTMLInputElement&&element.type==='checkbox'?element.checked:element.value;}
 c.camera=$('camera').value;c.quality=$('quality').value;c.speed=Number($('speed').value);c.overlay=$('highlight').checked?'crossings':$('overlay').value;
 return validateConfig(c);
}
function applyConfig(input){
 baseConfig=validateConfig(input);for(const key of inputs()){const el=form.elements.namedItem(key);if(el instanceof HTMLInputElement&&el.type==='checkbox')el.checked=baseConfig[key];else el.value=String(baseConfig[key]);}
 $('camera').value=baseConfig.camera;$('quality').value=baseConfig.quality;$('speed').value=String(baseConfig.speed);$('highlight').checked=baseConfig.overlay==='crossings';$('overlay').value=baseConfig.overlay==='crossings'?'none':baseConfig.overlay;
 updatePending();
}
function visualConfig(c){return {...c,camera:$('camera').value,quality:$('quality').value,overlay:$('highlight').checked?'crossings':$('overlay').value};}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;setTimeout(()=>$('toast').hidden=true,4200);}
function error(message){$('formError').textContent=message;$('formError').hidden=false;}
function clearError(){$('formError').hidden=true;}
function modal(title,html){$('modalTitle').textContent=title;$('modalBody').innerHTML=html;if(!$('modal').open)$('modal').showModal();}
function setActive(on){active=on;$('pauseBtn').disabled=!on;$('cancelBtn').disabled=!on;$('replayBtn').disabled=!result;$('runBtn').querySelector('span').textContent=on?'RESTART EXPERIMENT':'THROW THEM ALL';}
function updatePending(){
 try{
  const c=readConfig(),N=parseCount(c.quantity),p=packaging(c);clearError();
  const ratio=c.spacingMm/c.lengthMm;$('ratioLabel').textContent=`D = ${ratio.toFixed(3).replace(/0+$/,'').replace(/\.$/,'')} × L`;
  $('probabilityLabel').textContent=Math.abs(ratio-2)<1e-12?'P(cross) = 1 / π':`P(cross) ≈ ${probability(c.lengthMm,c.spacingMm).toNumber().toFixed(5)}`;
  const line=N>=p.truck?`${(Number(N)/Number(p.truck)).toPrecision(3)} truckloads under your assumptions`:N>=p.box?`${(Number(N)/Number(p.box)).toFixed(2)} boxes under your assumptions`:`${N} individual match${N===1n?'':'es'}`;
  $('scaleContext').textContent=c.preset==='all'?`HYPOTHETICAL ONLY · ${compactCount(N)}. This is your assumption, not a historical manufacturing estimate.`:line;
  $('targetProjection').textContent=`Fixed-sample normal planning estimate: approximately ${compactCount(targetProjection(c,c.targetError))} trials. The conservative anytime rule generally takes more; neither is a guarantee.`;
  if(c.mode==='physics')$('physicsDetails').open=true;
 }catch(e){error(e.message);}
}
async function start(input){
 try{
  const c=validateConfig(input??readConfig());chooseBackend(c);
  if(c.mode==='physics'&&!capabilities.rapier)throw new Error('Rigid-body physics is unavailable until the pinned Rapier dependency is installed. Run npm install, restart the local server, and reload. Ideal and aggregate modes are ready now.');
  worker?.terminate();physics?.dispose();physics=null;worker=null;paused=false;physicsAccumulator=0;clearError();setActive(true);$('runStatus').textContent='RUNNING';$('pauseBtn').textContent='Ⅱ Pause';
  if(c.mode==='physics'){
   const {PhysicsExperiment}=await import('./physics/rapier.js');physics=await PhysicsExperiment.create(c);updateResult(physics.snapshot());
  }else{
   worker=makeComputeWorker();
   worker.onmessage=({data})=>{
    if(data.type==='progress')updateResult(data.payload);
    if(data.type==='cancelled'){updateResult(data.payload);setActive(false);$('runStatus').textContent='CANCELLED';}
    if(data.type==='error'){error(data.payload);setActive(false);$('runStatus').textContent='ERROR';}
   };
   worker.onerror=e=>{error(`Worker error: ${e.message}`);setActive(false);$('runStatus').textContent='ERROR';};
   worker.postMessage({type:'start',config:c});
  }
 }catch(e){error(e.message);setActive(false);$('runStatus').textContent='NOT STARTED';}
}
function numberField(id,value,formatted){$(id).textContent=formatted??value??'—';$(id).title=String(value??'No finite value');$(id).setAttribute('aria-label',String(value??'No finite value'));}
function metricCount(v){const n=BigInt(v);return n>=1000000000000n?Number(n).toExponential(2).replace('e+','e'):n>=1000000000n?(Number(n)/1e9).toFixed(2)+'B':n>=1000000n?(Number(n)/1e6).toFixed(2)+'M':compactCount(n);}
function updateResult(r){
 result=r;window.__MATCH_LAB_RESULT__=r;
 renderer.update({...r,config:visualConfig(r.config)});
 numberField('trialsValue',r.n,metricCount(r.n));numberField('crossingsValue',r.crossings,metricCount(r.crossings));
 $('trialsNote').textContent=`${compactCount(r.attempted)} attempted · ${r.backend==='aggregate'?'represented population':'measured trials'}`;
 $('crossingRate').textContent=r.observedP===null?'No included trials':`C / N = ${Number(r.observedP).toFixed(8)}`;
 numberField('piValue',r.pi,r.pi?Number(r.pi).toFixed(9):'Undefined');
 $('piQualifier').textContent=r.backend==='aggregate'?'MODEL-BASED':r.provisional?'PROVISIONAL':r.backend==='physics'?'PHYSICAL':'';
 let interval='—';
 if(r.ciLow){
  if(!r.ciHigh)interval=`[${Number(r.ciLow).toFixed(4)}, ∞)`;
  else {const half=F.of(r.ciHigh).sub(r.ciLow).div(2);interval=half.toNumber()<.001?`width ${sci(half.mul(2).toString(70),2)}`:`${Number(r.ciLow).toFixed(4)} – ${Number(r.ciHigh).toFixed(4)}`;}
 }
 numberField('intervalValue',`${r.ciLow??'undefined'} – ${r.ciHigh??'unbounded'}`,interval);
 $('intervalNote').textContent=r.ciMethod+(interval.startsWith('width')?' · endpoints in tooltip/export':'')+(r.statisticallyValidClassical?'':' · descriptive only');
 numberField('errorValue',r.absoluteError,sci(r.absoluteError));numberField('seValue',r.standardError,sci(r.standardError));
 $('timeValue').textContent=r.workMs<1000?`${r.workMs.toFixed(1)} ms`:`${(r.workMs/1000).toFixed(2)} s`;
 $('rateTitle').firstChild.textContent=r.backend==='aggregate'?'REPRESENTED N / SECOND ':'TRIALS / SECOND ';
 $('rateValue').textContent=r.rate?sci(r.rate,2):'—';$('rateValue').title=r.rateMeaning;
 $('modeLabel').textContent=r.backend==='physics'?'PHYSICAL MATCH-DROP EXPERIMENT':r.backend==='aggregate'?'MODEL-BASED AGGREGATE EXPERIMENT':'IDEAL GEOMETRIC MONTE CARLO';
 $('rendererLabel').textContent=`${renderer.mode} · seed ${r.seed}`;
 $('renderedLabel').textContent=`${r.rendered.toLocaleString()} RECORDED / ILLUSTRATED`;
 $('representationLabel').textContent=r.representation;
 $('progressBar').style.width=`${Math.min(100,Number(r.progressN)/Number(r.goal)*100)}%`;
 const primary=r.backend==='aggregate'?r.warnings.slice(0,2).join(' '):r.backend==='physics'?r.warnings[0]:r.statisticallyValidClassical?'Each trial draws an independent uniform center position and orientation. The curve and counts are measured, not scripted.':r.warnings.find(x=>x.includes('geometry')||x.includes('Finite-board'));
 $('methodNotice').classList.toggle('aggregate',r.backend==='aggregate');
 $('methodNotice').innerHTML=`<span>↗</span><p>${esc(primary)} <button id="warningsBtn" class="inline-btn">Scientific notes ↗</button></p>`;
 $('warningsBtn').onclick=()=>modal('What this result means',r.warnings.map(w=>`<p>${esc(w)}</p>`).join('')+`<p>RNG: <code>${esc(r.rng)}</code>. Integer counts are exported as strings to avoid precision loss. Reciprocal π estimates can be biased at finite sample sizes even when the crossing-rate estimate is unbiased.</p>`);
 updateChart();updateDiagnostics(r);
 if(r.done){setActive(false);$('runStatus').textContent=r.timedOut?'PARTIAL · TIMEOUT':'COMPLETE';if(!comparisons.some(x=>x.id===r.id)){comparisons.push(r);if(comparisons.length>8)comparisons.shift();updateHistory();}}
 else if(active)$('runStatus').textContent=paused?'PAUSED':r.provisional?'PROVISIONAL':'RUNNING';
}
function updateDiagnostics(r){
 const d=r.diagnostics;
 $('diagnostics').innerHTML=`<div><dt>Orientation χ² (18 bins)</dt><dd>${d.orientationChi2===null?'insufficient observations':d.orientationChi2.toFixed(2)}</dd></div><div><dt>Position χ² (18 bins)</dt><dd>${d.positionChi2===null?'insufficient observations':d.positionChi2.toFixed(2)}</dd></div><div><dt>Out of bounds / rejected</dt><dd>${esc(r.outOfBounds)} / ${esc(r.rejected)}</dd></div><div><dt>Settled / unresolved</dt><dd>${r.backend==='physics'?`${r.settledCount??r.n} / ${r.unsettled} (${r.unreleased??0} not released)`:'not a physical drop'}</dd></div>${r.backend==='physics'?`<div><dt>Collision-start events</dt><dd>${r.collisions}</dd></div><div><dt>Approximate pile fraction</dt><dd>${(r.pileFraction*100).toFixed(1)}%</dd></div><div><dt>Simulated physical time</dt><dd>${r.simulatedSeconds.toFixed(3)} s</dd></div>`:''}`;
 $('diagnostics').title=d.status;
}
function updateChart(){
 $('chartHost').innerHTML=chartSVG(result,chartKind,$('logX').checked,comparisons.filter(r=>r.id!==result?.id));
 $('chartExplanation').textContent=chartKind==='error'?'The dashed curve is a theoretical one-standard-error 1/√N scale, not a bound on each realized run.':chartKind==='parameter'?'Shading is the ideal centerline region. Aggregate dots are independent illustrative samples.':chartKind==='orientation'||chartKind==='position'?'Full included explicit/settled observations; the dashed line is the uniform expectation.':'Fixed-sample intervals are not simultaneous guarantees. Faint lines are prior session runs.';
}
function updateHistory(){
 $('historyTable').innerHTML=comparisons.length?`<table><thead><tr><th>TRIALS</th><th>METHOD</th><th>π ESTIMATE</th><th>ABS. ERROR</th><th>REPLAY</th></tr></thead><tbody>${[...comparisons].reverse().map(r=>`<tr><td title="${esc(r.n)}">${esc(compactCount(r.n))}</td><td>${esc(r.backend)}</td><td>${r.pi?Number(r.pi).toFixed(8):'undefined'}</td><td>${esc(sci(r.absoluteError,2))}</td><td><button data-replay="${esc(r.id)}">↻</button></td></tr>`).join('')}</tbody></table>`:'<p class="muted">No completed session runs.</p>';
 for(const button of $('historyTable').querySelectorAll('[data-replay]'))button.onclick=()=>{const r=comparisons.find(x=>x.id===button.dataset.replay);applyConfig(r.config);start(r.config);};
}
function inspectMatch(s){
 const label=result?.backend==='aggregate'?'Illustrative match — not an aggregate observation':`Match ${s.id}`;
 const fields={id:s.id,crossed:s.cross,included:s.included??true,settled:s.settled??'ideal placement',center_distance_mm:s.distance*1000,threshold_mm:s.threshold*1000,theta_radians:s.theta,line_relative_phase:s.u,final_position:s.q?{x:s.x,y:s.y,z:s.z}:undefined,final_quaternion:s.q,initial_position:s.initialPosition,initial_quaternion:s.initialQuaternion,initial_velocity:s.initialVelocity,initial_angular_velocity:s.initialAngularVelocity,collision_starts:s.collisions,settling_time_seconds:s.settlingTime,mass_kg:s.massKg,center_of_mass:s.centerOfMass};
 modal(label,`<div class="formula">${(s.distance*1000).toFixed(5)} mm ${s.distance<=s.threshold?'≤':'>'} ${(s.threshold*1000).toFixed(5)} mm → ${s.cross?'CROSS':'NO CROSS'}</div><p>${result.config.crossing==='centerline'?'Centerline geometry; endpoint touching counts as crossing.':'The selected finite-shape rule determines the crossing. The centerline threshold above is for comparison only.'}</p><p>Ideal specimen placement on the display board may add an integer number of line spacings. This does not change its crossing outcome.</p><pre>${esc(JSON.stringify(fields,null,2))}</pre>`);
}
function frame(now){
 const dt=Math.min(.25,(now-lastFrame)/1000);lastFrame=now;
 if(physics&&active&&!paused){
  const c=physics.config;physicsAccumulator+=dt*Number($('speed').value);
  const timeBudget=performance.now();let count=0;
  while(physicsAccumulator>=c.timeStep&&!physics.done&&count<240&&performance.now()-timeBudget<16){physics.advance(1);physicsAccumulator-=c.timeStep;count++;}
  // Simulation may run slower than wall time under load; dt is never enlarged.
  physicsAccumulator=Math.min(physicsAccumulator,1);
  if(now-lastPhysicalReport>100||physics.done){lastPhysicalReport=now;updateResult(physics.snapshot());}
  else if(result){renderer.update({...result,samples:[...physics.retired,...physics.active.map(r=>physics.measure(r))],config:visualConfig(c)});}
 }
 renderer?.render();frames++;
 if(now-lastFPS>1500){const fps=frames*1000/(now-lastFPS);const stats=renderer?.stats?.();$('drawStats').textContent=stats?`${stats.drawCalls} draws · ${Math.round(fps)} fps`:'';frames=0;lastFPS=now;}
 requestAnimationFrame(frame);
}
async function copy(text,message='Copied.'){
 try{await navigator.clipboard.writeText(text);toast(message);}catch{modal('Copy this value',`<textarea readonly>${esc(text)}</textarea>`);}
}
async function exportManifest(){if(!result)return toast('Run an experiment first.');const m=await manifest(result,{renderer:renderer.mode});downloadBlob(JSON.stringify(m,null,2),`buffon-${result.id}.json`,'application/json');}
async function reportHTML(){
 const m=await manifest(result,{renderer:renderer.mode}),svg=chartSVG(result,'convergence',true);
 return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Buffon experiment report</title><style>body{font:16px/1.65 Georgia,serif;max-width:980px;margin:45px auto;padding:20px;color:#243b2d;background:#faf9f1}h1{font-weight:400}table{width:100%;border-collapse:collapse}td{padding:8px;border-bottom:1px solid #dce0d1}td:last-child{font-family:monospace;word-break:break-all}pre{font:11px/1.5 monospace;white-space:pre-wrap;overflow-wrap:anywhere;background:#eef1e7;padding:15px}svg{width:100%;height:auto}.note{padding:12px;border-left:3px solid #b79b5e;background:#f2eddf}</style><h1>Buffon’s Match Lab</h1><p>Run ${esc(result.id)} · ${esc(result.startedUTC)}</p><table>${Object.entries({Mode:result.backend,Seed:result.seed,RNG:result.rng,Trials:result.n,Crossings:result.crossings,'Estimated π':result.pi??'undefined','Reference π':result.referencePi,'Absolute error':result.absoluteError,'95% interval':`${result.ciLow} – ${result.ciHigh??'unbounded'}`,'Interval method':result.ciMethod,'Computation time (ms)':result.workMs.toFixed(3),Representation:result.representation}).map(([k,v])=>`<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>${svg}${result.warnings.map(w=>`<p class="note">${esc(w)}</p>`).join('')}<h2>Reproducibility manifest</h2><p>SHA-256: <code>${m.integrity.sha256}</code></p><pre>${esc(JSON.stringify(m,null,2))}</pre></html>`;
}
function openExport(){
 if(!result)return toast('Run an experiment first.');
 modal('Take your experiment with you.',`<p>Results are computed locally. Export exact integer counts, settings, uncertainty, and provenance.</p><div class="button-grid"><button id="downloadJSON" class="outline-btn">Run manifest · JSON<small>SHA-256, seed, settings, checkpoints, recorded specimens</small></button><button id="downloadCSV" class="outline-btn">Convergence · CSV<small>Raw counts and exact decimal estimate strings</small></button><button id="downloadSVG" class="outline-btn">Current chart · SVG<small>Vector output from actual checkpoints</small></button><button id="downloadPNG" class="outline-btn">Board capture · PNG<small>Current rendered experiment, not a generated illustration</small></button><button id="downloadReport" class="outline-btn">Experiment report · HTML<small>Readable report with embedded manifest and chart</small></button><button id="downloadConfig" class="outline-btn">Configuration · JSON<small>All parameters, including advanced physical values</small></button></div><div class="report-actions"><button id="copySeed" class="text-btn">Copy seed</button><button id="copySettings" class="text-btn">Copy settings</button></div>`);
 $('downloadJSON').onclick=exportManifest;
 $('downloadCSV').onclick=()=>downloadBlob(csvRows(result),`buffon-${result.id}.csv`,'text/csv');
 $('downloadSVG').onclick=()=>downloadBlob(chartSVG(result,chartKind,$('logX').checked),`buffon-${chartKind}.svg`,'image/svg+xml');
 $('downloadPNG').onclick=async()=>downloadBlob(await renderer.png(),'buffon-board.png','image/png');
 $('downloadReport').onclick=async()=>downloadBlob(await reportHTML(),`buffon-report-${result.id}.html`,'text/html');
 $('downloadConfig').onclick=()=>downloadBlob(JSON.stringify(result.config,null,2),'buffon-config.json','application/json');
 $('copySeed').onclick=()=>copy(result.seed);$('copySettings').onclick=()=>copy(JSON.stringify(result.config,null,2));
}
function openMath(){modal('How a match finds π.',`
 <p>Let the match have length <strong>L</strong> and the parallel lines have spacing <strong>D</strong>. Draw an independent uniform center phase and orientation <strong>θ ∈ [0, π)</strong>.</p>
 <div class="formula">x ≤ (L / 2) |sin θ| → crossing</div><p>Here, x is the perpendicular distance to the nearest line, uniform on [0, D/2]. Integrating this region gives, for L ≤ D:</p>
 <div class="formula">P(cross) = 2L / (πD)<br>π̂ = 2LN / (DC)</div><p>At D = 2L this becomes π̂ = N/C. For a manually entered 163 throws and 52 crossings, the estimate is ${Number(163/52).toFixed(12)}. A random simulation is never forced to produce those counts.</p>
 <h3>Long matches are different.</h3><p>For r = L/D > 1, this application uses the at-least-one-crossing probability:</p><div class="formula">P = (2/π) [r − √(r² − 1) + acos(1/r)]</div><p>The implementation uses a cancellation-resistant equivalent. Counts are numbers of matches crossing at least one line, not numbers of line intersections. Long-needle aggregate draws above 1e9 are rejected because this coefficient uses floating-point trigonometry.</p>
 <h3>What an interval does—and doesn’t—say.</h3><p>The default Wilson interval is computed for the crossing probability and transformed in reverse order through K/p. With zero crossings the upper π endpoint is unbounded. Fixed-sample 95% intervals are not simultaneous 95% guarantees when watched continuously.</p><p>The explicit-mode confidence challenge instead uses a conservative Hoeffding bound with alpha spending αₙ = 0.05/[n(n+1)]. It never stops merely because the observed error happens to be small.</p>
 <h3>The important catch at enormous scale.</h3><p>Aggregate mode samples a count distribution using a probability computed from reference π. It models what a large experiment could look like; it is <strong>not independent evidence for the digits of π</strong>. Above 1e9 per increment, it uses a disclosed rounded-normal approximation. No small experiment is multiplied up and called a trillion trials.</p>
 <p>All physical parameters are assumed, configurable defaults. A rigid-body simulation is not an experimentally calibrated reproduction of a particular brand of match.</p>`);}
function openManual(){
 modal('Your real-world experiment.',`<p>Enter your observed counts. These are user measurements, not simulated results.</p><div class="field-row"><label class="field">TOTAL MATCHES N<input id="manualN" value="163"></label><label class="field">CROSSING MATCHES C<input id="manualC" value="52"></label></div><div class="field-row"><label class="field">MATCH LENGTH (mm)<input id="manualL" value="45" type="number"></label><label class="field">LINE SPACING (mm)<input id="manualD" value="90" type="number"></label></div><button id="manualCalculate" class="outline-btn">Calculate estimate</button><div id="manualOutput"></div>`);
 $('manualCalculate').onclick=()=>{
  try{const n=parseCount($('manualN').value),cross=$('manualC').value.trim()==='0'?0n:parseCount($('manualC').value);const c=validateConfig({...DEFAULTS,lengthMm:Number($('manualL').value),spacingMm:Number($('manualD').value)}),s=summary(n,cross,c);$('manualOutput').innerHTML=`<h3>π̂ = ${esc(s.pi??'undefined — no crossings')}</h3><p>95% model interval: ${esc(s.ciLow)} to ${esc(s.ciHigh??'∞')}.</p><p>Absolute error: ${esc(s.absoluteError??'undefined')}. The interval assumes independent uniform centerline trials; real throws may violate that model.</p>`;}catch(e){$('manualOutput').textContent=e.message;}
 };$('manualCalculate').click();
}
function storedConfigs(){try{return JSON.parse(localStorage.getItem('buffon-configs-v1')||'{}');}catch{return {};}}
function saveConfig(){
 let c;try{c=readConfig();}catch(e){return error(e.message);}
 modal('Save a named experiment.',`<label class="field">NAME<input id="configName" value="My match experiment" maxlength="100"></label><button id="saveNamed" class="outline-btn">Save in this browser</button><p>Saved configurations stay in local browser storage. Export JSON for a portable copy.</p>`);
 $('saveNamed').onclick=()=>{const name=$('configName').value.trim();if(!name)return;const all=storedConfigs();all[name]=c;try{localStorage.setItem('buffon-configs-v1',JSON.stringify(all));$('modal').close();toast('Configuration saved locally.');}catch{toast('Browser storage unavailable; export configuration JSON instead.');}};
}
function loadConfig(){
 const all=storedConfigs();modal('Open an experiment.',`<p>Load a saved configuration, import a verified manifest, or edit all advanced parameters as JSON.</p><div class="config-list">${Object.keys(all).map((name,i)=>`<button data-config-index="${i}">${esc(name)}</button>`).join('')}</div><div class="report-actions"><button id="importConfigBtn" class="outline-btn">Import JSON file</button><button id="editConfigBtn" class="outline-btn">Edit complete configuration</button></div>`);
 for(const b of $('modalBody').querySelectorAll('[data-config-index]'))b.onclick=()=>{applyConfig(all[Object.keys(all)[Number(b.dataset.configIndex)]]);$('modal').close();toast('Loaded settings; press Throw them all to run.');};
 $('importConfigBtn').onclick=()=>$('importFile').click();$('editConfigBtn').onclick=()=>{
  modal('Complete experiment configuration',`<p>All lengths ending in Mm are millimeters; physics internally uses meters, kilograms, seconds, and radians.</p><textarea id="configEditor" style="height:360px">${esc(JSON.stringify(readConfig(),null,2))}</textarea><button id="applyJSON" class="outline-btn">Validate and apply</button><p id="jsonError" class="danger-note"></p>`);
  $('applyJSON').onclick=()=>{try{applyConfig(JSON.parse($('configEditor').value));$('modal').close();toast('Settings applied.');}catch(e){$('jsonError').textContent=e.message;}};
 };
}
async function importJSON(file){
 try{
  if(file.size>20000000)throw new RangeError('Import limit is 20 MB.');const data=JSON.parse(await file.text());
  if(data.integrity&&!await verifyManifest(data))throw new Error('Manifest hash verification failed; no settings were imported.');
  applyConfig(data.config??data);$('modal').close();toast(data.integrity?'Manifest hash verified; settings loaded. Press Throw them all to replay.':'Configuration loaded. Press Throw them all to run.');
 }catch(e){error(e.message);}
}
function startStudy(){
 if(studyWorker){studyWorker.terminate();studyWorker=null;$('studyBtn').textContent='Run study →';$('studyStatus').textContent='Study cancelled; partial replicates not summarized.';return;}
 try{
  const c=readConfig();if(c.mode==='physics')throw new Error('Repeated studies currently support ideal and aggregate computation, not physical drops.');
  if(c.challenge)throw new Error('Repeated studies require fixed trial counts; turn off the confidence challenge.');
  const repeats=Math.max(1,Math.min(1000,Math.floor(Number($('repetitions').value)||100)));
  if(chooseBackend(c)==='explicit'&&BigInt(c.quantity)*BigInt(repeats)>100000000n)throw new Error('Interactive study limit: 1e8 total explicit trials. Reduce repetitions or choose a disclosed aggregate backend.');
  studyWorker=makeComputeWorker();$('studyBtn').textContent='Cancel study';
  studyWorker.onmessage=({data})=>{
   if(data.type==='study-progress')$('studyStatus').textContent=`${data.payload.completed} / ${data.payload.total} independent seeded runs`;
   if(data.type==='error'){toast(data.payload);studyWorker.terminate();studyWorker=null;$('studyBtn').textContent='Run study →';}
   if(data.type==='study'){
    studyRows=data.payload;const s=summarizeStudy(studyRows);$('studyOutput').innerHTML=studyHistogram(s.errors)+`<dl><div><dt>Finite / undefined estimates</dt><dd>${s.finiteEstimates} / ${s.undefinedEstimates}</dd></div><div><dt>Mean / median (finite runs)</dt><dd>${s.mean?Number(s.mean).toFixed(6):'—'} / ${s.median?Number(s.median).toFixed(6):'—'}</dd></div><div><dt>RMSE / variance (finite runs)</dt><dd>${sci(s.rmse,2)} / ${sci(s.variance,2)}</dd></div><div><dt>Reference inclusion in intervals</dt><dd>${(s.coverage*100).toFixed(1)}%</dd></div></dl><p class="muted">${esc(s.conditioning)} ${chooseBackend(c)==='aggregate'?'Model-based distribution study; probability supplied from reference π.':''}</p><button id="exportStudy" class="text-btn">Export study data & summary ↓</button>`;
    $('exportStudy').onclick=()=>downloadBlob(JSON.stringify({schema:'buffon-study/v1',config:c,summary:{...s,errors:undefined},replicates:studyRows},null,2),'buffon-study.json','application/json');
    studyWorker.terminate();studyWorker=null;$('studyBtn').textContent='Run study →';
   }
  };studyWorker.postMessage({type:'study',config:c,repetitions:repeats});
 }catch(e){toast(e.message);}
}
function benchmark(){
 $('benchmarkBtn').disabled=true;const bench=makeComputeWorker();
 bench.onmessage=({data})=>{
  if(data.type==='progress'&&data.payload.done){const r=data.payload,threshold=Math.min(10000000,Math.max(100000,Math.round(r.rate*2/100000)*100000));$('benchmarkOutput').textContent=`Measured ${sci(r.rate,2)} explicit trials/s in this browser. Auto threshold set to ${threshold.toLocaleString()} trials (about two seconds of sampled work). GPU and physics rates were not measured.`;form.elements.namedItem('explicitLimit').value=threshold;$('benchmarkBtn').disabled=false;bench.terminate();updatePending();}
  if(data.type==='error'){$('benchmarkOutput').textContent=data.payload;$('benchmarkBtn').disabled=false;bench.terminate();}
 };bench.postMessage({type:'start',config:{...DEFAULTS,quantity:'1000000',backend:'explicit',renderLimit:1,seed:'benchmark-fixed-v1'}});
}
async function showScope(){
 let status=globalThis.__BUFFON_VALIDATION__??null;try{if(!globalThis.__BUFFON_STANDALONE__)status=await fetch('./validation/validation-summary.json').then(r=>r.ok?r.json():null);}catch{}
 modal('Implementation & validation status',`<p>This release implements the numerical laboratory and provides a mature-engine 3D rendering / physics path. It does <strong>not</strong> claim all 87 sections of the supplied specification are complete.</p><div class="status-grid"><p><strong>Numerical engine</strong><br>Seeded geometry, robust intervals, large-count arithmetic, aggregate distributions, repeated studies, manifests and exports.</p><p><strong>This installation</strong><br>Three.js: ${capabilities.three?'available':'not installed'}<br>Rapier: ${capabilities.rapier?'available':'not installed'}<br>Active renderer: ${esc(renderer.mode)}</p><p><strong>Original package validation</strong><br>${status?`${status.testsPassed} tests passed; ${status.testsSkipped} dependency-gated physics tests skipped.`:'See validation/ for actual test outputs.'}<br>Physics and WebGL are not validated in the packaging environment.</p><p><strong>Important limitations</strong><br>No GPU statistical compute, no Parquet, no optical path tracing / depth of field, no empirical material calibration, no physical auto-retry, no simultaneous experiment race.</p></div><p>Canvas preview is labeled as such. It is not advertised as photorealism. Cinematic changes WebGL resolution and shadow settings, not optical effects. Density / parameter overlays inside the board are Canvas-preview features; the analytical charts work with either renderer.</p><p>Long-needle aggregate counts above 1e9 are rejected rather than claiming precision unavailable from floating-point trigonometry. The maximum supported quantity is 1e48, not an unrestricted integer range.</p><p>Read <code>docs/IMPLEMENTATION_STATUS.md</code>, <code>docs/SCIENTIFIC_NOTES.md</code> and <code>validation/VALIDATION_REPORT.md</code> in the ZIP for the detailed acceptance map and measured results.</p>`);
}
function bind(){
 for(const [value,label] of PRESETS){const option=document.createElement('option');option.value=value;option.textContent=label;$('preset').append(option);}
 form.addEventListener('submit',e=>{e.preventDefault();start();});
 form.addEventListener('input',e=>{if(e.target.name==='quantity')$('preset').value='custom';updatePending();});
 form.addEventListener('change',e=>{
  if(e.target.name==='preset'){try{$('quantity').value=presetCount(e.target.value,readConfig());}catch(err){error(err.message);}}
  if(['matchesPerBox','boxesPerCase','casesPerPallet','palletsPerTruck'].includes(e.target.name)&&['box','boxes','case','cases','pallet','pallets','truck','fleet','warehouse'].includes($('preset').value)){try{$('quantity').value=presetCount($('preset').value,readConfig());}catch{}}
  updatePending();
 });
 $('newSeedBtn').onclick=()=>{$('seed').value=newSeed();updatePending();};
 $('pauseBtn').onclick=()=>{if(!active)return;paused=!paused;worker?.postMessage({type:paused?'pause':'resume'});$('pauseBtn').textContent=paused?'▶ Resume':'Ⅱ Pause';$('runStatus').textContent=paused?'PAUSED':'RUNNING';};
 $('cancelBtn').onclick=()=>{if(physics){const r={...physics.snapshot(),cancelled:true};updateResult(r);setActive(false);$('runStatus').textContent='CANCELLED';}else worker?.postMessage({type:'cancel'});};
 $('replayBtn').onclick=()=>{if(result){applyConfig(result.config);start(result.config);}};
 for(const id of ['camera','quality','highlight','overlay'])$(id).onchange=()=>{if(result)renderer.update({...result,config:visualConfig(result.config)});};
 $('captureBtn').onclick=async()=>{if(renderer)downloadBlob(await renderer.png(),'buffon-board.png','image/png');};
 $('logX').onchange=updateChart;
 for(const b of document.querySelectorAll('[data-chart]'))b.onclick=()=>{chartKind=b.dataset.chart;for(const t of document.querySelectorAll('[data-chart]')){t.classList.toggle('active',t===b);t.setAttribute('aria-selected',String(t===b));}updateChart();};
 $('helpBtn').onclick=openMath;$('manualBtn').onclick=openManual;$('exportBtn').onclick=openExport;$('closeModalBtn').onclick=()=>$('modal').close();
 $('scopeBtn').onclick=showScope;$('saveConfigBtn').onclick=saveConfig;$('loadConfigBtn').onclick=loadConfig;
 $('shareBtn').onclick=()=>{try{if(globalThis.__BUFFON_STANDALONE__)return copy(JSON.stringify(readConfig(),null,2),'Configuration copied. Import it into another installation.');copy(location.origin+location.pathname+'#config='+encodeURIComponent(JSON.stringify(readConfig())),'Shareable configuration URL copied.');}catch(e){error(e.message);}};
 $('importFile').onchange=e=>{const file=e.target.files?.[0];if(file)importJSON(file);e.target.value='';};
 $('studyBtn').onclick=startStudy;$('benchmarkBtn').onclick=benchmark;$('clearHistoryBtn').onclick=()=>{comparisons=[];updateHistory();updateChart();};
 document.addEventListener('keydown',e=>{if(e.key===' '&&!['INPUT','SELECT','TEXTAREA','BUTTON'].includes(document.activeElement.tagName)&&active){e.preventDefault();$('pauseBtn').click();}});
}
async function boot(){
 bind();
 try{if(!globalThis.__BUFFON_STANDALONE__)capabilities=await fetch('./api/capabilities').then(r=>r.json());}catch{}
 if(capabilities.three){try{const {ThreeBoard}=await import('./render/three.js');renderer=await ThreeBoard.create($('boardHost'),inspectMatch);}catch(e){$('boardHost').replaceChildren();renderer=new CanvasBoard($('boardHost'),inspectMatch);toast(`WebGL unavailable; using a labeled Canvas preview. ${e.message}`);}}
 else renderer=new CanvasBoard($('boardHost'),inspectMatch);
 $('physicsAvailability').textContent=capabilities.rapier?'Rapier is installed. Bodies use a fixed timestep, compound mass geometry and post-settle measurement. Defaults are uncalibrated assumptions.':'Rapier is not installed. Run npm install to enable actual 3D rigid-body physics. No fake physical fallback is used.';
 let initial={...DEFAULTS};if(matchMedia('(prefers-reduced-motion: reduce)').matches)initial.reducedMotion=true;
 if(location.hash.startsWith('#config=')){try{initial=validateConfig(JSON.parse(decodeURIComponent(location.hash.slice(8))));}catch(e){toast('Invalid shared configuration; using defaults.');}}
 applyConfig(initial);renderer.setConfig(initial);requestAnimationFrame(frame);
 // A real seeded demonstration is computed at startup; never a hard-coded result.
 await start(initial);
 window.__MATCH_LAB__={start,applyConfig,get result(){return result;},get renderer(){return renderer;},capabilities};
}
boot().catch(e=>{error(`Initialization error: ${e.message}`);console.error(e);});
