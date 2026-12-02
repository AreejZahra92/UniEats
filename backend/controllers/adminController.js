const User = require('../models/User');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const FoodItem = require('../models/FoodItem');
const Settings = require('../models/Settings');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created, paginate, pageMeta, escapeRegex } = require('../utils/response');
const { pktMidnightUtc } = require('../utils/time');

exports.listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query, 20);
  const { role, status, search } = req.query;
  const filter = { role: role ? role : { $in: ['student', 'staff'] } }; // admins are never listed/managed here
  if (status) filter.status = status;
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ fullName: rx }, { email: rx }, { studentId: rx }];
  }
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  ok(res, { items, pagination: pageMeta(page, limit, total) });
});

exports.createStaff = asyncHandler(async (req, res) => {
  const { fullName, email, password } = req.body;
  const user = await User.create({ fullName, email, role: 'staff', passwordHash: await User.hashPassword(password) });
  created(res, { user }, 'Staff account created.');
});

async function findManagedUser(id, actor) {
  const user = await User.findById(id).select('+tokenVersion');
  if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');
  if (user.role === 'admin') throw new AppError('Administrator accounts cannot be changed from here.', 403, 'FORBIDDEN');
  if (user._id.equals(actor._id)) throw new AppError('You cannot modify your own account here.', 400, 'SELF_ACTION');
  return user;
}

exports.updateUser = asyncHandler(async (req, res) => {
  const user = await findManagedUser(req.params.id, req.user);
  if (req.body.studentId && user.role !== 'student') throw new AppError('Only students have a Student ID.', 400, 'NOT_A_STUDENT');
  user.set(req.body);
  if (req.body.status === 'suspended') user.tokenVersion += 1; // kicks them out immediately
  await user.save();
  ok(res, { user }, 'User updated.');
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const user = await findManagedUser(req.params.id, req.user);
  user.passwordHash = await User.hashPassword(req.body.newPassword);
  user.tokenVersion += 1;
  await user.save();
  ok(res, null, 'Password reset. The user must log in again.');
});

exports.deleteUser = asyncHandler(async (req, res) => {
  const user = await findManagedUser(req.params.id, req.user);
  if (user.role === 'student' && (await Order.exists({ student: user._id }))) {
    throw new AppError('This student has order history, so the account cannot be deleted. Suspend it instead.', 409, 'HAS_ORDERS');
  }
  await Cart.deleteOne({ student: user._id });
  await user.deleteOne();
  ok(res, null, 'User deleted.');
});

exports.stats = asyncHandler(async (req, res) => {
  const todayStart = pktMidnightUtc();
  const weekStart = new Date(todayStart.getTime() - 6 * 86400000);

  const [students, activeStudents, staff, foods, availableFoods, byStatus, revenueAll, revenueToday, ordersToday, trend, topItems] =
    await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'student', status: 'active' }),
      User.countDocuments({ role: 'staff' }),
      FoodItem.countDocuments(),
      FoodItem.countDocuments({ isAvailable: true }),
      Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Order.aggregate([{ $match: { status: 'Completed' } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
      Order.aggregate([{ $match: { status: 'Completed', createdAt: { $gte: todayStart } } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
      Order.countDocuments({ createdAt: { $gte: todayStart } }),
      Order.aggregate([
        { $match: { createdAt: { $gte: weekStart } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '+05:00' } },
            orders: { $sum: 1 },
            revenue: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, '$total', 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        { $unwind: '$items' },
        { $group: { _id: '$items.name', quantity: { $sum: '$items.quantity' }, revenue: { $sum: '$items.lineTotal' } } },
        { $sort: { quantity: -1 } },
        { $limit: 5 },
      ]),
    ]);

  const statusCounts = Object.fromEntries(byStatus.map((s) => [s._id, s.count]));
  ok(res, {
    users: { students, activeStudents, staff },
    menu: { total: foods, available: availableFoods },
    orders: { total: Object.values(statusCounts).reduce((a, b) => a + b, 0), today: ordersToday, byStatus: statusCounts },
    revenue: { total: revenueAll[0]?.total || 0, today: revenueToday[0]?.total || 0 },
    last7Days: trend.map((t) => ({ date: t._id, orders: t.orders, revenue: t.revenue })),
    topItems: topItems.map((t) => ({ name: t._id, quantity: t.quantity, revenue: t.revenue })),
  });
});

exports.getSettings = asyncHandler(async (req, res) => ok(res, { settings: await Settings.getSettings() }));

exports.updateSettings = asyncHandler(async (req, res) => {
  const settings = await Settings.getSettings();
  const { operatingHours, ...rest } = req.body;
  settings.set(rest);
  if (operatingHours) settings.set('operatingHours', { ...settings.operatingHours.toObject(), ...operatingHours });
  if (settings.operatingHours.open >= settings.operatingHours.close) {
    throw new AppError('Opening time must be earlier than closing time.', 422, 'VALIDATION_ERROR');
  }
  await settings.save();
  ok(res, { settings }, 'Settings saved.');
});

// Public: lets the frontend show the cafeteria name, hours and whether ordering is on.
exports.publicSettings = asyncHandler(async (req, res) => {
  const s = await Settings.getSettings();
  ok(res, {
    settings: {
      cafeteriaName: s.cafeteriaName,
      ordersEnabled: s.ordersEnabled,
      asapEnabled: s.asapEnabled,
      operatingHours: s.operatingHours,
      slotIntervalMinutes: s.slotIntervalMinutes,
    },
  });
});
