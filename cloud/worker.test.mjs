import test from "node:test";
import assert from "node:assert/strict";
import cloud, { dayInChina, projectLoan, makeDigest, validateBatch } from "./worker.mjs";

const loan = {
  loan_key: "demo", title: "模拟图书", loan_date: "2026-11-17",
  due_date: "2027-01-16", status: "active", renewal_changed: 0, renewal_notified: 0
};
test("China local calendar, not UTC day", () => {
  assert.equal(dayInChina(new Date("2026-11-21T16:15:00.000Z")), "2026-11-22");
});
test("screenshot date correction +29 days", () => {
  const d = projectLoan(loan, "2026-11-22");
  assert.equal(d.days_left, 55);
  assert.equal(d.estimated_renewal, "2026-12-16");
  assert.equal(d.renewal_days_left, 24);
  assert.equal(projectLoan(loan, "2026-12-15").renewal_days_left, 1);
  assert.equal(projectLoan(loan, "2026-12-16").renewal_days_left, 0);
});
test("invalid or renewed terms never claim eligibility", () => {
  assert.equal(projectLoan({ ...loan, loan_date: null }, "2026-12-16").estimated_renewal, null);
  assert.equal(projectLoan({ ...loan, due_date: "2027-02-15" }, "2026-12-16").estimated_renewal, null);
  assert.equal(projectLoan({ ...loan, renewal_changed: 1 }, "2026-12-16").estimated_renewal, null);
});
test("digest has privacy-minimal milestones and only once per day", () => {
  const s = { daily_enabled: true, milestones_enabled: true };
  const digest = makeDigest([loan], "2026-12-16", s);
  assert.match(digest.body, /可能已进入续借窗口：1本/);
  assert.deepEqual(digest.renewal_keys, ["demo"]);
  assert.doesNotMatch(digest.body, /模拟图书|demo/);
  assert.equal(makeDigest([{ ...loan, status: "returned" }], "2026-12-16", s), null);
  assert.equal(makeDigest([loan], "2026-12-15", {daily_enabled:false, milestones_enabled:true}), null);
  assert.equal(makeDigest([loan], "2026-12-16", {daily_enabled:false, milestones_enabled:true}).renewal_keys.length, 1);
  assert.equal(makeDigest([{...loan, renewal_notified:1}], "2026-12-16", {daily_enabled:false, milestones_enabled:true}), null);
});
test("reject malformed records and duplicate keys", () => {
  assert.throws(() => validateBatch({ source: "mac_sync", loans: [{ key: "x", title: "x", due_date: "2026-02-30" }] }));
  assert.throws(() => validateBatch({ source: "mac_sync", loans: Array(101).fill({}) }));
  assert.throws(() => validateBatch({ source: "manual", loans: [{ key: "x", title: "x", due_date: "2027-01-01" }, { key: "x", title: "x", due_date: "2027-01-02" }] }));
  assert.equal(validateBatch({ source: "manual", loans: [{ key: "x", title: "x", due_date: "2027-01-01", loan_date: "" }] }).records[0].loan_date, null);
});
test("no CORS and protected API unless configured", async () => {
  let r = await cloud.fetch(new Request("https://example.invalid/health"), {});
  assert.equal(r.status, 200);
  r = await cloud.fetch(new Request("https://example.invalid/api/loans"), { DB: {} });
  assert.equal(r.status, 401);
  assert.equal(r.headers.get("access-control-allow-origin"), null);
  r = await cloud.fetch(new Request("https://example.invalid/api/loans",
    { headers: { authorization: "Bearer wrong" } }), { DB: {}, ADMIN_TOKEN: "A".repeat(64) });
  assert.equal(r.status, 401);
});

test("email is disabled by default and cannot be enabled without Mailjet setup", async () => {
  // Mock authorized Worker configuration endpoint without touching provider.
  const body = [];
  const db = {
    prepare(sql) {
      if (sql.includes("SELECT key, value FROM settings")) {
        return { all: async () => ({ results: [] }) };
      }
      throw Error("unexpected DB query: " + sql);
    },
    batch(statements) { body.push(...statements); return Promise.resolve([]); }
  };
  const req = new Request("https://example.invalid/api/settings", {
    method: "PUT", headers: {
      authorization: "Bearer " + "A".repeat(64),
      "content-type":"application/json"
    },
    body: JSON.stringify({ email_enabled: true })
  });
  const r = await cloud.fetch(req, { DB: db, ADMIN_TOKEN: "A".repeat(64) });
  assert.equal(r.status, 409);
  assert.equal((await r.json()).error, "mail-not-ready");
  assert.equal(body.length, 0);
});

