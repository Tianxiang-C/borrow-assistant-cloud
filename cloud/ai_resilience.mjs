// Bounded retries; cross-provider fallback is explicit opt-in, never implicit.
const PREFIX={gemini:"GEMINI",deepseek:"DEEPSEEK",openai:"OPENAI"};
export const modelOK=v=>typeof v==="string"&&/^[A-Za-z0-9_.-]{1,100}$/.test(v);
export const deepseekVision=model=>["deepseek-flash","deepseek-v4-flash","deepseek-v4-flash-vision-exp"].includes(model);
const temporary=new Set(["ai-service-unavailable","ai-timeout","ai-network"]);
const safeCode=e=>typeof e?.code==="string"&&/^(ai-[a-z-]+|invalid-ai-response)$/.test(e.code)?e.code:"other";
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function resilientInterpret(run,input,loans,env,today,{backup="",retry=true,crossDeepseek=false,record=async()=>{},sleep=pause,clock=Date.now}={}){
 const prefix=Object.hasOwn(PREFIX,input.provider)?PREFIX[input.provider]:null;
 if(!prefix)return run(input,loans,env,today);
 const primary=env[prefix+"_MODEL"];
 const validBackup=modelOK(backup)&&backup!==primary?backup:"";
 const cross=input.provider==="gemini"&&crossDeepseek===true&&Boolean(env.DEEPSEEK_API_KEY)&&modelOK(env.DEEPSEEK_MODEL)&&(!input.image||deepseekVision(env.DEEPSEEK_MODEL));
 const start=clock();let attempts=0;
 const execute=async(model,provider=input.provider)=>{
  attempts++;const begun=clock();
  try{
   const result=await run({...input,provider},loans,{...env,[PREFIX[provider]+"_MODEL"]:model},today);
   try{await record({provider,model,result:"ok",http_status:200,elapsed_ms:clock()-begun});}catch{}
   return {...result,ai:{provider,model,attempts,fallback:model!==primary||provider!==input.provider}};
  }catch(e){
   try{await record({provider,model,result:safeCode(e),http_status:Number.isInteger(e?.upstreamStatus)?e.upstreamStatus:null,elapsed_ms:clock()-begun});}catch{}
   throw e;
  }
 };
 try{return await execute(primary);}catch(e){
  if(!retry||!temporary.has(e.code))throw e;
  // Do not stack multiple long timed-out requests. Retry fast transient failures only.
  if(clock()-start>10000)throw e;
  await sleep(700+Math.floor(Math.random()*300));
  try{return await execute(primary);}catch(second){
   if((!cross&&!validBackup)||!temporary.has(second.code)||clock()-start>12000)throw second;
   await sleep(1400+Math.floor(Math.random()*300));
   return cross?execute(env.DEEPSEEK_MODEL,"deepseek"):execute(validBackup);
  }
 }
}
export async function listProviderModels(provider,env,classify,request=fetch){
 const prefix=Object.hasOwn(PREFIX,provider)?PREFIX[provider]:null;
 if(!prefix||!env[prefix+"_API_KEY"])throw Object.assign(Error("ai-not-configured"),{code:"ai-not-configured",status:409});
 const gemini=provider==="gemini";
 const url=gemini?"https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000":provider==="openai"?"https://api.openai.com/v1/models":"https://api.deepseek.com/models";
 const headers=gemini?{"x-goog-api-key":env.GEMINI_API_KEY}:{Authorization:"Bearer "+env[prefix+"_API_KEY"]};
 const fail=code=>Object.assign(Error(code),{code,status:502});
 let r,d;
 try{r=await request(url,{headers,redirect:"manual",signal:AbortSignal.timeout(12000)});}
 catch(e){throw fail(e?.name==="TimeoutError"||e?.name==="AbortError"?"ai-timeout":"ai-network");}
 try{d=await r.json();}catch{throw fail(r.ok?"invalid-ai-response":classify(r.status,null));}
 if(!r.ok)throw fail(classify(r.status,d));
 const values=gemini?d.models:d.data;
 if(!Array.isArray(values))throw fail("invalid-ai-response");
 const models=values.filter(m=>!gemini||m?.supportedGenerationMethods?.includes("generateContent")).map(m=>gemini?m?.name?.replace(/^models\//,""):m?.id).filter(modelOK);
 return {models:[...new Set(models)].sort().slice(0,500),truncated:Boolean(d.nextPageToken)||models.length>500};
}
export async function getPolicy(db){
 const rows=(await db.prepare("SELECT provider,backup,retry FROM manager_ai_policy").all()).results||[];
 return Object.fromEntries(Object.keys(PREFIX).map(p=>{const r=rows.find(x=>x.provider===p);return [p,{backup:r?.backup||"",retry:r?r.retry===1:true}];}));
}
export async function savePolicy(db,input){
 if(!Object.hasOwn(PREFIX,input.provider)||typeof input.retry!=="boolean"||!(input.backup===""||modelOK(input.backup)))throw Object.assign(Error("invalid-ai-policy"),{code:"invalid-ai-policy",status:400});
 await db.prepare("INSERT INTO manager_ai_policy(provider,backup,retry) VALUES (?,?,?) ON CONFLICT(provider) DO UPDATE SET backup=excluded.backup,retry=excluded.retry").bind(input.provider,input.backup,input.retry?1:0).run();
 return {ok:true};
}
export async function recordAttempt(db,entry,kind){
 if(!Object.hasOwn(PREFIX,entry.provider)||!modelOK(entry.model))return;
 const timestamp=new Date().toISOString();
 await db.batch([
 db.prepare("INSERT INTO manager_ai_events(id,created_at,provider,model,kind,result,http_status,elapsed_ms) VALUES (?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),timestamp,entry.provider,entry.model,kind,entry.result,entry.http_status,Math.max(0,Math.round(entry.elapsed_ms))),
 db.prepare("DELETE FROM manager_ai_events WHERE id IN (SELECT id FROM manager_ai_events ORDER BY created_at DESC,id DESC LIMIT -1 OFFSET 200)")
 ]);
}
export async function getEvents(db){
 return (await db.prepare("SELECT created_at,provider,model,kind,result,http_status,elapsed_ms FROM manager_ai_events ORDER BY created_at DESC,id DESC LIMIT 100").all()).results||[];
}

export async function getCrossPolicy(db){
 const rows=(await db.prepare("SELECT enabled FROM manager_ai_cross WHERE id=1").all()).results||[];
 return rows[0]?.enabled===1;
}
export async function saveCrossPolicy(db,input){
 if(typeof input.enabled!=="boolean")throw Object.assign(Error("invalid-ai-policy"),{code:"invalid-ai-policy",status:400});
 await db.prepare("INSERT INTO manager_ai_cross(id,enabled) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET enabled=excluded.enabled").bind(input.enabled?1:0).run();
 return {ok:true};
}
