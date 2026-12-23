# Security policy

Mock-only development release. Never enter real provider credentials or confidential user data. Local development mode is unauthenticated and loopback-only. Optional owner mode is an authenticated synthetic runtime intended for a private network and a correctly configured TLS reverse proxy, not a public hosted service.

Owner-mode protections: generated independent owner key, hashed server-side session identifiers, HttpOnly/Secure/SameSite cookie, fixed expiry, logout revocation, bounded login attempts, strict origin/host checks, limited request bodies, restricted static routes, no API caching. Owner sessions and login throttling are in memory; restarting revokes sessions. SQLite stores synthetic transcripts in plaintext; use dedicated file permissions and protected storage. Do not treat this implementation as audited production security.

If a problem is discovered, stop affected use. Report privately to the maintainer without credentials, actual chats or personal details. Before any live release, require a separate deployment/credential security review, provider-supported revocation, agent isolation, zero-overage verification, and authorization for a minimal test. The app cannot execute live requests in this version.
