# Phase 3 — owner-operated free-tier deployment (mock-only)
Checked 2026-12-24. No provisioning, payment, credit purchase, provider sign-in or integration is authorized by this runbook. All steps on a real target require the operator to confirm free eligibility first. This is not an uptime promise.

## 1. Select a legitimate zero-cost target
Prefer OCI Always Free, in the owner's actual home region (Singapore preferred **if offered** and eligible). Use a dedicated instance with the Always Free label, VM.Standard.A1.Flex, 2 OCPU, 8 GB RAM, Ubuntu LTS ARM64, 50 GB boot volume, no paid add-ons, no extra snapshots or paid networking. Check all existing tenancy resources: current A1 free pool is 1,500 OCPU-hours + 9,000 GB-hours monthly (2 OCPU and 12 GB RAM continuously), eligible block volumes total 200 GB. Proposed allocation on a 31-day month is 1,488 OCPU-hours and 5,952 GB-hours, leaving little extra CPU capacity. Do not use paid trial resources just because they are covered by trial credits. Check estimated charges at each step and after provisioning; do not upgrade to Pay As You Go. If Always Free is unavailable, capacity is exhausted, costs are ambiguous, or signup asks for an unapproved card hold, stop. No artificial workloads to avoid idle-instance reclamation. A free instance may be reclaimed or unavailable; keep only synthetic data and do not promise 24/7 SLA.

Sources:
- https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
- https://www.oracle.com/cloud/free/faq/ (accurate contact information and card identity verification; temporary authorization holds possible; signup is a separate operator decision)
- https://help.openai.com/en/articles/7947663-chatgpt-and-openai-api-supported-countries-and-territories
- https://antigravity.google/docs/faq/ (Singapore and Vietnam listed; location eligibility is not approval of a specific integration)
- https://antigravity.google/docs/getting-started/?tab=cli (Linux CLI installer; direct stand-alone ARM64 CLI compatibility not verified)
- https://developers.openai.com/siwc/token-sharing-open-source/self-hosted-vms

Do not use a shared VM, public tunnels, service offered to others, account pooling, or an unsupported region. Google and OpenAI entitlements remain separate. Oracle free capacity and the exact runtime architecture must be verified on the real VM before any live work.

## 2. Private access
Create the VM with an SSH public key held only by the owner. No password SSH; avoid public SSH access where practical; initially permit only the owner's IP for bootstrap, then restrict SSH to the private network. Do not open 8787, 80, or 443 publicly. Use the provider firewall as well as the host firewall. Keep outbound connectivity for OS updates, and SSH only as permitted. Never transfer credentials for OpenAI or Google to this VM in Phase 3.

Use the operator's own personal Tailscale tailnet, no guests/subscribers, and limit access to the owner and their devices. Confirm Personal plan before enrolling devices. Install Tailscale via its official OS instructions and enroll the VM and iPhone in the same tailnet. Enable HTTPS and MagicDNS, disable Funnel access in tailnet policy, do not advertise exit-node routes or use Funnel. Review ACLs/grants rather than assuming all tailnet members are trusted. Tailscale here is a private device-to-device connection to the app, not a provider-region workaround or token broker.
- https://tailscale.com/docs/account/manage-plans/free-plans-discounts
- https://tailscale.com/docs/features/tailscale-serve
- https://tailscale.com/docs/reference/tailscale-cli/serve
- https://tailscale.com/docs/install

In the VM terminal, configure private persistent Serve while the backend is still stopped (and no unauthenticated development server is listening). This reveals the private HTTPS origin needed for the protected app configuration below:
```sh
sudo tailscale serve --bg http://127.0.0.1:8787
sudo tailscale serve status
sudo tailscale funnel status
```
Record the exact HTTPS address shown by Serve (no trailing slash), verify there is no public Funnel. Confirm the reverse proxy preserves the HTTPS hostname in the HTTP Host header; the app refuses mismatches. If actual behavior differs, stop rather than relax authentication/origin checks.

## 3. Install only the mock candidate
Use a patched Ubuntu LTS system with systemd and cgroup v2. Install Node.js 24 LTS from official distribution with verified checksums/signature for the VM architecture; provide a root-owned executable at /usr/local/bin/node. Do not run unverified remote scripts. No npm dependencies required. Use the reviewed immutable release commit, not a moving branch, from the GitHub remote. Do not deploy unreviewed changes. In a clean checkout run:
```sh
/usr/local/bin/node --version
sh scripts/preflight.sh
/usr/local/bin/node --test tests/*.test.mjs
```
Only proceed if everything passes, the VM is free-eligible, and the local port is unused.

