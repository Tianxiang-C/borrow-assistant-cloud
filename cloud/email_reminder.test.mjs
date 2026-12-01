import test from "node:test";
import assert from "node:assert/strict";
import { emailEvents, mailConfigured, mailPayload, sendMailjet, runCloudMail } from "./email_reminder.mjs";
const book = {
  loan_key:"demo", title:"示例书", loan_date:"2026-11-17", due_date:"2027-01-16",
  status:"active", renewal_changed:0
};
const secrets={
  MAILJET_API_KEY:"public-test-key", MAILJET_SECRET_KEY:"private-test-key",
  MAILJET_FROM:"me@example.org", MAILJET_TO:"one@example.org,two@example.net"
};
test("Mailjet keys/sender required; no default email delivery",()=>{
  assert.equal(mailConfigured({}),false);
  assert.equal(mailConfigured(secrets),true);
  assert.equal(mailConfigured({...secrets,MAILJET_TO:"bad,"}),false);
  assert.equal(mailConfigured({...secrets,MAILJET_TO:"one@example.org,one@example.org"}),false);
});
test("one dated milestone per loan and independent renewal event",()=>{
  assert.equal(emailEvents([book],"2026-11-22").length,0);
  const ren=emailEvents([book],"2026-12-16");
  assert.equal(ren.length,1);
  assert.equal(ren[0].kind,"renewal");
  assert.match(ren[0].event_key,/renewal\|2026-12-16$/);
  for(const [day,n] of [["2027-01-09",7],["2027-01-13",3],["2027-01-15",1],
                        ["2027-01-16",0],["2027-01-17",-1],["2027-01-19",-3],["2027-01-23",-7]]){
    const ev=emailEvents([book],day);
    assert.equal(ev.length,1,day);
    assert.equal(ev[0].kind,"due");
    assert.equal(ev[0].remaining,n);
  }
  assert.equal(emailEvents([book],"2027-01-08").length,0);
  assert.equal(emailEvents([{...book,status:"returned"}],"2027-01-09").length,0);
  assert.equal(emailEvents([{...book,renewal_changed:1}],"2026-12-16").length,0);
  assert.equal(emailEvents([{...book,due_date:"2027-02-15"}],"2026-12-16").length,0);
});
test("every recipient gets separate message, without other recipients",()=>{
  const e=emailEvents([book],"2027-01-09")[0];
  const payload=mailPayload(e,secrets);
  assert.equal(payload.Messages.length,2);
  assert.equal(payload.Messages[0].To[0].Email,"one@example.org");
  assert.equal(payload.Messages[1].To[0].Email,"two@example.net");
  assert.ok(payload.Messages.every(x=>x.To.length===1));
  assert.match(payload.Messages[0].TextPart,/2027-01-16/);
});
test("Mailjet success must confirm every recipient; transport rejects are not successes",async()=>{
  const event=emailEvents([book],"2027-01-09")[0];
  let authSeen=false;
  const fetchOK=async(url,opts)=>{
    assert.equal(url,"https://api.mailjet.com/v3.1/send");
    assert.equal(opts.method,"POST");
    authSeen=opts.headers.Authorization.startsWith("Basic ");
    return {ok:true,json:async()=>({Messages:[
      {Status:"success",To:[{}]},{Status:"success",To:[{}]}]})};
  };
  assert.equal(await sendMailjet(secrets,event,fetchOK),true);
  assert.ok(authSeen);
  await assert.rejects(()=>sendMailjet(secrets,event,async()=>({ok:false})));
  await assert.rejects(()=>sendMailjet(secrets,event,async()=>({ok:true,json:async()=>({Messages:[{Status:"success",To:[{}]}]})})));
  await assert.rejects(()=>sendMailjet(secrets,event,async()=>({ok:true,json:async()=>({Messages:[{Status:"error",To:[{}]},{Status:"success",To:[{}]}]})})));
});
test("scheduler does not query loan data or send when email is not enabled",async()=>{
  let queried=0;
  const db={prepare(sql){queried++;assert.equal(sql,"SELECT key,value FROM settings");
    return {all:async()=>({results:[{key:"enabled",value:"1"}]})};}};
  const result=await runCloudMail({DB:db,...secrets},"2026-11-22",new Date("2026-11-22T01:00:00Z"),
    ()=>{throw Error("should not send");});
  assert.equal(result.reason,"disabled");assert.equal(queried,1);
});
test("scheduler ignores missing mail credentials even when enabled",async()=>{
  let queries=0;
  const db={prepare(sql){queries++;return {all:async()=>({results:[{key:"enabled",value:"1"},{key:"email_enabled",value:"1"}]})};}};
  const result=await runCloudMail({DB:db},"2027-01-09",new Date("2027-01-09T01:00:00Z"));
  assert.equal(result.reason,"mail-not-configured");assert.equal(queries,1);
});

test("official exhausted renewal excludes renewal email but preserves due mail",()=>{
  const exhausted={...book,renew_times:1,renew_remaining:0};
  assert.deepEqual(emailEvents([exhausted],"2026-12-16"),[]);
  assert.equal(emailEvents([exhausted],"2027-01-09")[0].kind,"due");
});
