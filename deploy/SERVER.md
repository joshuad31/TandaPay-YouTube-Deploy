# TandaPay HTTPS server runbook

The protocol does not depend on this server. It serves the static SPA and an optional read-only RPC proxy. Never place a deployer key, founder key, wallet secret, or evidence passphrase on the server.

## 1. Provision

Use Ubuntu LTS with 2 vCPU and 2–4 GB RAM. Create a non-root sudo user. Open only TCP 22, 80 and 443. Enable unattended security upgrades:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose-v2
sudo systemctl enable --now docker
sudo ufw allow OpenSSH
sudo ufw allow 80,443/tcp
sudo ufw enable
```

Install an SSH deploy-only key for CI/CD. Disable password authentication after verifying key login.

## 2. DNS and certificates

Point the owner-supplied domain/subdomain A record at the VPS. Set `SITE_DOMAIN=app.example.org` in `/opt/tandapay/.env`. Caddy obtains and renews Let's Encrypt certificates automatically and redirects HTTP to HTTPS. Use an email for certificate notices if desired.

## 3. Configuration

Generate `web/public/runtime-config.json` with `npm run verify:deployment`; it must contain `"mode":"viem"`, nonzero addresses, the configured RPC, deployment block and confirmation count. Mount it read-only at `/srv/runtime-config.json` through `RUNTIME_CONFIG_PATH`.

If the RPC URL contains an API key, set `RPC_UPSTREAM` to the full server-side provider URL and set the browser `rpcUrl` to `https://<domain>/rpc`. The key stays in `/opt/tandapay/.env` and is never copied into the image or repository. Set `RPC_ORIGIN`, `EVIDENCE_ORIGIN` and `CORPUS_ORIGIN` to the exact allowed HTTPS origins for CSP.

## 4. Deploy

```bash
cd /opt/tandapay
docker compose --env-file .env -f deploy/docker-compose.yml up -d --build
SITE_URL=https://app.example.org EXPECTED_CHAIN_ID=84532 node deploy/smoke.mjs
```

The active CI builds and tests only. The disabled deployment example is `deploy/github-actions-deploy.example.yml`; configure it only after hosting and deployment authorization are supplied. Rollback is `git checkout <previous-tag>` followed by the same `up -d --build` command, or deploy the previous image tag.

## 5. Change runtime configuration

Replace the mounted JSON atomically, keep it valid, then run the smoke script. No image rebuild is required. Never write secrets to this file. Caddy serves it with `Cache-Control: no-store`.

## 6. Operations

- `/healthz` must return 200.
- Hashed `/assets/*` files are immutable for one year; `index.html` is no-cache.
- The RPC proxy permits read methods only and rate-limits per IP. Wallet broadcasts never traverse it.
- Read-only monitoring holds no signing keys. The owner-approved Base Sepolia maintenance service is separate, uses only deterministic calendar/time actions after activation, and keeps its dedicated test key outside the source tree. See `deploy/tandapay-keeper.service`; production service key/funding decisions remain deferred.
- Alert destination is owner input D-13.

## 7. Troubleshooting

Check `docker compose ps`, `docker compose logs caddy`, `docker compose logs rpc-proxy`, DNS, ports 80/443, and the runtime JSON. Certificate problems are usually DNS or ports 80/443 not reachable. Do not weaken CSP or disable certificate validation to make a deployment pass.
