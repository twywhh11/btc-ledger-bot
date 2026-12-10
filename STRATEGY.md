# STRATEGY.md — BTC Ledger bot (Variant A — submitted version)

> Variant A, adopted 2026-12-10 18:51 CST by the user's choice (A: use
> Variant A and submit). The only code change from the original is
> `PULLBACK_MIN = 0.015` → `0.0` in `main.ts`: entry no longer requires
> a ≥1.5% pullback below the 12-candle high. Entry still requires the
> close below the 12-candle high and above the 24-candle SMA, a rising
> close, and 24-candle momentum > 2%. All other rules are unchanged.

Bounty: BTC Ledger: Trade 3 Assets, Keep the Most BTC, $50 USDC,
ends Fri 2026-12-11 12:00 UTC (2026-12-11 20:00 CST).
Score (per the bounty brief): final BTC × (1 − worst drawdown).
Start: 1.0 BTC paper money. Fee: 0.3% per trade.
Assets in the task brief: ETH, SOL and RAY against BTC, 15-minute candles.
Note the discrepancy: the bounty page itself says "trades 14 major crypto
assets against BTC". This bot is asset-generic — it keeps separate state
per asset name and never hard-codes a list of three — so it works on
whichever universe the harness actually sends. That is a deliberate
choice, not a claim about which universe is correct.

This write-up is my own. I did not copy, fork or reword any other
entrant's code or strategy. I did read public search summaries of other
entrants' approaches only to avoid repeating them; the design below is
different from each of them in its entry, sizing and exit combination
(see "How this differs" below).

## Idea in one paragraph

Be picky, hold one thing at a time, and let a long uptrend do the work.
The bot waits for a long trend to be established, then buys on a
confirmed trend — never at a fresh high, never into a
downtrend — holds a single concentrated position, and gets out on the
first of two hard rules (trend break or trailing stop). Most of the
time it does nothing. The score multiplies final BTC by
(1 − worst drawdown), so avoiding a deep drawdown is worth as much as
catching a rally; every rule below is there to cap the downside first.

Variant A note: the original required a ≥1.5% pullback below the
12-candle high. On the official practice window that gate fired
rarely (ETH 1, SOL 3, RAY 14 qualifying steps) and the original
scored 0.985080 BTC, below the 1.0 hold baseline. Removing the
pullback-depth requirement (still requiring close below the 12-candle
high and above the 24-SMA) raised the practice score to **1.002076
BTC** (final 1.015661, worst drawdown 1.3375%, 5 trades: ETH 2, SOL 1,
RAY 2, 0 rejected, two runs consistent), measured with the official
kit `grade-local --driver process` on 2026-12-10 18:20 CST.

## Rules (all parameters are constants at the top of main.ts)

- **Warm-up: 72 candles (18h).** No buys before 72 closes exist for an
  asset. Early candles are noise for a 72-candle average.
- **Long trend filter.** Buy only if close > 72-candle SMA **and**
  24-candle SMA > 72-candle SMA. Both must agree the trend is up.
- **Trend entry (Variant A).** Buy only if the close is below the
  high of the previous 12 candles, **but still above** the 24-candle
  SMA. No minimum pullback depth is required (`PULLBACK_MIN = 0.0`).
  That is the whole entry idea: uptrend intact, price not at a fresh
  high. The original ≥1.5% pullback requirement was removed because
  it fired too rarely on the practice window (see Variant A note
  above).
- **Stabilisation.** The latest close must be above the previous close.
  One rising close, not a falling knife.
- **Fast average rising.** The 24-candle SMA itself must be rising
  (above its previous value). With no pullback depth required, this is
  the guard against entering on a flattening trend after a single up
  candle. Measured on the practice window it changes no entry: the
  re-graded Variant A score is unchanged at 1.002076 BTC, 5 trades.
- **Momentum floor.** The 24-candle log return must exceed +2%.
  A pullback inside a flat market is not an entry; the move must have
  real strength behind it. It also means the expected move dwarfs the
  0.3% fee.
- **Single position, 50% size.** At most one asset is held at a time.
  An entry deploys 50% of total holdings (cash + holdings at latest
  closes). The other 50% stays in BTC as dry powder and as drawdown
  ballast: even if the held asset fell to zero, portfolio equity could
  not fall below ~50% from that one trade, and in practice the exits
  below trigger long before that.
- **Exit 1 — trend break.** Sell 100% of the position if the close
  falls below the 24-candle SMA. The medium trend that justified the
  trade is gone.
- **Exit 2 — trailing stop.** Sell 100% if the close falls 4% below
  the highest close since entry. This is the disaster stop; it is
  checked on every candle.
- **Cooldown: 24 candles after any exit.** No immediate re-entry into
  the same asset. This stops the bot buying straight back into the
  same falling move it just exited.
- **Equity brake: 3%.** No new buys while modelled equity is more
  than 3% below its own peak. If the portfolio is already hurting,
  the bot does not add risk.

There is deliberately **no** fast-trend exit (no EMA-cross sell, no
"take profit at +x%"). Selling on a fast cross churns through the
0.3% fee on 15-minute noise; the two exit rules above are the only
ways out.

## What the bot models internally

