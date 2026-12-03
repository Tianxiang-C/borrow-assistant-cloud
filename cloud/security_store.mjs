// Single-owner security state; only authenticated requests write rate counters.
const sessionSchema="CREATE TABLE IF NOT EXISTS security_sessions(nonce_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL)";
const rateSchema="CREATE TABLE IF NOT EXISTS security_rate(scope TEXT PRIMARY KEY,minute INTEGER NOT NULL,minute_hits INTEGER NOT NULL,day INTEGER NOT NULL,day_hits INTEGER NOT NULL)";
const hash=async nonce=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(nonce))),v=>v.toString(16).padStart(2,"0")).join("");
const nonceOK=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{43}$/.test(s);
export async function registerSession(db,nonce,expires,now){
 if(!db||!nonceOK(nonce)||!Number.isSafeInteger(expires)||expires<=now)throw Error("session-store-unavailable");
 await db.prepare(sessionSchema).run();
 await db.batch([db.prepare("DELETE FROM security_sessions WHERE expires<=?").bind(now),
  db.prepare("INSERT INTO security_sessions(nonce_hash,expires) VALUES (?,?)").bind(await hash(nonce),expires)]);
}
export async function sessionExists(db,nonce,expires,now){
 if(!db||!nonceOK(nonce))return false;
 try{
  const r=await db.prepare("SELECT expires FROM security_sessions WHERE nonce_hash=? AND expires=? AND expires>?").bind(await hash(nonce),expires,now).all();
  return r.results?.length===1;
 }catch{return false;}
}
export async function revokeSession(db,nonce){
 if(!db||!nonceOK(nonce))throw Error("session-store-unavailable");
 await db.prepare("DELETE FROM security_sessions WHERE nonce_hash=?").bind(await hash(nonce)).run();
}
export async function revokeAllSessions(db){
 if(!db)throw Error("session-store-unavailable");
 await db.prepare("DELETE FROM security_sessions").run();
}
// Fixed windows, shared across devices and both authentication methods. No IPs or prompt text stored.
// One atomic conditional UPSERT per request; bounded table (one row per fixed scope).
export function rateScope(path,method){
 if(method!=="POST")return null;
 if(["/api/v2/interpret","/api/v2/wishlist/preview","/api/v2/ai-test","/api/v2/ai-models"].includes(path))return "ai";
 if(["/api/wechat-test","/api/mail-test"].includes(path))return "notification";
 return null;
}
export async function takeRate(db,scope,now=Math.floor(Date.now()/1000)){
 const limits={ai:[12,120],notification:[3,10]};
 if(!Object.hasOwn(limits,scope))throw Error("invalid-rate-scope");
 const [perMinute,perDay]=limits[scope],minute=Math.floor(now/60),day=Math.floor(now/86400);
 await db.prepare(rateSchema).run();
 const result=await db.prepare("INSERT INTO security_rate(scope,minute,minute_hits,day,day_hits) VALUES(?,?,1,?,1) "+
 "ON CONFLICT(scope) DO UPDATE SET minute=excluded.minute,minute_hits=CASE WHEN security_rate.minute=excluded.minute THEN security_rate.minute_hits+1 ELSE 1 END,day=excluded.day,day_hits=CASE WHEN security_rate.day=excluded.day THEN security_rate.day_hits+1 ELSE 1 END "+
 "WHERE (security_rate.minute<>excluded.minute OR security_rate.minute_hits<?) AND (security_rate.day<>excluded.day OR security_rate.day_hits<?)")
 .bind(scope,minute,day,perMinute,perDay).run();
 return result.meta?.changes===1;
}
