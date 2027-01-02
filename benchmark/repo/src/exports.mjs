const LOAN_COLUMNS = [
  ['loan_id', (loan) => loan.id],
  ['member_id', (loan) => loan.memberId],
  ['tool_id', (loan) => loan.toolId],
  ['out_on', (loan) => loan.outOn],
  ['due_on', (loan) => loan.dueOn],
  ['returned_on', (loan) => loan.returnedOn],
  ['late_fee_cents', (loan) => loan.lateFeeCents],
];

function cell(value) {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function toCsv(columns, rows) {
  const lines = [columns.map(([name]) => name)];
  for (const row of rows) lines.push(columns.map(([, read]) => cell(read(row))));
  return lines.map((line) => line.join(',')).join('\n') + '\n';
}

export function loansCsv(loans) {
  return toCsv(LOAN_COLUMNS, loans);
}
