import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import Lead from "./models/Lead.js";
import metaRouter from "./metaWebhook.js";
import { privacyHtml, deletionHtml } from "./legalPages.js";
import {
  normalizeLead,
  normalizePhone,
  isValid,
  upsertLeads,
} from "./leadTools.js";

const app = express();
const allowedOrigins = (
  process.env.FRONTEND_URL || "http://localhost:5173,http://localhost:5174"
)
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);
const isLocalNetworkOrigin = (origin) => {
  try {
    const { protocol, hostname } = new URL(origin);
    if (protocol !== "http:") return false;
    return (
      hostname === "localhost" ||
      hostname.endsWith(".local") ||
      /^127\./.test(hostname) ||
      /^10\./.test(hostname) ||
      /^192\.168\./.test(hostname) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(hostname)
    );
  } catch {
    return false;
  }
};
app.use(
  cors({
    origin(origin, callback) {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        isLocalNetworkOrigin(origin)
      ) {
        callback(null, true);
      } else {
        callback(new Error("Origin is not allowed by CORS"));
      }
    },
  }),
);
app.use(
  express.json({
    limit: "2mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);
app.use(express.urlencoded({ extended: true }));

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

app.get("/health", (_, res) => res.send("ok"));
app.use("/webhook/meta", metaRouter);
app.get("/privacy", (_, res) => res.type("html").send(privacyHtml));
app.get("/data-deletion", (_, res) => res.type("html").send(deletionHtml));

// Login
app.post("/api/login", (req, res) => {
  if (req.body.password !== process.env.ADMIN_PASSWORD)
    return res.status(401).json({ error: "Galat password" });
  const token = jwt.sign({ role: "admin" }, process.env.JWT_SECRET, {
    expiresIn: "30d",
  });
  res.json({ token });
});

// Instant Form leads ke liye (Make.com yahan bhejega), secret key se protected
app.post("/api/webhook/lead", async (req, res) => {
  if (
    !process.env.WEBHOOK_KEY ||
    req.headers["x-api-key"] !== process.env.WEBHOOK_KEY
  )
    return res.status(401).json({ error: "Unauthorized" });
  const lead = normalizeLead(req.body);
  if (!lead.phone && !lead.email) {
    console.log(
      "Webhook: phone/email nahi mila. Fields:",
      Object.keys(req.body),
    );
    return res.status(400).json({ error: "Phone or email missing" });
  }
  res.json({ ok: true, ...(await upsertLeads([lead])) });
});

// Auth middleware
const auth = (req, res, next) => {
  try {
    jwt.verify(
      (req.headers.authorization || "").replace("Bearer ", ""),
      process.env.JWT_SECRET,
    );
    next();
  } catch {
    res.status(401).json({ error: "Unauthorized" });
  }
};
app.use("/api/leads", auth);

// Stats (status + platform wise)
app.get("/api/leads/stats", async (_, res) => {
  const c = (f) => Lead.countDocuments(f);
  const [total, newL, contacted, followUp, instagram, facebook] =
    await Promise.all([
      c({}),
      c({ status: "new" }),
      c({ status: "contacted" }),
      c({ status: "follow_up" }),
      c({ source: "Instagram" }),
      c({ source: "Facebook" }),
    ]);
  res.json({
    total,
    new: newL,
    contacted,
    follow_up: followUp,
    instagram,
    facebook,
  });
});

// List + filter (status, platform, paid/organic) + search
app.get("/api/leads", async (req, res) => {
  const { status, q, platform, type, from, to } = req.query;
  const filter = {};
  if (status && status !== "all") filter.status = status;
  if (platform && platform !== "all") filter.source = platform;
  if (type && type !== "all") filter.leadType = type;
  const start = from ? new Date(from) : null;
  const end = to ? new Date(to) : null;
  if (
    (start && Number.isNaN(start.getTime())) ||
    (end && Number.isNaN(end.getTime()))
  ) {
    return res.status(400).json({ error: "Invalid date range" });
  }
  if (start || end) {
    const range = {};
    if (start) range.$gte = start;
    if (end) range.$lte = end;
    filter.$and = [
      { $or: [{ leadTime: range }, { leadTime: null, createdAt: range }] },
    ];
  }
  if (q) {
    const r = new RegExp(escapeRegex(q), "i");
    filter.$or = [
      { name: r },
      { phone: r },
      { treatment: r },
      { campaign: r },
      { adId: r },
    ];
  }
  res.json(
    await Lead.find(filter).sort({ leadTime: -1, createdAt: -1 }).limit(1000),
  );
});

// CSV import (frontend se chunks mein aata hai)
app.post("/api/leads/import", async (req, res) => {
  const rows = Array.isArray(req.body.rows) ? req.body.rows.slice(0, 500) : [];
  const leads = rows.map(normalizeLead).filter(isValid);
  const invalid = rows.length - leads.length;
  if (!leads.length) return res.json({ added: 0, duplicates: 0, invalid });
  res.json({ ...(await upsertLeads(leads)), invalid });
});

// Add lead
app.post("/api/leads", async (req, res) => {
  try {
    res.status(201).json(await Lead.create(req.body));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Mark contacted / follow_up with feedback (phone mile to wahi save)
app.patch("/api/leads/:id/status", async (req, res) => {
  const { status, feedback, followUpDate, phone, inboxUrl } = req.body;
  if (!["contacted", "follow_up"].includes(status))
    return res.status(400).json({ error: "Invalid status" });
  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ error: "Lead not found" });
  const ph = normalizePhone(phone);
  if (ph.length >= 10) lead.phone = ph;
  if (
    typeof inboxUrl === "string" &&
    inboxUrl.startsWith("https://business.facebook.com/latest/inbox/")
  )
    lead.inboxUrl = inboxUrl.trim();
  lead.status = status;
  lead.history.push({
    type: status,
    feedback,
    followUpDate: followUpDate || undefined,
  });
  await lead.save();
  res.json(lead);
});

// Mark a lead as not interested. MongoDB TTL removes the record seven days later.
app.patch("/api/leads/:id/not-interested", async (req, res) => {
  const lead = await Lead.findByIdAndUpdate(
    req.params.id,
    {
      $set: {
        status: "not_interested",
        notInterestedAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    },
    { new: true, runValidators: true },
  );
  if (!lead) return res.status(404).json({ error: "Lead not found" });
  res.json(lead);
});

// Delete
app.delete("/api/leads/:id", async (req, res) => {
  await Lead.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

if (!mongoUri) {
  console.error("Missing MONGO_URI or MONGODB_URI in backend/.env");
  process.exit(1);
}

mongoose
  .connect(mongoUri)
  .then(() => {
    app.listen(process.env.PORT || 5000, () =>
      console.log("Server chal raha hai"),
    );
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  });
