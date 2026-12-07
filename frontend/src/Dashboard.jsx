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
const label = { new: "New", contacted: "Contacted", follow_up: "Follow-up" };
const waLink = (p) => {
  const d = p.replace(/\D/g, "");
  return `https://wa.me/${d.length === 10 ? "91" + d : d}`;
};

export default function Dashboard({ onLogout }) {
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState({});
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const [action, setAction] = useState(null); // { lead, status }
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const requestSequence = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestSequence.current;
    setLoading(true);
    setLoadError("");
    try {
      const [l, s] = await Promise.all([
        api(`/api/leads?status=${tab}&q=${encodeURIComponent(q)}`),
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
  }, [tab, q]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const remove = async (id) => {
    if (!confirm("Is lead ko delete karna hai?")) return;
    await api(`/api/leads/${id}`, { method: "DELETE" });
    load();
  };

  const cards = [
    ["Total leads", stats.total, "#2d2a24"],
    ["New enquiries", stats.new, "#b48623"],
    ["Contacted", stats.contacted, "#64836c"],
    ["Follow-ups", stats.follow_up, "#9c7541"],
  ];

  return (
    <main className="app-shell">
    <div className="dashboard">
      <header className="topbar">
        <div className="top-brand"><img src="/dr-derma-logo.png" alt="Dr Derma" /><span className="brand-caption">Clinic workspace</span></div>
        <div className="top-actions">
          <button onClick={load} className="outline-button" disabled={loading} aria-label="Refresh leads">
            {loading ? "Loading…" : "Refresh"}
          </button>
          <button
            onClick={() => setAdding(true)}
            className="gold-button px-4 py-2.5 text-sm"
          >
            + Add Lead
          </button>
          <button
            onClick={onLogout}
            className="outline-button"
          >
            Logout
          </button>
        </div>
      </header>

      <section className="page-intro">
        <div><p className="eyebrow">Dr Derma · Patient relations</p><h1>Lead overview</h1><p>Keep every enquiry moving toward better care.</p></div>
      </section>

      <section className="stats-grid">
        {cards.map(([t, n, c], i) => (
          <div key={t} className="stat-card" style={{ animationDelay: `${i * 65}ms` }}>
            <p className="stat-label">{t}</p>
            <p className="stat-number" style={{ color: c }}>{n ?? 0}</p>
          </div>
        ))}
      </section>

      <section className="toolbar">
        <div className="tabs" role="tablist" aria-label="Filter leads">
          {TABS.map(([k, n]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              role="tab" aria-selected={tab === k}
              className={`tab ${tab === k ? "active" : ""}`}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="search-wrap"><input
          aria-label="Search leads"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Naam, phone ya treatment search karo..."
          className="field"
        /></div>
      </section>

      <section className="lead-list">
        {loading && leads.length === 0 && !loadError && (
          <div className="empty-state" role="status"><strong>Loading enquiries…</strong>Connecting to your clinic workspace.</div>
        )}
        {loadError && (
          <div className="empty-state load-error" role="alert"><strong>Couldn’t load enquiries</strong><span>{loadError}</span><button className="gold-button retry-button" onClick={load}>Try again</button></div>
        )}
        {!loading && !loadError && leads.length === 0 && (
          <div className="empty-state"><strong>No enquiries here yet</strong>Try another filter or add a new lead to get started.</div>
        )}
        {!loadError && leads.map((l, leadIndex) => {
          const last = l.history.at(-1);
          return (
            <div
              key={l._id}
              className="lead-card"
              style={{ animationDelay: `${Math.min(leadIndex * 35, 280)}ms` }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg">{l.name}</h3>
                    <span className="status-pill">
                      {label[l.status]}
                    </span>
                  </div>
                  <p className="lead-meta">
                    {l.phone} • {l.source}
                    {l.treatment && ` • ${l.treatment}`}
                    {l.campaign && ` • ${l.campaign}`}
                  </p>
                  <p className="lead-date">
                    {new Date(l.createdAt).toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="contact-actions">
                  <a
                    href={`tel:${l.phone}`}
                    className="small-action"
                  >
                    Call
                  </a>
                  <a
                    href={waLink(l.phone)}
                    target="_blank"
                    rel="noreferrer"
                    className="small-action"
                  >
                    WhatsApp
                  </a>
                </div>
              </div>

              {last && (
                <div className="feedback-box">
                  <p>
                    {last.feedback || "No feedback"}
                  </p>
                  <p className="feedback-date">
                    {new Date(last.at).toLocaleString("en-IN")}
                    {last.followUpDate &&
                      ` • Follow-up: ${new Date(last.followUpDate).toLocaleDateString("en-IN")}`}
                  </p>
                </div>
              )}

              <div className="lead-buttons">
                <button
                  onClick={() => setAction({ lead: l, status: "contacted" })}
                  className="border border-emerald-700 bg-emerald-700 text-white"
                >
                  Mark Contacted
                </button>
                <button
                  onClick={() => setAction({ lead: l, status: "follow_up" })}
                  className="border border-[#b8892b] bg-[#b8892b] text-white"
                >
                  Mark Follow-up
                </button>
                <button
                  onClick={() => remove(l._id)}
                  className="ml-auto border border-transparent bg-transparent text-red-500 hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            </div>
          );
        })}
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
    </div>
    </main>
  );
}
