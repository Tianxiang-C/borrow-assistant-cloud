import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {resilientInterpret,listProviderModels,getPolicy,savePolicy,recordAttempt,getEvents} from "./ai_resilience.mjs";
import {aiFailure,interpret} from "./manager.mjs";
import {ensureManager} from "./manager_state.mjs";
import {page,script} from "./manager_ui.mjs";
import vm from "node:vm";
const input={provider:"gemini",text:"test",image:{mime:"image/png",data:"AAAA"}};
const env={GEMINI_MODEL:"primary",GEMINI_API_KEY:"synthetic"};
const date="2026-11-24";
const fail=(code,status)=>Object.assign(Error(code),{code,upstreamStatus:status});
test("transient failure retries primary then explicitly configured same-provider backup",async()=>{
 const models=[],events=[],delays=[];
 const result=await resilientInterpret(async(i,l,e)=>{
  models.push(e.GEMINI_MODEL);assert.equal(i.image,input.image);assert.equal(e.GEMINI_API_KEY,"synthetic");
  if(models.length<3)throw fail("ai-service-unavailable",503);
  return {message:"success",actions:[]};
 },input,[],env,date,{backup:"backup",sleep:async ms=>delays.push(ms),record:async e=>events.push(e)});
 assert.deepEqual(models,["primary","primary","backup"]);assert.equal(delays.length,2);
 assert.equal(result.ai.attempts,3);assert.equal(result.ai.fallback,true);
 assert.deepEqual(events.map(x=>x.http_status),[503,503,200]);
});
test("no automatic fallback for credentials, quota, invalid response, or when disabled",async()=>{
 for(const code of ["ai-key-invalid","ai-quota","ai-permission","ai-model-unavailable","invalid-ai-response"]){
  let n=0;await assert.rejects(()=>resilientInterpret(async()=>{n++;throw fail(code);},input,[],env,date,{backup:"backup",sleep:async()=>{}}),e=>e.code===code);assert.equal(n,1);
 }
 for(const opts of [{retry:false,backup:"backup"},{backup:""},{backup:"primary"}]){
  let n=0;await assert.rejects(()=>resilientInterpret(async()=>{n++;throw fail("ai-network");},input,[],env,date,{...opts,sleep:async()=>{}}),/ai-network/);assert.equal(n,opts.retry===false?1:2);
 }
 let n=0,t=0;await assert.rejects(()=>resilientInterpret(async()=>{n++;t+=30000;throw fail("ai-timeout");},input,[],env,date,{backup:"backup",clock:()=>t,sleep:async()=>{}}),/ai-timeout/);assert.equal(n,1);
});
test("retry succeeds once, diagnostics failure does not invalidate a successful answer",async()=>{
 let n=0;const r=await resilientInterpret(async()=>{if(++n===1)throw fail("ai-service-unavailable");return {message:"ok",actions:[]};},input,[],env,date,{backup:"backup",sleep:async()=>{},record:async()=>{throw Error("db");}});
 assert.equal(n,2);assert.equal(r.ai.fallback,false);
});
test("catalog is restricted to fixed official hosts, filters Gemini generation methods",async()=>{
 const r=await listProviderModels("gemini",env,aiFailure,async(url,options)=>{
 assert.equal(new URL(url).hostname,"generativelanguage.googleapis.com");assert.equal(options.redirect,"manual");assert.equal(options.headers["x-goog-api-key"],"synthetic");
 return new Response(JSON.stringify({models:[{name:"models/gemini-test",supportedGenerationMethods:["generateContent"]},{name:"models/embed",supportedGenerationMethods:["embedContent"]},{name:"models/bad/name",supportedGenerationMethods:["generateContent"]}]}));
 });
 assert.deepEqual(r.models,["gemini-test"]);assert.equal(r.truncated,false);
 await assert.rejects(()=>listProviderModels("__proto__",env,aiFailure),/ai-not-configured/);
});
test("upstream HTTP code retained without provider body",async()=>{
 await assert.rejects(()=>interpret({provider:"gemini",text:"test"},[],env,date,async()=>new Response(JSON.stringify({error:{message:"secret synthetic"}}),{status:503})),e=>e.upstreamStatus===503&&e.code==="ai-service-unavailable"&&!e.message.includes("synthetic"));
});
test("policy and bounded safe history use additive SQLite schema",async()=>{
 const raw=new DatabaseSync(":memory:");
 const db={prepare(sql){let args=[];const p={bind(...v){args=v;return p;},async all(){return {results:raw.prepare(sql).all(...args)};},async run(){return {meta:{changes:Number(raw.prepare(sql).run(...args).changes)}};}};return p;},async batch(stmts){raw.exec("BEGIN");try{const out=[];for(const s of stmts)out.push(await s.run());raw.exec("COMMIT");return out;}catch(e){raw.exec("ROLLBACK");throw e;}}};
 try{
  await ensureManager(db);await ensureManager(db);
  assert.deepEqual((await getPolicy(db)).gemini,{backup:"",retry:true});
  await savePolicy(db,{provider:"gemini",backup:"backup",retry:true});
  assert.equal((await getPolicy(db)).gemini.backup,"backup");
  await assert.rejects(()=>savePolicy(db,{provider:"gemini",backup:"https://evil.invalid",retry:true}),/invalid-ai-policy/);
  await recordAttempt(db,{provider:"gemini",model:"primary",result:"ai-service-unavailable",http_status:503,elapsed_ms:5},"chat");
  assert.equal((await getEvents(db))[0].http_status,503);
  assert.doesNotMatch(JSON.stringify(await getEvents(db)),/synthetic|AAAA/);
 }finally{raw.close();}
});
test("V2.4 UI parses and exposes explicit fallback settings",()=>{
 assert.match(page,/V2\.7\.1/);assert.match(script,/保存容错设置/);assert.match(script,/查询模型目录/);assert.match(script,/AI 调用记录/);assert.doesNotThrow(()=>new vm.Script(script));
});
