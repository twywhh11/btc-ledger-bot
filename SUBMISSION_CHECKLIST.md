# SUBMISSION CHECKLIST — BTC Ledger (not submitted)

Status: **draft only**. None of the items below has been done.
Do not treat this draft as an entry.

## Missing prerequisites — to be confirmed / done by the user

- [ ] **make.fun account + Solana payout wallet.** Create / log in to
  a make.fun account and link a Solana wallet that can receive USDC.
  The draft author created no keypair, no wallet and no account.
  Never share a password, seed phrase, private key or API key.
- [ ] **Official kit format verified.** Download the official
  competition kit (deliberately NOT done for this draft) and verify,
  against the kit, the exact candle field names, the meaning of
  `pct` (buy = % of total holdings? sell = % of position?), whether
  lines are one asset per line or batched, and the asset universe
  (task brief says ETH/SOL/RAY; the bounty page says 14 assets).
  If any assumption in `README.md` is wrong, fix `main.ts` first.
- [ ] **Practice-window run.** Run the kit's local grader / practice
  window and record the real score. The scores in `test/results.md`
  are synthetic-window scores only — do **not** quote them as a
  practice-window score.
- [ ] **Public GitHub account + repository.** Create a public repo
  under the user's own GitHub account (OSI-approved licence — MIT
  is included here as `LICENSE`), with `main.ts` at the root, plus
  `STRATEGY.md` / `README.md` as the entry requires. No repo was
  created for this draft.
- [ ] **AI session bundle.** The entry requires the AI session(s)
  that wrote the code, bundled as the kit requires. The bundle must
  be produced from the real build session; do not fabricate one.
- [ ] **Kit CLI submission.** Submit through the kit's CLI before
  the deadline: Fri 2026-12-11 12:00 UTC (2026-12-11 20:00 CST).
  No submission step was run for this draft.
- [ ] **No X posting needed for this bounty.** Unlike the Boost X
  bounty, this entry is the repository itself; do not post to X
  for it.

## What is already done (in this folder only)

- [x] Original `main.ts` bot (written in this session, no copied code)
- [x] `STRATEGY.md` — own strategy write-up
- [x] `README.md` — how to run + explicit unverified assumptions
- [x] `LICENSE` — MIT
- [x] Local test harness + synthetic data + measured results
      (`test/`, `test/results.md`)
- [x] No submission, no account, no wallet, no GitHub repo, no X post
