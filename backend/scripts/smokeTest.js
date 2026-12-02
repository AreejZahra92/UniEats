/**
 * End-to-end API smoke test (needs Node 18+). Runs against a RUNNING server and database.
 *
 *   SMOKE_API=http://localhost:5000/api \
 *   SMOKE_ADMIN_EMAIL=admin@example.com SMOKE_ADMIN_PASSWORD=... node scripts/smokeTest.js
 *
 * Prereqs: `npm run seed` and `npm run create-admin` have been run.
 * It creates throw-away test users/orders (names start with "Smoke") and restores settings afterwards.
 * Do NOT point it at a production database with real data.
 */
const crypto = require('crypto');

const API = process.env.SMOKE_API || 'http://localhost:5000/api';
const ADMIN_EMAIL = process.env.SMOKE_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.SMOKE_ADMIN_PASSWORD;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Set SMOKE_ADMIN_EMAIL and SMOKE_ADMIN_PASSWORD.');
  process.exit(1);
}

let passed = 0;
let failed = 0;
const failures = [];

async function call(method, path, token, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = {};
  try { json = await res.json(); } catch { /* empty body */ }
  return { status: res.status, body: json, data: json.data };
}

function check(name, condition, extra = '') {
  if (condition) { passed += 1; console.log(`  PASS  ${name}`); }
  else { failed += 1; failures.push(name); console.log(`  FAIL  ${name} ${extra}`); }
}
const section = (t) => console.log(`\n${t}`);

