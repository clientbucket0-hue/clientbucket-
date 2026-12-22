# ClientBucket Security Specification

## 1. Data Invariants
- Users may only read and modify their own `/users/{userId}` document (admins may inspect accounts for moderation).
- Users may only read, create, and delete their own `/userFiles/{fileId}` records where `ownerId == request.auth.uid`.
- Anyone may read `/stores/{storeId}` when `status == 'approved'`. Owners may read/update their own stores; only admins may approve/remove/ban held stores.
- Anyone may read `/reviews/{reviewId}` when `status == 'approved'`. Authors may create/read their own reviews; only admins may approve/remove held reviews.
- Creating a store requires `ageConfirmedOver12 == true`.
- Reports in `/reports/{reportId}` can be created by signed-in users and read only by the reporter or admin.
- `/aiSkills/{skillId}` is readable for moderation transparency and writable only by verified admins.
- `/aiDecisions/{decisionId}` records are readable only by the creator (`ownerId`) or verified admin; resolution and skill-learning updates are admin-only.
- Every timestamp field (`createdAt`, `updatedAt`) is strictly enforced against `request.time`.
- Every document ID path variable is validated with `isValidId()`.

## 2. Adversarial "Dirty Dozen" Scenarios
1. **Identity Spoofing on File**: User A attempts to create `/userFiles/f1` with `ownerId: "userB"` → DENIED.
2. **Cross-User File Read**: User A attempts to `get` or `list` `/userFiles` belonging to User B → DENIED.
3. **PII Leak**: User A attempts to `get` `/users/userB` → DENIED.
4. **Under-12 Store Creation**: User attempts to create `/stores/s1` with `ageConfirmedOver12: false` → DENIED.
5. **Self-Approval Bypass**: Seller attempts to update their own `hold` store to `status: 'approved'` → DENIED.
6. **Shadow Field Injection**: Attacker inserts `isVerified: true` into `/stores/s1` → DENIED by `keys().hasOnly()`.
7. **Admin Privilege Escalation**: Non-admin user attempts to create `/admins/attackerUid` → DENIED.
8. **Email Spoofing**: Unverified email token claims `clientbucket0@gmail.com` with `email_verified: false` → DENIED.
9. **Resource Poisoning ID**: Attacker writes to `/stores/` with a 200-char ID or invalid characters → DENIED by `isValidId()`.
10. **Oversized String**: Attacker posts a 10KB review comment → DENIED by `.size() <= 800`.
11. **Forged Timestamp**: Client sends backdated `createdAt` instead of `request.time` → DENIED.
12. **Tampering AI Playbook**: Regular user attempts to overwrite `/aiSkills/hero` → DENIED.
