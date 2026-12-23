# AI Nexus OSS
A single-user, mobile-friendly orchestration prototype for independent OpenAI and Google agent workflows. This MIT-licensed release candidate is independent of, and is not endorsed by, either provider.

**Mock-only.** All responses, model labels, quotas, context transfers and provider sessions are simulations. No provider API, authentication, account or billing integration is implemented. The release cannot execute live requests.

## Local development
Node.js 24+ (native SQLite; no package dependencies).
```sh
npm test
npm start
```
Open http://127.0.0.1:8787 on the same device. SQLite is initialized in ignored data/. The HTTP server binds only to loopback and is not authenticated for public or remote access. Never expose it directly on a VPS.

## Static demo
The preview/ directory contains a browser-local implementation; run `python -m http.server 4173 --bind 127.0.0.1 --directory preview` and visit http://127.0.0.1:4173. History stays in localStorage. The PWA assets include a manifest, icons and service worker; install on iPhone only after authenticated HTTPS hosting is prepared. Do not enter real or confidential data.

## Planned supported integration
- OpenAI: official Sign in with ChatGPT OSS client registration and eligible plan usage; self-hosted VM only after deployment and credential-storage requirements, actual account eligibility, tenant approval and no-credit configuration are verified.
- Google: unmodified Antigravity runtime through officially supported ACP or headless agent invocation; no raw model proxy, no OAuth token extraction.
- Separate provider sessions, explicit user-authorized handoff, no automatic paid fallback, no automatic use of a different provider after a safety denial, and no unattended jobs until separately authorized.

See [compliance gates](docs/COMPLIANCE.md) and [release checklist](docs/RELEASE.md). A public repo/MIT license is not a provider approval, a grant of quota, or permission for a remote hosted service. This app is not licensed to broker other users' subscriptions. Rights to use provider services are governed by their terms, independently of this code's MIT license.

## Security
Never commit client credentials, OAuth tokens, real account identifiers, workspace details, databases, screenshots, or actual user conversations. Deployments and runtime data must remain access-controlled. Open-source availability does not authorize public runtime endpoint exposure. See SECURITY.md.
