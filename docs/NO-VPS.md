# Phase 3 alternative — No VPS, official provider clouds
Review date: 2026-12-24. Architecture decision candidate, not production approval or real connection. Supersedes the proposed free VPS only if the owner accepts manual/consented task launch. No fees or external provider authentication are authorized by this note.

## Verified capabilities
- Codex Cloud supports reusable environments, GitHub repositories and cloud tasks from desktop/web/mobile, subject to workspace/seat permissions. Tasks have isolated working state; an environment and task are distinct. https://learn.chatgpt.com/docs/cloud ; https://learn.chatgpt.com/docs/environments/cloud-environments ; https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan
- Antigravity Remote Agents support personal accounts on web/mobile/CLI; attach GitHub repositories using official OAuth and individual entitlement. Exact family member quota and credit settings still require account-specific verification. https://antigravity.google/docs/remote-agents/
- Google documents `agy --remote-agent`; headless mode has its own flags, including explicit continuation. The current headless guide does not document that both modes can be composed for a third-party hosted app. Do not infer this or connect account credentials to test it. https://antigravity.google/docs/cli/reference/ ; https://antigravity.google/docs/cli/headless/
- Codex SDK starts/resumes local Codex threads from a server-side process; the app-server is a separate integration surface. A cloud task is not a public subscription-backed HTTP endpoint for custom apps. https://learn.chatgpt.com/docs/codex-sdk
- GPT subscription use through SIWC requires correct application authorization and an exclusively user-controlled runtime for requests; hosted application interest form is documented. https://openai.com/policies/sign-in-with-chatgpt-terms/ ; https://developers.openai.com/siwc/token-sharing-open-source
- Google supports remote Streamable HTTP MCP servers with OAuth. MCP connects an agent to context/tools; it does not automatically authorize arbitrary model calls or token forwarding. ChatGPT Business supports custom MCP on web. Cross-provider custom MCP compatibility, authentication and mobile surfaces are not verified for the owner's accounts, so do not expose a context endpoint or store provider credentials now. https://antigravity.google/docs/build-mcp-servers/ ; https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
- Antigravity Apps can host apps through an eligible no-cost Starter Tier. This is managed hosting, not a dedicated user-operated VM; no direct provider-runtime credential storage approved. https://antigravity.google/docs/apps/ ; https://docs.cloud.google.com/docs/starter-tier/

## Candidate architecture: user-authorized Cloud Handoff
Private AI Nexus PWA (no provider credentials) -> explicit task/handoff packet -> official Codex Cloud or Antigravity Remote Agents interface.
Each native agent works against the explicitly selected authorized repository, branch and revision. User reviews a result/diff or pastes a result back to the PWA; the other agent receives only the chosen packet after user consent. Do not automatically publish project data to a repository. Never paste confidential Business workspace material into personal Google services without separate authorization. Public AI Nexus source repository must not contain real tasks, prompts, credentials, or personal data.

Common Nexus session = application-owned task record, not a common vendor conversation ID. Keep provider task links and separate state. No raw API proxy; no token/cookie extraction; no automatically creating jobs, repeated polling, limit evasion, cross-provider fallbacks, or paid credits. Candidate UI labels: draft, ready for manual launch, awaiting imported result, reviewed, handed off. Never label unverified provider status as live. Use only synthetic data until privacy review.

Possible later extension: shared context MCP or private repo workflow. Verify both remote clients, precise owner access, authorization, audit boundaries, revocation, and mobile compatibility using synthetic data. Do not use unauthenticated publicly callable tools; do not treat MCP as model access.

## Acceptance gates
1. Owner accepts that the current no-VPS approach launches native tasks manually. If full automatic invocation is mandatory, stop until official hosted integration and entitlement evidence is obtained.
2. Build explicit, previewed, revocable handoff, official links and manually recorded results. Keep mock adapters clearly labeled. No provider login in app.
3. Test on iPhone with synthetic input, no model call. Verify links, handoffs, stored-data limits, logout, no paid fallback.
4. Owner separately confirms native Codex cloud access and AGY Remote Agents access, credits disabled on actual accounts, and approves one minimal synthetic native task per provider. No provider tokens imported; no live test performed.
5. Automated model invocation remains blocked unless a documented authorized interface, exact deployment classification, cost cap, data and security review all pass.

Existing Phase 3 VPS candidate is preserved. Existing private web mock is unchanged; no VPS or external account provisioned.
