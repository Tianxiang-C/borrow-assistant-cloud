import {conflictSQL,conflictArgs,pendingDrafts} from "./loan_identity.mjs";
// Additive, idempotent schema: existing loans, reminder queues and secrets are untouched.
const err=(code,status=400)=>Object.assign(new Error(code),{code,status});
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const str=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
const rows=async(stmt)=>(await stmt.all()).results||[];
export const SCHEMA=[
 "CREATE TABLE IF NOT EXISTS manager_chats(id TEXT PRIMARY KEY, title TEXT NOT NULL, messages TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)",
 "CREATE TABLE IF NOT EXISTS manager_audit(id TEXT PRIMARY KEY, loan_key TEXT NOT NULL, action TEXT NOT NULL, title TEXT NOT NULL, before_json TEXT, after_version TEXT NOT NULL, created_at TEXT NOT NULL, undone_at TEXT)",
 "CREATE TABLE IF NOT EXISTS manager_ai(provider TEXT PRIMARY KEY, model TEXT NOT NULL, encrypted_key TEXT, updated_at TEXT NOT NULL)",
 "CREATE TABLE IF NOT EXISTS manager_ai_policy(provider TEXT PRIMARY KEY, backup TEXT NOT NULL DEFAULT '', retry INTEGER NOT NULL DEFAULT 1)",
 "CREATE TABLE IF NOT EXISTS manager_ai_cross(id INTEGER PRIMARY KEY CHECK(id=1), enabled INTEGER NOT NULL DEFAULT 0)",
 "CREATE TABLE IF NOT EXISTS manager_ai_events(id TEXT PRIMARY KEY, created_at TEXT NOT NULL, provider TEXT NOT NULL, model TEXT NOT NULL, kind TEXT NOT NULL, result TEXT NOT NULL, http_status INTEGER, elapsed_ms INTEGER NOT NULL)"
];
export async function ensureManager(db) {await db.batch(SCHEMA.map(sql=>db.prepare(sql)));}
export async function listChats(db) {
 return rows(db.prepare("SELECT id,title,revision,updated_at FROM manager_chats ORDER BY updated_at DESC,id LIMIT 100"));
}
export async function createChat(db) {
 const id=crypto.randomUUID(), now=new Date().toISOString();
 const r=await db.prepare("INSERT INTO manager_chats(id,title,messages,revision,updated_at) SELECT ?,'新对话','[]',0,? WHERE (SELECT COUNT(*) FROM manager_chats)<100").bind(id,now).run();
 if(r.meta?.changes!==1)throw err("chat-limit",409);
 return {id,title:"新对话",messages:[],revision:0,updated_at:now};
}
export async function getChat(db,id) {
 if(!uuid(id))throw err("invalid-chat");
 const r=(await rows(db.prepare("SELECT * FROM manager_chats WHERE id=?").bind(id)))[0];
 if(!r)throw err("chat-not-found",404);
 return {...r,messages:JSON.parse(r.messages)};
}
export async function deleteChat(db,id) {
 if(!uuid(id))throw err("invalid-chat");
 await db.prepare("DELETE FROM manager_chats WHERE id=?").bind(id).run();
 return {ok:true};
}
export function chatContext(chat,text) {
 const current=str(text,4000),room=Math.min(2200,Math.max(0,4000-current.length-40));
 const prior=room?chat.messages.slice(-8).map(m=>(m.role==="user"?"用户":m.role==="system"?"系统（实际确认）":"助手（仅预览）")+": "+m.text).join("\n").slice(-room):"";
 return (prior?"此前对话（仅作上下文）：\n"+prior+"\n本次输入：\n":"")+current;
}
export async function saveTurn(db,chat,expected,text,hasImage,answer,drafts=[],review=true,observations=[]) {
 if(!Number.isSafeInteger(expected)||expected!==chat.revision)throw err("chat-changed",409);
 const user={role:"user",text:str(text,4000)+(hasImage?" [截图]":"")};
 const assistant={role:"assistant",text:str(answer,1800),drafts,review,...(hasImage&&observations.length?{observations}: {})};
 const messages=[...chat.messages,user,assistant].slice(-120);
 const title=chat.revision===0?(str(text,42)||"截图识别"):chat.title;
 const now=new Date().toISOString();
 const r=await db.prepare("UPDATE manager_chats SET title=?,messages=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?").bind(title,JSON.stringify(messages),now,chat.id,expected).run();
 if(r.meta?.changes!==1)throw err("chat-changed",409);
 return {...chat,title,messages,revision:expected+1,updated_at:now};
}
// A confirmed write is already durable even if a chat was deleted or changed.
export async function appendReceipt(db,id,receipt){
 if(!uuid(id))return null;
 for(let attempt=0;attempt<2;attempt++){
  let chat;try{chat=await getChat(db,id);}catch{return null;}
  const messages=[...chat.messages,{role:"system",text:receipt}].slice(-120),now=new Date().toISOString();
  const r=await db.prepare("UPDATE manager_chats SET messages=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?").bind(JSON.stringify(messages),now,id,chat.revision).run();
  if(r.meta?.changes===1)return {...chat,messages,revision:chat.revision+1,updated_at:now};
 }
 return null;
}
// Distinct optimistic version even for simultaneous requests in the same millisecond.
export function auditVersion(now) {return now.toISOString().replace("Z",Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>String(x%10)).join("")+"Z");}
export async function auditedWrite(db,statement,{key,action,before,stamp,now,chatCommit}) {
 const id=crypto.randomUUID();
 const audit=db.prepare("INSERT INTO manager_audit(id,loan_key,action,title,before_json,after_version,created_at) SELECT ?,loan_key,?,title,?,?,? FROM loans WHERE loan_key=? AND confirmed_at=?")
  .bind(id,action,before?JSON.stringify(before):null,stamp,now.toISOString(),key,stamp);
 const batch=[statement,audit];
 if(chatCommit){
  const {chat,index,receipt,userText}=chatCommit;
  const remaining=pendingDrafts(chat).filter((_,i)=>i!==index);
  const messages=[...chat.messages.map(m=>({...m,drafts:undefined})),{role:"user",text:userText},{role:"system",text:receipt,drafts:remaining}].slice(-120);
  batch.push(db.prepare("UPDATE manager_chats SET messages=?,revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM loans WHERE loan_key=? AND confirmed_at=?)")
    .bind(JSON.stringify(messages),now.toISOString(),chat.id,chat.revision,key,stamp));
 }
 const result=await db.batch(batch);
 if(result[0].meta?.changes!==1)return result[0];
 if(result[1].meta?.changes!==1||(chatCommit&&result[2].meta?.changes!==1))throw err("audit-write-failed",500);
 return {...result[0],audit_id:id};
}
export async function listAudit(db) {
 return rows(db.prepare("SELECT a.id,a.action,a.title,a.created_at,a.undone_at,CASE WHEN a.undone_at IS NULL AND l.confirmed_at=a.after_version THEN 1 ELSE 0 END AS can_undo FROM manager_audit a LEFT JOIN loans l ON l.loan_key=a.loan_key ORDER BY a.created_at DESC,a.id DESC LIMIT 100"));
}
export async function undoAudit(db,id,now=new Date()) {
 if(!uuid(id))throw err("invalid-audit");
 const a=(await rows(db.prepare("SELECT * FROM manager_audit WHERE id=? AND undone_at IS NULL").bind(id)))[0];
 if(!a)throw err("undo-unavailable",409);
 let change;const stamp=auditVersion(now);
 if(["add","history"].includes(a.action)){
  change=db.prepare("DELETE FROM loans WHERE loan_key=? AND confirmed_at=? AND EXISTS (SELECT 1 FROM manager_audit WHERE id=? AND undone_at=?)").bind(a.loan_key,a.after_version,id,stamp);
 }else{
  const b=JSON.parse(a.before_json);
  change=db.prepare("UPDATE loans SET title=?,author=?,barcode=?,returned_date=?,loan_date=?,due_date=?,first_due_date=?,status=?,source='manual',confirmed_at=?,updated_at=?,renewal_changed=?,renewal_notified=?,renew_times=?,renew_remaining=?,renewal_date=? WHERE loan_key=? AND confirmed_at=? AND NOT EXISTS (SELECT 1 FROM loans AS other WHERE other.loan_key<>? AND ((?='active' AND other.status='active') OR (?='returned' AND other.loan_date=?)) AND "+conflictSQL+")")
   .bind(b.title,b.author||"",b.barcode||"",b.returned_date||"",b.loan_date,b.due_date,b.first_due_date,b.status,stamp,now.toISOString(),b.renewal_changed,b.renewal_notified,b.renew_times??null,b.renew_remaining??null,b.renewal_date??null,a.loan_key,a.after_version,a.loan_key,b.status,b.status,b.loan_date,...conflictArgs(b));
 }
 // For undo-add mark the audit first only when the exact loan version exists;
 // the delete is in the same atomic batch. For edits use the fresh row version.
 const mark=["add","history"].includes(a.action)?
   db.prepare("UPDATE manager_audit SET undone_at=? WHERE id=? AND undone_at IS NULL AND EXISTS (SELECT 1 FROM loans WHERE loan_key=? AND confirmed_at=?)").bind(stamp,id,a.loan_key,a.after_version):
   db.prepare("UPDATE manager_audit SET undone_at=? WHERE id=? AND undone_at IS NULL AND EXISTS (SELECT 1 FROM loans WHERE loan_key=? AND confirmed_at=?)").bind(stamp,id,a.loan_key,stamp);
 const r=await db.batch(["add","history"].includes(a.action)?[mark,change]:[change,mark]);
 if(r[0].meta?.changes!==1||r[1].meta?.changes!==1)throw err("undo-unavailable",409);
 return {ok:true};
}
const PREFIX={gemini:"GEMINI",deepseek:"DEEPSEEK",openai:"OPENAI"};
const modelOK=v=>typeof v==="string"&&/^[A-Za-z0-9_.-]{1,100}$/.test(v);
const rootOK=v=>typeof v==="string"&&/^[a-fA-F0-9]{64}$/.test(v);
const independentOK=env=>rootOK(env.AI_ENCRYPTION_SECRET)&&(!rootOK(env.GITHUB_SESSION_SECRET)||env.AI_ENCRYPTION_SECRET.toLowerCase()!==env.GITHUB_SESSION_SECRET.toLowerCase());
async function encryptionKey(env,version){
 const root=version===2?env.AI_ENCRYPTION_SECRET:env.GITHUB_SESSION_SECRET;
 if(version===2?!independentOK(env):!rootOK(root))throw err("ai-encryption-unavailable",409);
 const material=await crypto.subtle.importKey("raw",new TextEncoder().encode(root),"HKDF",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:new TextEncoder().encode(version===2?"borrow-manager-ai-v2":"borrow-manager-v2.3"),info:new TextEncoder().encode("provider-key-encryption")},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x)));
