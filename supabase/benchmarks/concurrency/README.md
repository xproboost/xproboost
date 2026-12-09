# Local-only concurrency benchmark

These scripts are intentionally stored outside `supabase/tests` because they are
`pgbench` inputs/fixtures, not pgTAP test files. The Supabase CLI discovers SQL
files under `supabase/tests` and executes them with pg_prove; pgbench variables
such as `:client_id` are not valid in that runner.

## Safety

- Run only against a disposable local Supabase database created by this repository.
- Never point pgbench or psql at the production project.
- The setup script creates a temporary fixture table and a synthetic auth user,
  role, bot user, and wallet. Reset the local database after the run.
- The race script issues concurrent withdrawal requests against the same
  synthetic wallet. Review the RPC behavior and result rows before interpreting
  the benchmark.

## Example

```sh
supabase start
supabase db reset
psql "$LOCAL_DB_URL" -v ON_ERROR_STOP=1 -f supabase/benchmarks/concurrency/wallet_withdrawal_setup.sql
pgbench "$LOCAL_DB_URL" -n -c 2 -j 2 -t 1 \
  -D client_id=client_a -f supabase/benchmarks/concurrency/wallet_withdrawal_race.sql
```

For a true two-client race, invoke pgbench twice concurrently with distinct
`client_id` values, each pointed at the same disposable local database.
Inspect `public.wallet_concurrency_test_results`, then run
`supabase db reset` to discard the fixture.
