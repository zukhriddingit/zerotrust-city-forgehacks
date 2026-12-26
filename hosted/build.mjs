import {build} from 'vite';
import {existsSync} from 'node:fs';
import {readFile, writeFile, mkdir, copyFile, cp, readdir} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
const opts = {
  root: resolve('hosted'), publicDir: resolve('public'),
  configFile: false, envDir: false, resolve: { alias: { '@': resolve('src') } },
  define: { 'process.env.NODE_ENV': '"production"' }
};
// The browser and the Site Worker share the exact same pure game engine.
const client = resolve('hosted/.cache/client');
await build({...opts, build:{outDir:client, emptyOutDir:true, chunkSizeWarningLimit:1900}});
const mime = {'.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.mp3':'audio/mpeg','.md':'text/plain; charset=utf-8'};
const files = {};
for (const path of (await readdir(client,{recursive:true})).sort()) {
  const type = mime[extname(path)];
  if (type) files['/'+path] = [type, (await readFile(resolve(client,path))).toString('base64')];
}
await build({...opts, publicDir:false, build:{
  outDir:resolve('dist/server'), emptyOutDir:true, minify:true,
  lib:{entry:resolve('hosted/worker.ts'),formats:['es'],fileName:()=>'index.js'},
  rolldownOptions:{output:{codeSplitting:false}}
}});
const workerPath='dist/server/index.js';
const handler=await readFile(workerPath,'utf8');
if (!handler.includes('SITE_FILES')) throw new Error('Missing embedded files table');
await writeFile(workerPath,'const SITE_FILES='+JSON.stringify(files)+';\n'+handler);
await cp("hosted/drizzle", "dist/drizzle", { recursive: true });
// The deployment checkout owns the Site identity. A local build needs no project ID.
if (existsSync('.openai/hosting.json')) {
  await mkdir('dist/.openai',{recursive:true});
  await copyFile('.openai/hosting.json','dist/.openai/hosting.json');
}
