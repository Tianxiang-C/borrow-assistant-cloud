import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import cloud from "./worker.mjs";
import {applyAction} from "./manager.mjs";
import {ensureManager,createChat,getChat,listChats,saveTurn,chatContext,deleteChat,appendReceipt,listAudit,undoAudit,saveAI,aiOverrides,rekeyAI} from "./manager_state.mjs";
import {page,script} from "./manager_ui.mjs";
import vm from "node:vm";
const token="T".repeat(64);
function setup(){
 const raw=new DatabaseSync(":memory:");
 for(const file of ["schema.sql","migrations/0003_official_renewal_counts.sql","migrations/0004_manual_renewal_date.sql"])raw.exec(readFileSync(new URL("./"+file,import.meta.url),"utf8"));
 const db={prepare(sql){const stmt=raw.prepare(sql);let args=[];const p={bind(...v){args=v;return p;},async all(){return {results:stmt.all(...args)};},async run(){return {meta:{changes:Number(stmt.run(...args).changes)}};}};return p;},
 async batch(stmts){raw.exec("BEGIN");try{const result=[];for(const s of stmts)result.push(await s.run());raw.exec("COMMIT");return result;}catch(e){raw.exec("ROLLBACK");throw e;}}};
 return {raw,db};
}
const now=new Date("2026-11-24T00:00:00Z");
const add={action:"add",request_id:"550e8400-e29b-41d4-a716-446655440000",title:"测试书籍",loan_date:"2026-11-24",due_date:"2027-01-23",renewal_date:"2026-12-23"};
test("lazy schema preserves loans/settings and chat persists text only with optimistic revisions",async()=>{
 const {db,raw}=setup();try{
  raw.prepare("INSERT INTO settings VALUES (?,?)").run("enabled","1");
  await applyAction(db,add,now);await ensureManager(db);await ensureManager(db);
  assert.equal(raw.prepare("SELECT COUNT(*) n FROM loans").get().n,1);
  assert.equal(raw.prepare("SELECT value FROM settings WHERE key='enabled'").get().value,"1");
  const chat=await createChat(db);assert.equal(chat.revision,0);
  const saved=await saveTurn(db,chat,0,"第一条",true,"仅预览");assert.equal(saved.revision,1);
  assert.equal((await getChat(db,chat.id)).messages[0].text,"第一条 [截图]");
  await assert.rejects(()=>saveTurn(db,chat,0,"旧设备",false,"冲突"),/chat-changed/);
  const receipt=await appendReceipt(db,chat.id,"实际保存成功");assert.equal(receipt.messages.at(-1).role,"system");assert.equal(receipt.revision,2);
  assert.match(chatContext(receipt,"继续"),/系统（实际确认）/);
  assert.equal(chatContext(receipt,"x".repeat(4000)).length,4000);
  assert.equal((await listChats(db))[0].id,chat.id);
  await deleteChat(db,chat.id);assert.equal((await listChats(db)).length,0);
  assert.equal(raw.prepare("SELECT COUNT(*) n FROM loans").get().n,1);
 }finally{raw.close();}
});
test("audited writes and undo are transactional and reject stale or duplicate restore",async()=>{
 const {db,raw}=setup();try{
  await ensureManager(db);
  const added=await applyAction(db,add,now,true);const key="manual:"+add.request_id;
  const get=()=>raw.prepare("SELECT * FROM loans WHERE loan_key=?").get(key);
  assert.equal((await listAudit(db))[0].can_undo,1);
  await assert.rejects(()=>applyAction(db,add,now,true),/duplicate-or-already-applied/);
  assert.equal((await listAudit(db)).length,1);
  const renewed=await applyAction(db,{action:"renew",key,expected:get().confirmed_at,due_date:"2027-02-22"},now,true);
  await assert.rejects(()=>undoAudit(db,added.audit_id,now),/undo-unavailable/);
  assert.equal(get().due_date,"2027-02-22");
  await undoAudit(db,renewed.audit_id,now);assert.equal(get().due_date,add.due_date);assert.equal(get().renewal_date,add.renewal_date);
  await assert.rejects(()=>undoAudit(db,renewed.audit_id,now),/undo-unavailable/);
  const returned=await applyAction(db,{action:"return",key,expected:get().confirmed_at},now,true);
  const other=await applyAction(db,{...add,request_id:"550e8400-e29b-41d4-a716-446655440001"},now,true);
  await assert.rejects(()=>undoAudit(db,returned.audit_id,now),/undo-unavailable/);
  assert.equal(get().status,"returned");
  await undoAudit(db,other.audit_id,now);await undoAudit(db,returned.audit_id,now);assert.equal(get().status,"active");
  const newer=await applyAction(db,{...add,title:"另一本",request_id:"550e8400-e29b-41d4-a716-446655440002"},now,true);
  await undoAudit(db,newer.audit_id,now);
  assert.equal(raw.prepare("SELECT COUNT(*) n FROM loans").get().n,1);
  // A failed audit insertion must roll back the preceding loan write.
  raw.exec("CREATE TRIGGER fail_audit BEFORE INSERT ON manager_audit BEGIN SELECT RAISE(ABORT,'test failure'); END;");
  await assert.rejects(()=>applyAction(db,{...add,title:"失败测试",request_id:"550e8400-e29b-41d4-a716-446655440003"},now,true));
  assert.equal(raw.prepare("SELECT COUNT(*) n FROM loans").get().n,1);
 }finally{raw.close();}
});
test("encrypted provider overrides are write-only, isolated from Worker defaults and recoverable",async()=>{
 const {db,raw}=setup();try{
  await ensureManager(db);
  const env={AI_ENCRYPTION_SECRET:"c".repeat(64),GITHUB_SESSION_SECRET:"a".repeat(64),GEMINI_API_KEY:"original-synthetic",GEMINI_MODEL:"original-model"};
  let result=await aiOverrides(db,env);assert.equal(result.providers.gemini.key_source,"worker");
  await saveAI(db,env,{provider:"gemini",model:"custom-model",api_key:"synthetic-api-key"});
  const stored=raw.prepare("SELECT encrypted_key FROM manager_ai").get().encrypted_key;
  assert.ok(stored);assert.doesNotMatch(stored,/synthetic-api-key/);
  result=await aiOverrides(db,env);
  assert.equal(result.env.GEMINI_API_KEY,"synthetic-api-key");assert.equal(result.providers.gemini.key_source,"encrypted");
  assert.doesNotMatch(JSON.stringify(result.providers),/synthetic-api-key|original-synthetic/);
  await saveAI(db,env,{provider:"gemini",model:"new-model",api_key:""});
  assert.equal((await aiOverrides(db,env)).env.GEMINI_API_KEY,"synthetic-api-key");
  assert.equal((await aiOverrides(db,{...env,GITHUB_SESSION_SECRET:"b".repeat(64)})).env.GEMINI_API_KEY,"synthetic-api-key");
  assert.equal((await aiOverrides(db,{...env,AI_ENCRYPTION_SECRET:"b".repeat(64)})).providers.gemini.key_source,"unreadable");
  await saveAI(db,env,{provider:"gemini",reset:true});
  assert.equal((await aiOverrides(db,env)).env.GEMINI_API_KEY,"original-synthetic");
 }finally{raw.close();}
});
test("new endpoints are authenticated and responses do not expose keys",async()=>{
 const {db,raw}=setup();try{
  const env={DB:db,ADMIN_TOKEN:token,GITHUB_SESSION_SECRET:"a".repeat(64),GEMINI_API_KEY:"synthetic-only",GEMINI_MODEL:"test-model"};
  const endpoint=path=>"https://example.invalid/api/v2/"+path;
  for(const path of ["chats","audit","ai-settings"])assert.equal((await cloud.fetch(new Request(endpoint(path)),env)).status,401);
  const headers={authorization:"Bearer "+token,"content-type":"application/json"};
  const request=(path,method="GET",body)=>cloud.fetch(new Request(endpoint(path),{headers,method,body:body===undefined?undefined:JSON.stringify(body)}),env);
  const config=await request("ai-settings");assert.equal(config.status,200);assert.doesNotMatch(await config.text(),/synthetic-only|aaaaaaaaaaaaaaaa/);
  const chat=await (await request("chats","POST",{})).json();
  const saved=await request("import-draft","POST",{chat_id:chat.id,revision:0,message:"预览",actions:[]});assert.equal(saved.status,200);
  const confirmed=await request("confirm","POST",{...add,confirm:true,chat_id:chat.id});assert.equal(confirmed.status,200);
  const receipt=await confirmed.json();assert.match(receipt.receipt,/新增借阅成功/);assert.equal(receipt.chat.messages.at(-1).role,"system");
  const invalid=await request("undo","POST",{id:receipt.audit_id,confirm:false});assert.equal(invalid.status,400);
  assert.equal((await request("undo","POST",{id:receipt.audit_id,confirm:true})).status,200);
  assert.equal(raw.prepare("SELECT COUNT(*) n FROM loans").get().n,0);
 }finally{raw.close();}
});
test("new browser controls exist and script parses",()=>{
 assert.match(page,/V2\.7\.1/);assert.match(page,/id="chatSelect"/);assert.match(page,/借阅操作记录与撤销/);assert.match(page,/AI 模型设置/);assert.doesNotThrow(()=>new vm.Script(script));
});

