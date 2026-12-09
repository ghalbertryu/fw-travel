# Security Specification & Payload-First TDD

## 1. Data Invariants
1. A `UserProfile` document at `/users/{userId}` contains PII (`email`) and may only be read or written by `request.auth.uid == userId`.
2. A `Trip` document at `/trips/{tripId}` must have an immutable `ownerId` matching the creator's `request.auth.uid`, and `request.auth.uid` must be present in `memberIds` (bounded `1..10`).
3. Every `TripDay` (`/trips/{tripId}/days/{dayId}`) and `ItineraryItem` (`/trips/{tripId}/items/{itemId}`) must verify parent membership via `get(/databases/$(database)/documents/trips/$(tripId)).data.memberIds`.
4. An `ItineraryItem` cannot exist without referencing a valid `dayId` inside the same trip (`exists(/databases/$(database)/documents/trips/$(tripId)/days/$(incoming().dayId))`).
5. A non-member can only join `/trips/{tripId}` by supplying `lastJoinedCode` matching the trip's active 8-character `inviteCode` and an existing `/tripInvites/{inviteCode}` document, appending only their own `request.auth.uid` to `memberIds`.
6. All `createdAt` and `updatedAt` timestamps must strictly equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /trips/trip1` with `auth = null` -> DENIED.
2. **PII Cross-User Read**: `GET /users/victimUid` as `attackerUid` -> DENIED.
3. **Owner Spoofing on Trip Create**: `CREATE /trips/trip1` with `ownerId = "victimUid"` as `attackerUid` -> DENIED.
4. **Shadow Field Injection on Trip**: `CREATE /trips/trip1` with extra field `isAdmin: true` -> DENIED (`hasOnly` check).
5. **Blanket List Scraping**: `LIST /trips` without `where('memberIds', 'array-contains', uid)` -> DENIED (`allow list` requires `request.auth.uid in resource.data.memberIds`).
6. **Oversized ID Poisoning**: `CREATE /trips/<1500-char-id>` -> DENIED (`isValidId` max 128 chars).
7. **Invite Code Enumeration**: `LIST /tripInvites` -> DENIED (`allow list: if false`).
8. **Blind Trip Join Without Secret Code**: `UPDATE /trips/trip1` adding `attackerUid` to `memberIds` without matching `lastJoinedCode == existing().inviteCode` -> DENIED.
9. **Immortal Owner Hijack**: `UPDATE /trips/trip1` changing `ownerId` from `ownerUid` to `attackerUid` -> DENIED.
10. **Client Timestamp Forgery**: `CREATE /trips/trip1/items/item1` with `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> DENIED.
11. **Orphaned Item Injection**: `CREATE /trips/trip1/items/item1` with nonexistent `dayId: "ghost-day"` -> DENIED (`exists` check on parent day).
12. **Oversized Notes DoS**: `CREATE /trips/trip1/items/item1` with `notes` > 2000 chars -> DENIED.
