import mongoose from "mongoose";

const historySchema = new mongoose.Schema({
  type: { type: String, enum: ["contacted", "follow_up"] },
  feedback: String,
  followUpDate: Date,
  at: { type: Date, default: Date.now },
});

const leadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    email: String,
    source: { type: String, default: "Instagram" }, // Instagram / Facebook / Other
    campaign: String,
    treatment: String,
    status: {
      type: String,
      enum: ["new", "contacted", "follow_up"],
      default: "new",
    },
    history: [historySchema],
  },
  { timestamps: true },
);

export default mongoose.model("Lead", leadSchema);