const unb64=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
async function encrypt(env,provider,value){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode(provider)},await encryptionKey(env,2),new TextEncoder().encode(value));
 return "v2."+b64(iv)+"."+b64(cipher);
}
async function decrypt(env,provider,value){
 const parts=value.split("."),version=parts.length===3&&parts[0]==="v2"?2:1;
 if((version===1&&parts.length!==2)||(version===2&&parts.length!==3))throw err("ai-encryption-unavailable",409);
 const [iv,data]=version===2?parts.slice(1):parts;
 return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(iv),additionalData:new TextEncoder().encode(provider)},await encryptionKey(env,version),unb64(data)));
}
// Explicitly re-encrypt old keys before the old session root is rotated. No plaintext returned.
// Precompute all ciphertexts before writes, use compare-and-swap to avoid overwriting concurrent edits.
export async function rekeyAI(db,env){
 if(!independentOK(env))throw err("ai-encryption-unavailable",409);
 const saved=await rows(db.prepare("SELECT provider,encrypted_key FROM manager_ai WHERE encrypted_key IS NOT NULL"));
 const updates=[];
 for(const row of saved){
  if(!Object.hasOwn(PREFIX,row.provider))throw err("invalid-provider",409);
  try{
   const value=await decrypt(env,row.provider,row.encrypted_key);
   if(!row.encrypted_key.startsWith("v2."))updates.push({row,cipher:await encrypt(env,row.provider,value)});
  }catch{throw err("ai-rekey-unreadable",409);}
 }
 let migrated=0;
 if(updates.length){
  const result=await db.batch(updates.map(({row,cipher})=>db.prepare("UPDATE manager_ai SET encrypted_key=? WHERE provider=? AND encrypted_key=?").bind(cipher,row.provider,row.encrypted_key)));
  migrated=result.reduce((n,r)=>n+Number(r.meta?.changes||0),0);
 }
 const current=await rows(db.prepare("SELECT encrypted_key FROM manager_ai WHERE encrypted_key IS NOT NULL"));
 return {migrated,remaining:current.filter(r=>!r.encrypted_key.startsWith("v2.")).length};
}
export async function aiOverrides(db,env){
 const out={...env}, meta={};
 const saved=await rows(db.prepare("SELECT provider,model,encrypted_key FROM manager_ai"));
 for(const [provider,prefix] of Object.entries(PREFIX)){
  const row=saved.find(x=>x.provider===provider);
  let key=env[prefix+"_API_KEY"],model=env[prefix+"_MODEL"],broken=false;
  if(row){
   model=row.model;
   if(row.encrypted_key){try{key=await decrypt(env,provider,row.encrypted_key);}catch{key=null;broken=true;}}
  }
  out[prefix+"_API_KEY"]=key;out[prefix+"_MODEL"]=model;
  meta[provider]={model:modelOK(model)?model:"",configured:Boolean(key&&modelOK(model)),override:Boolean(row),key_source:broken?"unreadable":row?.encrypted_key?"encrypted":key?"worker":"none"};
 }
 return {env:out,providers:meta,encryption_available:independentOK(env),legacy_encrypted_keys:saved.filter(r=>r.encrypted_key&&!r.encrypted_key.startsWith("v2.")).length};
}
export async function saveAI(db,env,input){
 const provider=input.provider;if(!Object.hasOwn(PREFIX,provider))throw err("invalid-provider");
 if(input.reset===true){await db.prepare("DELETE FROM manager_ai WHERE provider=?").bind(provider).run();return {ok:true};}
 const model=str(input.model,101);if(!modelOK(model))throw err("invalid-model");
 const key=typeof input.api_key==="string"?input.api_key.trim():"";
 if(key.length>1000||/[\x00-\x20\x7f]/.test(key))throw err("invalid-api-key");
 const cipher=key?await encrypt(env,provider,key):null;
 // Empty input retains encrypted override, or uses the original Worker secret.
 await db.prepare("INSERT INTO manager_ai(provider,model,encrypted_key,updated_at) VALUES (?,?,?,?) ON CONFLICT(provider) DO UPDATE SET model=excluded.model,encrypted_key=COALESCE(excluded.encrypted_key,manager_ai.encrypted_key),updated_at=excluded.updated_at")
  .bind(provider,model,cipher,new Date().toISOString()).run();
 return {ok:true};
}
