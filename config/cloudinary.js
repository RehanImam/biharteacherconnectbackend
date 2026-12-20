const cloudinary = require("cloudinary").v2;

let configured = false;

function cloudinaryConnection() {
  const requiredKeys = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
  const missingKeys = requiredKeys.filter((key) => !process.env[key]);

  if (missingKeys.length > 0) {
    configured = false;
    console.warn(`Cloudinary is not configured. Add ${missingKeys.join(", ")} to backend/.env; profile photo uploads are unavailable.`);
    return false;
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  configured = true;
  console.log("Cloudinary Configured Successfully");
  return true;
}

function isCloudinaryConfigured() {
  return configured;
}

module.exports = { cloudinary, cloudinaryConnection, isCloudinaryConfigured };
