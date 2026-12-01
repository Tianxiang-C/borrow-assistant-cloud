import {DatabaseSync} from "node:sqlite";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import cloud from "./worker.mjs";
import {authRoute, validSession, oauthReady, csrfSafe} from "./github_auth.mjs";
import {script,page} from "./manager_ui.mjs";
const origin="https://example.invalid", now=1800000000;
const raw=new DatabaseSync(":memory:");
const sessionDB={prepare(sql){const stmt=raw.prepare(sql);let a=[];const p={bind(...v){a=v;return p;},async all(){return {results:stmt.all(...a)};},async run(){return {meta:{changes:Number(stmt.run(...a).changes)}};}};return p;},async batch(stmts){raw.exec("BEGIN");try{const out=[];for(const s of stmts)out.push(await s.run());raw.exec("COMMIT");return out;}catch(e){raw.exec("ROLLBACK");throw e;}}};
const env={DB:sessionDB,GITHUB_OAUTH_ORIGIN:origin,GITHUB_CLIENT_ID:"test-client",GITHUB_CLIENT_SECRET:"C".repeat(40),GITHUB_SESSION_SECRET:"a".repeat(64),GITHUB_ALLOWED_USER_ID:"42",ADMIN_TOKEN:"T".repeat(64)};
const req=(path,options={})=>new Request(origin+path,options);
const never=()=>{throw Error("unexpected provider request");};
const cookies=r=>r.headers.getSetCookie();
const cookiePair=s=>s.split(";")[0];
async function begin(){
  const r=await authRoute(req("/auth/github/start"),env,never,now);
  const dest=new URL(r.headers.get("location"));
  assert.equal(dest.origin,"https://github.com");
  assert.equal(dest.searchParams.get("scope"),"");
  assert.equal(dest.searchParams.get("code_challenge_method"),"S256");
  assert.equal(dest.searchParams.get("redirect_uri"),origin+"/auth/github/callback");
  const c=cookies(r)[0];assert.match(c,/Secure; HttpOnly; SameSite=Lax; Max-Age=600/);
  return {state:dest.searchParams.get("state"),challenge:dest.searchParams.get("code_challenge"),cookie:cookiePair(c)};
}
async function callback(pending,id=42,t=now,scope=""){
  let calls=0;
  const path="/auth/github/callback?code=synthetic&state="+encodeURIComponent(pending.state);
  const r=await authRoute(req(path,{headers:{cookie:pending.cookie}}),env,async(url,options)=>{
    calls++;
    if(url==="https://github.com/login/oauth/access_token"){
      const body=JSON.parse(options.body);assert.equal(body.client_secret,env.GITHUB_CLIENT_SECRET);assert.equal(options.headers["Content-Type"],"application/json");
      const v=body.code_verifier;assert.match(v,/^[a-zA-Z0-9_-]{43}$/);
      const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));
      assert.equal(Buffer.from(digest).toString("base64url"),pending.challenge);
      assert.equal(options.redirect,"manual");
      return {ok:true,json:async()=>({access_token:"synthetic-github-token",scope})};
    }
    assert.equal(url,"https://api.github.com/user");
    assert.equal(options.redirect,"manual");
    assert.equal(options.headers.Authorization,"Bearer synthetic-github-token");
    return {ok:true,json:async()=>({id,login:"synthetic-user"})};
  },t);
  return {r,calls,session:cookies(r).find(c=>c.startsWith("__Host-borrow_session="))};
}
test("only configured canonical host can start; no identity exposed to unauthenticated clients",async()=>{
  assert.equal(oauthReady(env),true);assert.equal(oauthReady({...env,GITHUB_ALLOWED_USER_ID:""}),false);
  const r=await authRoute(req("/auth/session"),env,never,now);
  assert.deepEqual(await r.json(),{github_configured:true,authenticated:false});
  const wrong=await authRoute(new Request("https://wrong.invalid/auth/github/start"),env,never,now);
  assert.equal(wrong.headers.get("location"),"/app?login=not-configured");
  assert.equal(cookies(wrong).length,0);
});
test("PKCE exchange, user whitelist and signed 30-day session",async()=>{
  const p=await begin();const {r,calls,session}=await callback(p);
  assert.equal(r.headers.get("location"),"/app");assert.equal(calls,2);
  assert.match(session,/Secure; HttpOnly; SameSite=Lax; Max-Age=2592000/);
  assert.doesNotMatch(session,/synthetic-github-token/);
  const cookie=cookiePair(session);const request=req("/api/v2/loans",{headers:{cookie}});
  assert.equal(await validSession(request,env,now+86400),true);
  assert.equal(await validSession(request,env,now+2592000),false);
  assert.equal(await validSession(request,{...env,GITHUB_ALLOWED_USER_ID:"43"},now),false);
  assert.equal(await validSession(request,{...env,GITHUB_SESSION_SECRET:"b".repeat(64)},now),false);
  const changed=cookie.replace(/=([a-zA-Z0-9_-])/,(_,v)=>"="+(v==="A"?"B":"A"));
  assert.equal(await validSession(req("/api/v2/loans",{headers:{cookie:changed}}),env,now),false);
});
test("wrong state, expired state, unauthorized user and broader scopes fail closed",async()=>{
  const p=await begin();
  const bad=await authRoute(req("/auth/github/callback?code=x&state=wrong",{headers:{cookie:p.cookie}}),env,never,now);
  assert.equal(bad.headers.get("location"),"/app?login=invalid-state");
  const old=await callback(p,42,now+600);assert.equal(old.calls,0);assert.equal(old.session,undefined);
  const other=await callback(p,43);assert.equal(other.r.headers.get("location"),"/app?login=not-allowed");assert.equal(other.session,undefined);
  const broad=await callback(p,42,now,"repo");assert.equal(broad.r.headers.get("location"),"/app?login=scope-rejected");assert.equal(broad.session,undefined);
});
test("cookie writes require same origin and custom client header; logout clears local cookies",async()=>{
  const p=await authRoute(req("/auth/github/start"),env,never);
  const dest=new URL(p.headers.get("location"));
  const c=cookiePair(cookies(p)[0]);
  const result=await callback({state:dest.searchParams.get("state"),challenge:dest.searchParams.get("code_challenge"),cookie:c},42,Math.floor(Date.now()/1000));
  const cookie=cookiePair(result.session);
  const e=env;
  const bad=await cloud.fetch(req("/api/v2/confirm",{method:"POST",headers:{cookie,origin:"https://evil.invalid","x-borrow-client":"web"}}),e);
  assert.equal(bad.status,403);
  const noHeader=await cloud.fetch(req("/api/v2/confirm",{method:"POST",headers:{cookie,origin}}),e);
  assert.equal(noHeader.status,403);
  const allowed=req("/api/v2/confirm",{method:"POST",headers:{cookie,origin,"x-borrow-client":"web","content-type":"application/json"},body:JSON.stringify({confirm:false})});
  assert.equal(csrfSafe(allowed),true);assert.equal((await cloud.fetch(allowed,e)).status,400);
  const session=await cloud.fetch(req("/auth/session",{headers:{cookie}}),e);
  assert.equal((await session.json()).authenticated,true);
  const logout=await cloud.fetch(req("/auth/logout",{method:"POST",headers:{cookie,origin,"x-borrow-client":"web"}}),e);
  assert.equal(logout.status,200);assert.ok(cookies(logout).every(c=>c.includes("Max-Age=0")));
  assert.equal((await cloud.fetch(req("/auth/logout",{method:"POST",headers:{cookie}}),e)).status,403);
  // Existing programmatic bearer client remains valid without browser CSRF headers.
  const legacy=await cloud.fetch(req("/api/v2/confirm",{method:"POST",headers:{authorization:"Bearer "+env.ADMIN_TOKEN,"content-type":"application/json"},body:JSON.stringify({confirm:false})}),e);
  assert.equal(legacy.status,400);
});
test("UI script parses and includes tabs, clear login status and clipboard upload",()=>{
  assert.doesNotThrow(()=>new vm.Script(script));
  assert.match(page,/使用 GitHub 登录/);assert.match(page,/data-tab="loans"/);
  assert.match(script,/尚未配置 AI 模型/);assert.match(script,/addEventListener\("paste"/);
});

test("OAuth failures expose fixed safe stage categories and never provider secrets",async()=>{
  const p=await begin();
  const path="/auth/github/callback?code=synthetic&state="+encodeURIComponent(p.state);
  const cases=[
    ["incorrect_client_credentials","client-credentials"],
    ["redirect_uri_mismatch","callback-mismatch"],
    ["bad_verification_code","verification-code"],
    ["unverified_user_email","email-unverified"],
    ["secret-data-from-provider","exchange-response"]
  ];
  for(const [error,reason] of cases){
    const r=await authRoute(req(path,{headers:{cookie:p.cookie}}),env,async()=>({ok:true,json:async()=>({error,error_description:"secret-data-from-provider"})}),now);
    assert.equal(r.headers.get("location"),"/app?login="+reason);
    assert.equal(cookies(r).some(c=>c.startsWith("__Host-borrow_session=")),false);
    assert.doesNotMatch(r.headers.get("location"),/secret-data/);
  }
  const network=await authRoute(req(path,{headers:{cookie:p.cookie}}),env,async()=>{throw Error("secret");},now);
  assert.equal(network.headers.get("location"),"/app?login=exchange-network");
  const userHttp=await authRoute(req(path,{headers:{cookie:p.cookie}}),env,async url=>url.includes("access_token")?{ok:true,json:async()=>({access_token:"synthetic"})}:{ok:false},now);
  assert.equal(userHttp.headers.get("location"),"/app?login=user-http");
});

test("Cloudflare-compatible requests never follow unexpected OAuth redirects",async()=>{
  const p=await begin();
  const path="/auth/github/callback?code=synthetic&state="+encodeURIComponent(p.state);
  let calls=0;
  const r=await authRoute(req(path,{headers:{cookie:p.cookie}}),env,async(url,opts)=>{
    calls++;assert.equal(opts.redirect,"manual");
    return new Response(null,{status:302,headers:{location:"https://untrusted.invalid/"}});
  },now);
  assert.equal(calls,1);assert.equal(r.headers.get("location"),"/app?login=exchange-redirect");
  calls=0;
  const user=await authRoute(req(path,{headers:{cookie:p.cookie}}),env,async(url,opts)=>{
    calls++;assert.equal(opts.redirect,"manual");
    if(calls===1)return new Response(JSON.stringify({access_token:"synthetic"}),{status:200});
    return new Response(null,{status:307,headers:{location:"https://untrusted.invalid/"}});
  },now);
  assert.equal(calls,2);assert.equal(user.headers.get("location"),"/app?login=user-redirect");
  assert.ok(cookies(user).every(c=>!c.startsWith("__Host-borrow_session=")));
});

test("missing or malformed production origin fails closed",async()=>{
 for(const value of [undefined,"","http://example.invalid","https://example.invalid/","https://example.invalid:99999","https://example.invalid/path"]){
  const config={...env,GITHUB_OAUTH_ORIGIN:value};
  assert.equal(oauthReady(config),false);
  const r=await authRoute(req("/auth/session"),config,never,now);
  assert.deepEqual(await r.json(),{github_configured:false,authenticated:false});
  assert.equal(await validSession(req("/api/v2/loans"),config,now),false);
 }
});

test("backup bearer can be disabled and is bound to configured production origin",async()=>{
 const db={prepare(){throw Error("unauthorized request reached database");}};
 for(const [host,disabled] of [[origin,"1"],["https://preview.invalid","0"]]){
  const r=await cloud.fetch(new Request(host+"/api/v2/loans",{headers:{authorization:"Bearer "+env.ADMIN_TOKEN}}),{...env,DB:db,DISABLE_ADMIN_TOKEN:disabled});
  assert.equal(r.status,401);
 }
});

test("server-side logout revokes a copied cookie; all-device logout invalidates every session",async()=>{
 const t=Math.floor(Date.now()/1000);
 const make=async()=>{const start=await authRoute(req("/auth/github/start"),env,never,t);const dest=new URL(start.headers.get("location"));return cookiePair((await callback({state:dest.searchParams.get("state"),challenge:dest.searchParams.get("code_challenge"),cookie:cookiePair(cookies(start)[0])},42,t)).session);};
 const a=await make(),b=await make();
 const check=c=>validSession(req("/api/v2/loans",{headers:{cookie:c}}),env,t);
 const end=(c,path)=>authRoute(req(path,{method:"POST",headers:{cookie:c,origin,"x-borrow-client":"web"}}),env,never,t);
 assert.equal(await check(a),true);assert.equal(await check(b),true);
 assert.equal((await end(a,"/auth/logout")).status,200);assert.equal(await check(a),false);assert.equal(await check(b),true);
 assert.equal((await end(a,"/auth/logout-all")).status,401);
 assert.equal((await end(b,"/auth/logout-all")).status,200);assert.equal(await check(b),false);
 assert.equal(raw.prepare("SELECT COUNT(*) n FROM security_sessions").get().n,0);
});
