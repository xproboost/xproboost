# Database regression tests

The local Supabase workflow rebuilds a disposable database from all migrations and runs every pgTAP file in this directory. It never connects to the production Supabase project.
