# Security Specification & Threat Model

## 1. Data Invariants
1. **Role-Gated Publishing (Core Domain Law)**: Only verified Merchants (referenced via `/merchants/{merchantId}` with `status == 'verified'` and `ownerUid == request.auth.uid`) or Admin (`alifavour05@gmail.com`, `email_verified == true`) can create, edit, or archive `posts`, `reels`, `articles`, `pages`, and `media`. Customers can NEVER directly create or edit `posts`, `reels`, `articles`, `pages`, or `media`.
2. **Prevent Self-Assigned Roles**: New documents in `/users/{userId}` must strictly set `role == 'customer'` unless created by `isAdmin()`. Users can never escalate their `role` or `merchantId` via `update`.
3. **PII Isolation**: `/users/{userId}` contains `email` and is readable/writable strictly by the owning user (`request.auth.uid == userId`) or `isAdmin()`. Public store profiles in `/merchants/{merchantId}` contain zero personal email/phone fields.
4. **Master Gate on Subcollections**: Every comment, like, and sell-request message validates parent document existence via `get()`/`exists()` and enforces participant identity (`customerUid` or `merchantOwnerUid`) for private `sellRequests/{requestId}/messages`.
5. **Terminal State Locking**: `sellRequests` in `'relisted'` or `'declined'` state and `orders` in `'completed'` or `'cancelled'` state cannot be mutated by non-admins.
6. **Temporal Integrity & Path Hardening**: Every `create` mandates `createdAt == request.time`, every `update` mandates `updatedAt == request.time`, and every single-doc operation validates `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, max 128 chars).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Customer Direct Post Injection**: Customer (`role: 'customer'`) attempts `create` on `/posts/p99` claiming `merchantId: 'atelier_acoustics'` -> DENIED (`ownerUid != request.auth.uid`).
2. **Customer Direct Reel Upload**: Customer attempts `create` on `/reels/r99` -> DENIED (not verified merchant owner).
3. **Self-Privilege Escalation on Signup**: New user creates `/users/{uid}` with `role: 'merchant'` or `role: 'admin'` -> DENIED (`role == 'customer'` enforced).
4. **Role Escalation on Profile Update**: Existing customer updates `/users/{uid}` changing `role` to `'merchant'` -> DENIED (`affectedKeys().hasOnly(['displayName', 'photoURL', 'updatedAt'])`).
5. **Shadow Ghost Field Injection**: Merchant creates a post with an extra shadow field `isSponsored: true` -> DENIED (`hasOnly` exact key list enforced).
6. **Email Spoofing Attack**: Unverified user (`email_verified: false`) with admin email attempts write -> DENIED (`email_verified == true` required).
7. **PII Blanket Scraping**: Authenticated customer attempts `get` or `list` on `/users` or another user's `/users/{otherUid}` -> DENIED (`userId == request.auth.uid || isAdmin()`).
8. **Cross-Tenant Sell Request Snooping**: Customer A attempts `list` or `get` on `/sellRequests` belonging to Customer B & Merchant M -> DENIED (`resource.data.customerUid == request.auth.uid || resource.data.merchantOwnerUid == request.auth.uid`).
9. **Unauthorized Sell-Request Chat Injection**: Unrelated Customer C attempts `create` on `/sellRequests/{reqId}/messages/{msgId}` -> DENIED (Master Gate checks `customerUid`/`merchantOwnerUid`).
10. **Terminal State Replay**: Customer attempts to change a `'relisted'` sellRequest back to `'submitted'` -> DENIED (terminal state lock).
11. **Resource Poisoning via Oversized ID / String**: Attacker passes 200-char ID or 2000-char description -> DENIED (`isValidId()` & `.size()` bounds).
12. **Timestamp Forgery**: User submits `createdAt` in the past or future instead of `request.time` -> DENIED (`incoming().createdAt == request.time`).
13. **Unauthorized CMS Article / Page Mutation**: Customer attempts to publish an article on `/articles/a1` or overwrite `/pages/hero` -> DENIED (`isAdmin()` required).
