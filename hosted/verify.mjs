import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import { localDb } from "./localDb.mjs";
import worker from "../dist/server/index.js";
const DB = localDb();
const journal = JSON.parse(await readFile("dist/drizzle/meta/_journal.json", "utf8"));
assert.equal(journal.entries[0]?.tag, "0000_attacker_requests");
for (const { tag } of journal.entries) {
  assert.deepEqual(await readFile(`dist/drizzle/${tag}.sql`), await readFile(`hosted/drizzle/${tag}.sql`));
}
const origin = "https://city.invalid";
const get = (path,env={})=>worker.fetch(new Request(origin+path),env);
const route = "/api/attacker";
const turn = (scenarioId,query="",env={},commands=[]) => worker.fetch(new Request(origin+route+query,{
  method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({scenarioId,commands})
}),{DB,...env});
const root=await get("/");
assert.equal(root.status,200);
const html=await root.text();
const files=[...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map(m=>m[1]);
assert(files.some(x=>x.endsWith(".js")));
for(const path of [...files,...["gate","decoy","breach","end","watch","harbour"].map(x=>"/sounds/"+x+".mp3")]){
  const r=await get(path);
  assert.equal(r.status,200);
  const data=Buffer.from(await r.arrayBuffer());
  assert.deepEqual(data,await readFile("hosted/.cache/client"+path));
  if(path.endsWith(".js"))assert(!/ANTHROPIC_API_KEY|api\.anthropic\.com/.test(data.toString()));
}
assert.equal((await get("/src/worker.ts")).status,404);
assert.equal((await (await get(route,{LLM_MODE:"live"})).json()).scriptedOnly,true);
for(const id of ["first-breach","shared-keys"])assert.equal((await (await turn(id)).json()).source,"scripted");
assert.equal((await turn("first-breach","?opponent=haiku")).status,503);
assert.equal((await turn("first-breach","",{},[{type:"end_round",attackerMoveId:"steal:customer-vault"}])).status,400);
// Exercise the real SDK serialization through a local, synthetic fetch. Never call a model.
const model="claude-haiku-5-5";
const fake={LLM_MODE:"live",ANTHROPIC_API_KEY:"offline-fixture"};
assert.equal((await get("/",fake)).headers.get("location"),"/?opponent=haiku");
let requested=false;
globalThis.fetch=async (url,init)=>{
  assert.equal(new URL(url).origin,"https://api.anthropic.com");
  assert.equal(JSON.parse(init.body).model,model);
  requested=true;
  return Response.json({id:"fixture",type:"message",model,role:"assistant",content:[{type:"text",text:JSON.stringify({moveId:"spread:g2"})}],stop_reason:"end_turn",usage:{input_tokens:1,output_tokens:1}});
};
const strict=await turn("first-breach","?opponent=haiku",fake);
assert(requested);
const answer=await strict.json();
assert.equal(answer.source,"model");
assert.equal(answer.model,model);
assert.equal(answer.moveId,"spread:g2");
DB.close();
console.log("Worker routing, browser assets, six sounds, legal history, scripted mode and offline Haiku fixture passed.");
