export function searchTools(catalog, text) {
  const wanted = text.trim().toLowerCase();
  if (!wanted) return [];
  return catalog
    .filter((tool) => tool.status !== 'withdrawn')
    .filter((tool) => tool.name.toLowerCase().includes(wanted))
    .sort((a, b) => a.name.localeCompare(b.name));
}
