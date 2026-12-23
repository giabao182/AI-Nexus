# AI Nexus OSS · 0.4.0
A single-owner, mobile-friendly orchestration reference prototype for independent OpenAI and Google agent workflows. MIT licensed; independent of and not endorsed by either provider.

**Mock-only (Phase 3).** No provider API, OAuth tokens, paid API keys, real account or billing integration. All responses, model labels, quotas, contexts and provider threads are simulated. No credentials or messages are sent to providers, and live mode cannot be enabled by configuration.

## Run and test locally
Node.js 24+ (native SQLite, no runtime dependencies):
```sh
npm test
npm start
```
Open http://127.0.0.1:8787 on the same device. The default synthetic development server binds only to loopback, without authentication. Never expose it through a remote proxy. SQLite goes in ignored data/. Only synthetic data.

Phase 2 foundation:
- Independent mock adapters and separate provider threads; shared local conversation timeline.
- Exact context preview, consent bound to a transcript revision and destination, metadata-only handoff record.
- Optional owner-authenticated mock mode: secure session cookies, expiry, logout, rate-limited login, strict origin/host enforcement.
- Emergency stop, hard turn and simulated quota caps, no paid fallback or background jobs.

Optional Chromium mobile viewport HTTPS smoke test (requires Playwright, Chromium, OpenSSL on the test machine): `node tests/browser-smoke.cjs`. The test uses an ephemeral self-signed certificate, not a real deployment.

## Phase 3 · private cloud deployment candidate
- [Free-tier deployment runbook](docs/FREE-VPS.md): operator-owned Always Free VM, private HTTPS via Tailscale Serve (never Funnel), exact cost and region checkpoints.
- [systemd service](deploy/ai-nexus.service): explicit owner-required startup, unprivileged dedicated account, separate private SQLite state, restart on failure, loopback-only network allowance.
- [Preflight](scripts/preflight.sh): read-only host/runtime checks; no external cloud or provider calls.
- Do not deploy an unauthenticated dev server or enter real data. Read [private runtime design and deployment checklist](docs/SELF-HOSTING.md). The static demo in preview/ is a disconnected browser-local sandbox, not the backend.
- This is a deployment candidate, not a live cloud installation. No provider credentials, real model calls, cloud account creation, billing or actual device checks have been performed.

## Planned supported integration
- OpenAI: official SIWC OSS client registration and eligible plan usage. Official docs discuss owner-controlled self-hosted VMs and protected runtime storage; validate exact deployment, authorization, token handling and spend controls before real inference.
- Google: unmodified Antigravity runtime via supported ACP or headless agent invocation. No raw model proxy, no token extraction, no API-key fallback. Verify installed runtime, sign-in mode and overage settings.
- Separate provider sessions and explicit context transfer approval; no rotating accounts, pooled usage, automatic cross-provider fallback after limits or safety refusals, or implicit background operation.

See [compliance gates](docs/COMPLIANCE.md) and [release checklist](docs/RELEASE.md). This project's public source and MIT license are not provider approval or entitlement. Provider terms govern usage separately.

## Security
Never commit tokens, real account or workspace identifiers, screenshots, live credentials, actual conversations or databases. Do not expose runtime endpoints as a public service. See [SECURITY.md](SECURITY.md).
