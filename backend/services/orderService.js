const Cart = require('../models/Cart');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Counter = require('../models/Counter');
const AppError = require('../utils/AppError');
const runInTransaction = require('../utils/transaction');
const { getPickupOptions } = require('./slotService');
const { dateStamp } = require('../utils/time');

// One forward step at a time, or cancellation while the order is still active.
const TRANSITIONS = {
  Pending: ['Accepted', 'Cancelled'],
  Accepted: ['Preparing', 'Cancelled'],
  Preparing: ['Ready for Pickup', 'Cancelled'],
  'Ready for Pickup': ['Completed', 'Cancelled'],
  Completed: [],
  Cancelled: [],
};

async function nextOrderNumber(session) {
  const stamp = dateStamp();
  const counter = await Counter.findOneAndUpdate(
    { _id: `order-${stamp}` },
    { $inc: { seq: 1 } },
    { upsert: true, new: true, session }
  );
  return `UE-${stamp}-${String(counter.seq).padStart(4, '0')}`;
}

/**
 * Creates an order from the student's SERVER-SIDE cart.
 * Prices, availability, totals and the pickup slot are all re-checked here;
 * nothing price-related is read from the client.
 */
async function createOrder(student, { pickupType, pickupTime, notes, paymentMethod, idempotencyKey }) {
  // Duplicate-submission protection: same key => return the original order.
  const existing = await Order.findOne({ student: student._id, idempotencyKey });
  if (existing) return { order: existing, duplicate: true };

  try {
    const order = await runInTransaction(async (session) => {
      const cart = await Cart.findOne({ student: student._id })
        .populate('items.foodItem')
        .session(session);
      if (!cart || cart.items.length === 0) throw new AppError('Your cart is empty.', 400, 'EMPTY_CART');

      const unavailable = [];
      const lines = [];
      let prepMinutes = 0;
      for (const line of cart.items) {
        const food = line.foodItem;
        if (!food || !food.isAvailable) {
          unavailable.push(food ? food.name : 'A removed item');
          continue;
        }
        prepMinutes = Math.max(prepMinutes, food.prepTimeMinutes);
        lines.push({
          foodItem: food._id,
          name: food.name,
          unitPrice: food.price,
          quantity: line.quantity,
          lineTotal: food.price * line.quantity,
        });
      }
      if (unavailable.length) {
        throw new AppError(
          `These items are no longer available: ${unavailable.join(', ')}. Please remove them from your cart.`,
          409,
          'ITEMS_UNAVAILABLE',
          { items: unavailable }
        );
      }

      // Server-side pickup validation
      const options = await getPickupOptions({ prepMinutes, session });
      if (!options.canOrder) throw new AppError(options.reason || 'Ordering is not available right now.', 409, 'ORDERING_CLOSED');

      let resolvedTime;
      let label;
      if (pickupType === 'asap') {
        if (!options.asap) throw new AppError('ASAP pickup is not available right now. Please choose a time slot.', 409, 'ASAP_UNAVAILABLE');
        resolvedTime = new Date(options.asap.time);
        label = 'ASAP';
      } else {
        const wanted = new Date(pickupTime).getTime();
        const slot = options.slots.find((s) => new Date(s.time).getTime() === wanted);
        if (!slot) throw new AppError('That pickup time is not valid. Please choose another slot.', 409, 'INVALID_SLOT');
        if (!slot.available) throw new AppError('That pickup slot is full. Please choose another slot.', 409, 'SLOT_FULL');
        resolvedTime = new Date(slot.time);
        label = slot.label;
      }

      const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
      const orderNumber = await nextOrderNumber(session);

      const [created] = await Order.create(
        [
          {
            orderNumber,
            student: student._id,
            items: lines,
            subtotal,
            total: subtotal,
            pickupType,
            pickupTime: resolvedTime,
            pickupLabel: label,
            notes: notes || '',
            paymentMethod,
            paymentStatus: 'unpaid',
            status: 'Pending',
            statusHistory: [{ status: 'Pending', changedBy: student._id, note: 'Order placed' }],
            idempotencyKey,
          },
        ],
        { session }
      );

      await Payment.create(
        [{ order: created._id, student: student._id, amount: subtotal, method: paymentMethod, status: 'unpaid' }],
        { session }
      );

      // Cart is cleared only as part of the same successful transaction.
      cart.items = [];
      await cart.save({ session });

      return created;
    });
    return { order, duplicate: false };
  } catch (err) {
    if (err.code === 11000 && err.keyPattern && err.keyPattern.idempotencyKey) {
      const dup = await Order.findOne({ student: student._id, idempotencyKey });
      if (dup) return { order: dup, duplicate: true };
    }
    throw err;
  }
}

