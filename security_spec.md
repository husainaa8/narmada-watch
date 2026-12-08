# Narmada Watch Security Specification (Phase 0)

## 1. Data Invariants
1. **PII Isolation**: User profile records (`/users/{userId}`) contain email and personal metrics and MUST be readable and writable ONLY by the owning verified user (`request.auth.uid == userId`) or an administrator (`isAdmin()`). Blanket `list` on `/users` is forbidden for non-admins.
2. **Identity Integrity**: Every user-authored record (`hotspots.reporterId`, `hotspotVerifications.userId`, `drives.organizerId`, `driveSignups.userId`, `waterReadings.recordedBy`) MUST strictly equal `request.auth.uid` on creation and remain immutable on update.
3. **Referential Integrity & Atomicity**:
   - A `hotspotVerification` (`{hotspotId}_{userId}`) cannot exist without a valid parent `/hotspots/{hotspotId}` document (`exists(...)`) and MUST atomically increment `corroborationsCount` by exactly 1 on `/hotspots/{hotspotId}` (`getAfter`).
   - A `driveSignup` (`{driveId}_{userId}`) cannot exist without a valid parent `/drives/{driveId}` document (`exists(...)`) and MUST atomically increment `volunteerCount` by 1 on `/drives/{driveId}` (`getAfter`).
   - A `CleanupDrive` referencing a `hotspotId` (when not `'general_basin'`) MUST verify the hotspot exists (`exists(...)`).
4. **Temporal Integrity**: `createdAt` MUST equal `request.time` on create and remain immutable on update; `updatedAt` MUST equal `request.time` on create and update.
5. **Terminal State Locking**: Once a `PollutionHotspot` reaches `status == 'Remediated'` or a `CleanupDrive` reaches `status == 'Completed'`, non-admin users cannot alter it.
6. **Strict Bounds & Anti-Shadow Keys**: Every document creation validates exact allowed and required keys (`hasAll` + `hasOnly`), string `.size()` limits, numeric bounds (pH 0–14, DO 0–20, riskScore 0–100), and valid ID regex `^[a-zA-Z0-9_\-]+$`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Hotspot**: Authenticated User A attempts to create `/hotspots/hs_1` with `reporterId: "userB"`. -> Expect `PERMISSION_DENIED`.
2. **PII Leak via User Get**: User A attempts `get(/users/userB)`. -> Expect `PERMISSION_DENIED`.
3. **PII Scrape via User List**: User A attempts `list(/users)`. -> Expect `PERMISSION_DENIED`.
4. **Shadow Field Injection**: User A attempts to create `/hotspots/hs_2` with extra field `isAdminApproved: true`. -> Expect `PERMISSION_DENIED`.
5. **ID Poisoning**: User A attempts to create `/hotspots/invalid$id..with..2kb` or oversized ID (`>128` chars). -> Expect `PERMISSION_DENIED`.
6. **Self-Role Escalation**: User A creates `/users/userA` with an injected `role: "admin"` field. -> Expect `PERMISSION_DENIED`.
7. **Orphaned Drive Signup**: User A creates `/driveSignups/missingDrive_userA` pointing to a non-existent `/drives/missingDrive`. -> Expect `PERMISSION_DENIED`.
8. **Desynced Volunteer Count**: User A creates `/driveSignups/d1_userA` without atomically incrementing `/drives/d1.volunteerCount` in the same batch. -> Expect `PERMISSION_DENIED`.
9. **Terminal State Tampering**: User A attempts to update `/drives/d1` after `status` is `'Completed'` back to `'Upcoming'`. -> Expect `PERMISSION_DENIED`.
10. **Corroboration Spoofing / Inflation**: User A updates `/hotspots/hs_1.corroborationsCount` directly from `1` to `999` without creating a matching `hotspotVerifications` document. -> Expect `PERMISSION_DENIED`.
11. **Timestamp Forgery**: User A creates `/waterReadings/r1` with backdated `createdAt` instead of `request.time`. -> Expect `PERMISSION_DENIED`.
12. **Unverified Email Bypass**: User with `email_verified: false` attempts to write to `/hotspots/hs_3`. -> Expect `PERMISSION_DENIED`.