From the verified checkout, create the dedicated nonlogin account and copy only the runtime files:
```sh
sudo useradd --system --user-group --no-create-home --shell /usr/sbin/nologin nexus
sudo install -d -m 0755 -o root -g root /opt/ai-nexus
sudo install -d -m 0700 -o root -g root /etc/ai-nexus
sudo cp -a src public /opt/ai-nexus/
sudo chown -R root:root /opt/ai-nexus
sudo chmod -R go-w /opt/ai-nexus
sudo install -m 0644 deploy/ai-nexus.service /etc/systemd/system/ai-nexus.service
```
These are first-install instructions; on upgrade review file ownership, deployed commit, and existing state instead of blindly re-running useradd. Do not copy .git, data, browser profiles, tokens or user files to the runtime.

Generate a unique 32-byte base64url **Nexus-only** access key on the owner's private terminal, not in the chat, repository, server logs or shell history. Save it in the owner's password manager. Use `sudoedit` on a new protected file:
```sh
sudo install -m 0600 /dev/null /etc/ai-nexus/owner.env
sudoedit /etc/ai-nexus/owner.env
```
File contents (replace both illustrative placeholders; do not use these values as actual credentials):
```ini
NEXUS_ORIGIN=https://YOUR-PRIVATE-TAILNET-HOST
NEXUS_OWNER_KEY=GENERATED_32_BYTE_BASE64URL_KEY
```
Generate the independent key with Node crypto in a private terminal as described in SELF-HOSTING.md. Never pass it on an HTTP URL. The environment file is root-readable only; the running dedicated process necessarily sees the key. Do not add other environment settings into this file. systemd forces owner-required mode and a private state directory regardless of file values. SQLite is only for synthetic data and is not app-encrypted.

Verify the service, then explicitly enable it:
```sh
sudo systemd-analyze verify /etc/systemd/system/ai-nexus.service
sudo systemctl daemon-reload
sudo systemctl enable --now ai-nexus
sudo systemctl status ai-nexus --no-pager
sudo ss -ltnp '( sport = :8787 )'
```
Check the service account, source read-only mount, state mode 0700, DB mode 0600, and actual per-service cgroup egress filtering (no external IP access; loopback only). systemd may not enforce IPAddressDeny everywhere. Do not claim isolation until tested on the target. No model API is included; never add provider credentials even if deployment passes.

## 4. Target acceptance tests (not yet performed)
- [ ] Confirm paid trial add-ons, estimated charges, current actual usage and auto-billing settings; cost remains zero. Stop if uncertain.
- [ ] Verify the public IP cannot reach Nexus port 8787 or a public HTTP(S) service; SSH access restricted to owner.
- [ ] Verify private HTTPS URL from the owner's iPhone and no access outside permitted tailnet.
- [ ] Verify unauthenticated `/api/status` returns 401, login works only with generated Nexus key, logout revokes session, no secret in logs. Use Safari's Add to Home Screen.
- [ ] With only synthetic prompts, switch mock providers, inspect exact handoff preview, confirm transfer, check independent threads, emergency stop and live-disabled UI.
- [ ] Verify data survives an ordinary service restart and the old owner session is revoked; confirm private Serve and app survive a VM reboot.
- [ ] Verify no provider API requests are possible from mock service and check billing dashboard again.
- [ ] Check AGY and Codex architecture/versions using only official standalone binaries with no login or inference. Do not install or execute agents as the Nexus service user. If ARM is incompatible, keep mock only and consider another compliant free x86 host; no emulation or unofficial wrapper as a workaround.
- [ ] Document result of separate actual-provider authorization and storage review. No live test under this phase.

If the free VM is unavailable/reclaimed, keep the local mock and source. Stop the app with `sudo systemctl disable --now ai-nexus`, remove private serving with `sudo tailscale serve reset` (dedicated VM only), and revoke device access in the tailnet admin console. Preserve synthetic state only when explicitly wanted. Delete cloud resources only with owner approval; verify no residual resource charges. No auto-purchase, upgrade, re-provisioning or artificial traffic.

## 5. Remaining real model release conditions
Read COMPLIANCE.md. Actual OpenAI SIWC client identity, scope/seat and per-app plan usage controls, protected credential handling and revocation on an exclusively owner-run VM must be validated. Google requires official unmodified AGY/ACP on a supported host, native login as the eligible family member and verified no AI Credits usage. No background jobs, provider token reuse, automatic failover after limits or safety refusals, or raw model API proxy. Clarify provider-specific restrictions and data permissions. Require separate owner consent for a minimal synthetic live test, with no paid fallback. A public MIT repo and an admin workspace toggle do not constitute provider approval.
