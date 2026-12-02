const Order = require('../models/Order');
const FoodItem = require('../models/FoodItem');
const Cart = require('../models/Cart');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created, paginate, pageMeta, escapeRegex } = require('../utils/response');
const orderService = require('../services/orderService');
const { getPickupOptions } = require('../services/slotService');
const { pktMidnightUtc } = require('../utils/time');

const staffPopulate = { path: 'student', select: 'fullName email studentId' };

exports.pickupSlots = asyncHandler(async (req, res) => {
  // Prep time = the slowest item currently in the student's cart (used for the ASAP estimate).
  const cart = await Cart.findOne({ student: req.user._id }).populate('items.foodItem', 'prepTimeMinutes');
  const prepMinutes = Math.max(10, ...(cart?.items || []).map((i) => i.foodItem?.prepTimeMinutes || 0));
  ok(res, await getPickupOptions({ prepMinutes }));
});

exports.create = asyncHandler(async (req, res) => {
  const { order, duplicate } = await orderService.createOrder(req.user, req.body);
  if (duplicate) return ok(res, { order, duplicate: true }, 'This order was already placed.');
  created(res, { order, duplicate: false }, 'Order placed successfully.');
});

exports.myOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query, 10);
  const filter = { student: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  else if (req.query.active === true) filter.status = { $nin: ['Completed', 'Cancelled'] };
  else if (req.query.active === false) filter.status = { $in: ['Completed', 'Cancelled'] };
  const [items, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);
  ok(res, { items, pagination: pageMeta(page, limit, total) });
});

exports.getOne = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate(staffPopulate).lean();
  if (!order) throw new AppError('Order not found.', 404, 'NOT_FOUND');
  // Students may only ever read their own orders.
  if (req.user.role === 'student' && order.student._id.toString() !== req.user._id.toString()) {
    throw new AppError('You do not have permission to view this order.', 403, 'FORBIDDEN');
  }
  ok(res, { order });
});

exports.cancel = asyncHandler(async (req, res) => {
  const order = await orderService.changeStatus(req.params.id, req.user, { status: 'Cancelled' });
  ok(res, { order }, 'Order cancelled.');
});

exports.listAll = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query, 20);
  const { status, date, search, active } = req.query;
  const filter = {};
  if (status) filter.status = status;
  else if (active === true) filter.status = { $nin: ['Completed', 'Cancelled'] };
  else if (active === false) filter.status = { $in: ['Completed', 'Cancelled'] };
  if (date) {
    const start = new Date(new Date(`${date}T00:00:00.000Z`).getTime() - 5 * 3600 * 1000); // PKT midnight
    filter.createdAt = { $gte: start, $lt: new Date(start.getTime() + 86400000) };
  }
  if (search) filter.orderNumber = { $regex: escapeRegex(search), $options: 'i' };

  // In-progress orders are shown soonest-pickup first so staff work in the right order.
  const sort = active === true ? { pickupTime: 1, createdAt: 1 } : { createdAt: -1 };
  const [items, total] = await Promise.all([
    Order.find(filter).populate(staffPopulate).sort(sort).skip(skip).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);
  ok(res, { items, pagination: pageMeta(page, limit, total) });
});

exports.updateStatus = asyncHandler(async (req, res) => {
  const order = await orderService.changeStatus(req.params.id, req.user, req.body);
  ok(res, { order }, `Order marked as ${order.status}.`);
});

exports.confirmPayment = asyncHandler(async (req, res) => {
  const order = await orderService.confirmCashPayment(req.params.id, req.user);
  ok(res, { order }, 'Cash payment recorded.');
});

// Staff dashboard overview (today, Pakistan time)
exports.summary = asyncHandler(async (req, res) => {
  const todayStart = pktMidnightUtc();
  const [byStatus, today, available, unavailable] = await Promise.all([
    Order.aggregate([{ $match: { createdAt: { $gte: todayStart } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { createdAt: { $gte: todayStart }, status: 'Completed' } },
      { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
    ]),
    FoodItem.countDocuments({ isAvailable: true }),
    FoodItem.countDocuments({ isAvailable: false }),
  ]);
  const pendingNow = await Order.countDocuments({ status: 'Pending' });
  ok(res, {
    todayByStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
    todayCompleted: today[0]?.orders || 0,
    todayRevenue: today[0]?.revenue || 0,
    pendingNow,
    menu: { available, unavailable },
  });
});
