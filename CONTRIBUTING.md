# Contributing to HR University Lookup

## Development Environment

- **Bun** ≥ 1.3 (this project uses `bun:test` and `bun install`, NOT npm/yarn/pnpm/node)
- **Chrome / Edge** for testing (Manifest V3, side panel API requires Chromium 114+)
- **TypeScript** strict mode
- **Editor**: VS Code recommended (`.vscode/settings.json` 等可自行配置)

```bash
bun install
bun run dev          # Starts WXT dev server with HMR
bun test             # Runs all tests
bun run typecheck    # tsc --noEmit
```

## Branch Convention

```
main      ← protected, production-ready, only tag releases
develop   ← protected, integration branch, all features merge here first
feature/<short-desc>            ← new feature
feature/issue-<N>-<short-desc>  ← issue-driven development
hotfix/<short-desc>             ← urgent fix (merges to both main and develop)
```

**Never push directly to `main` or `develop`.** All changes must go through MR review.

## Commit Message Format

```
<type>: <concise description>

<optional body explaining why>

<optional issue refs: e.g. closes #42>
```

Types:
- `feat` — new feature
- `fix` — bug fix
- `test` — test additions/changes only
- `test+feat` — TDD: tests and implementation together
- `docs` — documentation only
- `refactor` — code restructuring without behavior change
- `chore` — tooling, dependencies, config
- `style` — formatting only

Examples:
```
feat: add 国内排名 display for Chinese universities (#28)
fix: parse LangChain serialized message format from SSE stream
test+feat: extractUniversityCandidates with TDD (16 cases)
docs: update CHANGELOG with v0.4.3 changes
```

## TDD Required

This project follows strict Test-Driven Development:

1. **RED**: Write a failing test that defines expected behavior
2. **GREEN**: Write the minimum code to make the test pass
3. **REFACTOR**: Clean up while keeping tests green
4. Run `bun test` after each step to verify

**MR will be rejected** if implementation lands without corresponding tests.

Pure functions in `lib/` should always have unit tests. DOM/React UI does not need automated tests (manually verified).

## MR Workflow

1. Branch from `develop`: `git checkout develop && git pull && git checkout -b feature/my-thing`
2. Develop with TDD; commit and push frequently
3. Create MR via GitLab UI or API: source = your branch, target = `develop`
4. **CI must pass**: `typecheck` + `bun test`
5. **AI Review must approve**: AI Bot will leave a `<!-- VERDICT: LGTM -->` comment, or describe needed changes
6. Auto-merge happens when both CI green and verdict is LGTM
7. After merge, branch is auto-deleted

If AI Review says `NEEDS_CHANGES`:
- Read the review comments
- Fix the code (maintaining TDD: add/update tests first)
- Push the fix; AI Review re-runs automatically
- Loop until LGTM

## Documentation Sync

When modifying features, update **all** related docs:

- `README.md` — user-facing feature description
- `CHANGELOG.md` — version entry with what changed
- `CLAUDE.md` — project instructions if architecture / convention changed
- `docs/BACKEND-DEPENDENCIES.md` — if backend API contract changed

Stale docs are considered a bug.

## Code Style

- TypeScript strict mode, no implicit any
- Pure functions in `lib/` (testable, reusable)
- DOM helpers in dedicated files (`lib/floating-icon.ts`, `lib/tooltip.ts`)
- Tailwind for Side Panel/Popup styling, inline style for content-script-injected UI
- Markdown rendering uses `react-markdown` + `remark-gfm`
- No `console.log` in production code (use only for debugging during dev)

## Output Style Constraint (Hard Rule)

UI must NEVER show:
- `S 级 / A 级 / B 级 / C 级 / D 级`
- `顶尖 / 重点 / 优良 / 普通 / 一般` (these tier-like adjectives)

Use HR-friendly labels instead:
- Chinese universities: `985 / 211 / 双一流 / 一本 / 二本`
- Foreign universities: `QS #X` + `对标国内 985/211/一本`

This is enforced both in plugin display logic and in hr_backend Agent prompts.

## Backend Dependencies

This plugin depends on `hr_bot/hr_backend` REST + SSE API.
See `docs/BACKEND-DEPENDENCIES.md` for the tracking table of all backend issues.

When proposing a feature that needs new backend API, file an issue on hr_backend FIRST, then implement plugin side as backward-compatible (works with both old and new API shapes).

## Questions?

- Open an issue on `hr_bot/hr_extension`
- For backend changes, open issue on `hr_bot/hr_backend`
