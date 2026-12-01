import {parseSettings,withinWindow} from "./reminder_settings.mjs";
// Optional cloud email channel. Independent of local SMTP and ServerChan.
// No credentials, email addresses or real loan records should be in source control.
import { manualRenewalDate } from './manager.mjs';
const TZ = "Asia/Shanghai";
const DAY_MS = 86400000;
const MAIL_DAYS = new Set([7, 3, 1, 0, -1, -3, -7]);
const MAX_RETRY_DAYS = 2;

function dayValue(day) {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const t = Date.parse(day + "T00:00:00Z");
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === day ? t : null;
}
function plusDays(day, n) {
  const t = dayValue(day);
  return t === null ? null : new Date(t + DAY_MS * n).toISOString().slice(0, 10);
}
function daysBetween(dateA, dateB) {
  const a = dayValue(dateA), b = dayValue(dateB);
  return a === null || b === null ? null : Math.round((a - b) / DAY_MS);
}
function chinaHour(now) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(now));
}
function emailAddress(value) {
  return typeof value === "string" && value.length <= 254 &&
    /^[^\s@,<>"]+@[^\s@,<>"]+\.[A-Za-z]{2,}$/.test(value);
}
export function mailConfigured(env) {
  if (!env || typeof env !== "object") return false;
  const { MAILJET_API_KEY: publicKey, MAILJET_SECRET_KEY: privateKey,
    MAILJET_FROM: sender, MAILJET_TO: recipients } = env;
  if (typeof publicKey !== "string" || typeof privateKey !== "string" ||
      !/^[\x21-\x7e]{8,200}$/.test(publicKey) ||
      !/^[\x21-\x7e]{8,200}$/.test(privateKey) || !emailAddress(sender) ||
      typeof recipients !== "string") return false;
  const addresses = recipients.split(",").map(s => s.trim());
  return addresses.length > 0 && addresses.length <= 5 &&
    addresses.every(emailAddress) && new Set(addresses).size === addresses.length;
}

