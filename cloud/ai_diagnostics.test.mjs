import test from "node:test";
import assert from "node:assert/strict";
import {aiFailure,interpret} from "./manager.mjs";
import {page,script} from "./manager_ui.mjs";
import vm from "node:vm";
const env={GEMINI_API_KEY:"synthetic-key",GEMINI_MODEL:"test-model"};
const input={provider:"gemini",text:"你好"};
const run=mock=>interpret(input,[],env,"2026-11-24",mock);
const response=(status,value)=>new Response(JSON.stringify(value),{status});
test("provider HTTP failures are distinct and never include raw secret-bearing error text",async()=>{
 const cases=[
 [400,{error:{details:[{reason:"API_KEY_INVALID"}],message:"synthetic-key"}},"ai-key-invalid"],
 [400,{error:{message:"User location is not supported"}},"ai-region-unavailable"],
 [401,{},"ai-key-invalid"],[403,{},"ai-permission"],[404,{},"ai-model-unavailable"],[429,{},"ai-quota"],[503,{},"ai-service-unavailable"],[504,{},"ai-timeout"],[400,{},"ai-request-invalid"]
 ];
 for(const [status,data,code] of cases){
  assert.equal(aiFailure(status,data),code);
  await assert.rejects(()=>run(async()=>response(status,data)),e=>e.code===code&&!e.message.includes("synthetic-key"));
 }
 await assert.rejects(()=>run(async()=>new Response(null,{status:302,headers:{location:"https://untrusted.invalid"}})),/ai-redirect/);
 await assert.rejects(()=>run(async()=>{throw new DOMException("synthetic-key","TimeoutError");}),/ai-timeout/);
 await assert.rejects(()=>run(async()=>{throw Error("synthetic-key");}),/ai-network/);
});
test("model errors and malformed success responses are diagnosed instead of generic provider failure",async()=>{
 await assert.rejects(()=>run(async()=>response(200,{candidates:[{finishReason:"MAX_TOKENS"}]})),/ai-output-limit/);
 await assert.rejects(()=>run(async()=>response(200,{promptFeedback:{blockReason:"SAFETY"}})),/ai-blocked/);
 await assert.rejects(()=>run(async()=>response(200,{candidates:[{content:{parts:[{text:"not json"}]}}]})),/invalid-ai-response/);
 await assert.rejects(()=>run(async()=>response(200,{candidates:[{content:{parts:[{text:"{}"}]}}]})),/invalid-ai-response/);
 const result=await run(async()=>response(200,{candidates:[{content:{parts:[{text:'{"message":"你好","actions":[]}'}]}}]}));
 assert.equal(result.message,"你好");assert.equal(result.status,"preview-only");
});
test("UI exposes safe diagnostic and original-config comparison",()=>{
 assert.match(page,/V2\.7\.1/);assert.match(script,/测试原配置/);assert.match(script,/source:"worker"/);
 assert.match(script,/ai-quota/);assert.doesNotThrow(()=>new vm.Script(script));
});
