# Security Specification — Kicks & Moda

## 1. Data Invariants

1. **Single-Owner Allowlist & PII Protection**: Every `Customer` (which stores customer `phone` PII), `Sale`, and `Payment` document is strictly restricted to the verified store owner account (`request.auth.token.email == 'originalkicksags@gmail.com'`, `request.auth.token.email_verified == true`, and `ownerId == request.auth.uid`). No other account—even if signed in with Google—can read, list, create, update, or delete any record.
2. **Verified Atomic Ledger Mutations**: `Customer`, `Sale`, and `Payment` edits are strictly restricted to the verified store owner and MUST validate all schemas, enforce immutable `ownerId`/`createdAt`, enforce `updatedAt == request.time`, and atomically synchronize all linked customer balances (`currentBalance`, `totalPurchases`) and denormalized snapshots (`customerName`, `balanceAfter`) in the same batch (`getAfter(...).data.updatedAt == request.time`).
3. **Referential & Atomic Integrity**:
   - A `Sale` with `paymentType == 'credito'` or a non-empty `customerId` MUST reference an existing `Customer` owned by the same `ownerId` and MUST update that customer's document in the same atomic batch (`getAfter(...).data.updatedAt == request.time`). When a sale edit changes `customerId` away from an existing customer, the previous customer MUST also be updated in the same batch.
   - A `Payment` MUST reference an existing `Customer` owned by the same `ownerId` and MUST update that customer's document in the same atomic batch (both old and new customers if reassigned).
   - A `Sale` with `paymentType == 'contado'` must have `creditAmount == 0` and `downPayment == total`.
   - For all sales, `downPayment + creditAmount == total` (within floating-point tolerance `0.02`).
4. **Temporal & Identity Immutability**: `ownerId` and `createdAt` are immutable after creation; `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.

## 2. The "Dirty Dozen" Malicious Payloads (Expected: PERMISSION_DENIED)

1. **Unverified Email Spoof**: Authenticated token with `email_verified: false` attempts to create a `Customer`.
2. **Cross-Tenant Identity Spoofing**: Authenticated User A attempts to create a `Sale` with `ownerId: "user-b"`.
3. **PII Cross-Tenant Read**: User A attempts `get` or `list` on User B's `customers/{id}` containing `phone`.
4. **Shadow / Ghost Field Injection**: User A creates or updates a `Customer`, `Sale`, or `Payment` with an undeclared field `{ isVip: true }`.
5. **Resource Poisoning via Oversized ID**: User A attempts to write `/customers/<200-char-invalid-id>` or special characters `../admin`.
6. **Resource Poisoning via Oversized String**: User A creates or updates a `Sale` with `concept` length > 140 characters.
7. **Client Timestamp Forgery**: User A creates or updates a `Customer`, `Sale`, or `Payment` with a backdated client timestamp instead of `serverTimestamp()` (`request.time`).
8. **Orphaned Credit Sale**: User A creates or updates a `Sale` with `paymentType: "credito"` referencing a non-existent `customerId`.
9. **Desynchronized Credit Sale (No Atomic Customer Update)**: User A creates or updates a credit `Sale` without updating the linked customer's `currentBalance`, `totalPurchases`, and `updatedAt` in the same batch.
10. **Negative / Invalid Financial Arithmetic**: User A creates or updates a `Sale` with `total: -500` or `creditAmount: 9000` when `total: 1000`.
11. **Desynchronized Payment Update**: User A updates an existing `Payment` `amount` or `balanceAfter` without atomically updating the linked `Customer`'s `currentBalance` and `updatedAt == request.time`.
12. **Immutable Field Overwrite**: User A attempts to `update` a `Customer`, `Sale`, or `Payment` modifying `ownerId` or `createdAt`.
