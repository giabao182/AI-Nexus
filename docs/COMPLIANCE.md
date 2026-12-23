# Provider compliance gates — 2026-12-24
Independent engineering assessment, not vendor approval or legal advice. Review again immediately prior to any live connection.

## OpenAI
| Gate | Finding | Status | Official source |
| --- | --- | --- | --- |
| OSS | Actual open-source client is a documented SIWC integration; use authentic application name and the official consent flow. A license or public repo is not automatic entitlement. | Candidate source only | https://developers.openai.com/siwc/token-sharing-open-source |
| Deployment | OSS docs describe local clients; remotely hosted services are directed to an interest form. The separate self-hosted VM guide documents an owner-operated VM flow. The exact one-user deployment must be classified correctly, not presented as OSS to evade private-hosted approval. | Pending | https://developers.openai.com/siwc/token-sharing-open-source/self-hosted-vms |
| Credential handling | SIWC Terms section 1 limits persistent token storage to local, user-controlled environments; section 3.1 permits an exclusively user-controlled remote runtime. The self-hosted VM guide documents protected credential transfer and refresh; Accounts and sessions explicitly describes protected self-hosted runtime storage. This supports developing an exclusively owner-controlled OSS runtime but section 1 still requires careful classification; verify the exact VM before real storage. | Documented path; actual deployment blocked | https://openai.com/policies/sign-in-with-chatgpt-terms/ ; https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions |
| Tenant and seat | Business plan use is conditioned on actual seat eligibility, tenant app authorization, user consent and limits. Check Tenant settings > External access; do not bypass organization restrictions. | Pending actual authorization | https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites |
| Charges | Business member app limit below 100% blocks use of workspace credits by that app per the help article. Set an intentionally bounded app limit and verify workspace limit and credit permissions before test. No separately billed API key, fallback, or auto top-up. | Pending actual config | same Help Center article |
| Usage | User-controlled runtime, authorized requests; not an API proxy, account pooling or limit evasion, no implicit background operation. | Design restriction | https://openai.com/policies/sign-in-with-chatgpt-terms/ |

## Google
| Gate | Finding | Status | Official source |
| --- | --- | --- | --- |
| Agent interface | Antigravity Terms section 6 permits unmodified runtime via supported interfaces including ACP, and invocation as a tool or subagent. No raw inference proxy, token extraction or harness bypass. | Documented interface | https://antigravity.google/terms/ |
| Entitlement | AI Pro and AI Ultra are distinct; use supported agent integration only. Family Sharing can include Antigravity, with shared usage limits and credits; each family member must use their own account and respect the entitlement. | Pending actual plan and region | https://antigravity.google/docs/faq/ ; https://support.google.com/googleone/answer/9004015 |
| ACP | Official CLI ACP server and native authentication describe supported interaction. Verify VM, native auth, sandbox and subscription-only guarantees before real login. | Pending | https://antigravity.google/docs/cli/acp/ |
| Data and cost | Review telemetry, model-specific logging, data transfer rights and paid overage controls. AGY CLI documents Use AI Credits (useG1Credits), off by default. Verify it is off on the actual runtime. Use only permitted data. | Pending | https://antigravity.google/docs/plans/ ; https://antigravity.google/docs/settings/?tab=cli |

## Cross-provider and deployment gates
- Keep each provider's own authorization and session state. Shared UI does not create common provider sessions or transferable allowance.
- Never transfer credentials, private workspace data, or model output to another vendor without proper authorization. User consent alone may not satisfy workplace data policy.
- Only the authorized account holder may use the runtime. No generic API access or an externally callable inference proxy.
- Fail closed on authentication/permission errors, provider warnings, spending ambiguity, safety refusals, revoked consent, or changed terms. Rate limiting pauses the job; no account rotation or automatic repeated retries.
- A successful OAuth grant is not proof a deployment complies with all terms.
- The Phase 3 deployment template applies only to synthetic data. No remote runtime has been provisioned or external provider called. Owner authentication and context approval are mock-tested only. The proposed Singapore region appears in both providers’ supported-country lists, but check actual home region, account eligibility and the exact integration terms. A regional VM must not be used to disguise location or circumvent access restrictions.
- The systemd service intentionally restricts networking to localhost where supported. The private tunnel is solely for owner access to Nexus, not for proxying provider model endpoints. Any isolation or egress changes require a separate review. See [FREE-VPS.md](FREE-VPS.md).

## Questions to resolve with providers (no secrets)
OpenAI support: https://help.openai.com/ ; interest form: https://openai.com/form/sign-in-with-chatgpt-interest/
Ask whether a genuine MIT-licensed single-user OSS mobile PWA with a dedicated user-controlled VM, operated exclusively by the same account holder and not offered as a hosted service to others, qualifies under the OSS self-hosted VM guide. Ask how section 1's credential storage rule applies to the documented VM procedure, whether separate approval is needed, and which Business authorization/credit limits must be enforced. Do not misrepresent commercial or company status.

Google Antigravity support: https://discuss.ai.google.dev/c/antigravity/64
Ask whether a personal AI Pro account using the official unmodified CLI and ACP on a dedicated VM can run the planned tasks with native sign-in, with only subscription allowance, no token extraction, no raw inference proxy, and no multi-user service. Confirm region and overage controls.
