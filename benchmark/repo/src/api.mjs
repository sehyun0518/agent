const MAX_PAGE_SIZE = 50;

export function ok(data) {
  return { status: 200, body: { data } };
}

export function fail(status, code, message) {
  return { status, body: { error: { code, message } } };
}

export function paginate(items, { page = 1, size = 20 } = {}) {
  const limit = Math.min(size, MAX_PAGE_SIZE);
  const start = (page - 1) * limit;
  return { items: items.slice(start, start + limit), page, size: limit, total: items.length };
}
