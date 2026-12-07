import { useEffect, useState, useCallback, useRef } from "react";
import { api } from "./api";
import ActionModal from "./ActionModal";
import AddLeadModal from "./AddLeadModal";

const TABS = [
  ["all", "All"],
  ["new", "New"],
  ["contacted", "Contacted"],
  ["follow_up", "Follow-up"],
];
const TYPES = ["Paid", "Organic", "Direct"];
const label = { new: "New", contacted: "Contacted", follow_up: "Follow-up" };
// Apne Page ka inbox seedha khulne ke liye .env mein VITE_META_ASSET_ID aur VITE_META_BUSINESS_ID daalo
const ASSET = import.meta.env.VITE_META_ASSET_ID;
const BIZ = import.meta.env.VITE_META_BUSINESS_ID;
const INBOX =
  ASSET && BIZ
    ? `https://business.facebook.com/latest/inbox/all?asset_id=${ASSET}&business_id=${BIZ}&mailbox_id=${ASSET}`
    : "https://business.facebook.com/latest/inbox/all";

// Phone kabhi undefined ho sakta hai (Messenger/Instagram DM leads), isliye har jagah guard hai
const digits = (p) => String(p ?? "").replace(/\D/g, "");
const waLink = (p) => {
  const d = digits(p);
  if (!d) return null;
  return `https://wa.me/${d.length === 10 ? "91" + d : d}`;
};
const fmtDate = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const fmtDateTime = (d) =>
  new Date(d).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
