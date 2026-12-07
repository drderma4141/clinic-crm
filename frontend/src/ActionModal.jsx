import { useState } from "react";
import { api } from "./api";

export default function ActionModal({ lead, status, onClose, onSaved }) {
  const [feedback, setFeedback] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [phone, setPhone] = useState("");
  const [inboxUrl, setInboxUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api(`/api/leads/${lead._id}/status`, {
        method: "PATCH",
        body: { status, feedback, followUpDate, phone, inboxUrl },
      });
      onSaved();
    } catch (e) {
      alert(e.message);
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={save}
        className="modal-card"
      >
        <h2>
          {status === "contacted" ? "Mark as Contacted" : "Mark as Follow-up"}
        </h2>
        <p className="modal-subtitle">
          {lead.name}
          {lead.phone ? ` • ${lead.phone}` : ""}
        </p>
        <div className="modal-form">
          {!lead.phone && (
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Patient ka phone number (agar mila ho)"
              inputMode="tel"
              className="field"
            />
          )}
          {!lead.inboxUrl && !lead.phone && (
            <div>
              <input
                value={inboxUrl}
                onChange={(e) => setInboxUrl(e.target.value)}
                placeholder="Inbox chat ka link (optional)"
                className="field"
              />
              <p className="field-help">
                Inbox mein is patient ki chat kholkar browser ka address yahan
                paste karo. Agli baar “Open chat” se seedha chat khulegi.
              </p>
            </div>
          )}
          <textarea
            required
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={4}
            placeholder="Feedback likho (jaise: call uthaya, kal appointment batayenge)"
            className="field"
          />
          {status === "follow_up" && (
            <div>
              <label className="mb-1 block text-sm text-stone-600">
                Follow-up date
              </label>
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="field"
              />
            </div>
          )}
          <div className="modal-actions">
            <button type="button" onClick={onClose} className="outline-button">
              Cancel
            </button>
            <button
              disabled={saving}
              className="gold-button px-4 py-2 disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
