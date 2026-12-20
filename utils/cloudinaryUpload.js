const { randomUUID } = require("crypto");
const { cloudinary, isCloudinaryConfigured } = require("../config/cloudinary");

function uploadTeacherPhoto(file) {
  if (!isCloudinaryConfigured()) {
    const error = new Error("Profile photo uploads are unavailable until Cloudinary is configured in backend/.env.");
    error.status = 503;
    return Promise.reject(error);
  }

  return new Promise((resolve, reject) => {
    const upload = cloudinary.uploader.upload_stream(
      {
        folder: "gurusetu/teachers",
        public_id: randomUUID(),
        resource_type: "image",
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result?.secure_url || !result.public_id) {
          return reject(new Error("Cloudinary did not return a usable profile photo URL."));
        }
        return resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );

    upload.end(file.buffer);
  });
}

async function removeTeacherPhoto(publicId) {
  if (!publicId) return;
  const result = await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  if (!["ok", "not found"].includes(result.result)) {
    throw new Error(`Cloudinary could not remove profile photo ${publicId}.`);
  }
}

module.exports = { uploadTeacherPhoto, removeTeacherPhoto };
