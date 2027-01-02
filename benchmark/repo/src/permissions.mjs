const ROLES = {
  volunteer: ['loans:checkout', 'loans:return', 'holds:place', 'tools:inspect'],
  coordinator: [
    'loans:checkout',
    'loans:return',
    'holds:place',
    'tools:inspect',
    'tools:add',
    'tools:flag',
    'tools:withdraw',
    'fees:waive',
    'members:suspend',
  ],
  treasurer: ['ledger:read', 'ledger:write', 'exports:run', 'fees:waive'],
};

export function can(role, action) {
  return ROLES[role]?.includes(action) ?? false;
}
