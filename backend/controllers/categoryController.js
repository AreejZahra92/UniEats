const Category = require('../models/Category');
const FoodItem = require('../models/FoodItem');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');

const isStaff = (req) => req.user && ['staff', 'admin'].includes(req.user.role);

exports.list = asyncHandler(async (req, res) => {
  const filter = isStaff(req) && req.query.all === 'true' ? {} : { isActive: true };
  const categories = await Category.find(filter).sort({ sortOrder: 1, name: 1 }).lean();
  ok(res, { categories });
});

exports.create = asyncHandler(async (req, res) => {
  const category = await Category.create(req.body);
  created(res, { category }, 'Category created.');
});

exports.update = asyncHandler(async (req, res) => {
  const category = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!category) throw new AppError('Category not found.', 404, 'NOT_FOUND');
  ok(res, { category }, 'Category updated.');
});

exports.remove = asyncHandler(async (req, res) => {
  const inUse = await FoodItem.countDocuments({ category: req.params.id });
  if (inUse > 0) {
    throw new AppError(`This category still has ${inUse} food item(s). Move or delete them first, or deactivate the category instead.`, 409, 'CATEGORY_IN_USE');
  }
  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) throw new AppError('Category not found.', 404, 'NOT_FOUND');
  ok(res, null, 'Category deleted.');
});
