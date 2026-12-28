---
name: neon-db
description: |
  Look inside the production Postgres on Neon: read-only SQL, row checks, table sizes, slow queries,
  and compute used against the free plan.
  Use when asked what is in the database, to run a query in Neon, why a query is slow, how much of
  Neon the site uses, or when connections fail with SQLSTATE 53000.
  Triggers: "Neon", "production data", "run this query", "duplicate accounts", "CU-hours".
---

# Neon

For code that queries the database, use `developing-backend`. This is for looking at the live one.

```bash
N=.claude/skills/neon-db/neon.sh
$N sql <<< 'select count(*) from "User";'   # Prisma's names need the double quotes
$N inspect db --help                        # ready-made read-only checks; prefer them to catalog SQL
$N branches list -o json                    # compute_time_seconds, summed, / 3600 = CU-hours used
```

## Rules

1. **It is production.** `sql` starts read-only, which stops accidents, not intent. Never turn it
   off, and never go around it with `neon psql` or `psql`.
2. **Ask before any command that creates, changes, resets or deletes.** The key can do all of that
   inside the project.
3. **Schema changes are Prisma migrations**, never SQL from here. That includes the
   `CREATE EXTENSION` some checks suggest.
4. **The rows are real people.** Prefer counts and ids. Never select session tokens, verification
   values or the token columns of `Account`, and keep names and emails out of chats, PRs and commits.
5. **Never run `connection-string`, `env pull`, `link` or `checkout`.** They print the database
   password or write it to an env file.
6. **Do not poll.** Each query keeps the compute awake for minutes of a monthly allowance.

## Reading the answers

- Statistics reset whenever the compute sleeps, which here is most of the time. `outliers`, `calls`,
  `unused-indexes` and cache rates describe the last few minutes, not normal use. Never drop an index
  on that evidence.
- A sequential scan of a small table is correct, and these tables are small.
- `53000` means the free allowance ran out, not that something broke. Nothing can connect until the
  monthly reset or an upgrade, `pg_dump` included, so a backup has to exist before then.

## Setup

- CLI: `neon`, on `PATH`.
- `NEON_API_KEY`: a **project-scoped** key from the Neon console. It cannot delete the project.
- `NEON_PROJECT_ID`: from the same project's settings.

Keep both out of the repo. If they are missing, ask the user to add them; never ask for the key in
chat.

Anything else about Neon: its own
[neon-postgres](https://github.com/neondatabase/agent-skills/tree/main/skills/neon-postgres) skill,
except where it tells you to run what rule 5 forbids.
