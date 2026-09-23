import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
let files=0,failed=0;
function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(entry.isDirectory())walk(p);else if(/\.m?js$/.test(p)){files++;const r=spawnSync(process.execPath,['--check',p],{encoding:'utf8'});if(r.status!==0){console.error(r.stderr);failed++;}}}}
for(const d of ['src','tests','scripts'])walk(d);
console.log(`${files} JavaScript modules syntax-checked; ${failed} failures.`);process.exitCode=failed?1:0;
