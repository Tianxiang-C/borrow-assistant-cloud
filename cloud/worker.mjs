import {rateScope,takeRate} from "./security_store.mjs";
import {loadSettings,validUpdates,encodeSetting,withinWindow,digestAllowed} from "./reminder_settings.mjs";
// Personal cloud reminder engine. Does not contact the university library.
import { mailConfigured, runCloudMail, sendMailjet } from './email_reminder.mjs';
import { managerApi, loanDates } from './manager.mjs';
import { managerPage } from './manager_ui.mjs';
import { authRoute, validSession, csrfSafe } from './github_auth.mjs';
const ZONE = "Asia/Shanghai";
const DAY_MS = 86400000;
const LIBRARY = "https://findhbeu.libsp.com/#/personalCenter";
const MILESTONES = new Set([7, 3, 1, 0, -1]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
      "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" }
  });
}
function parseDay(day) {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const ms = Date.parse(day + "T00:00:00.000Z");
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === day ? ms : null;
}
export function dayInChina(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE,
    year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const value = Object.fromEntries(parts.filter(p => p.type !== "literal").map(p => [p.type, p.value]));
  return value.year + "-" + value.month + "-" + value.day;
}
function hourInChina(now) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", hourCycle: "h23" }).format(now));
}
function isoPlusDays(day, n) {
  const ms = parseDay(day);
  return ms === null ? null : new Date(ms + n * DAY_MS).toISOString().slice(0, 10);
}
export function projectLoan(loan, today) {
  return {...loan,...loanDates(loan,today)};
}
const TITLE_PREFIX = "【湖工借阅】";
const MAX_PUSH_TITLE_LENGTH = 32;
// ServerChan's title is the only content visible in some free-tier cards.
// Keep the headline compact; the full ISO dates and explanation stay in desp.
function headlineDate(day) {
  const [year, month, date] = day.split("-");
  return Number(month) + "/" + Number(date);
}
function countdownLabel(days, isRenewal = false) {
  if (days > 0) return "剩" + days + "天";
  if (days === 0) return "今天";
  return (isRenewal ? "已过" : "逾") + (-days) + "天";
}
export function makeHeadline(active) {
  if (!active.length) return null;
  const nextDue = active.reduce((a, b) => a.days_left <= b.days_left ? a : b);
  const eligible = active.filter(x => x.estimated_renewal && x.days_left > 0);
  const nextRenewal = eligible.length ?
    eligible.reduce((a, b) => a.renewal_days_left <= b.renewal_days_left ? a : b) : null;
  const due = "应还" + headlineDate(nextDue.due_date) + countdownLabel(nextDue.days_left);
  const renew = nextRenewal ?
    (nextRenewal.renewal_source === "manual" ? "可续" : "预计续") + headlineDate(nextRenewal.estimated_renewal) +
      countdownLabel(nextRenewal.renewal_days_left, true) : null;
  const primary = renew && nextDue.days_left > 0 && nextRenewal.renewal_days_left <= nextDue.days_left ?
    [renew, due] : renew ? [due, renew] : [due];
  let title = TITLE_PREFIX + primary.join("｜");
  if (title.length <= MAX_PUSH_TITLE_LENGTH) return title;
  // For long countdowns, abbreviate labels before sacrificing key dates.
  title = TITLE_PREFIX + primary.map(p => p.replace("预计续", "估续")
    .replace("应还", "还").replace("剩", "")).join("·");
  if (title.length <= MAX_PUSH_TITLE_LENGTH) return title;
  // Exceptional dates (multi-year / millions of days): keep the urgent
  // first action intact; the full milestones remain in the body.
  return (TITLE_PREFIX + primary[0]).slice(0, MAX_PUSH_TITLE_LENGTH);
}

