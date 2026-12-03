> **Grounded Docs:** Active repository specifications live in `docs/BRD.md` and `docs/SPEC.md`, with execution plans in `plans/`.

# Quill specifications

The implementation plans (`_plans-quill/`) reference two companion documents:

| Canonical name in this repo | Source document | Size |
| --- | --- | --- |
| `specs/quill_brd.md` | `Quill business requirements.md` | 37,870 bytes |
| `specs/quill_specs.md` | `Quill technical specification.md` | 70,145 bytes |

Both live in the author's `~/Downloads` folder. This checkout could not read them: macOS
denies the session access to that protected folder (`Operation not permitted`), so the two
files could not be copied here. Nothing in this repository paraphrases, reconstructs, or
invents their contents.

## What this means for implementation

- The binding rules are the ones restated in `_plans-quill/00-rules.md`,
  `_plans-quill/00-ui-engine-ref.md`, and the per-step plan files. Where a plan quotes a spec
  rule (`[QL-POS-1]`, `[NS9]`, `FR-1.3a`, …), the plan text is the contract used here.
- When the two documents become readable, drop them in as `quill_brd.md` and `quill_specs.md`
  and diff the section-level requirements against the implemented behavior in
  `_plans-quill/evidence/*/REPORT.md`. Update code and tests where the specification is
  stricter than the plan summary; never the other way round.

## Adding them

```bash
cp "/Users/huynguyen/Downloads/Quill business requirements.md" specs/quill_brd.md
cp "/Users/huynguyen/Downloads/Quill technical specification.md" specs/quill_specs.md
wc -c specs/quill_brd.md specs/quill_specs.md   # expect 37870 and 70145
```
