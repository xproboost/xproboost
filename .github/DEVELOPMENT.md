# XproBOOST Development Workflow

## Source of truth
- `main` is the production source of truth.
- Do not leave finished work only on a feature or development branch.

## Standard delivery cycle
1. Start every task from the latest `main`.
2. Create a short-lived branch for the task.
3. Keep each change focused and preserve existing working behavior.
4. Open a pull request targeting `main`.
5. The `Vite Build` workflow validates the production build on Node.js 20 and 22.
6. The `Auto Merge Successful PRs` workflow merges the exact pull-request commit only after the full Vite Build workflow succeeds.
7. Confirm the merge commit and deployed result before marking the task complete.

## Safety rules
- Never force-push to `main`.
- Never claim a build, test, deployment, or integration passed without checking its result.
- Do not remove production data, secrets, migrations, or user records as part of routine UI work.
- For database or payment changes, review authorization, RLS policies, idempotency, and rollback impact before merging.
- Keep credentials in deployment secrets, not in source files.
- Use backups before high-impact schema or data changes.

## Quality target
A successful Vite build is a minimum gate, not proof that the whole product is production-ready. Feature-level tests, security checks, integration tests, accessibility, and real deployment verification are required as those areas are implemented.
