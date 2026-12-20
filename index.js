require("dotenv").config();

const cors = require("cors");
const express = require("express");
const mongoose = require("mongoose");
const path = require("path");

const connectDB = require("./config/db");
const { cloudinaryConnection } = require("./config/cloudinary");
const Connection = require("./models/Connection");
const User = require("./models/User");
const connectionRoutes = require("./routes/connectionRoutes");
const authRoutes = require("./routes/authRoutes");
const jobRoutes = require("./routes/jobRoutes");
const teacherRoutes = require("./routes/teacherRoutes");

const app = express();
const port = process.env.PORT || 5000;

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", database: mongoose.connection.readyState === 1 });
});
app.use("/api/auth", authRoutes);
app.use("/api/connections", connectionRoutes);
app.use("/api/teachers", teacherRoutes);
app.use("/api/jobs", jobRoutes);

app.use((err, _req, res, _next) => {
  if (err.code === 11000) {
    return res.status(409).json({ message: "An account with this phone number already exists." });
  }
  if (err.name === "MulterError") {
    return res.status(400).json({ message: err.code === "LIMIT_FILE_SIZE" ? "Photo must be 4 MB or smaller." : err.message });
  }
  if (err.message.startsWith("Only JPG")) {
    return res.status(400).json({ message: err.message });
  }
  console.error(err);
  return res.status(err.status || 500).json({
    message: err.status ? err.message : "Something went wrong. Please try again.",
  });
});

async function startServer() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be set to a random string of at least 32 characters.");
  }

  await connectDB();
  await User.createIndexes();
  await Connection.createIndexes();
  const indexes = await User.collection.indexes();
  const emailIndex = indexes.find((index) => index.key.email === 1 && index.unique);
  if (emailIndex) await User.collection.dropIndex(emailIndex.name);
  cloudinaryConnection();
  app.listen(port, () => {
    console.log(`Bihar Teacher Connect API is running on port ${port}`);
  });
}

startServer().catch((error) => {
  console.error("Could not start the API:", error.message);
  process.exitCode = 1;
});
