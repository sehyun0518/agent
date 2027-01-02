export function createTool(fields) {
  return {
    id: fields.id,
    name: fields.name,
    description: fields.description ?? '',
    category: fields.category ?? 'general',
    replacementCents: fields.replacementCents,
    lateRateCents: fields.lateRateCents,
    powered: fields.powered ?? false,
    consumable: fields.consumable ?? false,
    donorName: fields.donorName ?? null,
    ratings: [],
    flags: [],
    status: 'available',
  };
}

export function addTool(catalog, tool) {
  if (catalog.some((existing) => existing.id === tool.id)) {
    throw new Error(`Tool id already used: ${tool.id}`);
  }
  return [...catalog, tool];
}

// What the website gets for each tool.
export function publicTool(tool) {
  return {
    id: tool.id,
    name: tool.name,
    description: tool.description,
    category: tool.category,
    available: tool.status === 'available',
  };
}

export function addRating(tool, stars) {
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    throw new Error('A rating is 1 to 5 stars');
  }
  return { ...tool, ratings: [...tool.ratings, stars] };
}

export function flagForRepair(tool, note) {
  return { ...tool, flags: [...tool.flags, note] };
}

export function withdrawTool(tool, reason) {
  return { ...tool, status: 'withdrawn', withdrawnReason: reason };
}
