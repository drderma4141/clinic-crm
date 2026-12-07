import { useEffect, useState, useCallback } from "react";
import { api } from "./api";
import ActionModal from "./ActionModal";
import AddLeadModal from "./AddLeadModal";

const TABS = [
  ["all", "All"],
  ["new", "New"],
  ["contacted", "Contacted"],
  ["follow_up", "Follow-up"],
];
const badge = {
  new: "bg-blue-100 text-blue-700",
  contacted: "bg-green-100 text-green-700",
  follow_up: "bg-amber-100 text-amber-700",
};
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

  const load = useCallback(async () => {
    const [l, s] = await Promise.all([
      api(`/api/leads?status=${tab}&q=${encodeURIComponent(q)}`),
      api("/api/leads/stats"),
    ]);
    setLeads(l);
    setStats(s);
  }, [tab, q]);

  useEffect(() => {
    const t = setTimeout(() => load().catch(console.error), 300);
    return () => clearTimeout(t);
  }, [load]);

  const remove = async (id) => {
    if (!confirm("Is lead ko delete karna hai?")) return;
    await api(`/api/leads/${id}`, { method: "DELETE" });
    load();
  };

  const cards = [
    ["Total", stats.total, "text-slate-800"],
    ["New", stats.new, "text-blue-600"],
    ["Contacted", stats.contacted, "text-green-600"],
    ["Follow-up", stats.follow_up, "text-amber-600"],
  ];

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8">
      <header className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Clinic CRM</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setAdding(true)}
            className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700"
          >
            + Add Lead
          </button>
          <button
            onClick={onLogout}
            className="px-4 py-2 rounded-lg border hover:bg-white"
          >
            Logout
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {cards.map(([t, n, c]) => (
          <div key={t} className="bg-white rounded-xl p-4 shadow-sm border">
            <p className="text-sm text-slate-500">{t}</p>
            <p className={`text-3xl font-bold ${c}`}>{n ?? 0}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col md:flex-row gap-3 mb-4">
        <div className="flex gap-1 bg-white border rounded-lg p-1">
          {TABS.map(([k, n]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-3 py-1.5 rounded-md text-sm ${tab === k ? "bg-indigo-600 text-white" : "hover:bg-slate-100"}`}
            >
              {n}
            </button>
          ))}
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Naam, phone ya treatment search karo..."
          className="flex-1 border rounded-lg px-4 py-2 bg-white outline-none focus:ring-2 ring-indigo-500"
        />
      </div>

      <div className="space-y-3">
        {leads.length === 0 && (
          <p className="text-center text-slate-400 py-12">Koi lead nahi mili</p>
        )}
        {leads.map((l) => {
          const last = l.history.at(-1);
          return (
            <div
              key={l._id}
              className="bg-white rounded-xl p-4 shadow-sm border"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg">{l.name}</h3>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${badge[l.status]}`}
                    >
                      {label[l.status]}
                    </span>
                  </div>
                  <p className="text-sm text-slate-500">
                    {l.phone} • {l.source}
                    {l.treatment && ` • ${l.treatment}`}
                    {l.campaign && ` • ${l.campaign}`}
                  </p>
                  <p className="text-xs text-slate-400">
                    {new Date(l.createdAt).toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="flex gap-2 text-sm">
                  <a
                    href={`tel:${l.phone}`}
                    className="px-3 py-1.5 border rounded-lg hover:bg-slate-50"
                  >
                    Call
                  </a>
                  <a
                    href={waLink(l.phone)}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 border rounded-lg hover:bg-slate-50"
                  >
                    WhatsApp
                  </a>
                </div>
              </div>

              {last && (
                <div className="mt-3 text-sm bg-slate-50 rounded-lg p-3">
                  <p className="text-slate-700">
                    {last.feedback || "No feedback"}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {new Date(last.at).toLocaleString("en-IN")}
                    {last.followUpDate &&
                      ` • Follow-up: ${new Date(last.followUpDate).toLocaleDateString("en-IN")}`}
                  </p>
                </div>
              )}

              <div className="mt-3 flex gap-2 text-sm">
                <button
                  onClick={() => setAction({ lead: l, status: "contacted" })}
                  className="px-3 py-1.5 rounded-lg bg-green-600 text-white hover:bg-green-700"
                >
                  Mark Contacted
                </button>
                <button
                  onClick={() => setAction({ lead: l, status: "follow_up" })}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-white hover:bg-amber-600"
                >
                  Mark Follow-up
                </button>
                <button
                  onClick={() => remove(l._id)}
                  className="px-3 py-1.5 rounded-lg text-red-500 hover:bg-red-50 ml-auto"
                >
                  Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>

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
  );
}
