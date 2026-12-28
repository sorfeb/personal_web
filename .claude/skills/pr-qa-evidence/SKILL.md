---
name: pr-qa-evidence
description: |
  Attach before and after screenshots to a PR that changes what a visitor sees, so it can be reviewed
  without running the site. Use when opening or updating any PR that touches components, pages or
  styles, or when asked for evidence, proof or screenshots of a change.
---

# PR evidence

The reviewer decides from the PR page. Show the old and the new state side by side; a sentence that
says "checked" is not evidence.

## 1. Capture both builds

Build `origin/main` and the branch (`git archive <ref>` into an empty directory), and run **one**
Playwright script against both, so the two pictures differ only by the change.

- Widths: 375 and 1280. A state that exists at one width only: say so.
- Mock the API as the `e2e/` specs do. Made-up names and data only: this repo is public.
- Turn the CRT filter off, or its lines blur in a scaled picture. Mark the first-visit achievements as
  earned, or their toasts cover the page. Say in the PR what was turned off.
- Behaviour that a still cannot show, such as a controller press: a short clip of the same presses on
  both builds, with the button written on screen. Animated WebP, well under 1 MB.

## 2. Prove the fix, not only the look

Run the PR's new tests against `main` too, and put both results in a table. Quote the measured value
where there is one ("2.26:1", "volume 0"). If a test fails on `main` only because it looks for new
markup, say that; it proves less.

Take pass counts from CI, not from memory, and name flaky tests.

## 3. Host on the orphan `pr-assets` branch

Never commit pictures to the PR's branch. Add them to `pr-assets` under `pr<N>/` without touching a
checkout, and keep the earlier folders and `vercel.json`, which stops Vercel deploying that branch:

```bash
git fetch origin pr-assets
export GIT_INDEX_FILE=$(mktemp -u)
git read-tree origin/pr-assets
for f in out/*; do
  git update-index --add --cacheinfo "100644,$(git hash-object -w --no-filters "$f"),pr<N>/$(basename "$f")"
done
COMMIT=$(git commit-tree "$(git write-tree)" -p origin/pr-assets -m "pr-assets: PR <N>")
unset GIT_INDEX_FILE
git push --no-verify origin "$COMMIT:refs/heads/pr-assets"
```

Name files `<before|after>-<surface>-<state>-<width>`.

## 4. Embed

```markdown
| | Before (`main`) | After |
|---|---|---|
| **My Playlists fails, 375px** | ![](https://github.com/sorfeb/personal_web/blob/pr-assets/pr<N>/before-...png?raw=true) | ![](...) |
```

Look at every picture before posting it, then open the PR and check that they load.
