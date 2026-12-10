# Xpro BOOST Assistant Memory and Engineering Workflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Establish a repository-backed operating memory and safe, repeatable assistant workflow without changing production application behavior.

**Architecture:** Keep `AGENTS.md` as the single repository instruction entry point. Store durable project context in `docs/project-memory/`, link existing Linear work rather than duplicating it, and validate memory integrity with a lightweight Node script in GitHub Actions. Reuse existing CI and CodeQL workflows; update only the existing CodeQL workflow where its current version/triggers are stale.

**Tech Stack:** Markdown, GitHub, GitHub Actions, Node.js 22, existing npm/Vitest scripts, CodeQL, Context7, Superpowers, Linear.

**Spec:** User-approved request on 2026-12-10 to establish Context7, GitHub project memory, GitHub/CodeQL review, Superpowers, Linear, and GitHub Actions testing.

## Global Constraints

- Preserve the existing application, data, migrations, workflows, and current `AGENTS.md` rules.
- Use the existing Supabase project and existing Linear project; do not create parallel infrastructure or duplicate tasks.
- Never put credentials, secrets, customer records, identity documents, or game-account evidence in memory files.
- Do not change production Supabase, bot secrets, webhooks, Vercel deployments, or financial records.
- Do not merge or deploy without explicit owner approval.
- Prefer existing workflows and dependencies; no paid services or new runtime dependencies.

## Review Focus

- Stale branch/PR status must be marked as a snapshot, not assumed current.
- Failed mainline CI must remain visible even when a feature PR has green checks.
- PRs and Linear tasks must be linked by exact IDs and URLs, not recreated.
- Sensitive data must never enter repository memory or analytics.
- A workflow change must not create duplicate CodeQL analyses or weaken permissions.

---

### Task 1: Repository memory and operating instructions

**Files:**
- Modify: `AGENTS.md` (append only; preserve existing rules).
- Create: `docs/project-memory/PROJECT_MEMORY.md`
- Create: `docs/project-memory/CURRENT_STATUS.md`
- Create: `docs/project-memory/NEXT_STEPS.md`
- Create: `docs/project-memory/SECURITY_RULES.md`
- Create: `docs/project-memory/CHANGELOG.md`

**Interfaces:**
- `AGENTS.md` directs assistants to read the memory files before work and update them before handoff.
- `CURRENT_STATUS.md` records evidence with dates, commit SHAs, PR IDs, and CI run links.

- [ ] Preserve and extend current repository instructions.
- [ ] Create the five focused memory documents with confirmed facts separated from open questions.
- [ ] Cross-link existing Linear issues XPR-2 through XPR-8.
- [ ] Verify all paths and links against repository state.

### Task 2: CI integrity test for project memory

**Files:**
- Create: `scripts/validate-project-memory.mjs`
- Create: `.github/workflows/project-memory.yml`

**Interfaces:**
- Script runs with Node.js built-ins only and exits nonzero if a required memory file or required section is missing.
- Workflow runs on pull requests targeting `main` and pushes to `main`; token permission is read-only.

- [ ] Implement a deterministic validator without adding npm dependencies.
- [ ] Add a minimal GitHub Actions workflow that runs the validator.
- [ ] Validate script syntax and expected failure/success behavior locally when a shell is available; otherwise use the workflow run as authoritative CI evidence.

### Task 3: CodeQL maintenance

**Files:**
- Modify: `.github/workflows/codeql.yml`

**Interfaces:**
- Keep JavaScript/TypeScript analysis and least-privilege permissions.
- Use supported CodeQL action major version v4.
- Keep PR, main push, and scheduled analysis without duplicate CodeQL workflow files.

- [ ] Update the existing CodeQL workflow in place; do not create a second CodeQL workflow.
- [ ] Confirm the workflow remains limited to read-only contents plus security-events upload and pull-request read.
- [ ] Verify CodeQL run status on the resulting branch/PR before claiming it passed.

### Task 4: Review, tracking, and handoff

**Files:**
- Modify: `docs/project-memory/CURRENT_STATUS.md`
- Modify: `docs/project-memory/CHANGELOG.md`

- [ ] Review the complete diff and ensure no unrelated files changed.
- [ ] Confirm GitHub Actions results and record exact run URLs/statuses.
- [ ] Keep all existing Linear issues; do not duplicate or close them.
- [ ] Open a draft PR only after verification; never merge or deploy.
