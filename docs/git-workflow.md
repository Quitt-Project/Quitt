# quitt — Git Workflow

Rules for branches, commits and pull requests in https://github.com/Quitt-Project/Quitt.

## Branches at a glance

| Branch | What it is | Gets changes from |
|---|---|---|
| `main` | the last finished sprint; always works and can be demoed | `dev` at the end of each sprint (and hotfixes) |
| `dev` | the current sprint; all new work comes together here | feature branches through pull requests |
| `feat/...`, `fix/...`, ... | one task | is created from `dev` |

```text
feat/12-api-login ──PR──┐
fix/15-app-photo  ──PR──┼──> dev ──sprint release PR──> main
docs/16-readme    ──PR──┘
```

## Core rules

1. `main` always works. Nobody pushes to `main` directly. `main` only receives merges from `dev` (once per sprint) and hotfixes.
2. Every change gets its own branch, created from the latest `dev`.
3. A branch gets into `dev` only through a pull request (PR).
4. Every PR needs 2 approvals (both other teammates) and green CI checks (`backend` and `mobile`).
5. One branch = one task. Keep branches small and short-lived (a few days at most).

## Branch names

Format: `type/area-short-description`

- lowercase, English, words separated by hyphens
- no spaces, no umlauts, no personal names
- 2 to 4 words in the description
- if there is a GitHub issue, put its number first: `feat/12-api-login`

### Types

| Type | Use for | Example |
|---|---|---|
| `feat` | new functionality | `feat/app-receipt-form` |
| `fix` | bug fix | `fix/api-login-token-expiry` |
| `docs` | documentation only | `docs/update-overview` |
| `chore` | setup, config, dependencies, Docker | `chore/docker-compose-postgres` |
| `refactor` | restructuring code without changing behaviour | `refactor/api-entry-models` |
| `test` | adding or fixing tests | `test/api-entries` |

### Areas

| Area | Meaning |
|---|---|
| `app` | mobile client (`mobile/`, React Native + Expo) |
| `api` | backend (`backend/`, FastAPI) |
| `db` | database models and migrations |

Leave the area out when a change does not belong to one of them (for example `docs/...` or `chore/...`).

## Creating a branch

```bash
git checkout dev
git pull
git checkout -b feat/app-receipt-form
```

Always pull `dev` first, so the branch starts from the current state.

## Working on a branch

```bash
git add .
git commit -m "feat(app): add receipt form with amount and date"
git push -u origin feat/app-receipt-form
```

- Commit often, in small steps.
- Push at least once a day, so work is not only on one laptop.
- Never commit secrets: `.env` files, passwords and keys stay out of the repository.

### Commit messages

Format: `type(area): what changed`, in English, present tense, no full stop.

- `feat(api): add login endpoint`
- `fix(app): keep photo after rotating the phone`
- `docs: add git workflow`

## Keeping a branch up to date

If `dev` has changed while you were working:

```bash
git checkout dev
git pull
git checkout feat/app-receipt-form
git merge dev
```

Resolve conflicts on your branch, test, then push. Ask a teammate if a conflict is unclear; do not guess.

## Pull requests

1. Push the branch and open a PR to `dev` on GitHub (not to `main`).
2. Title in the same format as a commit message: `feat(app): add receipt form`.
3. Describe in 2 to 3 sentences what changed and how to test it. Add a screenshot for UI changes. For UI changes, also copy the accessibility checklist (below) into the description and tick it.
4. Ask both other teammates for a review. The PR needs 2 approvals.
5. Wait until the CI checks `backend` and `mobile` are green. If one fails, fix it on your branch and push again.
6. After 2 approvals and green checks, merge with "Squash and merge".
7. Delete the branch after the merge.

Not ready yet but want feedback? Open the PR as a draft.

### Review

- The reviewer runs the code or at least reads every changed file.
- Comments are about the code, not the person. Questions are welcome.
- Aim to review within one working day, so nobody is blocked.
- For UI changes, the reviewer also goes through the accessibility checklist.

### Accessibility checklist

Decision no. 25. Use it for every pull request that changes the UI (area `app`). Details and numbers: `overview_en.md`, section Accessibility. No UI change? Write "n/a".

```markdown
## Accessibility
- [ ] Every button, icon and input has a label (`accessibilityLabel`) and a role (`accessibilityRole`)
- [ ] Text contrast is at least 4.5 : 1 (large text, icons and borders at least 3 : 1)
- [ ] Tap targets are at least 44 × 44 pt
- [ ] Nothing is shown by colour alone (errors and status also have text)
- [ ] Text still fits with the largest system font size
- [ ] New screens were read once with VoiceOver or TalkBack, in a sensible order
```

## Sprint release: `dev` -> `main`

At the end of each sprint, `dev` is merged into `main`. Rule: only what can be demoed goes into `main`.

1. **Freeze.** On the last day of the sprint, no new features are merged into `dev`. Only fixes for the release are allowed.
2. **Check.** Pull `dev`, start the app and the backend, and check that the main flow works.
3. **Open the PR.** Open a PR from `dev` to `main`. Title: `release: sprint 2`. In the description, list in short what is new in this sprint (one line per merged PR or issue).
4. **Review.** The release PR also needs 2 approvals and green CI checks.
5. **Merge.** Merge with "Create a merge commit" (not "Squash and merge"), so the history of every task stays visible in `main`.
6. **Tag.** Tag the release with the sprint number:

   ```bash
   git checkout main
   git pull
   git tag sprint-2
   git push origin sprint-2
   ```

   Or on GitHub: Releases → Draft a new release → new tag `sprint-2`, target `main`.

Something is not finished at the end of the sprint? It stays out of `dev` (keep the PR open) or, if it is already in `dev` but not working, hide it or fix it before the release. It is never moved into `main` half-done.

## Hotfix

A hotfix is a fix for a bug that is already in `main` and cannot wait for the next sprint release.

```bash
git checkout main
git pull
git checkout -b fix/20-app-crash-on-start
```

1. Create the branch from `main` (not `dev`).
2. Open a PR into `main`. It needs 2 approvals and green CI checks, like any other PR.
3. After the merge, bring the fix back into `dev`, so it is not lost with the next release: open a PR from `main` to `dev` (title: `chore: merge hotfix into dev`). `dev` is protected, so this also goes through a PR.

## Do not

- push directly to `main` or `dev`
- merge feature branches directly into `main`
- delete `dev`
- use `git push --force` on `main`, `dev` or on someone else's branch
- mix several tasks in one branch
- leave a branch open for weeks
- work on a teammate's branch without asking

## Recommended GitHub settings

Set once by the repo admin under Settings in the repository.

**Default branch** (Settings → General → Default branch): `dev`. New PRs then target `dev` automatically, `git clone` checks out `dev`, and `Closes #12` in a PR description closes the issue when the PR is merged into `dev` (GitHub only does this for the default branch).

**Rulesets** (Settings → Rules → Rulesets), one for `dev` and one for `main`:

| Setting | `dev` | `main` |
|---|---|---|
| Require a pull request before merging | yes | yes |
| Required approvals | 2 | 2 |
| Required status checks | `backend`, `mobile` | `backend`, `mobile` |
| Block force pushes | yes | yes |
| Restrict deletions | yes | yes |
| Allowed merge methods | Squash | Merge commit |

Also under Settings → General: automatically delete head branches after merge.
