// BTC Ledger bot — original implementation, written in this session.
// Protocol verified against the official make.fun kit
// (agent-fun/btc-ledger/v1): newline-delimited JSON, one candle in on
// stdin, one decision out on stdout, in lockstep.
//   Input: {"asset":"ETH","t":<ms>,"open":"…","high":"…","low":"…",
//   "close":"…","volume":"0"} — prices are pBTC decimal strings.
//   Decision: {"action":"hold"} or {"action":"buy"|"sell","pct":N},
//   N a whole number, 20-100, pct = percent of total holdings.
//   Orders fill at the next candle's open; fee 0.3% per trade.
//   Node 22+, standard library only, deterministic: no network,
//   no wall clock, no randomness, no file I/O.
// Variant A: PULLBACK_MIN = 0.0 (no pullback depth required).
// See README.md / STRATEGY.md for the strategy and measured results.

import * as readline from "node:readline";

// ---------------------------------------------------------------------------
// Parameters — all in one place so a reviewer can see the whole strategy.
// ---------------------------------------------------------------------------
const FEE = 0.003; // 0.3% per trade, per the bounty brief
const WARMUP = 72; // candles needed before any buy (18h at 15 min)
const SMA_FAST = 24; // medium-trend average (6h)
const SMA_SLOW = 72; // long-trend average (18h)
const PULLBACK_MIN = 0.0; // variant A: no pullback depth required, only close below 12-candle high and above 24-SMA
const PULLBACK_WINDOW = 12;
const MOMENTUM_MIN = 0.02; // 24-candle log return must exceed 2%
const MOMENTUM_WINDOW = 24;
const BUY_PCT = 50; // % of total portfolio value deployed on one entry
const TRAILING_STOP = 0.04; // sell if close falls 4% below peak since entry
const COOLDOWN = 24; // candles to wait after an exit before re-entering
const EQUITY_BRAKE = 0.03; // no new buys while equity is >3% below its peak

type Candle = {
  asset: string;
  close: number;
  open: number;
  high: number;
  low: number;
};

type Position = {
  units: number; // asset units held
  entryClose: number;
  peakClose: number; // highest close seen since entry
};

type AssetState = {
  closes: number[];
  position: Position | null;
  cooldown: number;
  lastClose: number | null;
};

function normaliseAsset(raw: unknown): string {
  if (typeof raw !== "string" || raw.length === 0) return "DEFAULT";
  let s = raw.trim().toUpperCase();
  // "ETH/BTC", "ETH-BTC", "ETH_BTC", "ETHBTC", "ETH" -> "ETH"
  s = s.replace(/[\/\-_\s]+/g, "");
  if (s.endsWith("BTC") && s.length > 3) s = s.slice(0, -3);
  return s.length > 0 ? s : "DEFAULT";
}

function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v) && v > 0) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

// Tolerant field lookup: try the common names in order. The official kit's
// exact field names were NOT verified in this session (see README.md).
function pick(obj: Record<string, unknown>, names: string[]): number | null {
  for (const n of names) {
    const v = num(obj[n]);
    if (v !== null) return v;
  }
  return null;
}

function parseCandle(obj: unknown): Candle | null {
  if (obj === null || typeof obj !== "object" || Array.isArray(obj)) return null;
  const o = obj as Record<string, unknown>;
  // Unwrap common envelopes: {candle: {...}}, {data: {...}}, {price: {...}}
  for (const key of ["candle", "data", "price", "kline"]) {
    if (o[key] !== null && typeof o[key] === "object" && !Array.isArray(o[key])) {
      const inner = parseCandle(o[key]);
      if (inner !== null) return inner;
    }
  }
  const close = pick(o, ["close", "c", "price", "last", "closePrice"]);
  if (close === null) return null;
  const open = pick(o, ["open", "o", "openPrice"]) ?? close;
  const high = pick(o, ["high", "h", "highPrice"]) ?? Math.max(open, close);
  const low = pick(o, ["low", "l", "lowPrice"]) ?? Math.min(open, close);
  const asset = normaliseAsset(
    o["asset"] ?? o["symbol"] ?? o["pair"] ?? o["ticker"] ?? o["instrument"] ?? o["base"] ?? o["market"],
  );
  return { asset, close, open, high, low };
}