const initials = (n) =>
  String(n || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

function dueInfo(lead, last) {
  if (lead.status !== "follow_up" || !last?.followUpDate) return null;
  const d = new Date(last.followUpDate);
  d.setHours(0, 0, 0, 0);
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  const diff = Math.round((d - t) / 86400000);
  if (diff < 0) return { text: `Overdue ${-diff}d`, tone: "late" };
  if (diff === 0) return { text: "Due today", tone: "today" };
  return { text: `Due ${fmtDate(last.followUpDate)}`, tone: "soon" };
}

function PlatformBadge({ source, channel }) {
  const key =
    source === "Instagram" ? "ig" : source === "Facebook" ? "fb" : "un";
  return (
    <span className="plat-badge">
      <span className={`plat-ico ${key}`}>
        {key === "fb" ? "f" : key === "un" ? "?" : ""}
      </span>
      {source || "Unknown"}
      {channel ? ` · ${channel}` : ""}
    </span>
  );
}

function TypePill({ type }) {
  if (!type) return null;
  return <span className={`type-pill type-${type.toLowerCase()}`}>{type}</span>;
}

function Actions({ l, onAction, onRemove, onInbox }) {
  const wa = waLink(l.phone);
  return (
    <div className="row-actions">
      {wa ? (
        <a
          href={wa}
          target="_blank"
          rel="noreferrer"
          className="table-action table-action-wa"
        >
          WhatsApp
        </a>
      ) : (
        <button
          onClick={() => onInbox(l)}
          className="table-action"
          title={
            l.inboxUrl
              ? "Seedha is patient ki chat kholo"
              : "Naam copy hoga, inbox ke search mein paste karo"
          }
        >
          {l.inboxUrl ? "Open chat" : "Open inbox"}
        </button>
      )}
      <button
        onClick={() => onAction({ lead: l, status: "contacted" })}
        className="table-action"
      >
        Contacted
      </button>
      <button
        onClick={() => onAction({ lead: l, status: "follow_up" })}
        className="table-action table-action-gold"
      >
        Follow-up
      </button>
      <button
        onClick={() => onRemove(l._id)}
        className="table-delete"
        aria-label={`Delete ${l.name}`}
      >
        Delete
      </button>
    </div>
  );
}

export default function Dashboard({ onLogout }) {
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState({});
  const [tab, setTab] = useState("all");
  const [platform, setPlatform] = useState("all");
  const [type, setType] = useState("all");
  const [q, setQ] = useState("");
  const [action, setAction] = useState(null); // { lead, status }
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState("");
  const requestSequence = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestSequence.current;
    setLoading(true);
    setLoadError("");
    try {
      const qs = `status=${tab}&platform=${platform}&type=${type}&q=${encodeURIComponent(q)}`;
      const [l, s] = await Promise.all([
        api(`/api/leads?${qs}`),
        api("/api/leads/stats"),
      ]);
      if (requestId !== requestSequence.current) return;
      setLeads(l);
      setStats(s);
    } catch (error) {
      if (requestId === requestSequence.current) setLoadError(error.message);
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [tab, platform, type, q]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const remove = async (id) => {
    if (!confirm("Is lead ko delete karna hai?")) return;
    try {
      await api(`/api/leads/${id}`, { method: "DELETE" });
      load();
    } catch (e) {
      alert(e.message);
    }
  };

  // Saved chat link ho to seedha chat; nahi to naam copy karke inbox kholta hai
  const openInbox = (l) => {
    if (l.inboxUrl) {
      window.open(l.inboxUrl, "_blank", "noopener");
      return;
    }
    navigator.clipboard
      ?.writeText(l.name)
      .then(() =>
        setToast(
          `“${l.name}” copy ho gaya. Inbox ke Search box mein paste karo.`,
        ),
      )
      .catch(() =>
        setToast(`Inbox ke Search box mein “${l.name}” search karo.`),
      );
    window.open(INBOX, "_blank", "noopener");
    setTimeout(() => setToast(""), 6000);
  };

  const total = stats.total ?? 0;
  const ig = stats.instagram ?? 0;
  const fb = stats.facebook ?? 0;
  const other = Math.max(total - ig - fb, 0);
  const pct = (n) => (total ? Math.round(((n ?? 0) / total) * 100) : 0);

  const cards = [
    ["Total leads", total, "#2d2a24", "All enquiries"],
    ["New", stats.new, "#4b84b8", "Waiting for first contact"],
    [
      "Contacted",
      stats.contacted,
      "#4f8a63",
      `${pct(stats.contacted)}% of all leads`,
    ],
    ["Follow-ups", stats.follow_up, "#c89527", "Need a callback"],
    ["Instagram", ig, "#d6336c", `${pct(ig)}% of all leads`],
    ["Facebook", fb, "#1877f2", `${pct(fb)}% of all leads`],
  ];
  const tabCount = {
    all: total,
    new: stats.new,
    contacted: stats.contacted,
    follow_up: stats.follow_up,
  };
  const platformChips = [
    ["all", "All platforms", total],
    ["Instagram", "Instagram", ig],
    ["Facebook", "Facebook", fb],
    ["Unknown", "Unknown", other],
  ];
  const filtersOn =
    platform !== "all" || type !== "all" || q !== "" || tab !== "all";
  const clearFilters = () => {
    setTab("all");
    setPlatform("all");
    setType("all");
    setQ("");
  };

  return (
    <main className="app-shell">
      <div className="dashboard">
        <header className="topbar">
          <div className="top-brand">
            <img src="/dr-derma-logo.png" alt="Dr Derma" />
            <span className="brand-caption">Clinic workspace</span>
          </div>
          <div className="top-actions">
            <button
              onClick={load}
              className="outline-button"
              disabled={loading}
              aria-label="Refresh leads"
            >
              {loading ? "Loading…" : "Refresh"}
            </button>
            <button
              onClick={() => setAdding(true)}
              className="gold-button px-4 py-2.5 text-sm"
            >
              + Add Lead
            </button>
            <button onClick={onLogout} className="outline-button">
              Logout
            </button>
          </div>
        </header>

        <section className="page-intro">
          <div>
            <p className="eyebrow">Dr Derma · Patient relations</p>
            <h1>Lead overview</h1>
            <p>Keep every enquiry moving toward better care.</p>
          </div>
        </section>

        <section className="stats-grid">
          {cards.map(([t, n, c, hint], i) => (
            <div
              key={t}
              className="stat-card"
              style={{ animationDelay: `${i * 55}ms`, "--accent": c }}
            >
              <p className="stat-label">{t}</p>
              <p className="stat-number" style={{ color: c }}>
                {n ?? 0}
              </p>
              <span className="stat-hint">{hint}</span>
            </div>
          ))}
        </section>

        <section className="toolbar">
          <div
            className="tabs"
            role="tablist"
            aria-label="Filter leads by status"
          >
            {TABS.map(([k, n]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                role="tab"
                aria-selected={tab === k}
                className={`tab ${tab === k ? "active" : ""}`}
              >
                {n}
                <span className="tab-count">{tabCount[k] ?? 0}</span>
              </button>
            ))}
          </div>
          <div className="search-wrap">
            <input
              aria-label="Search leads"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Naam, phone, treatment ya ad id search karo..."
              className="field"
            />
          </div>
        </section>

        <section className="filter-row">
          <span className="filter-label">Source</span>
          <div className="chip-group">
            {platformChips.map(([k, n, c]) => (
              <button
                key={k}
                onClick={() => setPlatform(k)}
                className={`chip ${platform === k ? "active" : ""}`}
              >
                {n} <b>{c}</b>
              </button>
            ))}
          </div>
          <span className="filter-label">Type</span>
          <select
            className="field filter-select"
            value={type}
            onChange={(e) => setType(e.target.value)}
            aria-label="Lead type"
          >
            <option value="all">Paid + Organic + Direct</option>
            {TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          {filtersOn && (
            <button className="clear-filters" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </section>

        <section className="table-card">
          <div className="table-heading">
            <div>
              <h2>Patient enquiries</h2>
              <p>
                {leads.length} {leads.length === 1 ? "record" : "records"}
              </p>
            </div>
            <span>Sorted by newest</span>
          </div>

          {loading && leads.length === 0 && !loadError && (
            <div className="empty-state" role="status">
              <strong>Loading enquiries…</strong>Connecting to your clinic
              workspace.
            </div>
          )}
          {loadError && (
            <div className="empty-state load-error" role="alert">
              <strong>Couldn’t load enquiries</strong>
              <span>{loadError}</span>
              <button className="gold-button retry-button" onClick={load}>
                Try again
              </button>
            </div>
          )}
          {!loading && !loadError && leads.length === 0 && (
            <div className="empty-state">
              <strong>No enquiries here yet</strong>Try another filter or add a
              new lead to get started.
            </div>
          )}

          {!loadError && leads.length > 0 && (
            <>
              <div className="table-scroll">
                <table className="leads-table">
                  <thead>
                    <tr>
                      <th>Patient</th>
                      <th>Source</th>
                      <th>Contact</th>
                      <th>Treatment / Ad</th>
                      <th>Status</th>
                      <th>Last activity</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads.map((l) => {
                      const last = (l.history || []).at(-1);
                      const due = dueInfo(l, last);
                      return (
                        <tr key={l._id}>
                          <td>
                            <div className="person">
                              <span className="avatar">{initials(l.name)}</span>
                              <div>
                                <strong className="patient-name">
                                  {l.name}
                                </strong>
                                <span className="cell-subtle">
                                  {fmtDateTime(l.leadTime || l.createdAt)}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <PlatformBadge
                              source={l.source}
                              channel={l.channel}
                            />
                            <div>
                              <TypePill type={l.leadType} />
                            </div>
                          </td>
                          <td>
                            {l.phone ? (
                              <a className="phone-link" href={`tel:${l.phone}`}>
                                {l.phone}
                              </a>
                            ) : (
                              <span className="no-phone">No phone yet</span>
                            )}
                            {l.email && (
                              <span className="cell-subtle">{l.email}</span>
                            )}
                          </td>
                          <td>
                            {l.treatment || (
                              <span className="cell-muted">Not specified</span>
                            )}
                            {l.campaign && (
                              <span className="cell-subtle">{l.campaign}</span>
                            )}
                            {l.adId && (
                              <span className="cell-subtle">
                                Ad …{l.adId.slice(-6)}
                              </span>
                            )}
                          </td>
                          <td>
                            <span className={`status-pill status-${l.status}`}>
                              {label[l.status]}
                            </span>
                            {due && (
                              <div>
                                <span className={`due due-${due.tone}`}>
                                  {due.text}
                                </span>
                              </div>
                            )}
                          </td>
                          <td>
                            {last ? (
                              <>
                                <span className="activity-text">
                                  {last.feedback || "No feedback"}
                                </span>
                                <span className="cell-subtle">
                                  {fmtDate(last.at)}
                                </span>
                              </>
                            ) : (
                              <span className="cell-muted">
                                No activity yet
                              </span>
                            )}
                          </td>
                          <td>
                            <Actions
                              l={l}
                              onAction={setAction}
                              onRemove={remove}
                              onInbox={openInbox}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="lead-cards">
                {leads.map((l) => {
                  const last = (l.history || []).at(-1);
                  const due = dueInfo(l, last);
                  return (
                    <article key={l._id} className="lead-card">
                      <div className="lead-card-top">
                        <div className="person">
                          <span className="avatar">{initials(l.name)}</span>
                          <div>
                            <h3 className="lead-name">{l.name}</h3>
                            <p className="lead-date">
                              {fmtDateTime(l.leadTime || l.createdAt)}
                            </p>
                          </div>
                        </div>
                        <span className={`status-pill status-${l.status}`}>
                          {label[l.status]}
                        </span>
                      </div>
                      <div className="lead-badges">
                        <PlatformBadge source={l.source} channel={l.channel} />
                        {l.leadType && <TypePill type={l.leadType} />}
                        {due && (
                          <span className={`due due-${due.tone}`}>
                            {due.text}
                          </span>
                        )}
                      </div>
                      <p className="lead-meta">
                        {l.phone ? (
                          <a className="phone-link" href={`tel:${l.phone}`}>
                            {l.phone}
                          </a>
                        ) : (
                          <span className="no-phone">No phone yet</span>
                        )}
                        {l.treatment && ` · ${l.treatment}`}
                        {l.campaign && ` · ${l.campaign}`}
                      </p>
                      {last && (
                        <div className="feedback-box">
                          <p>{last.feedback || "No feedback"}</p>
                          <p className="feedback-date">{fmtDate(last.at)}</p>
                        </div>
                      )}
                      <div style={{ marginTop: 14 }}>
                        <Actions
                          l={l}
                          onAction={setAction}
                          onRemove={remove}
                          onInbox={openInbox}
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}

        {action && (
          <ActionModal
            {...action}
            onClose={() => setAction(null)}
            onSaved={() => {
              setAction(null);
              load();
            }}
          />
        )}
        {adding && (
          <AddLeadModal
            onClose={() => setAdding(false)}
            onSaved={() => {
              setAdding(false);
              load();
            }}
          />
        )}
      </div>
    </main>
  );
}
