import crypto from "crypto";
import express from "express";
import Lead from "./models/Lead.js";

const router = express.Router();
const GRAPH = `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v23.0"}`;

const compact = (o) =>
  Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) => v !== "" && v !== undefined && v !== null,
    ),
  );

// Meta ke har POST par X-Hub-Signature-256 aata hai, usse pakka hota hai ki request sach mein Meta se aayi
function validSignature(req) {
  const secret = process.env.META_APP_SECRET;
  if (!secret || !req.rawBody) return false;
  const sig = String(req.headers["x-hub-signature-256"] || "");
  const expected =
    "sha256=" +
    crypto.createHmac("sha256", secret).update(req.rawBody).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Chat mein patient ne number likha ho to nikaal leta hai (10 digit Indian mobile)
function extractPhone(text) {
  const m = String(text || "")
    .replace(/[\s-]/g, "")
    .match(/(?<!\d)(?:\+?91|0)?([6-9]\d{9})(?!\d)/);
  return m ? m[1] : "";
}

function toDate(ts) {
  const n = Number(ts);
  if (!n) return new Date();
  return new Date(n < 1e12 ? n * 1000 : n);
}

async function fetchName(id, platform) {
  const fallback = `${platform} user`;
  const token = process.env.META_PAGE_TOKEN;
  if (!token) return fallback;
  try {
    const fields =
      platform === "Instagram" ? "name,username" : "name,first_name,last_name";
    const r = await fetch(
      `${GRAPH}/${id}?fields=${fields}&access_token=${token}`,
    );
    const j = await r.json();
    return (
      j.name ||
      [j.first_name, j.last_name].filter(Boolean).join(" ") ||
      j.username ||
      fallback
    );
  } catch {
    return fallback;
  }
}

async function handleEvent(ev, pageId, platform) {
  const senderId = ev.sender?.id;
  if (!senderId || senderId === pageId || ev.message?.is_echo) return; // apne Page ke bheje message ignore
  if (!ev.message && !ev.postback && !ev.referral) return; // delivery/read events ignore

  const ref = ev.message?.referral || ev.postback?.referral || ev.referral;
  const phone = extractPhone(ev.message?.text);
  const externalId = `meta:${senderId}`;

  if (await Lead.exists({ externalId })) {
    // Purani lead: bas phone mila ho to jod do
    if (phone) {
      await Lead.updateOne(
        { externalId, $or: [{ phone: { $exists: false } }, { phone: "" }] },
        { $set: { phone } },
      );
    }
    return;
  }

  const name = await fetchName(senderId, platform);
  try {
    await Lead.updateOne(
      { externalId },
      {
        $setOnInsert: compact({
          externalId,
          name,
          phone,
          source: platform,
          channel: platform === "Instagram" ? "Instagram DM" : "Messenger",
          leadType: ref?.source === "ADS" ? "Paid" : "Organic",
          adId: ref?.ad_id ? String(ref.ad_id) : "",
          campaign: ref?.ads_context_data?.ad_title,
          status: "new",
          history: [],
          leadTime: toDate(ev.timestamp),
        }),
      },
      { upsert: true },
    );
    console.log(`Meta webhook: nayi lead (${platform})`);
  } catch (e) {
    if (e.code !== 11000) throw e; // do events ek saath aaye to duplicate error ignore
  }
}

async function handleBody(body) {
  if (body.object !== "page" && body.object !== "instagram") return;
  const platform = body.object === "instagram" ? "Instagram" : "Facebook";
  for (const entry of body.entry || []) {
    // Asli events entry.messaging mein, Meta ke "test" button wale events changes[].value mein aate hain
    const events =
      entry.messaging ||
      (entry.changes || []).map((c) => c.value).filter(Boolean);
    for (const ev of events) await handleEvent(ev, entry.id, platform);
  }
}

// Meta webhook jodte waqt ek baar ye GET call karta hai (verification)
router.get("/", (req, res) => {
  if (
    req.query["hub.mode"] === "subscribe" &&
    process.env.META_VERIFY_TOKEN &&
    req.query["hub.verify_token"] === process.env.META_VERIFY_TOKEN
  )
    return res.status(200).send(req.query["hub.challenge"]);
  res.sendStatus(403);
});

// Live events yahan aate hain
router.post("/", (req, res) => {
  const ok = validSignature(req);
  console.log(`Meta webhook request aayi, signature ${ok ? "sahi" : "GALAT"}`);
  if (!ok) return res.sendStatus(401);
  res.sendStatus(200); // pehle jaldi se 200, phir kaam
  handleBody(req.body).catch((e) =>
    console.error("Meta webhook error:", e.message),
  );
});

export default router;
