const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const FoodItem = require('../models/FoodItem');
const { uploadFoodImage, deleteImage } = require('../services/uploadService');

exports.foodImage = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('Please choose an image to upload.', 400, 'NO_FILE');
  const result = await uploadFoodImage(req.file.buffer);
  ok(res, { imageUrl: result.secure_url, imagePublicId: result.public_id }, 'Image uploaded.');
});

// Removes an image that was uploaded but never saved onto a food item (e.g. the staff member closed the form).
exports.removeImage = asyncHandler(async (req, res) => {
  const { publicId } = req.body;
  if (!publicId.startsWith('unieats/foods/')) throw new AppError('Invalid image.', 400, 'INVALID_IMAGE');
  if (await FoodItem.exists({ imagePublicId: publicId })) throw new AppError('This image is in use by a menu item.', 409, 'IMAGE_IN_USE');
  await deleteImage(publicId);
  ok(res, null, 'Image removed.');
});
