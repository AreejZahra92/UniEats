const mongoose = require('mongoose');

const ORDER_STATUSES = ['Pending', 'Accepted', 'Preparing', 'Ready for Pickup', 'Completed', 'Cancelled'];

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: [
      {
        _id: false,
        foodItem: { type: mongoose.Schema.Types.ObjectId, ref: 'FoodItem' },
        name: { type: String, required: true }, // snapshot at purchase time
        unitPrice: { type: Number, required: true }, // snapshot at purchase time
        quantity: { type: Number, required: true, min: 1 },
        lineTotal: { type: Number, required: true },
      },
    ],
    subtotal: { type: Number, required: true },
    total: { type: Number, required: true },
    pickupType: { type: String, enum: ['asap', 'slot'], required: true },
    pickupTime: { type: Date, required: true },
    pickupLabel: { type: String, required: true },
    notes: { type: String, trim: true, maxlength: 300, default: '' },
    paymentMethod: { type: String, enum: ['cash_on_pickup'], default: 'cash_on_pickup' },
    paymentStatus: { type: String, enum: ['unpaid', 'paid', 'void'], default: 'unpaid' },
    status: { type: String, enum: ORDER_STATUSES, default: 'Pending' },
    statusHistory: [
      {
        _id: false,
        status: { type: String, enum: ORDER_STATUSES },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        changedAt: { type: Date, default: Date.now },
        note: { type: String, default: '' },
      },
    ],
    cancelReason: { type: String, default: '' },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    idempotencyKey: { type: String },
  },
  { timestamps: true }
);

orderSchema.index({ student: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ pickupTime: 1 });
// Duplicate-submission protection: one order per (student, key).
orderSchema.index(
  { student: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

const Order = mongoose.model('Order', orderSchema);
Order.STATUSES = ORDER_STATUSES;
module.exports = Order;
