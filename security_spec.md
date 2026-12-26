# Security Specification — Real Dhaka City

## 1. Data Invariants
1. Every document under `/users/{userId}` can only be read, created, or updated by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. Every game save under `/users/{userId}/saves/{saveId}` requires an existing parent `/users/{userId}` document (Master Gate) and `ownerId == request.auth.uid`.
3. `createdAt` and `uid` / `ownerId` are immutable after creation.
4. `updatedAt` must always equal `request.time` (server timestamp).
5. All document IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` characters.
6. All strings have strict `.size()` bounds and arrays have strict `.size() <= MAX` bounds plus first-element type validation when non-empty.
7. No blanket `allow list` or `allow read: if isSignedIn()` rules exist anywhere.
8. Shadow/ghost fields are rejected on both create (`hasOnly`) and update (`affectedKeys().hasOnly`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/users/alice`.
2. Cross-user read of `/users/alice` by authenticated user `bob`.
3. Cross-user read/list of `/users/alice/saves/main` by `bob`.
4. Unverified email user writing `/users/alice`.
5. Identity spoofing: `bob` creating `/users/bob` with `uid: "alice"`.
6. Shadow field injection: `alice` creating `/users/alice` with extra field `isAdmin: true`.
7. Client timestamp spoofing: `alice` creating `/users/alice/saves/main` with `updatedAt: "2020-01-01"`.
8. Oversized money cheat: `alice` updating save with `money: 999999999999`.
9. Oversized array DoW: `alice` updating save with 500 strings in `completedMissions`.
10. ID poisoning: `alice` writing `/users/alice/saves/` with a 200-char doc ID containing spaces/symbols.
11. Immutable field mutation: `alice` updating `ownerId` or `createdAt` on an existing document.
12. Orphaned save creation: creating `/users/alice/saves/main` when parent `/users/alice` does not exist.
