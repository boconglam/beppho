// Phase 0 Security Verification Spec for Dirty Dozen Payloads
// Verified against DRAFT_firestore.rules and firestore.rules

export const dirtyDozenPayloads = [
  { name: '1. Self-Assigned Super Admin', path: 'users/attacker', op: 'create', payload: { uid: 'attacker', role: 'super_admin', approvalStatus: 'approved' }, expected: 'PERMISSION_DENIED' },
  { name: '2. Email Spoofing Admin', path: 'branches/b1', op: 'create', auth: { email: 'boconglam@gmail.com', email_verified: false }, expected: 'PERMISSION_DENIED' },
  { name: '3. Self-Approval Escalation', path: 'users/staff1', op: 'update', payload: { approvalStatus: 'approved', role: 'admin' }, expected: 'PERMISSION_DENIED' },
  { name: '4. Infinite Loyalty Points', path: 'users/cust1', op: 'update', payload: { loyaltyPoints: 999999 }, expected: 'PERMISSION_DENIED' },
  { name: '5. Cross-User PII Scrape', path: 'users/cust2', op: 'get', auth: { uid: 'cust1' }, expected: 'PERMISSION_DENIED' },
  { name: '6. Shadow Field Injection', path: 'orders/ord1', op: 'create', payload: { isFreeOverride: true }, expected: 'PERMISSION_DENIED' },
  { name: '7. Terminal Order Tampering', path: 'orders/ord_done', op: 'update', payload: { status: 'pending' }, expected: 'PERMISSION_DENIED' },
  { name: '8. Orphaned Branch Order', path: 'orders/ord2', op: 'create', payload: { branchId: 'fake-branch-999' }, expected: 'PERMISSION_DENIED' },
  { name: '9. Client Timestamp Forgery', path: 'orders/ord3', op: 'create', payload: { createdAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { name: '10. ID Poisoning', path: `products/${'a'.repeat(500)}`, op: 'create', expected: 'PERMISSION_DENIED' },
  { name: '11. Unauthorized Promo Dispatch', path: 'promotions/promo1', op: 'create', auth: { uid: 'cust1' }, expected: 'PERMISSION_DENIED' },
  { name: '12. Customer Impersonation Order', path: 'orders/ord4', op: 'create', auth: { uid: 'attacker' }, payload: { userId: 'victim' }, expected: 'PERMISSION_DENIED' },
  { name: '13. Cross-Owner Bank Account Tampering (Even Super Admin Blocked)', path: 'bankAccounts/staff_bank_1', op: 'update', auth: { uid: 'super_admin_uid', email: 'boconglam@gmail.com', email_verified: true }, payload: { accountNumber: '00001111' }, expected: 'PERMISSION_DENIED' }
];


