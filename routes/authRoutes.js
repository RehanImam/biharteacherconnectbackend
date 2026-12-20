const bcrypt = require("bcryptjs");
const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { requireAuth } = require("../middleware/auth");
const upload = require("../middleware/upload");
const { uploadTeacherPhoto, removeTeacherPhoto } = require("../utils/cloudinaryUpload");
const { normalizePhone, isValidPhone } = require("../utils/phone");

const router = express.Router();
const teacherFields = ["phone", "city", "locality", "subjects", "classes", "teachingModes", "experience", "monthlyFee", "education", "bio"];

function parseList(value) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  return typeof value === "string" ? value.split(",").map((item) => item.trim()).filter(Boolean) : [];
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    phone: user.profile?.phone || "",
    role: user.role,
    profile: user.profile,
  };
}

function issueToken(user) {
  return jwt.sign({ id: user._id.toString(), role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

router.post("/signup", upload.single("profileImage"), async (req, res, next) => {
  try {
    const { name, phone, password, role } = req.body;
    if (!name?.trim() || !phone?.trim() || !password) {
      return res.status(400).json({ message: "Name, phone number and password are required." });
    }
    if (!["teacher", "parent"].includes(role)) {
      return res.status(400).json({ message: "Choose teacher or parent account type." });
    }
    const normalizedPhone = normalizePhone(phone);
    if (!isValidPhone(normalizedPhone)) {
      return res.status(400).json({ message: "Enter a valid 10-digit Indian mobile number." });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters." });
    }
    if (await User.exists({ phone: normalizedPhone })) {
      return res.status(409).json({ message: "An account with this phone number already exists." });
    }

    const profile = { phone: phone.trim() };
    let uploadedPhoto;
    if (role === "teacher") {
      for (const field of teacherFields) {
        if (["subjects", "classes", "teachingModes"].includes(field)) {
          profile[field] = parseList(req.body[field]);
        } else if (["experience", "monthlyFee"].includes(field)) {
          const value = Number(req.body[field]);
          if (Number.isFinite(value) && value >= 0) profile[field] = value;
        } else if (req.body[field] !== undefined) {
          profile[field] = req.body[field];
        }
      }
      if (req.file) {
        uploadedPhoto = await uploadTeacherPhoto(req.file);
        profile.photo = uploadedPhoto.url;
        profile.photoPublicId = uploadedPhoto.publicId;
      }
    }

    let user;
    try {
      user = await User.create({
        name: name.trim(),
        phone: normalizedPhone,
        passwordHash: await bcrypt.hash(password, 12),
        role,
        profile,
      });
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
    return res.status(201).json({ token: issueToken(user), user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { phone, password } = req.body;
    if (!phone?.trim() || !password) {
      return res.status(400).json({ message: "Phone number and password are required." });
    }

    const normalizedPhone = normalizePhone(phone);
    if (!isValidPhone(normalizedPhone)) {
      return res.status(400).json({ message: "Enter a valid 10-digit Indian mobile number." });
    }

    let user = await User.findOne({ phone: normalizedPhone }).select("+passwordHash");
    if (!user) {
      user = await User.findOne({
        phone: { $exists: false },
        "profile.phone": phone.trim(),
      }).select("+passwordHash");
      if (user && normalizePhone(user.profile.phone) !== normalizedPhone) user = null;
    }
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: "Phone number or password is incorrect." });
    }
    if (!user.phone) {
      user.phone = normalizedPhone;
      await user.save();
    }

    return res.json({ token: issueToken(user), user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.auth.id);
    if (!user) return res.status(404).json({ message: "Account not found." });
    return res.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
