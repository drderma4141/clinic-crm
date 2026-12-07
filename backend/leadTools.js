import Lead from "./models/Lead.js";

const clean = (k) =>
  String(k)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const compact = (o) =>
  Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) => v !== "" && v !== undefined && v !== null,
    ),
  );

function getter(row) {
  const m = {};
  for (const k of Object.keys(row || {})) m[clean(k)] = row[k];
  const val = (v) => (v === undefined || v === null ? "" : String(v).trim());
  const get = (keys) => {
    for (const k of keys) if (val(m[k])) return val(m[k]);
    return "";
  };
  const like = (words) => {
    for (const k of Object.keys(m))
      if (words.some((w) => k.includes(w)) && val(m[k])) return val(m[k]);
    return "";
  };
  return { get, like };
}

export function normalizePhone(p) {
  let d = String(p || "")
    .replace(/^p:/i, "")
    .replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d;
}

// "07/26/2026 10:22am" (MM/DD/YYYY) ya ISO dono chalte hain. Time ko IST maana gaya hai.
function parseDate(s) {
  if (!s) return null;
  const m = String(s)
    .trim()
    .match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (m) {
    const [, mo, d, y, h, mi, ap] = m;
    const h24 = (Number(h) % 12) + (ap.toLowerCase() === "pm" ? 12 : 0);
    return new Date(
      `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}T${String(h24).padStart(2, "0")}:${mi}:00+05:30`,
    );
  }
  const t = new Date(s);
  return isNaN(t) ? null : t;
}

export function normalizeLead(row) {
  const { get, like } = getter(row);
  const phone = normalizePhone(
    get([
      "phonenumber",
      "phone",
      "mobile",
      "mobilenumber",
      "whatsappnumber",
      "secondaryphonenumber",
      "contactnumber",
    ]),
  );
  const name =
    get(["fullname", "name", "leadname"]) ||
    [get(["firstname"]), get(["lastname"])].filter(Boolean).join(" ") ||
    "Unknown";

  const ch = get(["channel"]).toLowerCase();
  const pf = get(["platform"]).toLowerCase();
  const src = get(["source"]).toLowerCase();
  let source = "Unknown";
  let channel = "";
  if (ch) {
    if (ch.includes("insta")) {
      source = "Instagram";
      channel = "Instagram DM";
    } else if (ch.includes("messenger") || ch.includes("face")) {
      source = "Facebook";
      channel = "Messenger";
    } else channel = get(["channel"]);
  } else if (pf) {
    source =
      pf === "ig" || pf.includes("insta")
        ? "Instagram"
        : pf === "fb" || pf.includes("face")
          ? "Facebook"
          : "Unknown";
    channel = "Lead Form";
  } else if (src.includes("insta")) source = "Instagram";
  else if (src.includes("face")) source = "Facebook";

  let leadType = ["paid", "organic", "direct"].includes(src)
    ? src[0].toUpperCase() + src.slice(1)
    : "";
  if (!leadType && channel === "Lead Form") leadType = "Paid";

  const adId =
    (get(["labels"]).match(/ad_id\.(\d+)/) || [])[1] || get(["adid"]);
  const dt = parseDate(get(["createdtime", "created", "date", "createdat"]));
  let externalId = get(["id", "leadid", "leadgenid"]);
  if (!externalId && name !== "Unknown")
    externalId = `dm:${name.toLowerCase().replace(/\s+/g, "")}:${dt ? dt.getTime() : ""}`;

  return compact({
    name,
    phone,
    source,
    channel,
    leadType,
    adId,
    externalId,
    email: get(["email", "emailaddress"]),
    campaign: get(["campaignname", "campaign"]),
    adName: get(["adname"]),
    formName: get(["formname"]),
    treatment:
      get(["treatment", "service", "concern"]) ||
      like(["treatment", "concern", "service", "problem"]),
    leadTime: dt || new Date(),
  });
}

export const isValid = (l) =>
  !!(l.phone || l.email || (l.name && l.name !== "Unknown"));

// Duplicate (same id ya same phone) skip hoti hai, purani lead ka status/feedback safe rehta hai
export async function upsertLeads(leads) {
  const ops = leads.map((l) => {
    const or = [];
    if (l.externalId) or.push({ externalId: l.externalId });
    if (l.phone) or.push({ phone: l.phone });
    return {
      updateOne: {
        filter: { $or: or },
        update: { $setOnInsert: { ...l, status: "new", history: [] } },
        upsert: true,
      },
    };
  });
  const r = await Lead.bulkWrite(ops, { ordered: true });
  return { added: r.upsertedCount, duplicates: leads.length - r.upsertedCount };
}
