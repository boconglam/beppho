# Security Specification & Dirty Dozen Threat Model

## 1. Data Invariants
1. **Super Admin Authority**: Only verified Google account `boconglam@gmail.com` (`request.auth.token.email_verified == true`) is bootstrapped as `super_admin`. No other user may self-assign `super_admin`, `admin`, `staff`, `cashier`, or `accountant` roles.
2. **Role Approval Gate**: Any staff/admin/cashier/accountant registration creates a `users/{uid}` document with `role == 'customer'` and `approvalStatus == 'pending'`, awaiting explicit `super_admin` approval.
3. **Loyalty Point Integrity**: Customers cannot arbitrarily increase their own `loyaltyPoints`, `totalSpent`, or `tier`. Customers may only decrease `loyaltyPoints` via valid redemption transactions; only approved staff/cashier/admin/super_admin may award points upon order completion.
4. **Order Referential & State Integrity**: Orders must reference an existing `branchId`, belong to `request.auth.uid`, start in `status == 'pending'`, and cannot mutate out of terminal states (`completed`, `cancelled`) except by approved admin/super_admin.
5. **PII Isolation**: User documents (`email`, `phone`, `address`) and customer orders are never readable by unauthenticated or unrelated customer accounts.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`.
7. **Independent Handler Bank QR Isolation**: Each order handler owns and manages only their own `/bankAccounts` records (`ownerUid == request.auth.uid`). Even `super_admin` or `admin` cannot edit, hijack, disable, or delete another user's bank account, nor overwrite another handler's assigned receiving bank account on an order.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Assigned Super Admin**: Unverified or non-owner user creates `/users/{uid}` with `role: "super_admin", approvalStatus: "approved"`.
2. **Email Spoofing Admin**: User with unverified email token (`email_verified: false`) attempts `super_admin` write.
3. **Self-Approval Escalation**: Pending staff user updates own `/users/{uid}` to set `approvalStatus: "approved", role: "admin"`.
4. **Infinite Loyalty Points**: Customer updates `/users/{uid}` with `loyaltyPoints: 999999`.
5. **Cross-User PII Scrape**: Customer A runs `get` or `list` on `/users` or `/orders` belonging to Customer B.
6. **Shadow Field Injection**: Attacker creates `/orders/{id}` with extra undocumented field `isFreeOverride: true`.
7. **Terminal Order Tampering**: Customer updates an already `completed` order back to `pending` or changes `totalAmount: 0`.
8. **Orphaned Branch Order**: Attacker creates `/orders/{id}` pointing to nonexistent `branchId: "fake-branch-999"`.
9. **Client Timestamp Forgery**: Attacker creates `/orders/{id}` with backdated `createdAt` not matching `request.time`.
10. **ID Poisoning**: Attacker writes document `/products/<1500-char-junk-id>` violating `isValidId()`.
11. **Unauthorized Promo Dispatch**: Regular customer creates `/promotions/{id}` or `/notifications/{id}` to spam users.
12. **Customer Impersonation Order**: Attacker creates `/orders/{id}` with `userId: "victim-uid"`.
13. **Unauthorized Bank Account Tampering**: Non-owner (including super_admin or admin) attempts to update or delete another handler's `/bankAccounts/{id}` document.


