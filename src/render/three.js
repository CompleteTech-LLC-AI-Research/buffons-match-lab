import {displayPose,textureCanvas} from './common.js';
export class ThreeBoard {
 static async create(host,onPick){const T=await import('three');const {OrbitControls}=await import('three/addons/controls/OrbitControls.js');return new ThreeBoard(T,OrbitControls,host,onPick);}
 constructor(T,OrbitControls,host,onPick){
  this.T=T;this.host=host;this.onPick=onPick;this.mode='WebGL · GPU-instanced PBR';
  this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true});this.canvas=this.renderer.domElement;host.append(this.canvas);
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;
  this.scene=new T.Scene();this.scene.background=new T.Color('#18241f');
  this.camera=new T.PerspectiveCamera(39,1,.001,30);this.controls=new OrbitControls(this.camera,this.canvas);this.controls.enableDamping=false;this.controls.minDistance=.05;this.controls.maxDistance=8;
  this.scene.add(new T.HemisphereLight('#e9f2dc','#5d4630',1.25));
  this.light=new T.DirectionalLight('#fff0d4',3.4);this.light.position.set(-.35,1.2,.2);this.light.castShadow=true;this.light.shadow.camera.near=.01;this.light.shadow.camera.far=6;this.light.shadow.normalBias=.0001;this.light.shadow.bias=-.00002;this.scene.add(this.light);
  const fill=new T.DirectionalLight('#d1e0e2',.65);fill.position.set(.5,.4,-.6);this.scene.add(fill);
  this.group=new T.Group();this.scene.add(this.group);this.boardObjects=[];this.matches=null;this.config=null;this.lastCamera=null;
  this.ray=new T.Raycaster();this.pointer=new T.Vector2();
  let down;
  this.canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  this.canvas.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5||!this.matches)return;const box=this.canvas.getBoundingClientRect();this.pointer.set((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2);this.ray.setFromCamera(this.pointer,this.camera);const hit=this.ray.intersectObjects([this.matches.shaft,this.matches.head])[0];if(hit&&hit.instanceId!==undefined)this.onPick(this.result.samples[hit.instanceId]);});
  this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(host);this.resize();
 }
 resize(){const w=this.host.clientWidth||800,h=this.host.clientHeight||480;this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 materialTexture(kind){const T=this.T,t=new T.CanvasTexture(textureCanvas(kind));t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=this.renderer.capabilities.getMaxAnisotropy();return t;}
 clearBoard(){for(const o of this.boardObjects){this.group.remove(o);o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose();}}this.boardObjects=[];}
 setConfig(c){
  const T=this.T,old=this.config;this.config=c;
  this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,c.quality==='performance'?1:c.quality==='balanced'?1.5:2));
  const shadow=c.quality==='performance'?512:c.quality==='balanced'?1024:c.quality==='high'?2048:4096;
  if(this.light.shadow.mapSize.x!==shadow){this.light.shadow.mapSize.set(shadow,shadow);this.light.shadow.map?.dispose();this.light.shadow.map=null;}
  const W=c.boardWidthMm/1000,D=c.boardDepthMm/1000;
  const ext=Math.max(W,D);Object.assign(this.light.shadow.camera,{left:-ext,right:ext,top:ext,bottom:-ext});this.light.shadow.camera.updateProjectionMatrix();
  if(!old||['boardWidthMm','boardDepthMm','spacingMm','lineWidthMm','surface'].some(k=>old[k]!==c[k])){
   this.clearBoard();const paper=this.materialTexture(c.surface==='wood'?'wood':c.surface==='lab'?'lab':'paper');
   const board=new T.Mesh(new T.BoxGeometry(W,.012,D),new T.MeshStandardMaterial({map:paper,roughness:.97,bumpMap:paper,bumpScale:.00009,color:'#fff5df'}));board.position.y=-.006;board.receiveShadow=true;this.group.add(board);this.boardObjects.push(board);
   const desk=new T.Mesh(new T.BoxGeometry(W*4,.025,D*4),new T.MeshStandardMaterial({color:'#242c25',roughness:.89}));desk.position.y=-.0245;desk.receiveShadow=true;this.group.add(desk);this.boardObjects.push(desk);
   const spacing=c.spacingMm/1000;let count=0;for(let x=Math.ceil(-W/2/spacing)*spacing;x<=W/2&&count<1000;x+=spacing,count++){
    const line=new T.Mesh(new T.PlaneGeometry(Math.max(c.lineWidthMm/1000,.00008),D),new T.MeshStandardMaterial({color:'#463727',roughness:1,transparent:true,opacity:.73,depthWrite:false}));line.rotation.x=-Math.PI/2;line.position.set(x,.00001,0);this.group.add(line);this.boardObjects.push(line);
   }
  }
  this.group.rotation.z=c.mode==='physics'?c.tiltDeg*Math.PI/180:0;
  if(c.camera!==this.lastCamera){
   const scale=Math.max(W,D);this.camera.position.set(c.camera==='top'?0:scale*.15,c.camera==='top'?scale*1.6:scale*1.1,c.camera==='top'?.0001:scale*.92);
   if(c.camera==='macro')this.camera.position.multiplyScalar(.48);this.controls.target.set(0,0,0);this.controls.update();this.lastCamera=c.camera;
  }
  if(!this.matches||!old||['lengthMm','shaftWidthMm','headRadiusMm','renderLimit'].some(k=>old[k]!==c[k]))this.makeMatches(c);
 }
 makeMatches(c){
  const T=this.T;
  if(this.matches)for(const m of [this.matches.shaft,this.matches.head]){this.group.remove(m);m.geometry.dispose();m.material.map?.dispose();m.material.dispose();}
  const L=c.lengthMm/1000,r=c.headRadiusMm/1000,w=c.shaftWidthMm/1000;
  const wood=this.materialTexture('paper');wood.repeat.set(1,10);
  const shaft=new T.InstancedMesh(new T.BoxGeometry(L-2*r,w,w).translate(-r,0,0),new T.MeshStandardMaterial({color:'#efd6a1',roughness:.9,map:wood,bumpMap:wood,bumpScale:.000025}),Math.max(1000,c.renderLimit));
  const head=new T.InstancedMesh(new T.SphereGeometry(r,12,8).translate(L/2-r,0,0),new T.MeshStandardMaterial({color:'#913a26',roughness:1,bumpMap:wood,bumpScale:.000075}),Math.max(1000,c.renderLimit));
  for(const m of [shaft,head]){m.count=0;m.castShadow=true;m.receiveShadow=true;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;this.group.add(m);}
  this.matches={shaft,head};
 }
 update(result){
  this.result=result;this.setConfig(result.config);const T=this.T,c=this.config,matrix=new T.Matrix4(),q=new T.Quaternion(),pos=new T.Vector3(),scale=new T.Vector3(1,1,1),col=new T.Color();
  const n=Math.min(result.samples.length,this.matches.shaft.instanceMatrix.count);
  for(let i=0;i<n;i++){
   const s=result.samples[i],p=displayPose(s,c);pos.set(p.x,p.y,p.z);q.set(p.q.x,p.q.y,p.q.z,p.q.w);matrix.compose(pos,q,scale);
   this.matches.shaft.setMatrixAt(i,matrix);this.matches.head.setMatrixAt(i,matrix);
   const high=c.overlay==='crossings'&&s.cross;this.matches.shaft.setColorAt(i,col.set(high?'#ffd388':'#ffffff'));this.matches.head.setColorAt(i,col.set(high?'#ffdf9d':'#ffffff'));
  }
  for(const m of [this.matches.shaft,this.matches.head]){m.count=n;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
 }
 render(){this.controls.update();this.renderer.render(this.scene,this.camera);}
 stats(){return {drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,displayed:this.matches?.shaft.count||0};}
 async png(){this.render();return new Promise(resolve=>this.canvas.toBlob(resolve,'image/png'));}
 dispose(){this.ro.disconnect();this.controls.dispose();this.renderer.dispose();this.canvas.remove();}
}
