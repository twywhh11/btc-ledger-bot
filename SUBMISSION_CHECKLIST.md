# SUBMISSION CHECKLIST — BTC Ledger (not submitted)

Status: **draft only — not submitted.** See `kit-check-2026-12-10.md`
for the kit run log. Do not treat this draft as an entry.

## Still missing / blocked — updated 2026-12-10 18:51 UTC

- [ ] **Solana wallet linked to the make.fun account.** The make.fun
  account @twywhh11 is signed in via GitHub (0 entries, GitHub
  linked, owner matches the repo, so no `.makefun/owner.json` is
  needed). The user says they linked the payout wallet
  8MYaYTbuQMn6z7MTqxkbGppaQayGt8ZcFMmpPYsjSzHF in their own Chrome
  and the profile shows the address (the cloud browser does not
  see it — separate session, expected). Never share a password,
  seed phrase, private key or API key; no keypair was created here.
- [x] **Practice-window run (kit `grade-local`) — RUN.**
  Variant A (PULLBACK_MIN 0.0, adopted 2026-12-10 18:51 CST)
  scored **1.002076 BTC** (final 1.015661, drawdown 1.3375%,
  5 trades ETH 2 / SOL 1 / RAY 2) on the official practice
  window, `--driver process` (Docker not installed in this VM).
  Original scored 0.985080 BTC. See `kit-check-2026-12-10.md`
  §8 and `variant-a-nopullback/RESULTS.md`.
- [ ] **Push Variant A + updated README/STRATEGY to GitHub.**
  Root `main.ts` is now Variant A, `README.md` carries the 3 live
  make.fun badges and the Variant A practice score, and
  `STRATEGY.md` describes Variant A — all local only. The GitHub
  repo still has the original (commit `ba9fc20`). Push `main.ts`,
  `README.md`, `STRATEGY.md` (and this checklist) to
  https://github.com/twywhh11/btc-ledger-bot before submitting,
  and record the new commit sha.
- [ ] **GitHub repo About.** Set the repo's About (in GitHub's web
  UI, not a file): website on make.fun and the topic `makefun`.
  Required by the kit's `repo_about` check.
- [ ] **AI session bundle.** The entry requires the AI session(s)
  that wrote the code. A real session file exists on this VM:
  the bot-writing subagent's log at
  `~/agents/agent-7d7436fc-839d-4dfb-ac01-7dbd2a3a4a54/sessions/7d7436fc-839d-4dfb-ac01-7dbd2a3a4a54.jsonl`
  (created 2026-12-10T09:17 UTC, after the competition opened,
  274 lines, 34 mentions of `main.ts`), plus the parent session
  `~/agents/agent-baedb3e9-0636-4d16-8911-c86e126fa0a3/sessions/…`.
  No bundle was produced (`bundle` was not run) and no transcript
  was fabricated. Per the kit, a Muse subagent cannot attach its
  own usage rows — the top-level agent must attach its own rows
  and the subagent's when bundling, with `--muse-usage`. A
  handed-over session would take no paid place
  (`handed_over_places` is empty), so do not submit handed-over.
- [ ] **Kit CLI submission.** Submit through the kit's CLI before
  the deadline: Fri 2026-12-11 12:00 UTC (2026-12-11 20:00 CST).
  No submission step was run for this draft. Submission needs a
  keypair / signer for the linked wallet and the bundle above.
- [ ] **No X posting needed for this bounty.** Unlike the Boost X
  bounty, this entry is the repository itself; do not post to X
  for it.

## What is already done

- [x] Original `main.ts` bot (written in this session, no copied code)
- [x] `STRATEGY.md` — own strategy write-up
- [x] `README.md` — now with the 3 live make.fun badges and the
      kit-verified protocol (local folder only; not yet pushed)
- [x] `LICENSE` — MIT (OSI-approved)
- [x] Local test harness + synthetic data + measured results
      (`test/`, `test/results.md`)
- [x] Official kit downloaded (2026-12-10) into `kit/` and
      inspected; protocol verified by reading `competition.yaml`,
      `protocol.schema.json`, `RULES.txt` — see
      `kit-check-2026-12-10.md`
- [x] Public GitHub repo exists:
      https://github.com/twywhh11/btc-ledger-bot (main, `ba9fc20`)
- [x] make.fun account @twywhh11 signed in via GitHub
- [x] No submission, no keypair, no X post
