const express = require("express");
const mongoose = require("mongoose");
const Connection = require("../models/Connection");
const Job = require("../models/Job");
const User = require("../models/User");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/stats", async (_req, res, next) => {
  try {
    const [stats] = await Connection.aggregate([
      { $match: { status: "confirmed" } },
      {
        $group: {
          _id: null,
          teacherIds: { $addToSet: "$teacher" },
          parentIds: { $addToSet: "$parent" },
        },
      },
      {
        $project: {
          _id: 0,
          teachersWithConfirmedTutoring: { $size: "$teacherIds" },
          familiesWithConfirmedTutoring: { $size: "$parentIds" },
        },
      },
    ]);
    return res.json(stats || {
      teachersWithConfirmedTutoring: 0,
      familiesWithConfirmedTutoring: 0,
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/mine", requireAuth, async (req, res, next) => {
  try {
    const participant = req.auth.role === "parent"
      ? { parent: req.auth.id }
      : req.auth.role === "teacher"
        ? { teacher: req.auth.id }
        : null;
    if (!participant) return res.status(403).json({ message: "Only parents and teachers can view tutoring connections." });

    const connections = await Connection.find(participant)
      .populate("parent", "name")
      .populate("teacher", "name")
      .populate("job", "title subject studentClass")
      .sort({ updatedAt: -1 })
      .limit(50);
    return res.json({ connections });
  } catch (error) {
    return next(error);
  }
});

router.post("/", requireAuth, async (req, res, next) => {
  try {
    let parentId;
    let teacherId;
    let jobId = null;

    if (req.auth.role === "parent") {
      teacherId = req.body.teacherId;
      if (!mongoose.Types.ObjectId.isValid(teacherId)) {
        return res.status(400).json({ message: "Choose a valid teacher." });
      }
      const teacher = await User.findOne({ _id: teacherId, role: "teacher" }).select("_id");
      if (!teacher) return res.status(404).json({ message: "Teacher profile not found." });
      parentId = req.auth.id;
    } else if (req.auth.role === "teacher") {
      jobId = req.body.jobId;
      if (!mongoose.Types.ObjectId.isValid(jobId)) {
        return res.status(400).json({ message: "Choose a valid tuition request." });
      }
      const job = await Job.findOne({ _id: jobId, status: "open" }).select("parent");
      if (!job) return res.status(404).json({ message: "Open tuition request not found." });
      parentId = job.parent;
      teacherId = req.auth.id;
    } else {
      return res.status(403).json({ message: "Only parents and teachers can start tutoring connections." });
    }

    let connection;
    try {
      connection = await Connection.findOneAndUpdate(
        { parent: parentId, teacher: teacherId },
        { $setOnInsert: { parent: parentId, teacher: teacherId, job: jobId } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );
    } catch (error) {
      if (error.code !== 11000) throw error;
      connection = await Connection.findOne({ parent: parentId, teacher: teacherId });
      if (!connection) throw error;
    }

    await connection.populate([
      { path: "parent", select: "name" },
      { path: "teacher", select: "name" },
      { path: "job", select: "title subject studentClass" },
    ]);
    return res.status(200).json({ connection });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:id/confirm", requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Choose a valid tutoring connection." });
    }
    const participant = req.auth.role === "parent"
      ? { parent: req.auth.id }
      : req.auth.role === "teacher"
        ? { teacher: req.auth.id }
        : null;
    if (!participant) return res.status(403).json({ message: "Only parents and teachers can confirm tutoring." });

    const connectionQuery = { _id: req.params.id, ...participant };
    const connectionExists = await Connection.exists(connectionQuery);
    if (!connectionExists) return res.status(404).json({ message: "Tutoring connection not found." });

    const confirmationField = req.auth.role === "parent" ? "parentConfirmedAt" : "teacherConfirmedAt";
    await Connection.updateOne(
      { ...connectionQuery, [confirmationField]: null },
      { $set: { [confirmationField]: new Date() } },
    );
    await Connection.updateOne(
      {
        _id: req.params.id,
        status: "pending",
        parentConfirmedAt: { $type: "date" },
        teacherConfirmedAt: { $type: "date" },
      },
      { $set: { status: "confirmed" } },
    );

    const connection = await Connection.findById(req.params.id)
      .populate("parent", "name")
      .populate("teacher", "name")
      .populate("job", "title subject studentClass");
    return res.json({ connection });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
