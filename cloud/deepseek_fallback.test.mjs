import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {resilientInterpret,deepseekVision,getCrossPolicy,saveCrossPolicy} from "./ai_resilience.mjs";
import {interpret} from "./manager.mjs";
import {ensureManager} from "./manager_state.mjs";
import {page,script} from "./manager_ui.mjs";
import vm from "node:vm";
const env={GEMINI_MODEL:"gemini-test",GEMINI_API_KEY:"gemini-synthetic",DEEPSEEK_MODEL:"deepseek-flash",DEEPSEEK_API_KEY:"deepseek-synthetic"};
const input={provider:"gemini",text:"hello",image:{mime:"image/png",data:"AAAA"}},date="2026-11-24";
const transient=()=>Object.assign(Error("ai-service-unavailable"),{code:"ai-service-unavailable",upstreamStatus:503});
test("DeepSeek Flash sends multimodal requests in non-thinking mode with structured output",async()=>{
 assert.equal(deepseekVision("deepseek-flash"),true);assert.equal(deepseekVision("deepseek-v4-pro"),false);
 const r=await interpret({...input,provider:"deepseek"},[],env,date,async(url,options)=>{
  assert.equal(url,"https://api.deepseek.com/chat/completions");
  const body=JSON.parse(options.body);
  assert.equal(body.model,"deepseek-flash");
  assert.deepEqual(body.thinking,{type:"disabled"});assert.equal(body.max_tokens,3000);
  assert.equal(body.messages[1].content[1].image_url.url,"data:image/png;base64,AAAA");
  assert.equal(body.response_format.type,"json_object");
  assert.equal(options.headers.Authorization,"Bearer deepseek-synthetic");
  return new Response(JSON.stringify({choices:[{message:{content:'{"message":"ok","actions":[]}'}}]}));
 });
 assert.equal(r.message,"ok");
 await assert.rejects(()=>interpret({...input,provider:"deepseek"},[],{...env,DEEPSEEK_MODEL:"deepseek-v4-pro"},date,()=>{throw Error("unexpected request");}),/image-provider-required/);
});
test("opt-in cross-provider fallback takes third slot, uses correct key and preserves image",async()=>{
 const calls=[],events=[];
 const r=await resilientInterpret(async(i,l,e)=>{
  calls.push(i.provider);assert.equal(i.image,input.image);
  if(i.provider==="gemini")throw transient();
  assert.equal(e.DEEPSEEK_API_KEY,"deepseek-synthetic");return {message:"ok",actions:[]};
 },input,[],env,date,{crossDeepseek:true,backup:"gemini-backup",sleep:async()=>{},record:async e=>events.push(e)});
 assert.deepEqual(calls,["gemini","gemini","deepseek"]);
 assert.equal(r.ai.provider,"deepseek");assert.equal(r.ai.model,"deepseek-flash");assert.equal(r.ai.attempts,3);assert.equal(r.ai.fallback,true);
 assert.deepEqual(events.map(e=>e.provider),calls);
});
test("no cross-provider call without opt-in, configured key, image support or on permanent failures",async()=>{
 for(const [e,opts,code] of [[env,{},null],[{...env,DEEPSEEK_API_KEY:""},{crossDeepseek:true},null],[{...env,DEEPSEEK_MODEL:"deepseek-v4-pro"},{crossDeepseek:true},null],[env,{crossDeepseek:true,retry:false},null],[env,{crossDeepseek:true},"ai-quota"]]){
  const calls=[];await assert.rejects(()=>resilientInterpret(async i=>{calls.push(i.provider);throw code?Object.assign(Error(code),{code}):transient();},input,[],e,date,{...opts,sleep:async()=>{}}));
  assert.ok(calls.length<=2);assert.ok(calls.every(p=>p==="gemini"));
 }
});
test("cross-provider permission defaults off and persists explicitly in additive schema",async()=>{
 const raw=new DatabaseSync(":memory:");
 const db={prepare(sql){let args=[];const p={bind(...v){args=v;return p;},async all(){return {results:raw.prepare(sql).all(...args)};},async run(){return {meta:{changes:Number(raw.prepare(sql).run(...args).changes)}};}};return p;},async batch(stmts){return Promise.all(stmts.map(s=>s.run()));}};
 try{await ensureManager(db);assert.equal(await getCrossPolicy(db),false);
 await saveCrossPolicy(db,{enabled:true});assert.equal(await getCrossPolicy(db),true);
 await ensureManager(db);assert.equal(await getCrossPolicy(db),true);
 await saveCrossPolicy(db,{enabled:false});assert.equal(await getCrossPolicy(db),false);
 await assert.rejects(()=>saveCrossPolicy(db,{enabled:"true"}),/invalid-ai-policy/);
 }finally{raw.close();}
});
test("V2.4.1 UI exposes explicit paid-provider permission and parses",()=>{
 assert.match(page,/V2\.7\.1/);assert.match(script,/保存跨服务设置/);assert.match(script,/按量计费/);assert.doesNotThrow(()=>new vm.Script(script));
});
