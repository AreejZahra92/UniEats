const express = require('express');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const { validate, validateObjectId } = require('../middleware/validate');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimit');
const upload = require('../middleware/upload');
const v = require('../validators');

const auth = require('../controllers/authController');
const category = require('../controllers/categoryController');
const food = require('../controllers/foodController');
const cart = require('../controllers/cartController');
const order = require('../controllers/orderController');
const admin = require('../controllers/adminController');
const uploads = require('../controllers/uploadController');

const router = express.Router();
const staffOnly = [protect, authorize('staff', 'admin')];
const adminOnly = [protect, authorize('admin')];
const studentOnly = [protect, authorize('student')];

router.get('/health', (req, res) => res.json({ success: true, data: { status: 'ok', time: new Date().toISOString() } }));

// ---- Auth ----
router.post('/auth/register', registerLimiter, validate(v.register), auth.register);
router.post('/auth/login', loginLimiter, validate(v.login), auth.login);
router.post('/auth/logout', protect, auth.logout);
router.get('/auth/me', protect, auth.me);
router.patch('/auth/me', protect, validate(v.updateProfile), auth.updateProfile);
router.patch('/auth/me/password', protect, validate(v.changePassword), auth.changePassword);

// ---- Public info ----
router.get('/settings/public', admin.publicSettings);

// ---- Categories ----
router.get('/categories', optionalAuth, category.list);
router.post('/categories', ...adminOnly, validate(v.categoryBody), category.create);
router.patch('/categories/:id', ...adminOnly, validateObjectId('id'), validate(v.categoryUpdate), category.update);
router.delete('/categories/:id', ...adminOnly, validateObjectId('id'), category.remove);

// ---- Foods ----
router.get('/foods', optionalAuth, validate(v.foodQuery, 'query'), food.list);
router.get('/foods/popular', food.popular);
router.get('/foods/:id', optionalAuth, validateObjectId('id'), food.getOne);
router.post('/foods', ...staffOnly, validate(v.foodBody), food.create);
router.patch('/foods/:id', ...staffOnly, validateObjectId('id'), validate(v.foodUpdate), food.update);
router.patch('/foods/:id/availability', ...staffOnly, validateObjectId('id'), validate(v.availability), food.setAvailability);
router.delete('/foods/:id', ...staffOnly, validateObjectId('id'), food.remove);
router.post('/uploads/food-image', ...staffOnly, upload, uploads.foodImage);
router.delete('/uploads/food-image', ...staffOnly, validate(v.removeImage), uploads.removeImage);

// ---- Cart (students only) ----
router.get('/cart', ...studentOnly, cart.get);
router.post('/cart/items', ...studentOnly, validate(v.cartAdd), cart.addItem);
router.patch('/cart/items/:foodItemId', ...studentOnly, validateObjectId('foodItemId'), validate(v.cartQty), cart.updateItem);
router.delete('/cart/items/:foodItemId', ...studentOnly, validateObjectId('foodItemId'), cart.removeItem);
router.delete('/cart', ...studentOnly, cart.clear);

// ---- Orders (fixed paths BEFORE /:id) ----
router.get('/orders/pickup-slots', ...studentOnly, order.pickupSlots);
router.get('/orders/my', ...studentOnly, validate(v.orderQuery, 'query'), order.myOrders);
router.get('/orders/summary', ...staffOnly, order.summary);
router.post('/orders', ...studentOnly, validate(v.createOrder), order.create);
router.get('/orders', ...staffOnly, validate(v.orderQuery, 'query'), order.listAll);
router.get('/orders/:id', protect, validateObjectId('id'), order.getOne);
router.patch('/orders/:id/cancel', ...studentOnly, validateObjectId('id'), order.cancel);
router.patch('/orders/:id/status', ...staffOnly, validateObjectId('id'), validate(v.orderStatus), order.updateStatus);
router.patch('/orders/:id/payment', ...staffOnly, validateObjectId('id'), order.confirmPayment);

// ---- Admin ----
router.get('/admin/stats', ...adminOnly, admin.stats);
router.get('/admin/settings', ...adminOnly, admin.getSettings);
router.patch('/admin/settings', ...adminOnly, validate(v.settingsUpdate), admin.updateSettings);
router.get('/admin/users', ...adminOnly, validate(v.userQuery, 'query'), admin.listUsers);
router.post('/admin/staff', ...adminOnly, validate(v.createStaff), admin.createStaff);
router.patch('/admin/users/:id', ...adminOnly, validateObjectId('id'), validate(v.adminUpdateUser), admin.updateUser);
router.patch('/admin/users/:id/reset-password', ...adminOnly, validateObjectId('id'), validate(v.resetPassword), admin.resetPassword);
router.delete('/admin/users/:id', ...adminOnly, validateObjectId('id'), admin.deleteUser);

module.exports = router;
