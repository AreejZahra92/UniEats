const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { signToken } = require('../utils/token');

const bcrypt = require('bcryptjs');

// Defence against account enumeration by timing: unknown emails still pay for a bcrypt comparison.
const DUMMY_HASH = bcrypt.hashSync('unieats-timing-guard', 12);

exports.register = asyncHandler(async (req, res) => {
  const { fullName, email, studentId, password } = req.body;
  // Role is ALWAYS student here; any role sent by the client was already stripped by validation.
  const user = await User.create({
    fullName, email, studentId, role: 'student', passwordHash: await User.hashPassword(password),
  });
  const full = await User.findById(user._id).select('+tokenVersion');
  created(res, { user, token: signToken(full) }, 'Account created successfully.');
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash +tokenVersion');
  const valid = user ? await user.comparePassword(password) : await bcrypt.compare(password, DUMMY_HASH).then(() => false);
  if (!valid) throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  if (user.status !== 'active') throw new AppError('Your account has been suspended. Please contact the cafeteria.', 403, 'ACCOUNT_SUSPENDED');
  ok(res, { user, token: signToken(user) }, 'Logged in successfully.');
});

// Invalidates every token issued so far for this user (server-side logout).
exports.logout = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  ok(res, null, 'Logged out.');
});

exports.me = asyncHandler(async (req, res) => ok(res, { user: req.user }));

exports.updateProfile = asyncHandler(async (req, res) => {
  const { fullName, studentId } = req.body;
  if (fullName) req.user.fullName = fullName;
  if (studentId) {
    if (req.user.role !== 'student') throw new AppError('Only students have a Student ID.', 400, 'NOT_A_STUDENT');
    req.user.studentId = studentId;
  }
  await req.user.save();
  ok(res, { user: req.user }, 'Profile updated.');
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash +tokenVersion');
  if (!(await user.comparePassword(currentPassword))) throw new AppError('Current password is incorrect.', 400, 'WRONG_PASSWORD');
  user.passwordHash = await User.hashPassword(newPassword);
  user.tokenVersion += 1; // log out every other device
  await user.save();
  ok(res, { token: signToken(user) }, 'Password changed successfully.');
});
