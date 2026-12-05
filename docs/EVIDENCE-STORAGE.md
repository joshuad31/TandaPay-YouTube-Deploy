# TandaPay Evidence Storage

**Status:** default adapter for community deployment. TandaPay operates no evidence service.  
**Related:** [Claim Procedure](CLAIM-PROCEDURE.md), [Charter](YOUTUBE-CHARTER-TEMPLATE.md), [Specification §8.1](TANDAPAY-COMPLETE-SPECIFICATION.md#81-release-architecture-hosting-evidence-and-claims-meaning).

## 1. Model

Evidence is off-chain. The contract stores claim ID, incident period, evidence hash/version and filing hash. Evidence availability never changes money, deadlines, coverage or structure.

Each deploying community chooses its backend. The shipped default is:

- client-side encryption for private items;
- a local encrypted export retained by claimant/secretary;
- a community-published URL for the permitted packet.

A community may replace it with encrypted object storage, IPFS, a community server or another adapter without changing contract code. Centralized hosting is optional; no required TandaPay backend or operated service exists.

## 2. Access

| Viewer | Default access |
|---|---|
| Claimant | Own unredacted material |
| Secretary | Unredacted review packet |
| Subgroup leaders | Charter-permitted subset |
| Every covered member | Redacted claim and permitted evidence |
| Public | Nothing unless separately authorized |

Most YouTube evidence is public/semi-public, so redaction is usually light. YouTube correspondence and revenue data are private by default and encrypted before export. Redact wallet addresses and unrelated personal data unless necessary.

The UI labels the current view. A URL is not authorization: the adapter enforces access or provides separately encrypted/redacted artifacts.

## 3. Adapter interface

```text
put(packet, accessPolicy) -> { url, manifestHash, version }
get(url, viewer, keyBundle) -> permitted files or redacted packet
list(claimId, viewer) -> versions and manifests
deleteAccess(url, viewer) -> access removal receipt
verifyManifest(manifest) -> valid | mismatch
```

The adapter never holds member signing keys. Failures are reported honestly; the UI never invents a hash, substitutes a file or implies publication succeeded.

## 4. Default flow

1. Browser separates public, redacted and private artifacts.
2. Private items are encrypted client-side with authenticated encryption; keys are shared only with authorized viewers through a community-selected channel.
3. Browser computes file hashes and a canonical manifest hash.
4. Claimant downloads an encrypted local export with manifest and recovery instructions.
5. Community publishes the permitted packet at its own URL.
6. UI verifies published bytes against the manifest before A10/A11.
7. A10 commits evidence hash/version and filing hash.
8. A11 freezes that version with review/write-up/leader-review hashes.
9. Corrections create a new version and commitment; old versions remain identifiable.

A broken URL does not erase a local export or on-chain commitment.

## 5. Manifest

Use versioned canonical JSON: sorted keys, UTF-8, no insignificant whitespace, lowercase hex hashes.

```json
{
  "claimId": "[ID]",
  "version": 1,
  "filingHash": "[hash]",
  "files": [
    {
      "name": "[safe name]",
      "hash": "[SHA-256]",
      "bytes": 0,
      "access": "claimant|secretary|leaders|covered",
      "redacted": false,
      "encrypted": true
    }
  ]
}
```

The canonicalization library is an implementation choice but must be versioned and shared by exporter/verifier. Hash the bytes actually published, not different local plaintext.

## 6. Encryption and keys

- Use a reviewed authenticated-encryption library; no custom cipher.
- Generate a random data key per packet/version.
- Wrap the data key separately for each authorized viewer's public key.
- Keep private keys in the user's wallet/device key store, never in manifests or URLs.
- Warn that lost keys cannot be recovered by TandaPay.
- Never put seeds, private keys, decrypted evidence or sensitive query strings in URLs, analytics, logs, notifications or crash reports.
- Encrypt local exports at rest and state who holds a recovery copy.

## 7. Versioning, deletion and retention

Every published version is hash-committed. Deletion removes access but never rewrites committed history. The UI shows current accessible version, committed hash/version, deletion status, mismatches and whether a local export can restore access.

The community selects retention in its charter. TandaPay promises no perpetual hosting. The chain retains the commitment, not the evidence body.

## 8. Failures

| Failure | UI behavior | Protocol effect |
|---|---|---|
| URL unavailable | Show error; offer local export | None |
| Local export unavailable | Explain recovery limits | None |
| Hash mismatch | Block review/whitelist pending verified new version | No substitution |
| Missing viewer key | Access-limited view and key help | None |
| Partial upload | Do not commit; clean up/mark unpublished | None |
| Storage deletion | Show access removed and retained history | History unchanged |
| Indexer unavailable | Read contract directly over RPC | RPC authoritative |

If review material cannot be retrieved and verified, disable A11. Missing evidence is not proof for or against a claim.

## 9. Swapping backends

Implement the same operations and configure the community provider/base URL. Keep manifest canonicalization/hashes, role-based redaction/access, local export/verification, A10/A11 fields and deletion-without-history-rewrite behavior.

No contract migration is needed: the contract stores hashes, not URLs. Record backend and retention policy in the charter/deployment record.

## 10. Responsibility

This release has no legal review. Each community is responsible for privacy, consent, retention, security and compliance choices. The repository provides software and a default pattern, not a hosted evidence service.