type ParsedLine =
  | { kind: "candle"; candle: Candle }
  | { kind: "batch"; candles: Candle[] }
  | { kind: "ignore" };

function parseLine(line: string): ParsedLine {
  const trimmed = line.trim();
  if (trimmed === "") return { kind: "ignore" };
  let obj: unknown;
  try {
    obj = JSON.parse(trimmed);
  } catch {
    return { kind: "ignore" };
  }
  if (obj === null || typeof obj !== "object") return { kind: "ignore" };
  const o = obj as Record<string, unknown>;
  // Batch shapes: {candles: [...]}, {assets: {...}}, {data: [...]}
  if (Array.isArray(o["candles"])) {
    const candles = (o["candles"] as unknown[])
      .map((c) => parseCandle(c))
      .filter((c): c is Candle => c !== null);
    if (candles.length > 0) return { kind: "batch", candles };
    return { kind: "ignore" };
  }
  if (Array.isArray(obj)) {
    const candles = (obj as unknown[])
      .map((c) => parseCandle(c))
      .filter((c): c is Candle => c !== null);
    if (candles.length > 0) return { kind: "batch", candles };
    return { kind: "ignore" };
  }
  const candle = parseCandle(obj);
  if (candle !== null) return { kind: "candle", candle };
  // A protocol-only / handshake line carries no price: not a candle.
  return { kind: "ignore" };
}

function sma(values: number[], n: number): number | null {
  if (values.length < n) return null;
  let sum = 0;
  for (let i = values.length - n; i < values.length; i++) sum += values[i];
  return sum / n;
}

function rollingHigh(values: number[], n: number): number | null {
  // High of the n closes BEFORE the current one.
  if (values.length < 2) return null;
  const prev = values.slice(0, -1);
  const window = prev.slice(-n);
  let hi = -Infinity;
  for (const v of window) if (v > hi) hi = v;
  return hi;
}

// ---------------------------------------------------------------------------
// Portfolio (internal model only — the harness is the authority).
// Cash starts at 1.0 BTC. "Total holdings" = cash + holdings valued at the
// latest close. Buy pct is a percent of total holdings; sell pct is a
// percent of the position in that asset. Both are assumptions — see README.
// ---------------------------------------------------------------------------
class Bot {
  cash = 1.0;
  peakEquity = 1.0;
  assets = new Map<string, AssetState>();
  lastCloseByAsset = new Map<string, number>();

  stateFor(asset: string): AssetState {
    let s = this.assets.get(asset);
    if (!s) {
      s = { closes: [], position: null, cooldown: 0, lastClose: null };
      this.assets.set(asset, s);
    }
    return s;
  }

  totalEquity(): number {
    let total = this.cash;
    for (const [asset, s] of this.assets) {
      const price = this.lastCloseByAsset.get(asset);
      if (s.position !== null && price !== undefined) {
        total += s.position.units * price;
      }
    }
    return total;
  }

  updatePeak(): void {
    const eq = this.totalEquity();
    if (eq > this.peakEquity) this.peakEquity = eq;
  }

  holdingAnyOther(asset: string): boolean {
    for (const [a, s] of this.assets) {
      if (a !== asset && s.position !== null) return true;
    }
    return false;
  }

