const mongoose = require("mongoose");

const connectionSchema = new mongoose.Schema(
  {
    parent: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    job: { type: mongoose.Schema.Types.ObjectId, ref: "Job", default: null },
    parentConfirmedAt: { type: Date, default: null },
    teacherConfirmedAt: { type: Date, default: null },
    status: { type: String, enum: ["pending", "confirmed"], default: "pending" },
  },
  { timestamps: true },
);

connectionSchema.index({ parent: 1, teacher: 1 }, { unique: true });

module.exports = mongoose.model("Connection", connectionSchema);
