const express = require("express");
const Job = require("../models/Job");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/", async (req, res, next) => {
  try {
    const jobs = await Job.find({ status: "open" })
      .populate("parent", "name profile.phone")
      .sort({ createdAt: -1 })
      .limit(40);
    return res.json({ jobs });
  } catch (error) {
    return next(error);
  }
});

router.get("/mine", requireAuth, requireRole("parent"), async (req, res, next) => {
  try {
    const jobs = await Job.find({ parent: req.auth.id }).populate("parent", "name profile.phone").sort({ createdAt: -1 }).limit(40);
    return res.json({ jobs });
  } catch (error) {
    return next(error);
  }
});

router.post("/", requireAuth, requireRole("parent"), async (req, res, next) => {
  try {
    const { title, subject, studentClass, city, locality, teachingMode, budget, schedule, details } = req.body;
    if (!title?.trim() || !subject?.trim() || !studentClass?.trim() || !city?.trim() || !teachingMode) {
      return res.status(400).json({ message: "Please fill in the title, subject, class, city and teaching mode." });
    }
    const numericBudget = Number(budget || 0);
    if (!Number.isFinite(numericBudget) || numericBudget < 0) {
      return res.status(400).json({ message: "Budget must be a non-negative number." });
    }

    const job = await Job.create({
      parent: req.auth.id,
      title: title.trim(),
      subject: subject.trim(),
      studentClass: studentClass.trim(),
      city: city.trim(),
      locality: locality?.trim() || "",
      teachingMode,
      budget: numericBudget,
      schedule: schedule?.trim() || "",
      details: details?.trim() || "",
    });
    return res.status(201).json({ job });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