(async () => {
  const run = Date.now();
  const pw = 'Passw0rdTest1';
  const s1 = { fullName: 'Smoke Student One', email: `smoke1_${run}@example.com`, studentId: `T${run % 1e8}A`, password: pw };
  const s2 = { fullName: 'Smoke Student Two', email: `smoke2_${run}@example.com`, studentId: `T${run % 1e8}B`, password: pw };
  const staffAcc = { fullName: 'Smoke Staff', email: `smokestaff_${run}@example.com`, password: pw };

  section('1. Registration & login');
  let r = await call('POST', '/auth/register', null, { ...s1, role: 'admin' });
  check('student registers (201)', r.status === 201, JSON.stringify(r.body));
  check('role injection ignored: role is student', r.data?.user?.role === 'student');
  check('password hash never returned', !JSON.stringify(r.body).includes('passwordHash'));
  r = await call('POST', '/auth/register', null, s1);
  check('duplicate email rejected (409)', r.status === 409);
  r = await call('POST', '/auth/register', null, { ...s1, email: `other_${run}@example.com` });
  check('duplicate student ID rejected (409)', r.status === 409);
  r = await call('POST', '/auth/register', null, { ...s2, password: 'short' });
  check('weak password rejected (422)', r.status === 422);
  r = await call('POST', '/auth/register', null, { ...s2, email: 'not-an-email' });
  check('invalid email rejected (422)', r.status === 422);
  r = await call('POST', '/auth/register', null, s2);
  check('second student registers', r.status === 201);

  r = await call('POST', '/auth/login', null, { email: s1.email, password: 'WrongPass123' });
  check('wrong password -> 401', r.status === 401);
  r = await call('POST', '/auth/login', null, { email: 'nobody@example.com', password: pw });
  check('unknown email -> same 401', r.status === 401 && r.body.error.message === 'Invalid email or password.');
  r = await call('POST', '/auth/login', null, { email: s1.email, password: pw });
  check('student login ok', r.status === 200 && r.data.token);
  const t1 = r.data.token;
  r = await call('POST', '/auth/login', null, { email: s2.email, password: pw });
  const t2 = r.data.token;
  r = await call('GET', '/auth/me');
  check('no token -> 401', r.status === 401);
  r = await call('GET', '/auth/me', 'garbage.token.value');
  check('bad token -> 401', r.status === 401);
  r = await call('GET', '/auth/me', t1);
  check('GET /auth/me works', r.status === 200 && r.data.user.email === s1.email);
  r = await call('PATCH', '/auth/me', t1, { fullName: 'Smoke Student One Updated' });
  check('profile update works', r.status === 200 && r.data.user.fullName.endsWith('Updated'));

  section('2. Admin, staff creation & role-based access');
  r = await call('POST', '/auth/login', null, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  check('admin login ok', r.status === 200 && r.data.user.role === 'admin', JSON.stringify(r.body));
  const ta = r.data?.token;
  r = await call('POST', '/admin/staff', ta, staffAcc);
  check('admin creates staff account', r.status === 201 && r.data.user.role === 'staff');
  r = await call('POST', '/auth/login', null, { email: staffAcc.email, password: pw });
  check('staff login ok', r.status === 200 && r.data.user.role === 'staff');
  const tf = r.data?.token;
  r = await call('POST', '/admin/staff', t1, staffAcc);
  check('student cannot create staff (403)', r.status === 403);
  r = await call('GET', '/admin/stats', tf);
  check('staff cannot view admin stats (403)', r.status === 403);
  r = await call('GET', '/admin/users', t1);
  check('student cannot list users (403)', r.status === 403);
  r = await call('GET', '/orders', t1);
  check('student cannot list all orders (403)', r.status === 403);
  r = await call('GET', '/cart', tf);
  check('staff has no cart (403)', r.status === 403);

  // Make slot tests deterministic regardless of the time the test runs.
  r = await call('GET', '/admin/settings', ta);
  const originalSettings = r.data.settings;
  r = await call('PATCH', '/admin/settings', ta, { ordersEnabled: true, asapEnabled: true, operatingHours: { open: '00:00', close: '23:59', days: [0, 1, 2, 3, 4, 5, 6] }, slotIntervalMinutes: 15, maxOrdersPerSlot: 10, minLeadTimeMinutes: 15 });
  check('admin updates cafeteria settings', r.status === 200);

  section('3. Categories & food CRUD');
  r = await call('GET', '/categories');
  check('categories are public', r.status === 200 && r.data.categories.length > 0);
  const cats = r.data.categories;
  r = await call('POST', '/categories', tf, { name: `Smoke Cat ${run}` });
  check('staff cannot create category (403)', r.status === 403);
  r = await call('POST', '/categories', ta, { name: `Smoke Cat ${run}`, description: 'temp' });
  check('admin creates category', r.status === 201);
  const tmpCat = r.data.category._id;

  r = await call('POST', '/foods', t1, { name: 'Hack', price: 1, category: tmpCat });
  check('student cannot create food (403)', r.status === 403);
  r = await call('POST', '/foods', tf, { name: 'Smoke Burger', description: 'test', price: 400, category: tmpCat, prepTimeMinutes: 10 });
  check('staff creates food', r.status === 201);
  const food1 = r.data.item._id;
  r = await call('POST', '/foods', tf, { name: 'Smoke Fries', price: 150, category: tmpCat });
  const food2 = r.data.item._id;
  r = await call('POST', '/foods', tf, { name: 'X', price: -5, category: tmpCat });
  check('invalid food rejected (422)', r.status === 422);
  r = await call('POST', '/foods', tf, { name: 'Smoke Ghost', price: 10, category: '64b7f0f0f0f0f0f0f0f0f0f0' });
  check('food with non-existent category rejected', r.status === 422);
  r = await call('PATCH', `/foods/${food1}`, tf, { name: 'Smoke Burger Deluxe', price: 450 });
  check('staff edits food', r.status === 200 && r.data.item.price === 450);
  r = await call('GET', '/foods?search=smoke%20burger');
  check('search finds food (public)', r.status === 200 && r.data.items.some((i) => i._id === food1));
  r = await call('GET', `/foods?category=${tmpCat}`);
  check('category filter works', r.data.items.length === 2);
  r = await call('PATCH', `/foods/${food2}/availability`, tf, { isAvailable: false });
  check('staff marks unavailable', r.status === 200 && r.data.item.isAvailable === false);
  r = await call('DELETE', `/categories/${tmpCat}`, ta);
  check('cannot delete category in use (409)', r.status === 409);
  r = await call('GET', '/foods/not-an-id');
  check('invalid id -> 400', r.status === 400);

  section('4. Cart');
  r = await call('POST', '/cart/items', t1, { foodItemId: food2, quantity: 1 });
  check('cannot add unavailable item (409)', r.status === 409);
  r = await call('POST', '/cart/items', t1, { foodItemId: food1, quantity: 2 });
  check('add to cart', r.status === 200 && r.data.cart.itemCount === 2 && r.data.cart.subtotal === 900);
  r = await call('PATCH', `/cart/items/${food1}`, t1, { quantity: 3 });
  check('quantity update', r.data.cart.subtotal === 1350);
  r = await call('PATCH', `/cart/items/${food1}`, t1, { quantity: 0 });
  check('quantity 0 rejected', r.status === 422);
  r = await call('DELETE', `/cart/items/${food1}`, t1);
  check('remove item', r.data.cart.items.length === 0);
  r = await call('POST', '/orders', t1, { pickupType: 'asap', idempotencyKey: crypto.randomUUID() });
  check('empty cart cannot check out (400)', r.status === 400);
  await call('POST', '/cart/items', t1, { foodItemId: food1, quantity: 2 });
  r = await call('GET', '/cart', t2);
  check("other student's cart is separate", r.data.cart.items.length === 0);

  section('5. Pickup slots & checkout');
  r = await call('GET', '/orders/pickup-slots', t1);
  check('slots returned', r.status === 200 && r.data.canOrder && r.data.slots.length > 0 && r.data.asap);
  const slot = r.data.slots.find((s) => s.available);
  r = await call('POST', '/orders', t1, { pickupType: 'slot', pickupTime: '2020-01-01T10:00:00.000Z', idempotencyKey: crypto.randomUUID() });
  check('past/invalid slot rejected (409)', r.status === 409);
  const key = crypto.randomUUID();
  r = await call('POST', '/orders', t1, { pickupType: 'slot', pickupTime: slot.time, notes: 'No onions', idempotencyKey: key, total: 1, items: [{ price: 1 }] });
  check('order placed (201)', r.status === 201, JSON.stringify(r.body));
  const order1 = r.data?.order;
  check('total computed by server from DB prices (900)', order1?.total === 900 && order1.items[0].unitPrice === 450);
  check('order starts Pending / unpaid / cash', order1?.status === 'Pending' && order1.paymentStatus === 'unpaid' && order1.paymentMethod === 'cash_on_pickup');
  check('order number format', /^UE-\d{6}-\d{4}$/.test(order1?.orderNumber || ''));
  r = await call('POST', '/orders', t1, { pickupType: 'slot', pickupTime: slot.time, notes: 'No onions', idempotencyKey: key });
  check('duplicate submission returns same order', r.data?.duplicate === true && r.data.order._id === order1._id);
  r = await call('GET', '/cart', t1);
  check('cart cleared after successful order', r.data.cart.items.length === 0);

  section('6. Order access control & persistence');
  r = await call('GET', `/orders/${order1._id}`, t2);
  check("student 2 cannot read student 1's order (403)", r.status === 403);
  r = await call('GET', `/orders/${order1._id}`, t1);
  check('owner can read order', r.status === 200);
  r = await call('GET', '/orders/my', t1);
  check('order appears in history', r.data.items.some((o) => o._id === order1._id));
  r = await call('GET', '/orders/my', t2);
  check("student 2 history does not include it", !r.data.items.some((o) => o._id === order1._id));
  r = await call('PATCH', `/orders/${order1._id}/status`, t1, { status: 'Accepted' });
  check('student cannot change status (403)', r.status === 403);
  r = await call('GET', '/orders?status=Pending', tf);
  check('staff sees incoming order', r.status === 200 && r.data.items.some((o) => o._id === order1._id));
  r = await call('GET', '/orders/summary', tf);
  check('staff summary works', r.status === 200 && r.data.pendingNow >= 1);

  section('7. Order lifecycle & cash payment');
  r = await call('PATCH', `/orders/${order1._id}/status`, tf, { status: 'Ready for Pickup' });
  check('cannot skip steps (409)', r.status === 409);
  for (const st of ['Accepted', 'Preparing', 'Ready for Pickup']) {
    r = await call('PATCH', `/orders/${order1._id}/status`, tf, { status: st });
    check(`staff sets ${st}`, r.status === 200 && r.data.order.status === st);
  }
  r = await call('GET', `/orders/${order1._id}`, t1);
  check('student sees live status', r.data.order.status === 'Ready for Pickup');
  r = await call('PATCH', `/orders/${order1._id}/cancel`, t1);
  check('student cannot cancel after acceptance (409)', r.status === 409);
  r = await call('PATCH', `/orders/${order1._id}/status`, tf, { status: 'Completed' });
  check('staff completes order', r.status === 200 && r.data.order.status === 'Completed');
  check('payment marked paid on completion', r.data.order.paymentStatus === 'paid');
  r = await call('PATCH', `/orders/${order1._id}/status`, tf, { status: 'Preparing' });
  check('completed order is final (409)', r.status === 409);
  r = await call('GET', `/orders/${order1._id}`, t1);
  check('status history recorded', r.data.order.statusHistory.length === 5);

  section('8. Cancellation & rejection');
  await call('POST', '/cart/items', t1, { foodItemId: food1, quantity: 1 });
  r = await call('POST', '/orders', t1, { pickupType: 'asap', idempotencyKey: crypto.randomUUID() });
  check('ASAP order placed', r.status === 201 && r.data.order.pickupType === 'asap');
  const order2 = r.data.order;
  r = await call('PATCH', `/orders/${order2._id}/cancel`, t2);
  check("student 2 cannot cancel student 1's order", r.status === 404 || r.status === 403);
  r = await call('PATCH', `/orders/${order2._id}/cancel`, t1);
  check('student cancels Pending order', r.status === 200 && r.data.order.status === 'Cancelled' && r.data.order.paymentStatus === 'void');

  await call('POST', '/cart/items', t1, { foodItemId: food1, quantity: 1 });
  r = await call('POST', '/orders', t1, { pickupType: 'asap', idempotencyKey: crypto.randomUUID() });
  const order3 = r.data.order;
  r = await call('PATCH', `/orders/${order3._id}/status`, tf, { status: 'Cancelled' });
  check('staff rejection requires a reason (422)', r.status === 422);
  r = await call('PATCH', `/orders/${order3._id}/status`, tf, { status: 'Cancelled', note: 'Out of stock' });
  check('staff rejects with reason', r.status === 200 && r.data.order.cancelReason === 'Out of stock');

  section('9. Price snapshots & unavailable items at checkout');
  await call('PATCH', `/foods/${food1}`, tf, { price: 999 });
  r = await call('GET', `/orders/${order1._id}`, t1);
  check('old order keeps original price after menu change', r.data.order.total === 900 && r.data.order.items[0].unitPrice === 450);
  await call('POST', '/cart/items', t1, { foodItemId: food1, quantity: 1 });
  r = await call('GET', '/cart', t1);
  check('cart shows current price', r.data.cart.subtotal === 999);
  await call('PATCH', `/foods/${food1}/availability`, tf, { isAvailable: false });
  r = await call('POST', '/orders', t1, { pickupType: 'asap', idempotencyKey: crypto.randomUUID() });
  check('checkout blocked for unavailable item (409)', r.status === 409 && r.body.error.code === 'ITEMS_UNAVAILABLE');
  r = await call('GET', '/cart', t1);
  check('cart NOT cleared after failed checkout', r.data.cart.items.length === 1);
  await call('DELETE', '/cart', t1);

  section('10. Admin management & statistics');
  r = await call('GET', '/admin/stats', ta);
  check('stats endpoint', r.status === 200 && r.data.users.students >= 2 && r.data.orders.total >= 3);
  check('revenue counts only completed orders', r.data.revenue.total >= 900);
  r = await call('GET', `/admin/users?role=student&search=Smoke`, ta);
  check('admin lists students', r.data.items.length >= 2);
  const stu1 = r.data.items.find((u) => u.email === s1.email);
  r = await call('PATCH', `/admin/users/${stu1._id}`, ta, { status: 'suspended' });
  check('admin suspends student', r.status === 200 && r.data.user.status === 'suspended');
  r = await call('GET', '/auth/me', t1);
  check('suspended student is locked out immediately (403)', r.status === 403);
  r = await call('POST', '/auth/login', null, { email: s1.email, password: pw });
  check('suspended student cannot log in (403)', r.status === 403);
  r = await call('DELETE', `/admin/users/${stu1._id}`, ta);
  check('student with orders cannot be deleted (409)', r.status === 409);
  r = await call('PATCH', `/admin/users/${stu1._id}`, ta, { status: 'active' });
  r = await call('PATCH', '/admin/users/' + stu1._id + '/reset-password', ta, { newPassword: 'NewPassw0rd99' });
  check('admin resets password', r.status === 200);
  r = await call('POST', '/auth/login', null, { email: s1.email, password: 'NewPassw0rd99' });
  check('login with reset password', r.status === 200);
  const t1b = r.data.token;

  section('11. Logout / password change invalidate tokens');
  r = await call('POST', '/auth/logout', t1b);
  check('logout ok', r.status === 200);
  r = await call('GET', '/auth/me', t1b);
  check('token unusable after logout (401)', r.status === 401);
  r = await call('POST', '/auth/login', null, { email: s2.email, password: pw });
  const t2b = r.data.token;
  r = await call('PATCH', '/auth/me/password', t2b, { currentPassword: 'nope12345', newPassword: 'Another1234' });
  check('wrong current password rejected', r.status === 400);
  r = await call('PATCH', '/auth/me/password', t2b, { currentPassword: pw, newPassword: 'Another1234' });
  check('password change works', r.status === 200 && r.data.token);
  r = await call('GET', '/auth/me', t2b);
  check('old token dead after password change', r.status === 401);

  section('12. Misc');
  r = await call('GET', '/does-not-exist');
  check('unknown route -> 404 JSON', r.status === 404 && r.body.success === false);
  r = await call('POST', '/auth/login', null, { email: 'a@b.co' });
  check('malformed login -> 422', r.status === 422);

  // cleanup: remove the temporary menu data this test created, then restore settings
  await call('DELETE', `/foods/${food1}`, ta);
  await call('DELETE', `/foods/${food2}`, ta);
  r = await call('DELETE', `/categories/${tmpCat}`, ta);
  check('test menu data cleaned up', r.status === 200);
  // restore settings
  await call('PATCH', '/admin/settings', ta, {
    ordersEnabled: originalSettings.ordersEnabled, asapEnabled: originalSettings.asapEnabled,
    operatingHours: originalSettings.operatingHours, slotIntervalMinutes: originalSettings.slotIntervalMinutes,
    maxOrdersPerSlot: originalSettings.maxOrdersPerSlot, minLeadTimeMinutes: originalSettings.minLeadTimeMinutes,
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed) { console.log('Failed:', failures.join(' | ')); process.exit(1); }
})().catch((e) => { console.error('Test crashed:', e); process.exit(1); });
