import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import Lead from "./models/Lead.js";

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
    return hostname === "localhost" || hostname.endsWith(".local") ||
      /^127\./.test(hostname) || /^10\./.test(hostname) ||
      /^192\.168\./.test(hostname) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(hostname);
  } catch {
    return false;
  }
};
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin) || isLocalNetworkOrigin(origin)) {
      callback(null, true);
    } else {
      callback(new Error("Origin is not allowed by CORS"));
    }
  },
}));
app.use(express.json());

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

app.get("/health", (_, res) => res.send("ok"));

// Login
app.post("/api/login", (req, res) => {
  if (req.body.password !== process.env.ADMIN_PASSWORD)
    return res.status(401).json({ error: "Galat password" });
  const token = jwt.sign({ role: "admin" }, process.env.JWT_SECRET, {
    expiresIn: "30d",
  });
  res.json({ token });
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

// Stats
app.get("/api/leads/stats", async (_, res) => {
  const [total, newL, contacted, followUp] = await Promise.all([
    Lead.countDocuments(),
    Lead.countDocuments({ status: "new" }),
    Lead.countDocuments({ status: "contacted" }),
    Lead.countDocuments({ status: "follow_up" }),
  ]);
  res.json({ total, new: newL, contacted, follow_up: followUp });
});

// List + filter + search
app.get("/api/leads", async (req, res) => {
  const { status, q } = req.query;
  const filter = {};
  if (status && status !== "all") filter.status = status;
  if (q) {
    const r = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ name: r }, { phone: r }, { treatment: r }];
  }
  res.json(await Lead.find(filter).sort({ createdAt: -1 }));
});

// Add lead
app.post("/api/leads", async (req, res) => {
  try {
    res.status(201).json(await Lead.create(req.body));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Mark contacted / follow_up with feedback
app.patch("/api/leads/:id/status", async (req, res) => {
  const { status, feedback, followUpDate } = req.body;
  if (!["contacted", "follow_up"].includes(status))
    return res.status(400).json({ error: "Invalid status" });
  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ error: "Lead not found" });
  lead.status = status;
  lead.history.push({
    type: status,
    feedback,
    followUpDate: followUpDate || undefined,
  });
  await lead.save();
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
