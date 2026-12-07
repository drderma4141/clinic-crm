import { useState } from "react";
import { api } from "./api";

export default function ActionModal({ lead, status, onClose, onSaved }) {
  const [feedback, setFeedback] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api(`/api/leads/${lead._id}/status`, {
        method: "PATCH",
        body: { status, feedback, followUpDate },
      });
      onSaved();
    } catch (e) {
      alert(e.message);
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={save}
        className="bg-white rounded-2xl p-6 w-full max-w-md space-y-4"
      >
        <h2 className="text-xl font-bold">
          {status === "contacted" ? "Mark as Contacted" : "Mark as Follow-up"}
        </h2>
        <p className="text-sm text-slate-500">
          {lead.name} • {lead.phone}
        </p>
        <textarea
          required
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          rows={4}
          placeholder="Feedback likho (jaise: call uthaya, kal appointment batayenge)"
          className="w-full border rounded-lg p-3 outline-none focus:ring-2 ring-indigo-500"
        />
        {status === "follow_up" && (
          <div>
            <label className="text-sm text-slate-600">Follow-up date</label>
            <input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="w-full border rounded-lg p-2 mt-1"
            />
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border"
          >
            Cancel
          </button>
          <button
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
