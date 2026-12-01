import {registerSession,sessionExists,revokeSession,revokeAllSessions} from "./security_store.mjs";
// Single-owner GitHub OAuth, with no GitHub access token persisted or sent to the browser.
const STATE = "__Host-borrow_oauth";
const SESSION = "__Host-borrow_session";
const STATE_SECONDS = 600;
const SESSION_SECONDS = 30*24*60*60;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
function b64(bytes) {return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
function unb64(value) {
  if (typeof value!=="string" || !/^[A-Za-z0-9_-]+$/.test(value) || value.length>2048) throw Error("bad-token");
  return Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-value.length%4)%4)), c=>c.charCodeAt(0));
}
function random(){return b64(crypto.getRandomValues(new Uint8Array(32)));}
function origin(env){return typeof env.GITHUB_OAUTH_ORIGIN==="string"?env.GITHUB_OAUTH_ORIGIN:"";}
export function oauthReady(env) {
  return typeof env.GITHUB_CLIENT_ID==="string" && /^[A-Za-z0-9_-]{5,100}$/.test(env.GITHUB_CLIENT_ID) &&
    typeof env.GITHUB_CLIENT_SECRET==="string" && env.GITHUB_CLIENT_SECRET.length>=20 &&
    typeof env.GITHUB_SESSION_SECRET==="string" && /^[a-fA-F0-9]{64}$/.test(env.GITHUB_SESSION_SECRET) &&
    typeof env.GITHUB_ALLOWED_USER_ID==="string" && /^[1-9]\d{0,15}$/.test(env.GITHUB_ALLOWED_USER_ID) &&
    /^https:\/\/[a-z0-9.-]+(?::\d+)?$/.test(origin(env)) && (()=>{try{return new URL(origin(env)).origin===origin(env);}catch{return false;}})();
}
function cookie(req,name) {
  const vals=(req.headers.get("cookie")||"").split(";").map(s=>s.trim()).filter(s=>s.startsWith(name+"="));
  return vals.length===1?vals[0].slice(name.length+1):"";
}
function setCookie(name,value,age) {return name+"="+value+"; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age="+age;}
function headers(){return new Headers({"cache-control":"no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff"});}
function redirect(location,cookies=[]) {
  const h=headers();h.set("location",location);for(const c of cookies)h.append("set-cookie",c);
  return new Response(null,{status:303,headers:h});
}
function reply(value,status=200,cookies=[]) {
  const h=headers();h.set("content-type","application/json; charset=utf-8");for(const c of cookies)h.append("set-cookie",c);
  return new Response(JSON.stringify(value),{status,headers:h});
}
async function key(env,purpose) {
  // Separate HMAC purposes for state and authenticated session.
  const base=await crypto.subtle.importKey("raw",encoder.encode(env.GITHUB_SESSION_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const material=await crypto.subtle.sign("HMAC",base,encoder.encode("borrow-v2:"+purpose));
  return crypto.subtle.importKey("raw",material,{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
}
async function sign(env,purpose,payload) {
  const encoded=b64(encoder.encode(JSON.stringify(payload)));
  const sig=await crypto.subtle.sign("HMAC",await key(env,purpose),encoder.encode(encoded));
  return encoded+"."+b64(new Uint8Array(sig));
}
async function verify(env,purpose,value,now) {
  try{
    const chunks=value.split(".");if(chunks.length!==2)return null;
    const [encoded,sig]=chunks;
    if(!await crypto.subtle.verify("HMAC",await key(env,purpose),unb64(sig),encoder.encode(encoded)))return null;
    const payload=JSON.parse(decoder.decode(unb64(encoded)));
    if(!Number.isSafeInteger(payload.exp)||payload.exp<=now||payload.exp>now+(purpose==="state"?STATE_SECONDS:SESSION_SECONDS))return null;
    return payload;
  }catch{return null;}
}
function sameHost(req,env){return new URL(req.url).origin===origin(env);}
export function csrfSafe(req) {
  // A same-origin custom header is not sent by ordinary cross-origin forms.
  return req.headers.get("origin")===new URL(req.url).origin &&
    req.headers.get("x-borrow-client")==="web";
}
async function authenticatedSession(req,env,now){
  if(!oauthReady(env)||!sameHost(req,env))return null;
  const session=await verify(env,"session",cookie(req,SESSION),now);
  if(!session||session.sub!==env.GITHUB_ALLOWED_USER_ID||session.client!==env.GITHUB_CLIENT_ID)return null;
  return await sessionExists(env.DB,session.nonce,session.exp,now)?session:null;
}
export async function validSession(req,env,now=Math.floor(Date.now()/1000)) {
  return Boolean(await authenticatedSession(req,env,now));
}
export async function authRoute(req,env,request=fetch,now=Math.floor(Date.now()/1000)) {
  const u=new URL(req.url),path=u.pathname;
  if(path==="/auth/session"&&req.method==="GET")return reply({github_configured:oauthReady(env)&&sameHost(req,env),authenticated:await validSession(req,env,now)});
  if(path==="/auth/logout"||path==="/auth/logout-all"){
    if(req.method!=="POST")return reply({error:"method-not-allowed"},405);
    if(!csrfSafe(req))return reply({error:"csrf-rejected"},403);
    // Verify the signed cookie directly on logout so a DB outage cannot masquerade as successful revocation.
    const session=oauthReady(env)&&sameHost(req,env)?await verify(env,"session",cookie(req,SESSION),now):null;
    const owned=session&&session.sub===env.GITHUB_ALLOWED_USER_ID&&session.client===env.GITHUB_CLIENT_ID;
    try{
      if(path==="/auth/logout-all"){
        if(!owned||!await sessionExists(env.DB,session.nonce,session.exp,now))return reply({error:"unauthorized"},401);
        await revokeAllSessions(env.DB);
      }else if(owned){
        // Only registered sessions are revocable; create table if missing is unnecessary for old sessions.
        if(await sessionExists(env.DB,session.nonce,session.exp,now))await revokeSession(env.DB,session.nonce);
        else {
          // DELETE also fails safely if the store is unavailable; old pre-migration cookies need not be revoked.
          await env.DB.prepare("CREATE TABLE IF NOT EXISTS security_sessions(nonce_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL)").run();
          await revokeSession(env.DB,session.nonce);
        }
      }
    }catch{return reply({error:"session-store-unavailable"},503);}
    return reply({ok:true},200,[setCookie(SESSION,"",0),setCookie(STATE,"",0)]);
  }
  if(path!=="/auth/github/start"&&path!=="/auth/github/callback")return reply({error:"not-found"},404);
  if(req.method!=="GET")return reply({error:"method-not-allowed"},405);
  if(!oauthReady(env)||!sameHost(req,env))return redirect("/app?login=not-configured");
  const callback=origin(env)+"/auth/github/callback";
  if(path==="/auth/github/start"){
    const state=random(),verifier=random();
    const challenge=b64(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(verifier))));
    const value=await sign(env,"state",{state,verifier,client:env.GITHUB_CLIENT_ID,exp:now+STATE_SECONDS});
    const params=new URLSearchParams({client_id:env.GITHUB_CLIENT_ID,redirect_uri:callback,scope:"",state,code_challenge:challenge,code_challenge_method:"S256"});
    return redirect("https://github.com/login/oauth/authorize?"+params,[setCookie(STATE,value,STATE_SECONDS)]);
  }
  const clear=setCookie(STATE,"",0);
  const fail=(reason)=>redirect("/app?login="+reason,[clear]);
  const pending=await verify(env,"state",cookie(req,STATE),now);
  const code=u.searchParams.get("code"),returnedState=u.searchParams.get("state");
  if(!pending||pending.client!==env.GITHUB_CLIENT_ID||!returnedState||returnedState!==pending.state||!code||code.length>512)return fail("invalid-state");
  // Use the JSON exchange format already proven in the personal Research Digest console.
  // Only expose fixed diagnostic categories, never provider bodies, codes or secrets.
  // Workers supports manual, not error. Reject redirects explicitly, never forward credentials.
  let stage="exchange-network";
  try{
    const body=JSON.stringify({client_id:env.GITHUB_CLIENT_ID,client_secret:env.GITHUB_CLIENT_SECRET,code,redirect_uri:callback,code_verifier:pending.verifier});
    const response=await request("https://github.com/login/oauth/access_token",{method:"POST",headers:{Accept:"application/json","Content-Type":"application/json","User-Agent":"hbeu-borrow-manager"},body,redirect:"manual",signal:AbortSignal.timeout(12000)});
    if(response.status>=300&&response.status<400)return fail("exchange-redirect");
    stage="exchange-response";
    let auth;
    try{auth=await response.json();}catch{return fail(response.ok?"exchange-response":"exchange-http");}
    const knownErrors={
      incorrect_client_credentials:"client-credentials",
      redirect_uri_mismatch:"callback-mismatch",
      bad_verification_code:"verification-code",
      unverified_user_email:"email-unverified",
      access_denied:"access-denied",
      invalid_grant:"verification-code",
      invalid_code_verifier:"verification-code"
    };
    if(typeof auth?.error==="string"&&Object.hasOwn(knownErrors,auth.error))return fail(knownErrors[auth.error]);
    if(!response.ok)return fail("exchange-http");
    if(typeof auth?.access_token!=="string"||!auth.access_token||auth.access_token.length>1024)return fail("exchange-response");
    if(typeof auth.scope==="string"&&auth.scope.split(/[,\s]+/).filter(Boolean).some(s=>s!=="read:user"))return fail("scope-rejected");
    stage="user-network";
    const info=await request("https://api.github.com/user",{headers:{Authorization:"Bearer "+auth.access_token,Accept:"application/vnd.github+json","User-Agent":"hbeu-borrow-manager"},redirect:"manual",signal:AbortSignal.timeout(12000)});
    if(info.status>=300&&info.status<400)return fail("user-redirect");
    if(!info.ok)return fail("user-http");
    stage="user-response";
    const user=await info.json();
    if(!Number.isSafeInteger(user?.id))return fail("user-response");
    if(String(user.id)!==env.GITHUB_ALLOWED_USER_ID)return fail("not-allowed");
    stage="session-sign";
    const nonce=random(),exp=now+SESSION_SECONDS;
    const value=await sign(env,"session",{sub:String(user.id),client:env.GITHUB_CLIENT_ID,nonce,exp});
    stage="session-store";await registerSession(env.DB,nonce,exp,now);
    return redirect("/app",[clear,setCookie(SESSION,value,SESSION_SECONDS)]);
  }catch{return fail(stage);}
}
