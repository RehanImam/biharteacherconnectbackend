const express = require("express");
const User = require("../models/User");
const { requireAuth, requireRole } = require("../middleware/auth");
const upload = require("../middleware/upload");
const { uploadTeacherPhoto, removeTeacherPhoto } = require("../utils/cloudinaryUpload");
const { normalizePhone, isValidPhone } = require("../utils/phone");

const router = express.Router();
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

router.get("/", async (req, res, next) => {
  try {
    const { subject, city, studentClass, mode } = req.query;
    const profileQuery = {};
    if (subject) profileQuery["profile.subjects"] = { $regex: escapeRegex(subject), $options: "i" };
    if (city) {
      profileQuery.$or = [
        { "profile.city": { $regex: escapeRegex(city), $options: "i" } },
        { "profile.locality": { $regex: escapeRegex(city), $options: "i" } },
      ];
    }
    if (studentClass) profileQuery["profile.classes"] = { $regex: escapeRegex(studentClass), $options: "i" };
    if (mode) profileQuery["profile.teachingModes"] = { $regex: escapeRegex(mode), $options: "i" };

    const teachers = await User.find({ role: "teacher", ...profileQuery })
      .sort({ createdAt: -1 })
      .limit(60);
    return res.json({ teachers: teachers.map((teacher) => ({
      id: teacher._id,
      name: teacher.name,
      profile: teacher.profile,
    })) });
  } catch (error) {
    return next(error);
  }
});

router.patch("/profile", requireAuth, requireRole("teacher"), upload.single("profileImage"), async (req, res, next) => {
  try {
    const allowed = ["phone", "city", "locality", "education", "bio"];
    const profileUpdates = {};
    for (const field of allowed) {
      if (req.body[field] !== undefined) {
        if (field === "phone") {
          const normalizedPhone = normalizePhone(req.body.phone);
          if (!isValidPhone(normalizedPhone)) {
            return res.status(400).json({ message: "Enter a valid 10-digit Indian mobile number." });
          }
          profileUpdates.phone = normalizedPhone;
          profileUpdates["profile.phone"] = req.body.phone.trim();
        } else {
          profileUpdates[`profile.${field}`] = req.body[field];
        }
      }
    }
    for (const field of ["subjects", "classes", "teachingModes"]) {
      if (req.body[field] !== undefined) {
        profileUpdates[`profile.${field}`] = String(req.body[field]).split(",").map((item) => item.trim()).filter(Boolean);
      }
    }
    for (const field of ["experience", "monthlyFee"]) {
      if (req.body[field] !== undefined) {
        const value = Number(req.body[field]);
        if (!Number.isFinite(value) || value < 0) {
          return res.status(400).json({ message: `${field} must be a non-negative number.` });
        }
        profileUpdates[`profile.${field}`] = value;
      }
    }
    const currentUser = req.file ? await User.findById(req.auth.id) : null;
    if (req.file && !currentUser) {
      return res.status(404).json({ message: "Account not found." });
    }

    const uploadedPhoto = req.file ? await uploadTeacherPhoto(req.file) : null;
    if (uploadedPhoto) {
      profileUpdates["profile.photo"] = uploadedPhoto.url;
      profileUpdates["profile.photoPublicId"] = uploadedPhoto.publicId;
    }

    let user;
    try {
      user = await User.findByIdAndUpdate(
        req.auth.id,
        { $set: profileUpdates },
        { new: true, runValidators: true },
      );
    } catch (error) {
      if (uploadedPhoto) {
        try {
          await removeTeacherPhoto(uploadedPhoto.publicId);
        } catch (cleanupError) {
          console.error("Could not remove an unused Cloudinary profile photo:", cleanupError.message);
        }
      }
      throw error;
    }
    if (!user) return res.status(404).json({ message: "Account not found." });
    if (uploadedPhoto && currentUser?.profile.photoPublicId) {
      try {
        await removeTeacherPhoto(currentUser.profile.photoPublicId);
      } catch (error) {
        console.error("Could not remove the previous Cloudinary profile photo:", error.message);
      }
    }
    return res.json({ user: { id: user._id, name: user.name, phone: user.profile.phone, role: user.role, profile: user.profile } });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
