export function parseAmount(text) {
  const match = /^(\d+)(?:\.(\d{2}))?$/.exec(text.trim());
  if (!match) throw new Error(`Not an amount: ${text}`);
  return Number(match[1]) * 100 + Number(match[2] ?? 0);
}

export function formatCents(cents) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

export function sumCents(amounts) {
  return amounts.reduce((total, amount) => total + amount, 0);
}
