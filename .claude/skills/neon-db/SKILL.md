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
# SQL. Copy the whole line: the first -c makes the session read-only. Prisma's names need the quotes.
kp run -f ~/.config/kp/neon.env.kp -- neon psql -- -q -v ON_ERROR_STOP=1 \
  -c 'SET default_transaction_read_only = on' -c 'select count(*) from "User"'

# Ready-made read-only checks; prefer them to catalog SQL.
kp run -f ~/.config/kp/neon.env.kp -- neon inspect db --help

# Usage: compute_time_seconds, summed, / 3600 = CU-hours.
kp run -f ~/.config/kp/neon.env.kp -- neon branches list -o json
```

## Rules

1. **It is production.** Every query starts with the read-only `SET`. It stops accidents, not intent,
   and only if it is there. Leave it out only for a write the user asked for.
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

- `neon` on `PATH`.
- `kp` puts `NEON_API_KEY` and `NEON_PROJECT_ID` in the environment. Without `kp`, set the two
  yourself and drop everything before `neon`.
- The key is **project-scoped**, so it cannot delete the project. Keep it out of the repo. If it is
  missing, ask the user to add it; never ask for it in chat.

Anything else about Neon: its own
[neon-postgres](https://github.com/neondatabase/agent-skills/tree/main/skills/neon-postgres) skill,
except where it tells you to run what rule 5 forbids.