The bot keeps its own ledger: cash in BTC (starts 1.0), units held per
asset, entry close and peak close per position, and a peak-equity
tracker. Buy size is computed from total equity (cash + holdings at
latest closes) so an order is never sized against money it does not
have. Fills are modelled at the close price of the decision candle;
the task brief says real fills happen at the *next* candle's open, so
the internal model is an approximation — the decision logic does not
depend on the exact fill price, only the peak/trailing-stop tracking
does, and that uses closes. The test harness (`test/backtest.mjs`)
models fills at the next candle's open independently, so the reported
backtest numbers do not rely on the bot's internal approximation.

## How this differs from the other public approaches I saw in search

Public summaries I checked (to avoid copying) used, variously:
EMA16/EMA32 crossovers with a 5% trailing stop; buying 33% in each
asset on the first line; dip-buying 0.8% below a 24-candle high with
two rising closes and an EMA8/EMA21 filter; buying when above 16-
and 48-bar averages with 16-bar momentum over +1.2% and at least two
of three assets agreeing; and multi-asset rotation with
volatility-scaled stops. This bot uses none of those combinations:
its trend pair is 24/72 SMA (not EMA 16/32, 8/21 or 16/48), its entry
is a trend entry below a 12-candle high *above* the 24-SMA
with a single rising close and a 2% momentum floor (Variant A: no
minimum pullback depth; the original required ≥1.5%), it holds exactly
one asset at 50% (not 33% in each of three), and its exits are a
24-SMA trend break plus a 4% trailing stop with a 24-candle cooldown
and a 3% equity brake. The parameters and the combination are my own.

## Parameters

| Parameter | Value | Why |
|---|---|---|
| Warm-up | 72 candles | Need a full 72-SMA before judging trend |
| SMA fast / slow | 24 / 72 | 6h vs 18h trend alignment |
| Pullback | None required (0.0); close below 12-candle high, above 24-SMA | Enter on confirmed trend, not at a fresh high |
| Momentum floor | 24-candle log return > 2% | Strength + fee cover |
| Buy size | 50% of total holdings | Concentrated, but half stays in BTC |
| Trailing stop | 4% below peak since entry | Disaster stop |
| Trend-break exit | Close < 24-SMA | Medium trend gone |
| Cooldown | 24 candles after exit | No instant re-entry |
| Equity brake | No buys >3% below equity peak | Do not add risk while hurting |

## What I tested

Local harness only — see `test/results.md`. Synthetic 15-minute
candles (deterministic, generated by `test/generate.mjs`, no real
market data, no official kit data): a rally window, a flat window,
a crash window and a mixed rally-then-crash window, 288 candles per
asset per window, interleaved ETH/SOL/RAY. The harness checks one
valid decision per input line, simulates fills at the next candle's
open with the 0.3% fee, and reports final BTC, worst drawdown and
score = final × (1 − drawdown) per window. Results are recorded
honestly in `test/results.md`, including windows where the bot loses
or does nothing.

**Official kit practice window (Variant A, measured 2026-12-10
18:20 CST, `grade-local --driver process`): score 1.002076 BTC,
final 1.015661 BTC, worst drawdown 1.3375%, 5 trades (ETH 2, SOL 1,
RAY 2), 0 rejected, two runs consistent. Original (PULLBACK_MIN
0.015) measured the same way: 0.985080 BTC, 2 RAY trades. The kit's
momentum baseline scored only 0.620892. Synthetic windows for
Variant A (see `variant-a-nopullback/synthetic-results.md`): rally
1.110071 (11 trades), flat 0.941953 (12 trades), crash 0.985519
(5 trades), mixed 1.023417 (4 trades).**

**Risk note (honest): Variant A won on the practice window, which
was a rising market, but it trades more and loses on synthetic flat
(0.942 vs original 1.000) and slightly on synthetic down (0.986 vs
0.991). A practice score above hold does not guarantee the final
window (2026-12-11 12:15Z–12-14 12:00Z) wins; its outcome depends
on unknown final-window market direction.**

## Known limitations (honest)

1. The exact candle field names, the meaning of "pct" (percent of
   total holdings vs percent of position), and whether lines are
   one asset per line or batched, were **not verified** against the
   official kit — the kit was deliberately not downloaded. The parser
   is tolerant (see README.md) and the assumptions are written down
   there; they must be verified before submission.
2. The bounty page says 14 assets; the task brief says ETH/SOL/RAY.
   The bot handles any asset names generically, but if the harness
   sends 14 assets the single-position rule means it will only ever
   hold the first qualifying one — that is a deliberate conservatism,
   and it may leave opportunity on the table.
3. A 72-candle warm-up means the bot is flat for the first 18 hours
   of any window. On a short window that is a real cost.
4. Synthetic backtests are not evidence about real candles. A
   pullback entry that works on a smooth synthetic rally can be
   whipsawed by real 15-minute noise; the trailing stop and equity
   brake are the mitigations, not a guarantee.
5. Variant A trades more often than the original (5 vs 2 trades on
   the practice window; 12 vs 0 on synthetic flat). In a flat or
   choppy final window the extra 0.3%-fee trades can drag the score
   below hold, as the synthetic flat window shows (0.942).
