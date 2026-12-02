const { z } = require('zod');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID.');
const email = z.string().trim().toLowerCase().email('Please enter a valid email address.').max(120);
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password is too long.')
  .regex(/[A-Za-z]/, 'Password must contain a letter.')
  .regex(/[0-9]/, 'Password must contain a number.');
const fullName = z.string().trim().min(2, 'Name is too short.').max(80, 'Name is too long.');
const studentId = z
  .string()
  .trim()
  .min(4, 'Student ID is too short.')
  .max(20, 'Student ID is too long.')
  .regex(/^[A-Za-z0-9\-\/]+$/, 'Student ID may contain only letters, numbers, - and /.');

const bool = z.preprocess((v) => (v === 'true' ? true : v === 'false' ? false : v), z.boolean());

// ---------- auth ----------
const register = z.object({ fullName, email, studentId, password });
const login = z.object({ email, password: z.string().min(1, 'Password is required.').max(72) });
const updateProfile = z.object({ fullName: fullName.optional(), studentId: studentId.optional() }).strict();
const changePassword = z.object({ currentPassword: z.string().min(1, 'Current password is required.'), newPassword: password });

// ---------- menu ----------
const categoryBody = z.object({
  name: z.string().trim().min(2, 'Category name is too short.').max(50),
  description: z.string().trim().max(200).optional(),
  imageUrl: z.string().trim().url().optional().or(z.literal('')),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});
const categoryUpdate = categoryBody.partial();

const foodBody = z.object({
  name: z.string().trim().min(2, 'Food name is too short.').max(80),
  description: z.string().trim().max(500).optional(),
  price: z.number({ invalid_type_error: 'Price must be a number.' }).min(0).max(100000),
  category: objectId,
  imageUrl: z.string().trim().url('Image URL is invalid.').optional().or(z.literal('')),
  imagePublicId: z.string().trim().max(200).optional(),
  isAvailable: z.boolean().optional(),
  prepTimeMinutes: z.number().int().min(1).max(120).optional(),
  isFeatured: z.boolean().optional(),
});
const foodUpdate = foodBody.partial();
const availability = z.object({ isAvailable: z.boolean({ required_error: 'isAvailable is required.' }) });

const foodQuery = z.object({
  search: z.string().trim().max(60).optional(),
  category: objectId.optional(),
  available: bool.optional(),
  featured: bool.optional(),
  all: bool.optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

const removeImage = z.object({ publicId: z.string().trim().min(8).max(200) });

// ---------- cart ----------
const cartAdd = z.object({ foodItemId: objectId, quantity: z.number().int().min(1).max(20).default(1) });
const cartQty = z.object({ quantity: z.number().int().min(1, 'Quantity must be at least 1.').max(20, 'Maximum quantity is 20.') });

// ---------- orders ----------
const ORDER_STATUSES = ['Pending', 'Accepted', 'Preparing', 'Ready for Pickup', 'Completed', 'Cancelled'];
const createOrder = z
  .object({
    pickupType: z.enum(['asap', 'slot']),
    pickupTime: z.string().datetime({ message: 'Invalid pickup time.' }).optional(),
    notes: z.string().trim().max(300, 'Notes can be at most 300 characters.').optional(),
    paymentMethod: z.enum(['cash_on_pickup']).default('cash_on_pickup'),
    idempotencyKey: z.string().trim().min(8).max(100),
  })
  .refine((v) => v.pickupType === 'asap' || v.pickupTime, { message: 'Please choose a pickup time.', path: ['pickupTime'] });
const orderStatus = z.object({ status: z.enum(ORDER_STATUSES), note: z.string().trim().max(200).optional() });
const orderQuery = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  active: bool.optional(), // true = only orders still in progress (not Completed/Cancelled)
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.').optional(),
  search: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

// ---------- admin ----------
const createStaff = z.object({ fullName, email, password });
const adminUpdateUser = z
  .object({ fullName: fullName.optional(), email: email.optional(), studentId: studentId.optional(), status: z.enum(['active', 'suspended']).optional() })
  .strict();
const resetPassword = z.object({ newPassword: password });
const userQuery = z.object({
  role: z.enum(['student', 'staff']).optional(),
  status: z.enum(['active', 'suspended']).optional(),
  search: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24-hour) format.');
const settingsUpdate = z
  .object({
    cafeteriaName: z.string().trim().min(2).max(100),
    ordersEnabled: z.boolean(),
    asapEnabled: z.boolean(),
    operatingHours: z.object({ open: HHMM, close: HHMM, days: z.array(z.number().int().min(0).max(6)).min(1).max(7) }).partial(),
    slotIntervalMinutes: z.number().int().min(5).max(120),
    maxOrdersPerSlot: z.number().int().min(1).max(200),
    minLeadTimeMinutes: z.number().int().min(0).max(240),
  })
  .partial()
  .strict();

module.exports = {
  register, login, updateProfile, changePassword,
  removeImage, categoryBody, categoryUpdate, foodBody, foodUpdate, availability, foodQuery,
  cartAdd, cartQty, createOrder, orderStatus, orderQuery,
  createStaff, adminUpdateUser, resetPassword, userQuery, settingsUpdate,
};
