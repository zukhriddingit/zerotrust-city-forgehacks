import { createServer } from 'node:http';
import { localDb } from "./localDb.mjs";
import worker from '../dist/server/index.js';
const DB = localDb();
const flag = process.argv.indexOf('--port');
const port = flag < 0 ? 4325 : Number(process.argv[flag + 1]);
const base = 'http://127.0.0.1:' + port;
createServer(async (req,res) => {
  const opts = {method:req.method,headers:req.headers};
  if (req.method==='POST') Object.assign(opts,{body:req,duplex:'half'});
  try {
    const response=await worker.fetch(new Request(base+req.url,opts),{DB});
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch { res.writeHead(500).end(); }
}).listen(port,'127.0.0.1',()=>console.log('Local: '+base));