test("cloud WeChat title shows due date, estimated renewal date and both countdowns", () => {
  const d = makeDigest([loan], "2026-11-22", {daily_enabled:true, milestones_enabled:true});
  assert.equal(d.title, "【湖工借阅】预计续12/16剩24天｜应还1/16剩55天");
  assert.ok(d.title.length <= 32);
  assert.match(d.body, /最近应还：2027-01-16（剩55天）/);
  assert.match(d.body, /最近预计续借：2026-12-16（剩24天；借阅日\+29天估算/);
  assert.doesNotMatch(d.title, /模拟图书|demo/);
});
test("title updates daily and remains clear on milestone, due day and overdue", () => {
  const settings={daily_enabled:true,milestones_enabled:true};
  assert.equal(makeDigest([loan], "2026-12-16", settings).title,
    "【湖工借阅】预计续12/16今天｜应还1/16剩31天");
  assert.equal(makeDigest([loan], "2027-01-16", settings).title,
    "【湖工借阅】应还1/16今天");
  assert.equal(makeDigest([loan], "2027-01-17", settings).title,
    "【湖工借阅】应还1/16逾1天");
});
test("multiple loans show earliest due and estimated renewal, not random one", () => {
  const fast={ ...loan, loan_key:"fast", due_date:"2026-12-01",
               loan_date:"2026-10-01", title:"另一本书" };
  const d=makeDigest([loan, fast],"2026-11-22",
    {daily_enabled:true,milestones_enabled:true});
  assert.match(d.title, /应还12\/1剩9天/);
  assert.match(d.title, /预计续10\/30已过23天/);
  assert.ok(d.title.length <= 32);
  assert.doesNotMatch(d.title,/另一本书|模拟图书/);
});
test("no estimated renewal if renewed, missing loan date, or no 45-70 day term", () => {
  for(const item of [
    {...loan, renewal_changed:1},
    {...loan, loan_date:null},
    {...loan, due_date:"2027-02-15"}
  ]){
    const d=makeDigest([item],"2026-11-22",
      {daily_enabled:true,milestones_enabled:true});
    assert.doesNotMatch(d.title,/预计续/);
    assert.match(d.title,/应还/);
  }
});
test("headline does not overflow common 32-character push card budget", () => {
  const far={...loan,due_date:"2030-12-31",loan_date:null};
  assert.ok(makeDigest([far],"2026-11-22",
    {daily_enabled:true,milestones_enabled:true}).title.length <= 32);
});

test("official remaining count suppresses estimated renewal but not return reminders", () => {
  const zero={...loan, renew_times:1, renew_remaining:0};
  const d=makeDigest([zero],"2026-12-16",{daily_enabled:true,milestones_enabled:true});
  assert.doesNotMatch(d.title,/预计续/);
  assert.match(d.title,/应还/);
  assert.doesNotMatch(d.body,/最近预计续借|可能已进入续借窗口/);
  const old={...loan,renew_times:0,renew_remaining:1};
  assert.match(makeDigest([old],"2026-12-16",
    {daily_enabled:true,milestones_enabled:true}).title,/预计续/);
});
test("cloud API validates renewal counts and continues accepting legacy loans", () => {
  const basic={source:"mac_sync",loans:[{key:"abc",title:"测试",due_date:"2027-01-16",loan_date:"2026-11-17"}]};
  assert.deepEqual(validateBatch(basic).records[0].renew_remaining,null);
  assert.equal(validateBatch({...basic,loans:[{...basic.loans[0],renew_times:0,renew_remaining:1}]}).records[0].renew_remaining,1);
  for(const invalid of [-1,101,"1",true,1.1]){
    assert.throws(()=>validateBatch({...basic,loans:[{...basic.loans[0],renew_remaining:invalid}]}));
  }
});
