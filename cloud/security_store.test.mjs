import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {rateScope,takeRate} from "./security_store.mjs";
function setup(){const raw=new DatabaseSync(":memory:");return {raw,db:{prepare(sql){const s=raw.prepare(sql);let args=[];const p={bind(...a){args=a;return p;},async run(){return {meta:{changes:Number(s.run(...args).changes)}};}};return p;}}};}
test("fixed-window limits are atomic and bounded, reset on minute/day boundaries",async()=>{
 const {db,raw}=setup();try{
  const t=86400*10;
  const burst=await Promise.all(Array.from({length:20},()=>takeRate(db,"ai",t)));
  assert.equal(burst.filter(Boolean).length,12);
  assert.equal(await takeRate(db,"ai",t),false);
  for(let i=1;i<10;i++)for(let j=0;j<12;j++)assert.equal(await takeRate(db,"ai",t+i*60),true);
  assert.equal(await takeRate(db,"ai",t+600),false);
  assert.equal(await takeRate(db,"ai",t+86400),true);
  assert.equal(await takeRate(db,"notification",t),true);
  assert.equal(raw.prepare("SELECT COUNT(*) n FROM security_rate").get().n,2);
  assert.equal(rateScope("/api/v2/interpret","POST"),"ai");assert.equal(rateScope("/api/mail-test","POST"),"notification");assert.equal(rateScope("/api/v2/loans","GET"),null);
 }finally{raw.close();}
});

test("retired write APIs are blocked by default even with valid bearer credentials",async()=>{
 const {default:worker}=await import("./worker.mjs");
 const token="A".repeat(64),env={ADMIN_TOKEN:token,DB:{prepare(){throw Error("legacy route accessed DB");}}};
 const req=(path,body)=>new Request("https://example.invalid"+path,{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(body)});
 const add=await worker.fetch(req("/api/loans",{source:"manual",loans:[{key:"synthetic",title:"虚构书",loan_date:"2026-01-01",due_date:"2026-03-02"}]}),env);
 assert.equal(add.status,410);
 const ret=await worker.fetch(req("/api/loans/synthetic/return",{}),env);assert.equal(ret.status,410);
});
test("authenticated expensive requests are throttled before provider calls; anonymous calls do not create counters",async(t)=>{
 // Avoid intermittent failures at real minute or midnight boundaries.
 t.mock.method(Date,"now",()=>Date.UTC(2026,0,1,12,0,0));
 const {default:worker}=await import("./worker.mjs");
 const {db,raw}=setup();try{
 const token="A".repeat(64),env={DB:db,ADMIN_TOKEN:token,ENABLE_SECURITY_RATE_LIMITS:"1"};
 const make=auth=>new Request("https://example.invalid/api/v2/ai-test",{method:"POST",headers:auth?{authorization:"Bearer "+token,"content-type":"application/json"}:{},body:"not-json"});
 assert.equal((await worker.fetch(make(false),env)).status,401);
 assert.equal(raw.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name='security_rate'").get().n,0);
 for(let i=0;i<12;i++)await worker.fetch(make(true),env);
 assert.equal((await worker.fetch(make(true),env)).status,429);
 }finally{raw.close();}
});
