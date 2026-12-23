# Security policy

This is a mock-only development prototype, not production-ready software. Do not expose the unauthenticated loopback server to a public network or accept real provider credentials. Static browser storage is not an encrypted database; use only synthetic data.

If a problem is discovered, stop affected use immediately. Do not include secrets, account details, real conversations, or exploit instructions in public reports. Report privately to the repository maintainer once a repository is established. If a future provider integration affects provider users, comply with the provider's required incident notification process.

Before any live release, require owner-only access, HTTPS, CSRF/session controls, strict origin and authentication checks, isolation of agents from credentials, audit logging without sensitive data, provider-supported revocation, and verified shutdown on authorization, safety, quota, or billing faults. Never relax account controls to make an integration work.
