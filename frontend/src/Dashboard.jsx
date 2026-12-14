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
const label = { new: "New", contacted: "Contacted", follow_up: "Follow-up", not_interested: "Not interested" };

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
const dateInputValue = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};
const offsetDate = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return dateInputValue(date);
};
const dateBoundary = (value, end = false) => {
  if (!value) return "";
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, end ? 23 : 0, end ? 59 : 0, end ? 59 : 0, end ? 999 : 0).toISOString();
};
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

function Actions({ l, onAction, onRemove }) {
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
      ) : <span className="table-action contact-unavailable">No direct contact</span>}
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
      {l.status !== "not_interested" && <button onClick={() => onAction({ lead: l, status: "not_interested" })} className="table-action table-action-not-interested">Not interested</button>}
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
  const [datePreset, setDatePreset] = useState("today");
  const [dateFrom, setDateFrom] = useState(() => dateInputValue(new Date()));
  const [dateTo, setDateTo] = useState(() => dateInputValue(new Date()));
  const [q, setQ] = useState("");
  const [action, setAction] = useState(null); // { lead, status }
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const requestSequence = useRef(0);
  const seenIds = useRef(null);
  const seenQuery = useRef("");
  const [newLeadToast, setNewLeadToast] = useState(null);

  const load = useCallback(async () => {
    const requestId = ++requestSequence.current;
    if (seenIds.current === null) setLoading(true);
    setLoadError("");
    try {
      const params = new URLSearchParams({ status: tab, platform, type, q });
      if (dateFrom) params.set("from", dateBoundary(dateFrom));
      if (dateTo) params.set("to", dateBoundary(dateTo, true));
      const [l, s] = await Promise.all([
        api(`/api/leads?${params}`),
        api("/api/leads/stats"),
      ]);
      if (requestId !== requestSequence.current) return;
      const queryKey = params.toString();
      const ids = new Set(l.map((lead) => lead._id));
      if (seenIds.current && seenQuery.current === queryKey) {
        const addedLead = l.find((lead) => !seenIds.current.has(lead._id));
        if (addedLead) setNewLeadToast(addedLead);
      }
      seenQuery.current = queryKey;
      seenIds.current = ids;
      setLeads(l);
      setStats(s);
    } catch (error) {
      if (requestId === requestSequence.current) setLoadError(error.message);
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [tab, platform, type, q, dateFrom, dateTo]);

  useEffect(() => {
    const t = setTimeout(load, 150);
    return () => clearTimeout(t);
  }, [load]);
  useEffect(() => {
    const interval = setInterval(load, 12000);
    return () => clearInterval(interval);
  }, [load]);
  useEffect(() => {
    if (!newLeadToast) return;
    const timer = setTimeout(() => setNewLeadToast(null), 5000);
    return () => clearTimeout(timer);
  }, [newLeadToast]);

  const remove = async (id) => {
    if (!confirm("Is lead ko delete karna hai?")) return;
    try {
      await api(`/api/leads/${id}`, { method: "DELETE" });
      load();
    } catch (e) {
      alert(e.message);
    }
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
    platform !== "all" || type !== "all" || q !== "" || tab !== "all" || datePreset !== "all";
  const clearFilters = () => {
    setTab("all");
    setPlatform("all");
    setType("all");
    setQ("");
    setDatePreset("today");
    const today = dateInputValue(new Date());
    setDateFrom(today);
    setDateTo(today);
  };
  const updateDatePreset = (preset) => {
    setDatePreset(preset);
    if (preset === "all") {
      setDateFrom("");
      setDateTo("");
    } else if (preset === "today") {
      const today = dateInputValue(new Date());
      setDateFrom(today);
      setDateTo(today);
    } else if (preset === "yesterday") {
      const yesterday = offsetDate(-1);
      setDateFrom(yesterday);
      setDateTo(yesterday);
    } else if (preset === "week") {
      const today = new Date();
      setDateFrom(offsetDate(-((today.getDay() + 6) % 7)));
      setDateTo(dateInputValue(today));
    } else if (preset === "month") {
      const today = new Date();
      setDateFrom(dateInputValue(new Date(today.getFullYear(), today.getMonth(), 1)));
      setDateTo(dateInputValue(today));
    } else if (preset === "7d" || preset === "30d") {
      setDateFrom(offsetDate(preset === "7d" ? -6 : -29));
      setDateTo(dateInputValue(new Date()));
    } else if (preset === "custom") {
      setDateFrom("");
      setDateTo("");
    }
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

        <section className="date-filter-panel" aria-label="Filter leads by date">
          <div className="date-filter-heading">
            <span className="date-filter-eyebrow">Refine your view</span>
            <h2>Filters</h2>
          </div>
          <div className="date-preset-buttons" role="group" aria-label="Date range">
            {[["today", "Today"], ["yesterday", "Yesterday"], ["week", "This week"], ["month", "This month"], ["custom", "+ Custom dates"]].map(([key, title]) => (
              <button key={key} type="button" onClick={() => updateDatePreset(key)} className={`date-preset-button ${datePreset === key ? "active" : ""}`} aria-pressed={datePreset === key}>{title}</button>
            ))}
          </div>
          {datePreset === "custom" && (
            <div className="date-range-fields">
              <label>From<input className="field filter-date" type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => setDateFrom(e.target.value)} /></label>
              <label>To<input className="field filter-date" type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} /></label>
            </div>
          )}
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

        <section className="table-card" aria-busy={loading}>
          <div className="table-heading">
            <div>
              <h2>Patient enquiries</h2>
              <p>
                {leads.length} {leads.length === 1 ? "record" : "records"}
              </p>
            </div>
            <span className={loading ? "table-updating" : ""}>{loading && <i className="loading-spinner" />} {loading ? "Updating results…" : "Sorted by newest"}</span>
          </div>

          {loading && (
            <div className="table-loading" role="status" aria-label="Loading enquiries">
              {[0, 1, 2, 3].map((row) => <div className="skeleton-row" key={row}>
                <i className="skeleton-avatar" /><div className="skeleton-lines"><i /><i /></div><i className="skeleton-pill" /><i className="skeleton-action" />
              </div>)}
            </div>
          )}
          {!loading && loadError && (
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

          {!loading && !loadError && leads.length > 0 && (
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
                                  {fmtDateTime(
                                    l.lastMessageAt || l.leadTime || l.createdAt,
                                  )}
                                </span>
                                {l.newMessage && (
                                  <span className="new-message-badge">
                                    New message
                                  </span>
                                )}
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
                              l.lastMessageAt ? (
                                <>
                                  <span className="activity-text">
                                    New message received
                                  </span>
                                  <span className="cell-subtle">
                                    {fmtDateTime(l.lastMessageAt)}
                                  </span>
                                </>
                              ) : (
                                <span className="cell-muted">
                                  No activity yet
                                </span>
                              )
                            )}
                          </td>
                          <td>
                            <Actions
                              l={l}
                              onAction={setAction}
                              onRemove={remove}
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
                              {fmtDateTime(
                                l.lastMessageAt || l.leadTime || l.createdAt,
                              )}
                            </p>
                          </div>
                        </div>
                        <span className={`status-pill status-${l.status}`}>
                          {label[l.status]}
                        </span>
                      </div>
                      <div className="lead-badges">
                        <PlatformBadge source={l.source} channel={l.channel} />
                        {l.newMessage && (
                          <span className="new-message-badge">
                            New message
                          </span>
                        )}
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
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>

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
        {newLeadToast && (
          <aside className="new-lead-toast" role="status" key={newLeadToast._id}>
            <span className="new-lead-toast-icon">✦</span>
            <div><small>New enquiry received</small><strong>{newLeadToast.name}</strong><span>{newLeadToast.source || "New patient lead"} · added just now</span></div>
          </aside>
        )}
      </div>
    </main>
  );
}
