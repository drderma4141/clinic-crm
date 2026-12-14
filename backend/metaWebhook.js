import crypto from "crypto";
import express from "express";
import Lead from "./models/Lead.js";

const router = express.Router();
const GRAPH = `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v23.0"}`;

const compact = (o) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v !== undefined && v !== null));

// Meta ke har POST par X-Hub-Signature-256 aata hai, usse pakka hota hai ki request sach mein Meta se aayi
function validSignature(req) {
  const secret = process.env.META_APP_SECRET;
  if (!secret || !req.rawBody) return false;
  const sig = String(req.headers["x-hub-signature-256"] || "");
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(req.rawBody).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Chat mein patient ne number likha ho to nikaal leta hai (10 digit Indian mobile)
function extractPhone(text) {
  const m = String(text || "").replace(/[\s-]/g, "").match(/(?<!\d)(?:\+?91|0)?([6-9]\d{9})(?!\d)/);
  return m ? m[1] : "";
}

function toDate(ts) {
  const n = Number(ts);
  if (!n) return new Date();
  return new Date(n < 1e12 ? n * 1000 : n);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Naam Page ki conversations se nikalta hai (User Profile API tumhari app par band hai)
async function fetchName(id, platform, pageId) {
  const fallback = `${platform} user`;
  const token = process.env.META_PAGE_TOKEN;
  // Instagram events mein entry.id Instagram account ki ID hoti hai, conversations ke liye Facebook Page ki ID chahiye
  const convPageId = process.env.META_PAGE_ID || pageId;
  if (!token || !convPageId) return fallback;
  const plat = platform === "Instagram" ? "instagram" : "messenger";

  const search = async (extra) => {
    const url = `${GRAPH}/${convPageId}/conversations?platform=${plat}&fields=participants&limit=20${extra}&access_token=${token}`;
    const j = await (await fetch(url)).json();
    if (j.error) {
      console.log("Naam API error:", j.error.message);
      return "";
    }
    for (const c of j.data || [])
      for (const p of c.participants?.data || [])
        if (p.id === id) return p.name || p.username || "";
    return "";
  };

  try {
    for (let i = 0; i < 2; i++) {
      // Pehle sirf is user ki conversation, na mile to sabse taaza 20 conversations
      const name = (await search(`&user_id=${id}`)) || (await search(""));
      if (name) return name;
      await sleep(2000); // message abhi abhi aaya hai, conversation banne mein der lag sakti hai
    }
  } catch (e) {
    console.log("Naam nikaalne mein dikkat:", e.message);
  }
  console.log("Naam nahi mila, fallback use hua");
  return fallback;
}

async function handleEvent(ev, pageId, platform) {
  const senderId = ev.sender?.id;
  if (!senderId) return;
  if (senderId === pageId || ev.message?.is_echo) {
    console.log("Meta webhook: apne Page ka message, ignore");
    return;
  }
  if (!ev.message && !ev.postback && !ev.referral) {
    console.log("Meta webhook: message nahi (read/delivery), ignore");
    return;
  }

  const ref = ev.message?.referral || ev.postback?.referral || ev.referral;
  const phone = extractPhone(ev.message?.text);
  const externalId = `meta:${senderId}`;

  const existing = await Lead.findOne({ externalId }).select("name phone");
  if (existing) {
    // Wahi insaan dobara message kare: nayi lead nahi banti, purani lead upar aati hai aur "New message" ka nishaan lagta hai
    const set = { lastMessageAt: toDate(ev.timestamp), newMessage: true };
    if (phone && !existing.phone) set.phone = phone;
    if (/ user$/.test(existing.name)) {
      const n = await fetchName(senderId, platform, pageId);
      if (n && !/ user$/.test(n)) set.name = n;
    }
    await Lead.updateOne({ externalId }, { $set: set });
    console.log(`Meta webhook: purani lead (${platform}) mein naya message, upar aa gayi`);
    return;
  }

  const name = await fetchName(senderId, platform, pageId);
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
          lastMessageAt: toDate(ev.timestamp),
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
    const events = entry.messaging || (entry.changes || []).map((c) => c.value).filter(Boolean);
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
  handleBody(req.body).catch((e) => console.error("Meta webhook error:", e.message));
});

export default router;