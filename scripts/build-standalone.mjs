/** Tiny purpose-built bundler for this project's named-import modules; no external bundler or CDN. */
import fs from 'node:fs';import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
function bundle(entry){
 const modules=new Map();let code='';
 function visit(file){
  file=path.resolve(file);if(modules.has(file))return modules.get(file);
  const id='M'+modules.size;modules.set(file,id);let text=fs.readFileSync(file,'utf8');
  text=text.replace(/^import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?/gm,(_,names,ref)=>{
   if(!ref.startsWith('.'))throw new Error('Standalone bundle cannot include external '+ref);
   return `const {${names.replace(/\s+as\s+/g,':')}}=${visit(path.resolve(path.dirname(file),ref))};`;
  });
  const exports=[...text.matchAll(/^export\s+(?:async\s+)?(?:function|class|const|let)\s+(\w+)/gm)].map(x=>x[1]);
  text=text.replace(/^export\s+/gm,'');
  text=text.replace(/new URL\('\.\/core\/worker\.js',import\.meta\.url\)/g,'globalThis.__BUFFON_WORKER_URL__');
  code+=`const ${id}=(()=>{\n${text}\nreturn {${exports.join(',')}};\n})();\n`;return id;
 }
 visit(path.resolve(root,entry));return `'use strict';\n${code}`;
}
const worker=bundle('src/core/worker.js'),main=bundle('src/main.js');
let html=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script[\s\S]*?<\/script>/g,'').replace('<link rel="stylesheet" href="./style.css">',`<style>${fs.readFileSync(path.join(root,'style.css'),'utf8')}</style>`);
html=html.replace('<style>',`<script>${fs.readFileSync(path.join(root,'src/ui/theme.js'),'utf8')}</script><style>`);
const statusFile=path.join(root,'validation/validation-summary.json'),status=fs.existsSync(statusFile)?JSON.parse(fs.readFileSync(statusFile,'utf8')):null;
const bootstrap=`globalThis.__BUFFON_VALIDATION__=${JSON.stringify(status)};globalThis.__BUFFON_STANDALONE__=true;globalThis.__BUFFON_WORKER_URL__=URL.createObjectURL(new Blob([atob('${Buffer.from(worker).toString('base64')}')],{type:'text/javascript'}));\n${main}`;
html=html.replace('</body>',`<script>${bootstrap.replaceAll('</script','<\\/script')}</script></body>`);
fs.writeFileSync(path.join(root,'Buffons-Match-Lab.html'),html);console.log('Built standalone offline numerical laboratory: Buffons-Match-Lab.html');
