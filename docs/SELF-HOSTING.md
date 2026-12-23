# Phase 3 · private runtime design (mock only)

## Intended topology
One owner and one dedicated VM under that owner's administrative control, with the PWA served via a private authenticated HTTPS reverse proxy. The Node service binds to 127.0.0.1:8787 only. No public model/API proxy, no multi-tenant deployment, no third-party hosted account broker. No provider credentials are used by this version. Hosting infrastructure may itself cost money; do not provision without the owner's approval.

```
Owner iPhone/PWA -> private network, HTTPS -> TLS reverse proxy
    -> 127.0.0.1:8787 Nexus (owner mode)
    -> SQLite / mock adapters (explicit handoff)
```

## Prepare only a synthetic owner-mode test
- Configure a trusted private HTTPS origin that the owner can reach. The proxy must preserve the configured HTTP Host header and terminate TLS with a valid certificate. Do not expose the Node port or rely on caller-supplied forwarding headers.
- Generate the independent Nexus access key using a cryptographically random 32-byte value encoded as base64url, for example `node -e 'console.log(require("node:crypto").randomBytes(32).toString("base64url"))'` in a private terminal. This is NOT a Google or OpenAI password, token, or API key. Never send it in chat or put it in source control, logs or command history. Use a protected environment file outside the repository or an equivalent secure local configuration.
- Set `NEXUS_ORIGIN` to the exact HTTPS origin (no path or trailing slash) and `NEXUS_OWNER_KEY` to the generated key. Set both, or startup refuses. With neither, the server is unauthenticated local-dev only unless `NEXUS_REQUIRE_OWNER=1`, which makes startup fail closed. Never connect a proxy to local-dev mode. For a deployment use the supplied systemd unit and dedicated state directory outside the source tree (`NEXUS_DATA_DIR`).
- Run as a dedicated non-root user; data directory and DB must be accessible only to that user. Limit SSH access to the owner; use private networking/firewall and keep the host patched. Disable request-body/authorization/cookie logging at the reverse proxy. No automatic snapshots/backups of future credentials. No third-party analytics.
- Configure the service manager to load the protected environment and restart the loopback process. Verify HTTPS, cookie flags, strict origin behavior, owner-only access, logout, data persistence, and PWA installation on the actual iPhone. Verify that the Node port is unreachable externally.
- Rotate the Nexus key and restart the server if access is lost. Restart invalidates all in-memory owner sessions. The owner key format is checked; strong entropy must be supplied by the operator. The global in-memory login throttle is not DDoS protection; enforce a private network and proxy limits.

## Live gate (not implemented)
Before real sign-in: user-controlled VM classification and supported region, exact provider OAuth identity and grants, private credential storage/refresh, MFA and revocation, provider agent isolation, approved workspace data transfer and privacy notices, subscription-only settings on the actual VM, and separate permission to run a minimal synthetic live turn. Never use other apps' token caches, browser cookies or unsupported endpoints. The current app has no real provider code. The database is not encrypted at rest by the app; require protected VM storage and eliminate real data from this mock release.

## Verification limits
All 22 unit/HTTP/deployment tests passed locally. The free-tier runbook and systemd template are included; actual systemd runtime, TLS proxy, cgroup filtering, VPS capacity, and iPhone behavior remain unverified. See [FREE-VPS.md](FREE-VPS.md). An optional Chromium mobile-sized smoke test is included, but the development environment lacked a functional Chromium executable, so this browser test was not completed. None of these checks verifies a real hosted deployment, iPhone Safari, provider behavior or external penetration testing. This is not a production-ready security claim.
