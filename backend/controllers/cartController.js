const Cart = require('../models/Cart');
const FoodItem = require('../models/FoodItem');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');

const MAX_QTY = 20;

async function buildCartView(studentId) {
  const cart = await Cart.findOne({ student: studentId }).populate({
    path: 'items.foodItem',
    select: 'name price imageUrl isAvailable prepTimeMinutes',
  });
  if (!cart) return { items: [], subtotal: 0, total: 0, itemCount: 0, hasUnavailable: false };

  // Drop references to food items that were deleted from the menu.
  const live = cart.items.filter((i) => i.foodItem);
  if (live.length !== cart.items.length) {
    cart.items = live;
    await cart.save();
  }

  const items = live.map((i) => ({
    foodItem: i.foodItem._id,
    name: i.foodItem.name,
    imageUrl: i.foodItem.imageUrl,
    unitPrice: i.foodItem.price, // always the CURRENT price from the database
    quantity: i.quantity,
    lineTotal: i.foodItem.price * i.quantity,
    isAvailable: i.foodItem.isAvailable,
  }));
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  return {
    items,
    subtotal,
    total: subtotal,
    itemCount: items.reduce((s, i) => s + i.quantity, 0),
    hasUnavailable: items.some((i) => !i.isAvailable),
  };
}

exports.get = asyncHandler(async (req, res) => ok(res, { cart: await buildCartView(req.user._id) }));

exports.addItem = asyncHandler(async (req, res) => {
  const { foodItemId, quantity } = req.body;
  const food = await FoodItem.findById(foodItemId);
  if (!food) throw new AppError('Food item not found.', 404, 'NOT_FOUND');
  if (!food.isAvailable) throw new AppError(`${food.name} is currently unavailable.`, 409, 'ITEM_UNAVAILABLE');

  const cart = (await Cart.findOne({ student: req.user._id })) || new Cart({ student: req.user._id, items: [] });
  const existing = cart.items.find((i) => i.foodItem.equals(food._id));
  if (existing) {
    existing.quantity = Math.min(existing.quantity + quantity, MAX_QTY);
  } else {
    cart.items.push({ foodItem: food._id, quantity });
  }
  await cart.save();
  ok(res, { cart: await buildCartView(req.user._id) }, `${food.name} added to cart.`);
});

exports.updateItem = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ student: req.user._id });
  const line = cart && cart.items.find((i) => i.foodItem.equals(req.params.foodItemId));
  if (!line) throw new AppError('This item is not in your cart.', 404, 'NOT_FOUND');
  line.quantity = req.body.quantity;
  await cart.save();
  ok(res, { cart: await buildCartView(req.user._id) });
});

exports.removeItem = asyncHandler(async (req, res) => {
  await Cart.updateOne({ student: req.user._id }, { $pull: { items: { foodItem: req.params.foodItemId } } });
  ok(res, { cart: await buildCartView(req.user._id) }, 'Item removed.');
});

exports.clear = asyncHandler(async (req, res) => {
  await Cart.updateOne({ student: req.user._id }, { $set: { items: [] } });
  ok(res, { cart: await buildCartView(req.user._id) }, 'Cart cleared.');
});
