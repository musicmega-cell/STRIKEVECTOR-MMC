# STRIKEVECTOR Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Integrity**:
   - `players/{playerId}` can only be created or updated by an authenticated, email-verified user whose `request.auth.uid == playerId` and `incoming().uid == request.auth.uid`.
   - Every run in `survivalRuns`, `storyRuns`, and `roguelikeRuns` MUST have `uid == request.auth.uid` and an existing or atomically written parent `players/{uid}` document (`existsAfter`).
2. **PII Isolation**:
   - `players/{playerId}` and run collections store ZERO PII (no email, phone, address, or OAuth metadata).
3. **Immutable Audit & Combat Fields**:
   - `createdAt` and `uid` are immutable on all documents.
   - Run telemetry (`mode`, `score`, `kills`, `maxCombo`, `elapsedSeconds`, `waveOrStage`, `level`, `finalDamage`, `finalMaxHp`, `finalArmorPct`, `verified`) is immutable after creation; updates on runs are strictly limited to syncing `nickname` and `updatedAt`.
4. **Anti-Cheat Plausibility Bounds**:
   - `kills <= elapsedSeconds * 8 + 12`
   - `score <= kills * 18000 + waveOrStage * 6000 + 2500`
   - `maxCombo <= kills * 45 + 60`
   - `waveOrStage <= (elapsedSeconds / 3) + 4`
   - Survival runs accept only `['survival', 'coop_survival']`; Story runs accept only `['story', 'coop_story']`; Roguelike runs accept only `['roguelike', 'coop_roguelike']`.
5. **Bounded Queries & Path Hardening**:
   - All document IDs (`playerId`, `runId`) must match `^[a-zA-Z0-9_\\-]+$` and length `<= 128`.
   - All `list` queries must specify `request.query.limit != null && request.query.limit <= 50`.
   - All writes mandate `request.auth.token.email_verified == true` and strict `keys().hasAll` / `keys().hasOnly` checks.

## 2. The "Dirty Dozen" Payloads (Must All Be Rejected)
1. **Unauthenticated Write**: Create `players/uid1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Create `players/uid1` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing (Cross-User Player Write)**: User `uid1` writes `players/uid2` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection ("Ghost Field")**: Create `players/uid1` with extra `isAdmin: true` -> `PERMISSION_DENIED`.
5. **PII Injection**: Create `players/uid1` with extra `email: "a@b.com"` -> `PERMISSION_DENIED`.
6. **Oversized Callsign / Resource Poisoning**: Create `players/uid1` with 200-char `nickname` or invalid chars (`"<script>"`) -> `PERMISSION_DENIED`.
7. **Client Timestamp Forgery**: Create `players/uid1` with backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
8. **Score Tampering on Run Update**: Update `survivalRuns/run1` trying to change `score` -> `PERMISSION_DENIED`.
9. **Wrong Mode Bucket**: Create `survivalRuns/run1` with `mode: "story"` -> `PERMISSION_DENIED`.
10. **Implausible Kill-Rate Cheat**: Create `survivalRuns/run1` with `elapsedSeconds: 5, kills: 5000` -> `PERMISSION_DENIED`.
11. **Orphaned Run Without Player Profile**: Create `survivalRuns/run1` when `players/uid1` does not exist after write -> `PERMISSION_DENIED`.
12. **Unbounded Scrape Query**: List `players` or `survivalRuns` with `limit > 50` or no `limit` -> `PERMISSION_DENIED`.