export function makeDigest(loans, today, settings) {
  const active = loans.filter(x => x.status === "active").map(x => projectLoan(x, today));
  if (!active.length) return null;
  const due = active.filter(x => MILESTONES.has(x.days_left));
  // First known day inside the estimated renewal window is worth a reminder, too.
  const renewal = active.filter(x => x.estimated_renewal &&
    x.renewal_days_left <= 0 && x.days_left >= 0 && !x.renewal_notified);
  const showDaily = digestAllowed(active,today,settings);
  if (!showDaily && (!settings.milestones_enabled || (!due.length && !renewal.length))) return null;
  const earliest = active.reduce((a, b) => a.days_left < b.days_left ? a : b);
  const parts = ["湖工借阅：云端借阅提醒", "日期：" + today,
    "已保存的在借图书：" + active.length + "本",
    "最近应还：" + earliest.due_date + "（" + countdownLabel(earliest.days_left) + "）"];
  const estimates = active.filter(x => x.estimated_renewal && x.days_left > 0);
  if (estimates.length) {
    const next = estimates.reduce((a, b) =>
      a.renewal_days_left <= b.renewal_days_left ? a : b);
    parts.push((next.renewal_source === "manual" ? "最近登记可续借：" : "最近预计续借：") + next.estimated_renewal + "（" +
      countdownLabel(next.renewal_days_left, true) + (next.renewal_source === "manual" ? "；用户登记，实际以图书馆为准）" : "；借阅日+29天估算，非图书馆确认）"));
  }
  if (settings.milestones_enabled && due.length) {
    parts.push("今日还书节点：" + due.length + "本；请及时核对或归还");
  }
  if (settings.milestones_enabled && renewal.length) {
    parts.push("可能已进入续借窗口：" + renewal.length + "本" + (renewal.some(x => x.renewal_source === "manual") ? "（依据登记日期或估算，并非官方资格）" : "（借阅日+29天估算，并非官方资格）"));
  }
  parts.push("这是基于已保存记录的提醒，并非实时图书馆查询。归还或续借后请更新记录。");
  parts.push("图书馆：" + LIBRARY);
  return { title: makeHeadline(active),
    body: parts.join("\n"), renewal_keys: settings.milestones_enabled ? renewal.map(x => x.loan_key) : [] };
}
function officialCount(value) {
  if (value === undefined || value === null) return null;
  if (!Number.isInteger(value) || value < 0 || value > 100) throw new Error("invalid-renewal-count");
  return value;
}
function validateLoan(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("invalid-loan");
  const loan_key = item.key, title = item.title, loan_date = item.loan_date, due_date = item.due_date;
  if (typeof loan_key !== "string" || !loan_key.trim() || loan_key.length > 128 ||
      typeof title !== "string" || !title.trim() || title.length > 160 ||
      parseDay(due_date) === null ||
      (loan_date !== "" && loan_date !== null && loan_date !== undefined && parseDay(loan_date) === null))
    throw new Error("invalid-loan");
  if (loan_date && parseDay(due_date) < parseDay(loan_date)) throw new Error("invalid-term");
  return { loan_key: loan_key.trim(), title: title.trim(),
    loan_date: loan_date || null, due_date,
    renew_times: officialCount(item.renew_times),
    renew_remaining: officialCount(item.renew_remaining) };
}
export function validateBatch(input) {
  if (!input || !Array.isArray(input.loans) || input.loans.length < 1 || input.loans.length > 100 ||
      !["mac_sync", "manual"].includes(input.source)) throw new Error("invalid-batch");
  const records = input.loans.map(validateLoan);
  if (new Set(records.map(x => x.loan_key)).size !== records.length) throw new Error("duplicate-keys");
  return { records, source: input.source };
}
const settingsFromDB=loadSettings;
async function secureMatch(given, expected) {
  if (typeof expected !== "string" || expected.length < 32 || typeof given !== "string") return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(given)),
    crypto.subtle.digest("SHA-256", enc.encode(expected))]);
  let different = 0;
  const aa = new Uint8Array(a), bb = new Uint8Array(b);
  for (let i = 0; i < aa.length; i++) different |= aa[i] ^ bb[i];
  return different === 0;
}
function badMethod() { return json({ error: "method-not-allowed" }, 405); }
async function mailTableReady(db) {
  const result = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='mail_events' LIMIT 1").all();
  return Array.isArray(result.results) && result.results.length === 1;
}
function stampAfter(date, minutes) { return new Date(date.getTime() + minutes * 60000).toISOString(); }
async function mailTest(db, env, now = new Date()) {
  // One accepted test per Beijing day, at most three attempts for failures.
  const today = dayInChina(now), current = now.toISOString();
  const key = "manual-test|" + today;
  await db.prepare("INSERT OR IGNORE INTO mail_events(event_key,loan_key,due_date,kind,event_day,state,attempts,next_attempt_at,lease_until) VALUES(?, ?, ?, 'test', ?, 'pending', 0, '', '')")
    .bind(key, "__mail-test__", today, today).run();
  const claimed = await db.prepare(
    "UPDATE mail_events SET state='sending',attempts=attempts+1,lease_until=? " +
    "WHERE event_key=? AND state!='sent' AND attempts<3 AND next_attempt_at<=? " +
    "AND (state='pending' OR (state='sending' AND lease_until<?))")
    .bind(stampAfter(now, 3), key, current, current).run();
  if (claimed.meta?.changes !== 1) return json({ ok:false, error:"test-already-sent-or-cooling-down" }, 409);
  try {
    await sendMailjet(env, { kind:"test", title:"", due_date:today, remaining:0 });
    await db.prepare("UPDATE mail_events SET state='sent',sent_at=?,lease_until='' WHERE event_key=?")
      .bind(current, key).run();
    return json({ ok:true, accepted_by_provider:true, note:"已被邮件API接收，不等于已投递至收件箱" });
  } catch (_error) {
    await db.prepare("UPDATE mail_events SET state='pending',next_attempt_at=?,lease_until='' WHERE event_key=?")
      .bind(stampAfter(now, 30), key).run();
    return json({ ok:false, error:"mail-provider-not-confirmed" }, 502);
  }
}
async function readBody(req) {
  const stated = Number(req.headers.get("content-length") || 0);
  if (stated > 32768) throw new Error("body-too-large");
  const raw = await req.text();
  if (raw.length > 16000) throw new Error("body-too-large");
  const value = JSON.parse(raw);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid-body");
  return value;
}
async function pushServerChan(env, digest) {
  const key = env.SERVERCHAN_SENDKEY;
  if (typeof key !== "string" || !/^SCT[A-Za-z0-9_-]{8,}$/.test(key))
    throw new Error("push-not-configured");
  const body = new URLSearchParams({ title: digest.title, desp: digest.body });
  // Never log the request URL: it contains the ServerChan credential.
  const response = await fetch("https://sctapi.ftqq.com/" + encodeURIComponent(key) + ".send",
    { method: "POST", body, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("push-http-failed");
  const raw = await response.text();
  let answer;
  try { answer = JSON.parse(raw); } catch { throw new Error("push-invalid-response"); }
  if (answer.code !== 0) throw new Error("push-rejected");
}
function addMinutes(t, n) { return new Date(t.getTime() + n * 60000).toISOString(); }
export async function wechatTest(env,now=new Date(),push=pushServerChan){
  const key="manual-test|"+dayInChina(now),stamp=now.toISOString(),db=env.DB;
  await db.prepare("INSERT OR IGNORE INTO delivery_days(day,state,attempts,next_attempt_at,lease_until) VALUES (?,'pending',0,'','')").bind(key).run();
  const claimed=await db.prepare("UPDATE delivery_days SET state='sending',attempts=attempts+1,lease_until=? WHERE day=? AND state!='sent' AND attempts<3 AND (state!='sending' OR lease_until<?) AND next_attempt_at<=?").bind(addMinutes(now,3),key,stamp,stamp).run();
  if(claimed.meta?.changes!==1)return json({error:"test-already-sent-or-cooling-down"},409);
  try{await push(env,{title:"【湖工借阅】微信通道测试",body:"此为手动测试，不包含借阅信息。"});}
  catch{await db.prepare("UPDATE delivery_days SET state='pending',next_attempt_at=?,lease_until='' WHERE day=? AND state='sending'").bind(addMinutes(now,30),key).run();return json({error:"push-provider-not-confirmed"},502);}
  await db.prepare("UPDATE delivery_days SET state='sent',sent_at=?,lease_until='' WHERE day=?").bind(stamp,key).run();
  return json({ok:true,accepted_by_provider:true});
}
export async function runDaily(env, now = new Date(), push = pushServerChan) {
  if (!env.DB) throw new Error("db-not-configured");
  const settings = await settingsFromDB(env.DB);
  if (!settings.enabled) return { sent: false, reason: "disabled" };
  if (!withinWindow(now,settings)) return { sent: false, reason: "outside-window" };
  if (!env.SERVERCHAN_SENDKEY) return { sent: false, reason: "push-not-configured" };
  const today = dayInChina(now), stamp = now.toISOString();
  const rows = (await env.DB.prepare(
    "SELECT * FROM loans WHERE status = 'active' ORDER BY due_date, loan_key LIMIT 200").all()).results || [];
  const digest = makeDigest(rows, today, settings);
  if (!digest) return { sent: false, reason: "nothing-to-send" };
  await env.DB.prepare("INSERT OR IGNORE INTO delivery_days (day, state, attempts, next_attempt_at, lease_until) VALUES (?, 'pending', 0, '', '')").bind(today).run();
  const claimed = await env.DB.prepare(
    "UPDATE delivery_days SET state='sending', attempts=attempts+1, lease_until=? WHERE day=? AND state!='sent' AND attempts<8 AND (state!='sending' OR lease_until<?) AND next_attempt_at<=?")
    .bind(addMinutes(now, 3), today, stamp, stamp).run();
  if (!claimed.meta || claimed.meta.changes !== 1) return { sent: false, reason: "already-sent-or-locked" };
  try {
    await push(env, digest);
  } catch (err) {
    await env.DB.prepare("UPDATE delivery_days SET state='pending', next_attempt_at=?, lease_until='' WHERE day=? AND state='sending'")
      .bind(addMinutes(now, 30), today).run();
    // Do not expose provider URLs or credentials in logs.
    return { sent: false, reason: "delivery-failed" };
  }
  await env.DB.prepare("UPDATE delivery_days SET state='sent', sent_at=?, lease_until='' WHERE day=?")
    .bind(stamp, today).run();
  if (digest.renewal_keys.length) {
    await env.DB.batch(digest.renewal_keys.map(key => env.DB.prepare(
      "UPDATE loans SET renewal_notified=1 WHERE loan_key=? AND status='active' AND renewal_changed=0").bind(key)));
  }
  return { sent: true, reason: "delivered" };
}
async function api(req, env) {
  const url = new URL(req.url), path = url.pathname;
  if (path === "/health") return req.method === "GET" ? json({ ok: true }) : badMethod();
  if (path === "/" || path === "/app" || path === "/app.js" || path === "/manifest.webmanifest" || path === "/icon.svg" || path === "/icon-192.png" || path === "/icon-512.png")
    return req.method === "GET" ? managerPage(path) : badMethod();
  if (path.startsWith("/auth/")) return authRoute(req, env);
  if (!env.DB) return json({ error: "not-configured" }, 503);
  const header = req.headers.get("authorization");
  if (header !== null) {
    if (env.DISABLE_ADMIN_TOKEN==="1" || (env.GITHUB_OAUTH_ORIGIN && url.origin!==env.GITHUB_OAUTH_ORIGIN) || !header.startsWith("Bearer ") || !(await secureMatch(header.slice(7), env.ADMIN_TOKEN)))
      return json({ error: "unauthorized" }, 401);
  } else {
    if (!(await validSession(req, env))) return json({ error: "unauthorized" }, 401);
    if (!["GET","HEAD"].includes(req.method) && !csrfSafe(req))
      return json({ error: "csrf-rejected" }, 403);
  }
  const scope=rateScope(path,req.method);
  if(scope&&env.ENABLE_SECURITY_RATE_LIMITS==="1"){
    try{
      if(!await takeRate(env.DB,scope))return json({error:"security-rate-limit"},429);
    }catch{return json({error:"security-rate-unavailable"},503);}
  }
  if (path.startsWith("/api/v2/")) return managerApi(req, env, path, dayInChina(), json);
  if (path === "/api/settings") {
    if (req.method === "GET") return json({ ...(await settingsFromDB(env.DB)),
      email_configured: mailConfigured(env),wechat_configured: /^SCT[A-Za-z0-9_-]{8,}$/.test(env.SERVERCHAN_SENDKEY||"") });
    if (req.method !== "PUT") return badMethod();
    const updates = await readBody(req), entries = Object.entries(updates);
    if (!validUpdates(updates))
      return json({ error: "invalid-settings" }, 400);
    if (updates.email_enabled === true && (!mailConfigured(env) || !(await mailTableReady(env.DB))))
      return json({ error: "mail-not-ready" }, 409);
    await env.DB.batch(entries.map(([k, v]) =>
      env.DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
        .bind(k, encodeSetting(v))));
    return json({ ...(await settingsFromDB(env.DB)),
      email_configured: mailConfigured(env),wechat_configured: /^SCT[A-Za-z0-9_-]{8,}$/.test(env.SERVERCHAN_SENDKEY||"") });
  }
  if (path === "/api/notification-history") {
    if (req.method !== "GET") return badMethod();
    const wechat=(await env.DB.prepare("SELECT day,state,attempts,sent_at,next_attempt_at FROM delivery_days ORDER BY day DESC LIMIT 100").all()).results||[];
    const email=await mailTableReady(env.DB)?(await env.DB.prepare("SELECT kind,event_day,state,attempts,sent_at,next_attempt_at FROM mail_events ORDER BY event_day DESC, sent_at DESC LIMIT 100").all()).results||[]:[];
    const items=[...wechat.map(x=>({channel:"wechat",kind:x.day.startsWith("manual-test|")?"test":"digest",day:x.day.replace("manual-test|",""),state:x.state,attempts:x.attempts,sent_at:x.sent_at,next_attempt_at:x.next_attempt_at})),...email.map(x=>({channel:"email",kind:x.kind,day:x.event_day,state:x.state,attempts:x.attempts,sent_at:x.sent_at,next_attempt_at:x.next_attempt_at}))].sort((a,b)=>b.day.localeCompare(a.day)||String(b.sent_at||"").localeCompare(String(a.sent_at||""))).slice(0,100);
    return json({items,note:"服务商接收不等于实际送达；历史仅包含已有发送队列记录。"});
  }
  if (path === "/api/wechat-test") {
    if (req.method !== "POST") return badMethod();
    if(!/^SCT[A-Za-z0-9_-]{8,}$/.test(env.SERVERCHAN_SENDKEY||""))return json({error:"push-not-configured"},409);
    return wechatTest(env);
  }
  if (path === "/api/mail-status") {
    if (req.method !== "GET") return badMethod();
    const settings = await settingsFromDB(env.DB);
    const ready = await mailTableReady(env.DB);
    let test_sent_today = false, accepted_events = 0;
    if (ready) {
      const test = await env.DB.prepare("SELECT event_key FROM mail_events WHERE event_key=? AND state='sent' LIMIT 1")
        .bind("manual-test|" + dayInChina()).all();
      test_sent_today = Array.isArray(test.results) && test.results.length > 0;
      const accepted = await env.DB.prepare("SELECT COUNT(*) AS n FROM mail_events WHERE state='sent'").all();
      accepted_events = Number(accepted.results?.[0]?.n || 0);
    }
    return json({ email_enabled: settings.email_enabled,
      email_configured: mailConfigured(env), migration_ready: ready,
      test_sent_today, accepted_events,
      note: "服务商接收不代表邮件到达收件箱" });
  }
  if (path === "/api/mail-test") {
    if (req.method !== "POST") return badMethod();
    if (!mailConfigured(env) || !(await mailTableReady(env.DB)))
      return json({ error:"mail-not-ready" }, 409);
    return mailTest(env.DB, env);
  }
  if (path === "/api/loans") {
    if (req.method === "GET") {
      const rows = (await env.DB.prepare(
        "SELECT loan_key, title, loan_date, due_date, status, source, confirmed_at, renewal_changed, renew_times, renew_remaining FROM loans ORDER BY status, due_date, loan_key LIMIT 200").all()).results || [];
      return json({ loans: rows });
    }
    if (req.method !== "POST") return badMethod();
    const { records, source } = validateBatch(await readBody(req));
    // V2.2 is web-first. A retired Mac must not recreate loans after a manual return.
    if(source==="mac_sync" && env.ALLOW_LEGACY_MAC_SYNC!=="1")
      return json({error:"legacy-sync-disabled"},409);
    if(env.ALLOW_LEGACY_WRITES!=="1")return json({error:"legacy-writes-disabled"},410);
    const stamp = new Date().toISOString();
    await env.DB.batch(records.map(r => env.DB.prepare(
      "INSERT INTO loans (loan_key,title,loan_date,due_date,first_due_date,status,source,confirmed_at,updated_at,renewal_changed,renewal_notified,renew_times,renew_remaining) " +
      "VALUES (?,?,?,?,?,'active',?,?,?,0,0,?,?) " +
      "ON CONFLICT(loan_key) DO UPDATE SET title=excluded.title,loan_date=excluded.loan_date,due_date=excluded.due_date," +
      "source=excluded.source,confirmed_at=excluded.confirmed_at,updated_at=excluded.updated_at," +
      "renew_times=COALESCE(excluded.renew_times,loans.renew_times)," +
      "renew_remaining=COALESCE(excluded.renew_remaining,loans.renew_remaining)," +
      "renewal_changed=CASE WHEN loans.due_date<>excluded.due_date THEN 1 ELSE loans.renewal_changed END " +
      "WHERE (loans.status='active' AND (loans.source!='manual' OR excluded.source='manual')) OR excluded.source='manual'")
      .bind(r.loan_key, r.title, r.loan_date, r.due_date, r.due_date, source, stamp, stamp,
            r.renew_times, r.renew_remaining)));
    // Deliberately never delete missing loans or infer returns from a snapshot.
    return json({ accepted: records.length, note: "non-destructive-import" });
  }
  if (path.startsWith("/api/loans/") && path.endsWith("/return")) {
    if (req.method !== "POST") return badMethod();
    if(env.ALLOW_LEGACY_WRITES!=="1")return json({error:"legacy-writes-disabled"},410);
    const key = decodeURIComponent(path.slice("/api/loans/".length, -"/return".length));
    if (!key || key.length > 128) return json({ error: "invalid-key" }, 400);
    const result = await env.DB.prepare(
      "UPDATE loans SET status='returned',source='manual',confirmed_at=?,updated_at=? WHERE loan_key=? AND status='active'")
      .bind(new Date().toISOString(), new Date().toISOString(), key).run();
    return json({ marked_returned: result.meta?.changes === 1 });
  }
  if (path === "/api/preview") {
    if (req.method !== "GET") return badMethod();
    const settings = await settingsFromDB(env.DB);
    const rows = (await env.DB.prepare(
      "SELECT * FROM loans WHERE status='active' ORDER BY due_date LIMIT 200").all()).results || [];
    const digest = makeDigest(rows, dayInChina(), settings);
    return json({ today: dayInChina(), enabled: settings.enabled,
      will_notify: Boolean(digest), preview: digest ? { title: digest.title, body: digest.body } : null });
  }
  return json({ error: "not-found" }, 404);
}
export default {
  fetch(req, env) {
    return api(req, env).catch(err => {
      if (["invalid-loan", "invalid-term", "invalid-batch", "duplicate-keys",
        "invalid-body", "body-too-large", "invalid-renewal-count"].includes(err?.message) || err instanceof SyntaxError)
        return json({ error: "invalid-request" }, 400);
      return json({ error: "internal-error" }, 500);
    });
  },
  scheduled(_controller, env, ctx) {
    // Both independent channels continue even if the other fails.
    const now = new Date();
    ctx.waitUntil(Promise.allSettled([
      runDaily(env, now),
      runCloudMail(env, dayInChina(now), now)
    ]));
  }
};