// One event per verified loan, due date and milestone, not once per Worker run.
// This allows email to retry separately from WeChat, without resending successes.
export function emailEvents(loans, today) {
  if (dayValue(today) === null || !Array.isArray(loans)) return [];
  const events = [];
  for (const loan of loans) {
    if (!loan || loan.status !== "active" ||
        typeof loan.loan_key !== "string" || typeof loan.title !== "string" ||
        dayValue(loan.due_date) === null) continue;
    const left = daysBetween(loan.due_date, today);
    if (MAIL_DAYS.has(left)) {
      events.push({
        event_key: loan.loan_key + "|" + loan.due_date + "|due|" + left,
        loan_key: loan.loan_key, due_date: loan.due_date, event_day: today,
        kind: "due", title: loan.title, remaining: left
      });
    }
    const term = daysBetween(loan.due_date, loan.loan_date);
    const ready = manualRenewalDate(loan) || (term !== null && term >= 45 && term <= 70 &&
      !loan.renewal_changed && loan.renew_remaining !== 0 &&
      plusDays(loan.loan_date, 29));
    if (ready && ready === today && left >= 0) {
      events.push({
        event_key: loan.loan_key + "|" + loan.due_date + "|renewal|" + ready,
        loan_key: loan.loan_key, due_date: loan.due_date, event_day: ready,
        kind: "renewal", title: loan.title, remaining: left
      });
    }
  }
  return events;
}
function mailText(event) {
  if (event.kind === "test") return {
    subject: "【湖工借阅】云端邮件测试",
    body: "这是云端邮件通道测试消息。\n如果收到，说明邮件服务已接受发送请求并投递至此邮箱。\n"
  };
  const d = event.due_date;
  if (event.kind === "renewal") return {
    subject: "湖工借阅：预计可续借提醒",
    body: "《" + event.title + "》\n应还日期：" + d +
      (event.renewal_source === "manual" ? "\n根据你登记的可续借日期，可能已进入续借时间段。" : "\n根据借阅日加29个自然日估算，可能已进入续借时间段。") + "\n实际资格、续借次数与延长期限请以图书馆网站为准。"
  };
  const n = Number(event.remaining);
  const when = n > 0 ? "距还书还有" + n + "天" : n === 0 ? "今天应还" : "已逾期" + (-n) + "天";
  return {
    subject: "湖工借阅：图书还书提醒（" + when + "）",
    body: "《" + event.title + "》\n应还日期：" + d + "\n" + when + "。\n"
  };
}
export function mailPayload(event, env) {
  if (!mailConfigured(env)) throw new Error("mail-not-configured");
  const { subject, body } = mailText(event);
  const footer = "\n此通知依据已保存的借阅记录生成，非图书馆实时查询。\n" +
    "归还或续借后请及时更新云端记录。\n" +
    "图书馆：https://findhbeu.libsp.com/#/personalCenter";
  const recipients = env.MAILJET_TO.split(",").map(s => s.trim());
  // Separate Messages avoid sharing recipients' addresses with each other.
  return { Messages: recipients.map(address => ({
    From: { Email: env.MAILJET_FROM, Name: "湖工借阅" },
    To: [{ Email: address }],
    Subject: subject,
    TextPart: body + footer
  })) };
}
export async function sendMailjet(env, event, request = fetch) {
  const data = mailPayload(event, env);
  const auth = btoa(env.MAILJET_API_KEY + ":" + env.MAILJET_SECRET_KEY);
  const response = await request("https://api.mailjet.com/v3.1/send", {
    method: "POST",
    headers: { "Authorization": "Basic " + auth, "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error("mailjet-http-rejected");
  let result;
  try { result = await response.json(); } catch { throw new Error("mailjet-invalid-response"); }
  if (!Array.isArray(result.Messages) || result.Messages.length !== data.Messages.length ||
      result.Messages.some(r => r.Status !== "success" || !Array.isArray(r.To) ||
        r.To.length !== 1)) throw new Error("mailjet-message-not-accepted");
  // Provider acceptance is not proof of delivery to recipient inbox.
  return true;
}
const stampLater = (now, minutes) => new Date(now.getTime() + minutes * 60000).toISOString();

export async function runCloudMail(env, today, now = new Date(), send = sendMailjet) {
  if (!env.DB) throw new Error("db-not-configured");
  const rowset = (await env.DB.prepare("SELECT key,value FROM settings").all()).results || [];
  const flags = Object.fromEntries(rowset.map(r => [r.key, r.value]));
  if (flags.enabled !== "1" || flags.email_enabled !== "1")
    return { sent: 0, reason: "disabled" };
  if (!withinWindow(now,parseSettings(rowset)))
    return { sent: 0, reason: "outside-window" };
  if (!mailConfigured(env)) return { sent: 0, reason: "mail-not-configured" };
  const loans = (await env.DB.prepare("SELECT * FROM loans WHERE status='active' ORDER BY due_date,loan_key LIMIT 200").all()).results || [];
  const candidates = emailEvents(loans, today);
  const iso = now.toISOString();
  for (const e of candidates) {
    await env.DB.prepare("INSERT OR IGNORE INTO mail_events(event_key,loan_key,due_date,kind,event_day,state,attempts,next_attempt_at,lease_until) VALUES(?,?,?,?,?,'pending',0,'','')")
      .bind(e.event_key, e.loan_key, e.due_date, e.kind, e.event_day).run();
  }
  // Retry only recent events, never reminders for books subsequently returned
  // or for a previous due date after renewal. Due-date changes safely cancel.
  const cutoff = plusDays(today, -MAX_RETRY_DAYS);
  const pending = (await env.DB.prepare(
    "SELECT e.event_key,e.loan_key,e.due_date,e.kind,e.event_day,e.attempts,l.title,l.loan_date,l.renewal_changed " +
    "FROM mail_events e JOIN loans l ON l.loan_key=e.loan_key AND l.due_date=e.due_date " +
    "WHERE l.status='active' AND (e.kind='due' OR (l.renewal_changed=0 AND (l.renew_remaining IS NULL OR l.renew_remaining>0))) " +
    "AND e.state!='sent' AND e.attempts<8 AND e.event_day>=? AND e.event_day<=? " +
    "AND e.next_attempt_at<=? AND (e.state='pending' OR (e.state='sending' AND e.lease_until<?)) " +
    "ORDER BY e.event_day,e.event_key LIMIT 25"
  ).bind(cutoff, today, iso, iso).all()).results || [];
  let sent = 0, failed = 0;
  for (const item of pending) {
    const loan = loans.find(l => l.loan_key === item.loan_key);
    if (!loan) continue;
    if (item.kind === "renewal") {
      const explicit = manualRenewalDate(loan);
      const term = daysBetween(loan.due_date, loan.loan_date);
      const ready = explicit || (term !== null && term >= 45 && term <= 70 && !loan.renewal_changed && loan.renew_remaining !== 0 && plusDays(loan.loan_date, 29));
      // A changed manual date must not send an obsolete queued renewal notice.
      if (ready !== item.event_day) continue;
    }
    const current = daysBetween(item.due_date, item.event_day);
    const event = { ...item, remaining: current, renewal_source: manualRenewalDate(loan) ? "manual" : "estimated" };
    const claimed = await env.DB.prepare(
      "UPDATE mail_events SET state='sending',attempts=attempts+1,lease_until=? " +
      "WHERE event_key=? AND state!='sent' AND attempts<8 AND next_attempt_at<=? " +
      "AND (state='pending' OR (state='sending' AND lease_until<?))"
    ).bind(stampLater(now, 3), item.event_key, iso, iso).run();
    if (claimed.meta?.changes !== 1) continue;
    try {
      await send(env, event);
      await env.DB.prepare("UPDATE mail_events SET state='sent',sent_at=?,lease_until='' WHERE event_key=? AND state='sending'")
        .bind(iso, item.event_key).run();
      sent++;
    } catch (_e) {
      failed++;
      // Do not expose raw provider errors, credentials, email addresses or books.
      await env.DB.prepare("UPDATE mail_events SET state='pending',next_attempt_at=?,lease_until='' WHERE event_key=? AND state='sending'")
        .bind(stampLater(now, 30), item.event_key).run();
    }
  }
  return { sent, failed, reason: sent ? "provider-accepted" : "no-success" };
}
