# Yacht Labs Build Engine Audit (April 2026)

## Current flow (before this upgrade)
1. `Synthesis.tsx` accepted prompt + target output and called `generateDesignPrompt` in one LLM shot.
2. The model returned mixed architecture and file output, parsed by `[FILE: ...]` delimiters.
3. A lightweight `validateSynthesis` YES/NO check optionally triggered a second generation pass.
4. Output was saved directly to Firestore and shown in preview.

## Degradation points
- Single-shot generation mixed intent/spec/implementation, causing drift and static artifacts.
- Validation was semantic only (`YES/NO`) and did not inspect dead controls or missing handlers.
- No machine-readable source-of-truth spec existed, so repair/regeneration could hallucinate new scope.
- Preview quality depended entirely on one completion, with no deterministic static checks.
- Backend readiness and fallback behavior were not consistently represented.

## Template / prompt / rendering interaction
- Prompt templates in `gemini.ts` heavily constrained style, but were not tied to explicit route/action/data requirements.
- Rendering in Synthesis trusted parsed files and assumed interactiveness without runtime checks.
- Preview used generated `index.html` but deploy quality guardrails were minimal.

## Top 5 highest-leverage changes
1. Add a staged pipeline: intent/category -> spec -> implementation plan -> code -> validation -> repair.
2. Introduce strict machine-readable app spec as source of truth for generation + persistence.
3. Add static validation for dead buttons/forms, missing runtime logic, placeholders, and malformed index.
4. Add automated repair pass when validation fails instead of returning first broken draft.
5. Persist spec/plan/validation metadata with each build for traceability, debugging, and regression tests.

## Follow-up quality gate hardening
- Added a dedicated UI polish pass after code generation and before validation.
- Added validation checks for unstyled/browser-default UI, missing app shell, and missing interaction state styling.
- Elevated design-system requirements directly in generation prompts to target launch-ready SaaS quality by default.

## Operational reliability updates
- Updated build command to invoke merge-conflict scanning directly (`node scripts/check-merge-conflicts.mjs`) before Vite build.
- This avoids deployment failures caused by missing npm script indirection in some CI/Vercel contexts.
