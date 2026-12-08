Recommended Testing Flow
1. Set MAX_POST_AGE_HOURS=168 in .env.
2. Clear the seen posts table: docker compose run --rm watcher python -m scripts.reset_accounts_data --yes
3. Run the dry-run: make dry-run/make once