test("legacy ciphertext migration is explicit, idempotent, and survives session root rotation",async()=>{
 const {db,raw}=setup();try{
  await ensureManager(db);
  const env={GITHUB_SESSION_SECRET:"a".repeat(64),AI_ENCRYPTION_SECRET:"c".repeat(64)};
  const material=await crypto.subtle.importKey("raw",new TextEncoder().encode(env.GITHUB_SESSION_SECRET),"HKDF",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:new TextEncoder().encode("borrow-manager-v2.3"),info:new TextEncoder().encode("provider-key-encryption")},material,{name:"AES-GCM",length:256},false,["encrypt"]);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode("gemini")},key,new TextEncoder().encode("synthetic-legacy"));
  const old=Buffer.from(iv).toString("base64")+"."+Buffer.from(cipher).toString("base64");
  raw.prepare("INSERT INTO manager_ai(provider,model,encrypted_key,updated_at) VALUES (?,?,?,?)").run("gemini","test-model",old,"test");
  assert.equal((await aiOverrides(db,env)).env.GEMINI_API_KEY,"synthetic-legacy");
  assert.equal((await aiOverrides(db,env)).legacy_encrypted_keys,1);
  await assert.rejects(()=>saveAI(db,{GITHUB_SESSION_SECRET:env.GITHUB_SESSION_SECRET},{provider:"deepseek",model:"test",api_key:"synthetic"}),/ai-encryption-unavailable/);
  await assert.rejects(()=>rekeyAI(db,{...env,AI_ENCRYPTION_SECRET:env.GITHUB_SESSION_SECRET}),/ai-encryption-unavailable/);
  await assert.rejects(()=>rekeyAI(db,{...env,GITHUB_SESSION_SECRET:"b".repeat(64)}),/ai-rekey-unreadable/);
  assert.equal(raw.prepare("SELECT encrypted_key FROM manager_ai").get().encrypted_key,old);
  assert.deepEqual(await rekeyAI(db,env),{migrated:1,remaining:0});
  assert.match(raw.prepare("SELECT encrypted_key FROM manager_ai").get().encrypted_key,/^v2\./);
  assert.deepEqual(await rekeyAI(db,env),{migrated:0,remaining:0});
  assert.equal((await aiOverrides(db,{...env,GITHUB_SESSION_SECRET:"b".repeat(64)})).env.GEMINI_API_KEY,"synthetic-legacy");
 }finally{raw.close();}
});
