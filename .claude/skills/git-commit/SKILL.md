---
name: git-commit
description: Create git branches and commits that follow Conventional Commits 1.0.0 (https://www.conventionalcommits.org/en/v1.0.0/). Use whenever the user asks to commit, make a commit, split changes into commits, write a commit message, create or name a branch, or start work on a new feature or fix in a fresh branch.
---

# Git branches and Conventional Commits

Create branches and commits for this repository. Every commit message follows
[Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/)
and is written **in English** (project rule, see `CLAUDE.md`).

## Ground rules

- Commit or push only when the user asks. Never push unless explicitly asked.
- If on `main` (or another shared branch) when asked to commit, create a branch first (see below), unless the user says to commit on the current branch.
- Never skip hooks (`--no-verify`) or bypass signing. If a hook fails, fix the cause, re-stage, and create a **new** commit (do not `--amend` a commit that was never created).
- Prefer new commits over `--amend`; amend only when the user asks.
- Never commit secrets or local files: `.env*`, `*.local.*`, `.claude/settings.local.json`, credentials, `dist/`, `node_modules/`, test artifacts. Warn the user if they ask to commit one.
- No interactive commands (`git add -i`, `git add -p`, `git rebase -i`): they are not supported.
- Stage explicit paths (`git add <path>...`). Do not use `git add -A` / `git add .` unless every change was reviewed and belongs in the commit.
- When the conversation's system reminder gives attribution lines for commits, end the message with them.

## 1. Inspect before acting

Run in parallel:

```bash
git status --short
git diff --stat
git diff --cached --stat
git branch --show-current
git log --oneline -10
```

Read the diffs of the files you are about to commit. The message must describe what the diff actually does, not what was intended.

## 2. Branches

### Naming

```
<type>/<short-kebab-case-description>
```

- `<type>` is one of the commit types below (`feat`, `fix`, `docs`, `refactor`, `chore`, ...), matching the main intent of the work.
- The description is 2 to 5 lowercase English words, kebab-case, ASCII only, no ticket noise.
- Optional issue number prefix in the description when one exists: `fix/42-cargo-stuck-on-bridge`.

Examples: `feat/training-mode`, `fix/falling-cargo-respawn`, `docs/roadmap-phase-6`, `refactor/route-generator-split`, `chore/bump-three`.

### Creating

```bash
git switch main
git pull --ff-only        # only if a remote is configured; skip otherwise
git switch -c feat/training-mode
```

If there are uncommitted changes that belong to the new work, `git switch -c <branch>` directly from the current branch carries them over; do not stash or reset them. Never delete or force-reset a branch without asking.

## 3. Commits

### Split into logical commits

One commit = one logical change that builds and passes tests on its own. When the working tree mixes several concerns (feature + unrelated refactor + docs), propose a split to the user, then stage and commit each group separately by path. Documentation updated for a feature goes in the same commit as the feature (the docs must never contradict the code).

Before committing code changes, run `npm run typecheck` and `npm test` (from a path starting with uppercase `C:\` on Windows). Do not commit a red build unless the user asks.

### Message format (Conventional Commits 1.0.0)

```
<type>[optional scope][!]: <description>

[optional body]

[optional footer(s)]
```

**Header**

- `type`: a noun, lowercase. `feat` and `fix` are mandated by the spec; the others below are the conventional set used here.
- `scope` (optional): a noun in parentheses naming the area touched, e.g. `feat(mission):`. Lowercase, one word or kebab-case.
- `!` right before the `:` marks a breaking change: `refactor(config)!: ...`.
- A colon and **one space**, then the description.
- `description`: imperative mood ("add", not "added"/"adds"), lowercase first letter, no trailing period, ideally ≤ 72 characters for the whole header.

**Types**

| Type | Use for | SemVer |
|---|---|---|
| `feat` | a new feature for the player or the user | MINOR |
| `fix` | a bug fix | PATCH |
| `perf` | a change that improves performance | — |
| `refactor` | code change that neither fixes a bug nor adds a feature | — |
| `style` | formatting, whitespace, semicolons (no behavior change) | — |
| `test` | adding or fixing tests only | — |
| `docs` | documentation only (`*.md`, comments) | — |
| `build` | build system, Vite config, dependencies (`package.json`) | — |
| `ci` | CI configuration and scripts | — |
| `chore` | maintenance that fits nothing else (assets housekeeping, tooling) | — |
| `revert` | reverts a previous commit | — |

Any type with a breaking change (`!` or `BREAKING CHANGE:` footer) means MAJOR.

**Suggested scopes for this project** (match the source folder or domain): `app`, `game`, `mission`, `driving`, `inventory`, `route`, `progression`, `dialogue`, `rendering`, `camera`, `ui`, `input`, `audio`, `config`, `art`, `assets`, `deps`, `e2e`, `gdd`, `roadmap`, `arch`. Omit the scope when the change spans many areas.

**Body** (optional)

- Starts after one blank line. Free-form paragraphs, wrapped at ~72 columns.
- Explains **what** and **why**, not how. Mention user-visible effects and reasons for trade-offs.

**Footers** (optional)

- Start after one blank line following the body (or header).
- Each footer is `Token: value` or `Token #value`, in git trailer style. Tokens use `-` instead of spaces (`Reviewed-by`, `Refs`), except `BREAKING CHANGE`.
- `BREAKING CHANGE: <description>` must be **uppercase**; `BREAKING-CHANGE` is a synonym. Use it (or `!`, or both) whenever behavior, save data, config shape or a public interface changes incompatibly.
- Common footers: `Refs: #123`, `Closes #123`, `Refs: <sha>` (for reverts).

**Reverts**

```
revert: add falling cargo on sharp turns

Refs: 6096237
```

### Examples

```
feat(mission): add bakery delivery mission
```

```
fix(driving): keep the van on the spline after a sharp turn

The lateral offset was not clamped when the spline curvature changed
abruptly, which could leave the van outside the road.
```

```
refactor(config)!: move icon sizes from ui to config/icons

BREAKING CHANGE: ICON_SIZE is no longer exported from src/ui/screens.ts;
import it from src/config/icons.ts.
```

```
docs(gdd): document training mode rules
```

```
build(deps): bump three to r18x
```

### Writing the commit

Always pass the message through a heredoc (Bash tool) so newlines and quotes survive:

```bash
git add src/game/mission/missions.ts tests/unit/missions.test.ts
git commit -F - <<'EOF'
feat(mission): add bakery delivery mission

Adds a three-stop bakery mission using the existing catalog items.
EOF
```

With the PowerShell tool, use a single-quoted here-string whose closing `'@` is at column 0:

```powershell
git commit -m @'
feat(mission): add bakery delivery mission

Adds a three-stop bakery mission using the existing catalog items.
'@
```

## 4. Verify

After committing, run `git status --short` and `git log --oneline -5` and report to the user: the branch name, each commit's hash and header, and anything left uncommitted (with the reason).

## Checklist before each commit

- [ ] Header matches `^(feat|fix|perf|refactor|style|test|docs|build|ci|chore|revert)(\([a-z0-9-]+\))?!?: [a-z].*[^.]$`
- [ ] Imperative, English, ≤ 72 characters, no trailing period
- [ ] Breaking changes flagged with `!` and/or an uppercase `BREAKING CHANGE:` footer
- [ ] Only the intended files are staged; no secrets or build output
- [ ] Typecheck and unit tests pass for code changes
- [ ] Docs touched by the change are in the same commit
