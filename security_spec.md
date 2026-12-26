# Security Specification — Cadence Content Studio

## 1. Data Invariants
1. **Brand Ownership**: Every `/brands/{brandId}` document must have an immutable `ownerId` equal to `request.auth.uid` on creation.
2. **PII Isolation**: `stakeholderEmails` is readable only by the brand owner and explicitly listed verified stakeholders; never exposed via blanket `isSignedIn()` reads or list queries.
3. **Master Gate**: Access to `/brands/{brandId}/visuals/{visualId}` and `/brands/{brandId}/media/{mediaId}` is derived strictly from the parent `/brands/{brandId}` document via `get()`.
4. **Tiered Identity Logic**: Brand owners can create, edit, approve, and delete brands, visuals, and media. Invited stakeholders can only update approval fields (`status`, `reviewNote`, `reviewedBy`, `reviewedAtIso`, `updatedAt`) on visuals.
5. **Media Atomicity**: Visuals with `mediaSource == "firestore"` must reference a media document that exists or is created atomically in the same batch (`existsAfter()`).
6. **Immutable Media Blobs**: `/brands/{brandId}/media/{mediaId}` documents cannot be updated after creation (`allow update: if false`).
7. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
8. **Payload Bounds**: Every string and array field is strictly bounded in size, `caption <= 2200`, `stakeholderEmails <= 20`, `dataUrl <= 850000`.

## 2. The "Dirty Dozen" Malicious Payloads (All Must Return `PERMISSION_DENIED`)
1. **Identity Spoofing on Brand Create**: `{ name: "Fake", ownerId: "other-user-uid", ... }`
2. **Shadow Field Injection**: Valid brand payload plus `{ isAdmin: true }`.
3. **Unverified Email Access**: Signed-in user with `email_verified: false` attempting to read or write a shared brand.
4. **Cross-Tenant Visual Read**: Authenticated non-owner, non-stakeholder attempting `get` or `list` on `/brands/{brandId}/visuals`.
5. **Stakeholder Privilege Escalation (Caption/Date Tampering)**: Invited stakeholder attempting to update `caption` or `postingDate` on a visual.
6. **Stakeholder Deletion Attack**: Invited stakeholder attempting `delete` on `/brands/{brandId}/visuals/{visualId}` or `/brands/{brandId}`.
7. **ID Poisoning Attack**: Attempting to write `/brands/{1500-char-id}` or `/brands/bad$id!`.
8. **Orphaned Media Pointer**: Creating a visual with `mediaSource: "firestore"`, `mediaId: "nonexistent"` outside a batch that creates the media doc.
9. **Client Timestamp Forgery**: Creating a brand/visual with `createdAt: new Date("2020-01-01")` instead of `serverTimestamp()`.
10. **Denial-of-Wallet Oversized Caption**: Visual create/update with a 50,000-character `caption`.
11. **Media Mutation Attack**: Updating an existing `/brands/{brandId}/media/{mediaId}` document.
12. **Blanket Query Scraping**: Querying `/brands` without scoping to `ownerId == uid` or `stakeholderEmails array-contains email`.
