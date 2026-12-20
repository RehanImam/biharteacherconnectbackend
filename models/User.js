const mongoose = require("mongoose");

const profileSchema = new mongoose.Schema(
  {
    phone: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "" },
    locality: { type: String, trim: true, default: "" },
    subjects: { type: [String], default: [] },
    classes: { type: [String], default: [] },
    teachingModes: { type: [String], default: [] },
    experience: { type: Number, min: 0, default: 0 },
    monthlyFee: { type: Number, min: 0, default: 0 },
    education: { type: String, trim: true, default: "" },
    bio: { type: String, trim: true, maxlength: 700, default: "" },
    photo: { type: String, default: "" },
    photoPublicId: { type: String, default: "" },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, required: true, enum: ["teacher", "parent"] },
    profile: { type: profileSchema, default: () => ({}) },
  },
  { timestamps: true, autoIndex: false },
);

userSchema.index(
  { phone: 1 },
  { unique: true, partialFilterExpression: { phone: { $type: "string" } } },
);

module.exports = mongoose.model("User", userSchema);
