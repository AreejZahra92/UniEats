const ok = (res, data = null, message, status = 200) =>
  res.status(status).json({ success: true, ...(message && { message }), data });

const created = (res, data, message) => ok(res, data, message, 201);

const paginate = (query, defaultLimit = 20) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
};

const pageMeta = (page, limit, total) => ({ page, limit, total, pages: Math.ceil(total / limit) || 1 });

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { ok, created, paginate, pageMeta, escapeRegex };
