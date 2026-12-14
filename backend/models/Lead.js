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
    phone: { type: String, index: true }, // ab optional (DM leads mein nahi hota)
    email: String,
    source: { type: String, default: "Unknown" }, // Instagram / Facebook / Unknown
    channel: String, // Messenger / Instagram DM / Lead Form
    leadType: String, // Paid / Organic / Direct
    adId: String,
    inboxUrl: String,
    campaign: String,
    adName: String,
    formName: String,
    treatment: String,
    externalId: { type: String, index: { unique: true, sparse: true } },
    leadTime: { type: Date, default: Date.now },
    lastMessageAt: Date,
    newMessage: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["new", "contacted", "follow_up", "not_interested"],
      default: "new",
    },
    notInterestedAt: { type: Date, default: null, index: { expires: 0 } },
    history: [historySchema],
  },
  { timestamps: true },
);

export default mongoose.model("Lead", leadSchema);
