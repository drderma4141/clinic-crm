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

  const input =
    "w-full border rounded-lg p-2 outline-none focus:ring-2 ring-indigo-500";
  return (
    <div
      className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={save}
        className="bg-white rounded-2xl p-6 w-full max-w-md space-y-3"
      >
        <h2 className="text-xl font-bold">Add Lead</h2>
        <input
          required
          placeholder="Name"
          value={f.name}
          onChange={set("name")}
          className={input}
        />
        <input
          required
          placeholder="Phone"
          value={f.phone}
          onChange={set("phone")}
          className={input}
        />
        <input
          placeholder="Email (optional)"
          value={f.email}
          onChange={set("email")}
          className={input}
        />
        <select value={f.source} onChange={set("source")} className={input}>
          <option>Instagram</option>
          <option>Facebook</option>
          <option>Other</option>
        </select>
        <input
          placeholder="Treatment (jaise: Dental, Skin)"
          value={f.treatment}
          onChange={set("treatment")}
          className={input}
        />
        <input
          placeholder="Campaign name"
          value={f.campaign}
          onChange={set("campaign")}
          className={input}
        />
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border"
          >
            Cancel
          </button>
          <button className="px-4 py-2 rounded-lg bg-indigo-600 text-white">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
