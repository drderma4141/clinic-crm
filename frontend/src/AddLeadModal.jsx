import { useState } from "react";
import { api } from "./api";

export default function AddLeadModal({ onClose, onSaved }) {
  const [f, setF] = useState({
    name: "",
    phone: "",
    email: "",
    source: "Instagram",
    campaign: "",
    treatment: "",
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    try {
      await api("/api/leads", { method: "POST", body: f });
      onSaved();
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={save}
        className="modal-card"
      >
        <h2>Add a new lead</h2>
        <p className="modal-subtitle">Add an enquiry to your patient pipeline.</p>
        <div className="modal-form">
        <input
          required
          placeholder="Name"
          value={f.name}
          onChange={set("name")}
          className="field"
        />
        <input
          required
          placeholder="Phone"
          value={f.phone}
          onChange={set("phone")}
          className="field"
        />
        <input
          placeholder="Email (optional)"
          value={f.email}
          onChange={set("email")}
          className="field"
        />
        <select value={f.source} onChange={set("source")} className="field">
          <option>Instagram</option>
          <option>Facebook</option>
          <option>Other</option>
        </select>
        <input
          placeholder="Treatment (jaise: Dental, Skin)"
          value={f.treatment}
          onChange={set("treatment")}
          className="field"
        />
        <input
          placeholder="Campaign name"
          value={f.campaign}
          onChange={set("campaign")}
          className="field"
        />
        <div className="modal-actions">
          <button
            type="button"
            onClick={onClose}
            className="outline-button"
          >
            Cancel
          </button>
          <button className="gold-button px-4 py-2">
            Save
          </button>
        </div>
        </div>
      </form>
    </div>
  );
}
