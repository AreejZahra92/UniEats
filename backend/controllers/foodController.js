const FoodItem = require('../models/FoodItem');
const Category = require('../models/Category');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created, paginate, pageMeta, escapeRegex } = require('../utils/response');
const { deleteImage } = require('../services/uploadService');

const isStaff = (req) => req.user && ['staff', 'admin'].includes(req.user.role);

async function assertCategory(id) {
  const cat = await Category.findById(id);
  if (!cat) throw new AppError('The selected category does not exist.', 422, 'INVALID_CATEGORY');
}

exports.list = asyncHandler(async (req, res) => {
  const { search, category, available, featured } = req.query;
  const { page, limit, skip } = paginate(req.query, 50);
  const filter = {};
  if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };
  if (available !== undefined) filter.isAvailable = available;
  if (featured !== undefined) filter.isFeatured = featured;
  if (category) filter.category = category;

  // Customers never see items from deactivated categories.
  if (!isStaff(req)) {
    const activeIds = await Category.find({ isActive: true }).distinct('_id');
    filter.category = category ? { $in: activeIds.filter((id) => id.equals(category)) } : { $in: activeIds };
  }

  const [items, total] = await Promise.all([
    FoodItem.find(filter).populate('category', 'name').sort({ isAvailable: -1, name: 1 }).skip(skip).limit(limit).lean(),
    FoodItem.countDocuments(filter),
  ]);
  ok(res, { items, pagination: pageMeta(page, limit, total) });
});

exports.getOne = asyncHandler(async (req, res) => {
  const item = await FoodItem.findById(req.params.id).populate('category', 'name isActive').lean();
  if (!item || (!isStaff(req) && !item.category?.isActive)) throw new AppError('Food item not found.', 404, 'NOT_FOUND');
  ok(res, { item });
});

exports.create = asyncHandler(async (req, res) => {
  await assertCategory(req.body.category);
  const item = await FoodItem.create(req.body);
  created(res, { item }, 'Food item added.');
});

exports.update = asyncHandler(async (req, res) => {
  const item = await FoodItem.findById(req.params.id);
  if (!item) throw new AppError('Food item not found.', 404, 'NOT_FOUND');
  if (req.body.category) await assertCategory(req.body.category);

  const oldPublicId = item.imagePublicId;
  item.set(req.body);
  await item.save();
  // Remove the replaced image from Cloudinary so storage does not fill up with orphans.
  if (req.body.imagePublicId !== undefined && oldPublicId && oldPublicId !== item.imagePublicId) await deleteImage(oldPublicId);
  ok(res, { item }, 'Food item updated.');
});

exports.setAvailability = asyncHandler(async (req, res) => {
  const item = await FoodItem.findByIdAndUpdate(req.params.id, { isAvailable: req.body.isAvailable }, { new: true });
  if (!item) throw new AppError('Food item not found.', 404, 'NOT_FOUND');
  ok(res, { item }, item.isAvailable ? 'Item marked available.' : 'Item marked unavailable.');
});

exports.remove = asyncHandler(async (req, res) => {
  const item = await FoodItem.findByIdAndDelete(req.params.id);
  if (!item) throw new AppError('Food item not found.', 404, 'NOT_FOUND');
  // Past orders keep their own name/price snapshot, so history is unaffected.
  await Cart.updateMany({ 'items.foodItem': item._id }, { $pull: { items: { foodItem: item._id } } });
  await deleteImage(item.imagePublicId);
  ok(res, null, 'Food item deleted.');
});

// Most-ordered items (from real, non-cancelled orders). If there is not enough order history yet,
// the list is topped up with other available items so the homepage is never empty.
exports.popular = asyncHandler(async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit, 10) || 8, 20);
  const activeIds = await Category.find({ isActive: true }).distinct('_id');

  const ranked = await Order.aggregate([
    { $match: { status: { $ne: 'Cancelled' } } },
    { $unwind: '$items' },
    { $group: { _id: '$items.foodItem', sold: { $sum: '$items.quantity' } } },
    { $sort: { sold: -1 } },
    { $limit: limit * 2 },
  ]);
  const soldMap = new Map(ranked.map((r) => [String(r._id), r.sold]));

  let items = await FoodItem.find({ _id: { $in: ranked.map((r) => r._id) }, isAvailable: true, category: { $in: activeIds } })
    .populate('category', 'name').lean();
  items.sort((a, b) => soldMap.get(String(b._id)) - soldMap.get(String(a._id)));
  items = items.slice(0, limit).map((i) => ({ ...i, sold: soldMap.get(String(i._id)) }));

  if (items.length < limit) {
    const have = items.map((i) => i._id);
    const filler = await FoodItem.find({ _id: { $nin: have }, isAvailable: true, category: { $in: activeIds } })
      .populate('category', 'name').sort({ isFeatured: -1, createdAt: -1 }).limit(limit - items.length).lean();
    items = items.concat(filler.map((i) => ({ ...i, sold: 0 })));
  }
  ok(res, { items });
});
