const mongoose = require("mongoose");

const jobSchema = new mongoose.Schema(
  {
    parent: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    subject: { type: String, required: true, trim: true, maxlength: 60 },
    studentClass: { type: String, required: true, trim: true, maxlength: 30 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    locality: { type: String, trim: true, maxlength: 100, default: "" },
    teachingMode: { type: String, required: true, enum: ["Home tuition", "Online", "School"] },
    budget: { type: Number, min: 0, default: 0 },
    schedule: { type: String, trim: true, maxlength: 120, default: "" },
    details: { type: String, trim: true, maxlength: 700, default: "" },
    status: { type: String, enum: ["open", "closed"], default: "open" },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Job", jobSchema);