/** Applies a status change with full rule checking. actor = the logged-in user. */
async function changeStatus(orderId, actor, { status, note = '' }) {
  return runInTransaction(async (session) => {
    const order = await Order.findById(orderId).session(session);
    if (!order) throw new AppError('Order not found.', 404, 'NOT_FOUND');

    const isStudent = actor.role === 'student';
    if (isStudent) {
      if (!order.student.equals(actor._id)) throw new AppError('Order not found.', 404, 'NOT_FOUND');
      if (status !== 'Cancelled') throw new AppError('You can only cancel your own order.', 403, 'FORBIDDEN');
      if (order.status !== 'Pending') {
        throw new AppError('This order has already been accepted and can no longer be cancelled. Please contact the cafeteria.', 409, 'NOT_CANCELLABLE');
      }
    }

    if (!TRANSITIONS[order.status].includes(status)) {
      throw new AppError(`An order that is "${order.status}" cannot be changed to "${status}".`, 409, 'INVALID_TRANSITION');
    }
    if (status === 'Cancelled' && !isStudent && !note.trim()) {
      throw new AppError('Please provide a reason for rejecting or cancelling this order.', 422, 'REASON_REQUIRED');
    }

    order.status = status;
    order.statusHistory.push({ status, changedBy: actor._id, note: isStudent ? 'Cancelled by student' : note });

    const payment = await Payment.findOne({ order: order._id }).session(session);
    if (status === 'Cancelled') {
      order.cancelReason = isStudent ? 'Cancelled by student' : note;
      order.cancelledBy = actor._id;
      order.paymentStatus = 'void';
      if (payment) { payment.status = 'void'; await payment.save({ session }); }
    }
    if (status === 'Completed') {
      // Cash collected at pickup: mark paid in the same transaction.
      order.paymentStatus = 'paid';
      if (payment) {
        payment.status = 'paid';
        payment.paidAt = new Date();
        payment.receivedBy = actor._id;
        await payment.save({ session });
      }
    }
    await order.save({ session });
    return order;
  });
}

/** Staff confirms the cash was received (allowed once the order is ready or completed). */
async function confirmCashPayment(orderId, actor) {
  return runInTransaction(async (session) => {
    const order = await Order.findById(orderId).session(session);
    if (!order) throw new AppError('Order not found.', 404, 'NOT_FOUND');
    if (order.status === 'Cancelled') throw new AppError('This order was cancelled.', 409, 'ORDER_CANCELLED');
    if (!['Ready for Pickup', 'Completed'].includes(order.status)) {
      throw new AppError('Payment can only be recorded once the order is ready for pickup.', 409, 'NOT_READY');
    }
    if (order.paymentStatus === 'paid') return order;
    order.paymentStatus = 'paid';
    await order.save({ session });
    await Payment.findOneAndUpdate(
      { order: order._id },
      { status: 'paid', paidAt: new Date(), receivedBy: actor._id },
      { session }
    );
    return order;
  });
}

module.exports = { createOrder, changeStatus, confirmCashPayment, TRANSITIONS };
