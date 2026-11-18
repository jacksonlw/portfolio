# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase. This repo is **single-context**.

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root: the page's vocabulary (constellation, Me node, satellite, bubble, Story, gallery, star, area, illustration, style and the rest).
- **`docs/adr/`**: read ADRs that touch the area you're about to work in.
- **`docs/specs/`**: longer design specs, such as the constellation redesign.

If any of these files don't exist, **proceed silently**. The `/domain-modeling` skill creates them lazily when terms or decisions actually get resolved.

## File structure

```
/
├── GLOSSARY.md
├── docs/adr/
│   └── 0001-stories-open-over-the-constellation-at-their-own-url.md
└── src/
```

## Use the glossary's vocabulary

When your output names a domain concept (in a Task title, a refactor proposal, a hypothesis, a test name, a code comment), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary explicitly avoids (a Story is never a "case study" or "modal"; a bubble is never a "card").

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0001 (Stories open over the constellation at their own URL), but worth reopening because…_
