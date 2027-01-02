---
name: commit
description: Use when ready to stage and commit all current changes with a conventional commit message.
disable-model-invocation: true
allowed-tools: Bash(git status), Bash(git diff *), Bash(git log *), Bash(git add *), Bash(git commit *)
---

# Commit Changes

Stage the uncommitted changes by name and create a well-formed conventional commit message based on the diff.

## Step 1 — Inspect current state

Run the following in parallel:
- `git status` — see what is staged, unstaged, and untracked
- `git diff HEAD` — see all unstaged changes
- `git diff --cached` — see already-staged changes
- `git log --oneline -5` — confirm current branch and recent commit style

## Step 2 — Analyze the diff

From the combined diff, identify:
- Which parts of the codebase changed (client, server, prisma, config, tests, docs)
- The nature of the change: new feature, bug fix, refactor, test, chore, docs, style, perf
- The primary scope: the module, page, service, or domain most affected
- A concise but accurate description (what changed AND why, if apparent)

**Conventional commit format used in this repo:**
```
<type>(<scope>): <short description>

[optional body — only if the change is non-obvious]
```

**Types**: `feat`, `fix`, `refactor`, `test`, `chore`, `docs`, `style`, `perf`

**Scope examples from this repo**: `admin`, `grading`, `periods`, `export`, `docker`, `tests`, `page-header`, `defense-committees`, `controller`, `service`

**Rules for the subject line:**
- Lowercase, no trailing period
- Under 72 characters
- Use imperative mood: "add", "fix", "update", "remove", "implement" — not "added", "fixed"
- Be specific: prefer `feat(grading): add supervisor grade submission endpoint` over `feat: update grading`

**Rules for the body (include only if needed):**
- Explain *why*, not *what* (the diff shows what)
- Wrap at 72 characters

## Step 3 — Stage and commit

1. Stage each intended file by name with `git add <path>...`. Never use `git add -A` or `git add .`: this repository is public, and a stray untracked file would be published
2. Review `git diff --cached` for secrets, and confirm the file list with `git diff --cached --stat`
3. Run the commit using a heredoc to preserve formatting:

```bash
git commit -m "$(cat <<'EOF'
<type>(<scope>): <description>

<optional body>

Co-Authored-By: Claude <model_name> <noreply@anthropic.com>
EOF
)"
```

**Note**: Replace `<model_name>` with the actual model you are running as (e.g., `Opus 4.8`, `Sonnet 4.6`, `Haiku 4.5`). Check your model identity from the system context.

## Step 4 — Report

After the commit succeeds, output:

```
## Commit created

<full commit message>

Files changed: <count>
Branch: <current branch>
```

If `git commit` fails (e.g., pre-commit hook error), report the exact error and stop — do not retry or bypass hooks.
