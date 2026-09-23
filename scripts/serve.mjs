import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {spawn} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const port=Number(process.env.PORT||4173),host='127.0.0.1';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8','.map':'application/json'};
const server=http.createServer((req,res)=>{
 const fail=(status,msg)=>{res.writeHead(status,{'Content-Type':'text/plain'});res.end(msg);};
 try{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/api/capabilities'){
   const capabilities={three:fs.existsSync(path.join(root,'node_modules/three/build/three.module.js')),rapier:fs.existsSync(path.join(root,'node_modules/@dimforge/rapier3d-compat/rapier.es.js')),node:process.version,version:'1.0.0',localOnly:true};
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(capabilities));return;
  }
  const relative=decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname),full=path.resolve(root,'.'+relative);
  if(!full.startsWith(root+path.sep))return fail(403,'Forbidden');
  if(!fs.existsSync(full)||!fs.statSync(full).isFile())return fail(404,'Not found');
  const real=fs.realpathSync(full);if(!real.startsWith(root+path.sep))return fail(403,'Forbidden');
  const mime=types[path.extname(real)];if(!mime)return fail(403,'Unsupported file type');
  res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"});
  fs.createReadStream(real).pipe(res);
 }catch(err){fail(400,'Invalid request');}
});
server.on('error',e=>{console.error(`Cannot start local server: ${e.message}`);process.exitCode=1;});
server.listen(port,host,()=>{
 const url=`http://${host}:${port}`;console.log(`\nBuffon’s Match Lab\n${url}\n\nCtrl+C stops the local server.\nNo network simulation service or account is used.\n`);
 if(process.argv.includes('--open')){
  const command=process.platform==='win32'?'cmd':process.platform==='darwin'?'open':'xdg-open';
  const args=process.platform==='win32'?['/c','start','',url]:[url];
  const child=spawn(command,args,{stdio:'ignore',detached:true});child.on('error',()=>{});child.unref();
 }
});
