const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { uploadFoodImage } = require('../services/uploadService');

exports.foodImage = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('Please choose an image to upload.', 400, 'NO_FILE');
  const result = await uploadFoodImage(req.file.buffer);
  ok(res, { imageUrl: result.secure_url, imagePublicId: result.public_id }, 'Image uploaded.');
});
