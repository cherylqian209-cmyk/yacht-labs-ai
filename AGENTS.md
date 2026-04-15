# Yacht Labs Agent Guidance

- Yacht Labs builds **product-grade web apps only** (functional, interactive, maintainable).
- The Build engine must **not** generate investor decks, launch packages, or unrelated assets.
- All complex generations must follow the staged pipeline:
  1) Product Spec → 2) Architect Plan → 3) Builder → 4) Critic Polish.
- Structured artifacts must be schema-validated before stage handoff.
- Prompt files live under `/prompts` and must stay editable for non-engineers.
- Shared quality rules must be reused from `shared-quality-bar.md` (no copy-paste drift).
- Never accept fake interactive UI or dead controls.
- If a feature cannot be fully completed, downgrade to a smaller **working** feature.
- Prefer maintainable multi-file structure over one-shot output blobs.
