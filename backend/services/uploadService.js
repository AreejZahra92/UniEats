const { cloudinary, cloudinaryConfigured } = require('../config/cloudinary');
const AppError = require('../utils/AppError');

function assertConfigured() {
  if (!cloudinaryConfigured) {
    throw new AppError('Image uploads are not configured on the server (missing Cloudinary settings).', 503, 'UPLOADS_UNAVAILABLE');
  }
}

function uploadFoodImage(buffer) {
  assertConfigured();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'unieats/foods',
        resource_type: 'image',
        // Consistent card dimensions + automatic format/quality
        transformation: [{ width: 800, height: 600, crop: 'fill', gravity: 'auto' }, { quality: 'auto', fetch_format: 'auto' }],
      },
      (err, result) => (err ? reject(new AppError('Image upload failed. Please try again.', 502, 'UPLOAD_FAILED')) : resolve(result))
    );
    stream.end(buffer);
  });
}

// Best-effort: a failed cleanup must never block a menu operation.
async function deleteImage(publicId) {
  if (!publicId || !cloudinaryConfigured) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.warn('Cloudinary cleanup failed:', err.message);
  }
}

module.exports = { uploadFoodImage, deleteImage };
