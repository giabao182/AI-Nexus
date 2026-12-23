# Release checklist · v0.3.0 candidate

- [x] Preserve sanitized MIT-licensed source; no private account information.
- [x] Separate deterministic mock adapters and maintain session/thread isolation.
- [x] Add explicit context preview, transcript-bound consent and handoff record.
- [x] Add optional owner authentication, session expiry and logout, origin/host checks and login throttling.
- [x] Keep live disabled, forbid paid fallback and background jobs, persist emergency stop.
- [ ] Verify actual dedicated VM eligibility, credential storage/refresh, region, privacy and provider authorization.
- [ ] Provision a private VM only with owner's cost approval; verify private TLS proxy, isolated account and actual device access.
- [ ] Implement real integrations through supported interfaces only; never a raw inference proxy or reuse of other apps' credentials.
- [ ] Verify actual runtime subscription-only settings, zero-overage and per-app caps.
- [ ] Obtain owner authorization for one minimal synthetic live test per provider.
- [ ] Verify usage attribution, revocation, stop behavior and no paid fallback in real environment.
