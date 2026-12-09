# Owner decisions — TandaPay Base Sepolia test checkpoint

**Effective:** December 4, 2026  
**Authority:** owner message agreeing the testnet checkpoint with ChatGPT. This record supersedes conflicting D-1–D-13 recommendations. Blockers apply only to the stage that needs them.

**December 8, 2026 addendum — DAI profile:** Joshua selected DAI for the new build: “Just use DAI so we don't have to constantly keep going over and over and over this.” The new payment profile is DAI with 18 decimals. The historical `TestToken`/tUSD six-decimal checkpoint above remains evidence only; it is not migrated or reinterpreted. Local verification uses the labelled 18-decimal `DaiTestToken`/tDAI fixture. No verified public-testnet DAI address is asserted by this addendum.

## Decisions

1. **Network:** Base Sepolia, chain ID **84532**. Production network remains deferred.
2. **Token:** repository `contracts/test/TestToken` (`tUSD`, six decimals) for initial testing. Test tokens may be generated and distributed to clearly labelled test accounts. Production stablecoin remains deferred.
3. **Deployment account:** dedicated test-only account. A plaintext private key is approved only in a local file outside the repository, GitHub, browser bundles, records and logs. It must be mode `0600`. Personal/production keys are forbidden. The tooling exception is limited to chain 84532 through `PRIVATE_KEY_FILE`; production restrictions remain unchanged.
4. **Test ETH:** verify the dedicated account on Base Sepolia 84532, not Ethereum Sepolia. If funding is on another network, report the exact address/network issue and smallest corrective action.
5. **RPC:** initially `https://sepolia.base.org`, chain ID 84532, ETH, explorer `https://sepolia.basescan.org`. Verify `eth_chainId` before signing/broadcasting. Use bounded requests, polling and rate-limit retries. No paid RPC is required initially. Ethereum-mainnet Flashbots RPC is unrelated.
6. **D-8 calendar authority — resolved:** any community member may extend the calendar. No vote, secretary or deployer permission. Existing months are immutable; additions are contiguous and exactly derived from the established timezone/calendar rules. Broad duration checks or accepting caller-chosen timestamps are insufficient. Ordinary-member access, exact-date rejection and deployer-independent maintenance must be tested.
7. **D-9 automation — resolved:** automatic maintenance with manual fallback. Due transitions and correctly validated future months are processed automatically. Any member can trigger the same contract-validated actions if the service stops. Automation has no authority over claims, governance, recipients, funds or deadlines. Base Sepolia automation uses the dedicated test account and test ETH; production funding/key handling remains deferred.

## General authorization principle

Routine maintenance that deterministically executes established rules is permissionless. Controls remain for assigned governance roles, rights/rule changes, claim decisions, fund redirection and consensus bypasses.

## Authorization and stop conditions

- Authorized: implementation, local validation and Base Sepolia test deployment with test funds.
- Not authorized: mainnet, real funds, infrastructure purchases, website/repository publication or HTTPS deployment without the relevant later input.
- Explorer API access is needed only if source verification is attempted.
- Hosting/domain/DNS/certificate details are needed only for HTTPS.
- GitHub/server access is needed only for publication or CI/CD.
- Monitoring destination is needed only for alerts.
- Production chain/token/community parameters and explicit approval are needed only before mainnet.

Never mark an unperformed check as passed.

## Version 1.0 population limit

The latest owner instruction authorizes **MAX_MEMBERS = 70** and **MAX_SUBGROUPS = 17**, superseding earlier 256/110-member implementation targets. The Windows copy now follows that VM checkpoint. Bounded bootstrap remains required; the legacy initializer is deprecated. Production deployment acceptance remains pending.
