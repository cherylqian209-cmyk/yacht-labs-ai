# Next App Router Migration Notes

## What changed

- **Runtime scripts standardized to Next.js App Router**
  - `package.json` scripts now use `next dev`, `next build`, and `next start` as the canonical runtime commands.
  - Vite remains in dependencies for legacy assets but is no longer the primary execution path.

- **Think handoff contract replaced with strict JSON BuildSpec**
  - `src/lib/thinkState.ts` now exports a strict `BuildSpec` contract and deterministic helpers:
    - `validateBuildSpec`
    - `inferMissingSpecFields`
    - `parseThinkJson`
    - `serializeBuildSpec`
  - The old string-first PRODUCT SPEC handoff was replaced by machine-readable JSON as the primary interface.

- **Scaffold-first build groundwork added**
  - Added `src/lib/scaffolds.ts` with registry-driven scaffold families:
    - SaaS dashboard
    - AI workspace
    - Marketplace
    - Internal ops tool
    - Landing + demo
    - CRM/pipeline
  - `src/lib/buildEngine.ts` now selects scaffold families deterministically before builder prompting.

- **API surface consolidation toward `app/api/*`**
  - Added App Router route handlers:
    - `app/api/think/chat/route.ts`
    - `app/api/think/design-prompt/route.ts`
  - Shared LLM request logic moved into `lib/think-api.ts`.

- **Validator expansion**
  - Added static checks for:
    - missing routes
    - dead CTA bindings
    - broken primary workflow signals

- **Studio cleanup started**
  - Extracted project loading and upgrade/payment actions from `Studio.tsx` into:
    - `src/pages/studio/useStudioProjects.ts`
    - `src/pages/studio/useUpgradeAction.ts`

## What was removed or deprecated

- `server.ts` is no longer referenced by default runtime scripts.
- Legacy API handlers in `api/think/*` are now superseded by `app/api/think/*` handlers and should be removed once downstream callers are fully migrated.

## Why this approach

- Improves determinism by selecting scaffold family before implementation fill.
- Reduces architecture drift across competing runtimes.
- Strengthens build reliability by validating structured inputs and route/state realism before deploy.
- Preserves useful existing build validation logic and extends it with route/CTA/workflow quality checks.