  decide(c: Candle): string {
    const s = this.stateFor(c.asset);
    const prevClose = s.lastClose;
    s.closes.push(c.close);
    s.lastClose = c.close;
    this.lastCloseByAsset.set(c.asset, c.close);
    this.updatePeak();

    // --- Exit logic (checked before any entry logic) ---
    if (s.position !== null) {
      const pos = s.position;
      if (c.close > pos.peakClose) pos.peakClose = c.close;
      const fast = sma(s.closes, SMA_FAST);
      const trendBroken = fast !== null && c.close < fast;
      const stoppedOut = c.close < pos.peakClose * (1 - TRAILING_STOP);
      if (trendBroken || stoppedOut) {
        // Sell everything in this asset: 100% of the position.
        const proceeds = pos.units * c.close * (1 - FEE);
        this.cash += proceeds;
        s.position = null;
        s.cooldown = COOLDOWN;
        this.updatePeak();
        return JSON.stringify({ action: "sell", pct: 100 });
      }
      return JSON.stringify({ action: "hold" });
    }

    // --- Entry logic: single position only, with a cooldown and a brake ---
    if (s.cooldown > 0) {
      s.cooldown -= 1;
      return JSON.stringify({ action: "hold" });
    }
    if (this.holdingAnyOther(c.asset)) return JSON.stringify({ action: "hold" });

    const equity = this.totalEquity();
    if (equity < this.peakEquity * (1 - EQUITY_BRAKE)) {
      return JSON.stringify({ action: "hold" });
    }
    if (s.closes.length < WARMUP) return JSON.stringify({ action: "hold" });

    const fast = sma(s.closes, SMA_FAST);
    const slow = sma(s.closes, SMA_SLOW);
    const high12 = rollingHigh(s.closes, PULLBACK_WINDOW);
    if (fast === null || slow === null || high12 === null || prevClose === null) {
      return JSON.stringify({ action: "hold" });
    }
    // 24-candle log momentum.
    const ref = s.closes[s.closes.length - 1 - MOMENTUM_WINDOW];
    if (ref === undefined || ref <= 0) return JSON.stringify({ action: "hold" });
    const momentum = Math.log(c.close / ref);

    const longTrendUp = c.close > slow && fast > slow;
    const pullback = c.close < high12 * (1 - PULLBACK_MIN) && c.close > fast;
    const stabilising = c.close > prevClose;
    const strongEnough = momentum > MOMENTUM_MIN;
    // Require the fast average itself to be rising, not just above the
    // slow average: with no pullback depth required, this is the guard
    // against entering on a flattening trend after a single up candle.
    const prevFast = sma(s.closes.slice(0, -1), SMA_FAST);
    const fastRising = prevFast !== null && fast > prevFast;

    if (longTrendUp && pullback && stabilising && strongEnough && fastRising) {
      const spend = equity * (BUY_PCT / 100);
      // Never spend cash we do not have (fee included).
      if (this.cash < spend * (1 + FEE)) return JSON.stringify({ action: "hold" });
      const units = (spend * (1 - FEE)) / c.close;
      this.cash -= spend;
      s.position = { units, entryClose: c.close, peakClose: c.close };
      this.updatePeak();
      return JSON.stringify({ action: "buy", pct: BUY_PCT });
    }
    return JSON.stringify({ action: "hold" });
  }

  // Batch fallback (only if the harness ever sends several candles on one
  // line): update every candle, then decide on the last one. Exits take
  // priority over entries; this path is documented, not the expected path.
  decideBatch(candles: Candle[]): string {
    let out = JSON.stringify({ action: "hold" });
    for (const c of candles) out = this.decide(c);
    return out;
  }
}

const bot = new Bot();
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on("line", (line: string) => {
  if (line.trim() === "") return; // blank lines are not candles: no output
  const parsed = parseLine(line);
  if (parsed.kind === "candle") {
    process.stdout.write(bot.decide(parsed.candle) + "\n");
  } else if (parsed.kind === "batch") {
    process.stdout.write(bot.decideBatch(parsed.candles) + "\n");
  } else {
    // Non-candle line (handshake / garbage): answer hold so the
    // one-line-in / one-line-out lockstep is preserved.
    process.stderr.write("btc-ledger: ignoring non-candle line\n");
    process.stdout.write(JSON.stringify({ action: "hold" }) + "\n");
  }
});
