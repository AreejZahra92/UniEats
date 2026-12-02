const Settings = require('../models/Settings');
const Order = require('../models/Order');
const { pktMidnightUtc, pktDayOfWeek, parseHHMM, formatTime, formatMinutes } = require('../utils/time');

/**
 * Builds today's pickup options from the admin-configured settings.
 * Used both to show choices to the student and to re-validate the choice at checkout.
 */
async function getPickupOptions({ prepMinutes = 10, session = null } = {}) {
  const s = await Settings.getSettings();
  const now = new Date();
  const result = { cafeteriaName: s.cafeteriaName, canOrder: false, reason: null, asap: null, slots: [] };

  if (!s.ordersEnabled) return { ...result, reason: 'Online ordering is temporarily paused by the cafeteria.' };

  if (!s.operatingHours.days.includes(pktDayOfWeek(now))) {
    return { ...result, reason: 'The cafeteria is closed today.' };
  }

  const dayStart = pktMidnightUtc(now);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  const open = parseHHMM(s.operatingHours.open);
  const close = parseHHMM(s.operatingHours.close);
  const interval = s.slotIntervalMinutes;
  const earliest = new Date(now.getTime() + s.minLeadTimeMinutes * 60000);

  const booked = await Order.aggregate([
    { $match: { pickupType: 'slot', pickupTime: { $gte: dayStart, $lt: dayEnd }, status: { $ne: 'Cancelled' } } },
    { $group: { _id: '$pickupTime', count: { $sum: 1 } } },
  ]).session(session);
  const counts = new Map(booked.map((b) => [b._id.getTime(), b.count]));

  for (let m = open; m + interval <= close; m += interval) {
    const start = new Date(dayStart.getTime() + m * 60000);
    if (start < earliest) continue;
    const end = new Date(start.getTime() + interval * 60000);
    const used = counts.get(start.getTime()) || 0;
    result.slots.push({
      time: start.toISOString(),
      label: `${formatTime(start)} – ${formatTime(end)}`,
      available: used < s.maxOrdersPerSlot,
      remaining: Math.max(0, s.maxOrdersPerSlot - used),
    });
  }

  const nowMin = (now.getTime() - dayStart.getTime()) / 60000;
  const estimate = prepMinutes + 5;
  const ready = new Date(now.getTime() + estimate * 60000);
  const readyMin = (ready.getTime() - dayStart.getTime()) / 60000;
  if (s.asapEnabled && nowMin >= open && readyMin <= close) {
    result.asap = { time: ready.toISOString(), label: `ASAP (ready in about ${estimate} min)`, estimatedMinutes: estimate };
  }

  result.canOrder = Boolean(result.asap) || result.slots.some((x) => x.available);
  if (!result.canOrder) {
    result.reason =
      nowMin < open
        ? `The cafeteria opens at ${formatMinutes(open)}.`
        : 'No more pickup slots are available today. Please order again when the cafeteria opens.';
  }
  return result;
}

module.exports = { getPickupOptions };
