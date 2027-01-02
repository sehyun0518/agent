const SMALLEST_GROUP = 5;

// month is 'YYYY-MM'.
export function monthlySummary(loans, tools, month) {
  const categoryOf = new Map(tools.map((tool) => [tool.id, tool.category]));
  const inMonth = loans.filter((loan) => loan.outOn.startsWith(month));
  const counts = {};
  for (const loan of inMonth) {
    const category = categoryOf.get(loan.toolId) ?? 'unknown';
    counts[category] = (counts[category] ?? 0) + 1;
  }
  const byCategory = {};
  let other = 0;
  for (const [category, count] of Object.entries(counts)) {
    if (count >= SMALLEST_GROUP) byCategory[category] = count;
    else other += count;
  }
  if (other) byCategory.other = other;
  return { month, loans: inMonth.length, byCategory };
}
