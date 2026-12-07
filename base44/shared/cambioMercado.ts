import { secrets } from "base44:runtime";

export const CODES = [
  "USD", "EUR", "GBP", "CHF", "CAD", "AUD", "JPY", "CNY", "ARS", "CLP",
  "MXN", "UYU", "AED", "SGD", "HKD", "NZD", "SEK", "NOK", "DKK", "ZAR",
];

export const TICKER_CODES = ["USD", "EUR", "GBP", "CHF", "CNY"];

const CACHE_MS = 15000;
const STALE_MS = 5 * 60 * 1000;
let cache = { at: 0, data: null };

const spDateParts = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type)?.value || "";
  return { year: get("year"), month: get("month"), day: get("day"), weekday: get("weekday") };
};

const shiftDate = (daysAgo) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return { iso: `${y}-${m}-${day}`, bcb: `${m}-${day}-${y}` };
};

const marketOpen = () => {
  const { weekday } = spDateParts();
  return weekday !== "Sat" && weekday !== "Sun";
};

const REQUEST_HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; VillelaExchange/1.0)",
  Accept: "application/json",
};

const readSecret = (name) => {
  try {
    return secrets.get(name) || "";
  } catch (error) {
    return "";
  }
};

const fetchAwesomeLast = async () => {
  const pairs = CODES.map((code) => `${code}-BRL`).join(",");
  const response = await fetch(`https://economia.awesomeapi.com.br/json/last/${pairs}`, {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`AwesomeAPI ${response.status}`);
  return response.json();
};

const mapAwesome = (json) => {
  const rates = {};
  for (const code of CODES) {
    const raw = json?.[`${code}BRL`];
    if (!raw) continue;
    rates[code] = {
      code,
      name: raw.name,
      bid: Number(raw.bid),
      ask: Number(raw.ask),
      high: Number(raw.high),
      low: Number(raw.low),
      varBid: Number(raw.varBid),
      pctChange: Number(raw.pctChange),
      timestamp: new Date(Number(raw.timestamp || Date.now() / 1000) * 1000).toISOString(),
    };
  }
  return rates;
};

const fetchOpenEr = async () => {
  const response = await fetch("https://open.er-api.com/v6/latest/USD", {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`open.er-api ${response.status}`);
  const json = await response.json();
  const table = json?.rates || {};
  const brl = Number(table.BRL);
  if (!brl) throw new Error("open.er-api sem BRL");
  const now = new Date().toISOString();
  const rates = {};
  for (const code of CODES) {
    const quote = Number(table[code]);
    if (!quote) continue;
    const mid = brl / quote;
    rates[code] = {
      code,
      name: code,
      bid: mid,
      ask: mid,
      high: mid,
      low: mid,
      varBid: 0,
      pctChange: 0,
      timestamp: now,
    };
  }
  return rates;
};

const fetchFallbackRates = async () => {
  const key = readSecret("FX_API_KEY");
  if (!key) return {};
  const codes = ["USD", "EUR", "GBP"];
  const results = await Promise.allSettled(
    codes.map((code) =>
      fetch(`https://api.twelvedata.com/price?symbol=${code}/BRL&apikey=${key}`, {
        headers: REQUEST_HEADERS,
        signal: AbortSignal.timeout(10000),
      }).then((res) => (res.ok ? res.json() : null))
    )
  );
  const rates = {};
  results.forEach((result, index) => {
    const code = codes[index];
    const price = Number(result.status === "fulfilled" ? result.value?.price : NaN);
    if (!Number.isFinite(price) || price <= 0) return;
    rates[code] = {
      code,
      name: code,
      bid: price,
      ask: price,
      high: price,
      low: price,
      varBid: 0,
      pctChange: 0,
      timestamp: new Date().toISOString(),
    };
  });
  return rates;
};

export async function fetchPtax(code) {
  for (let i = 0; i < 8; i += 1) {
    const { bcb } = shiftDate(i);
    const url =
      `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/` +
      `CotacaoMoedaDia(moeda=@moeda,dataCotacao=@dataCotacao)?@moeda='${code}'&@dataCotacao='${bcb}'` +
      `&$format=json&$select=cotacaoCompra,cotacaoVenda,dataHoraCotacao,tipoBoletim`;
    try {
      const response = await fetch(url, { headers: REQUEST_HEADERS, signal: AbortSignal.timeout(9000) });
      if (!response.ok) continue;
      const json = await response.json();
      const list = json?.value || [];
      if (!list.length) continue;
      const last = list[list.length - 1];
      return {
        compra: Number(last.cotacaoCompra),
        venda: Number(last.cotacaoVenda),
        date: last.dataHoraCotacao,
        boletins: list.length,
      };
    } catch (error) {
      continue;
    }
  }
  return null;
}

export async function fetchPtaxHistory(code, days) {
  const initial = shiftDate(Math.min(days, 365));
  const final = shiftDate(0);
  const url =
    `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/` +
    `CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)` +
    `?@moeda='${code}'&@dataInicial='${initial.bcb}'&@dataFinalCotacao='${final.bcb}'` +
    `&$format=json&$select=cotacaoCompra,cotacaoVenda,dataHoraCotacao`;
  try {
    const response = await fetch(url, { headers: REQUEST_HEADERS, signal: AbortSignal.timeout(12000) });
    if (!response.ok) return [];
    const json = await response.json();
    return (json?.value || []).map((item) => ({
      date: item.dataHoraCotacao,
      value: Number(item.cotacaoVenda),
    }));
  } catch (error) {
    return [];
  }
}

export const INTRADAY_INTERVALS: Record<string, string> = {
  "1m": "1m",
  "5m": "5m",
  "15m": "15m",
  "30m": "30m",
  "1h": "60m",
};

const INTRADAY_MINUTES: Record<string, number> = {
  "1m": 1,
  "5m": 5,
  "15m": 15,
  "30m": 30,
  "1h": 60,
};

// Últimas cotações (ticks) da AwesomeAPI: mesma fonte do resto do app e cobre
// moedas que não têm par negociado no Yahoo Finance (ARS, CLP, AED...).
const fetchAwesomeTicks = async (code: string, count: number) => {
  const url = `https://economia.awesomeapi.com.br/json/${code}-BRL/${count}`;
  let response = await fetch(url, { headers: REQUEST_HEADERS, signal: AbortSignal.timeout(12000) });
  // 429 = limite de acessos: uma nova tentativa curta resolve a maioria dos casos.
  if (response.status === 429) {
    await new Promise((resolve) => setTimeout(resolve, 800));
    response = await fetch(url, { headers: REQUEST_HEADERS, signal: AbortSignal.timeout(12000) });
  }
  if (!response.ok) throw new Error(`AwesomeAPI ticks ${response.status}`);
  const json = await response.json();
  const list = Array.isArray(json) ? json : [];
  return list
    .map((item) => ({
      ts: Number(item.timestamp) * 1000,
      bid: Number(item.bid),
      high: Number(item.high),
      low: Number(item.low),
    }))
    .filter((tick) => Number.isFinite(tick.ts) && Number.isFinite(tick.bid) && tick.bid > 0)
    .sort((a, b) => a.ts - b.ts);
};

// Agrupa os ticks em candles do intervalo pedido (1m, 5m, 15m, 30m, 1h).
const bucketTicks = (ticks: Array<{ ts: number; bid: number; high: number; low: number }>, minutes: number) => {
  const size = minutes * 60 * 1000;
  const buckets = new Map<number, { date: string; value: number; open: number; high: number; low: number; close: number }>();
  for (const tick of ticks) {
    const key = Math.floor(tick.ts / size) * size;
    const high = Number.isFinite(tick.high) && tick.high > 0 ? tick.high : tick.bid;
    const low = Number.isFinite(tick.low) && tick.low > 0 ? tick.low : tick.bid;
    const current = buckets.get(key);
    if (!current) {
      buckets.set(key, {
        date: new Date(key).toISOString(),
        value: tick.bid,
        open: tick.bid,
        high: Math.max(high, tick.bid),
        low: Math.min(low, tick.bid),
        close: tick.bid,
      });
      continue;
    }
    current.high = Math.max(current.high, high, tick.bid);
    current.low = Math.min(current.low, low, tick.bid);
    current.close = tick.bid;
    current.value = tick.bid;
  }
  return Array.from(buckets.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, candle]) => candle);
};

// Intraday (1m a 1h) vem do Yahoo Finance: único endpoint gratuito com candles curtos.
const fetchYahooIntraday = async (code: string, yahooInterval: string) => {
  const path = `/v8/finance/chart/${code}BRL=X?interval=${yahooInterval}&range=1d&includePrePost=false`;
  // Dois hosts do Yahoo: o limite de acessos é por host, então alternar ajuda.
  const hosts = ["https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"];
  let response = null;
  for (const host of hosts) {
    response = await fetch(`${host}${path}`, { headers: REQUEST_HEADERS, signal: AbortSignal.timeout(12000) });
    if (response.ok) break;
    if (response.status !== 429) throw new Error(`Yahoo Finance ${response.status}`);
  }
  if (!response || !response.ok) throw new Error(`Yahoo Finance ${response?.status || "sem resposta"}`);
  const json = await response.json();
  const result = json?.chart?.result?.[0];
  const stamps: number[] = result?.timestamp || [];
  const quote = result?.indicators?.quote?.[0] || {};
  const points: Array<{ date: string; value: number; open: number; high: number; low: number; close: number }> = [];
  stamps.forEach((stamp, index) => {
    const close = Number(quote.close?.[index]);
    if (!Number.isFinite(close) || close <= 0) return;
    const rawOpen = Number(quote.open?.[index]);
    const open = Number.isFinite(rawOpen) && rawOpen > 0 ? rawOpen : close;
    const rawHigh = Number(quote.high?.[index]);
    const rawLow = Number(quote.low?.[index]);
    const high = Number.isFinite(rawHigh) && rawHigh > 0 ? Math.max(rawHigh, open, close) : Math.max(open, close);
    const low = Number.isFinite(rawLow) && rawLow > 0 ? Math.min(rawLow, open, close) : Math.min(open, close);
    points.push({ date: new Date(stamp * 1000).toISOString(), value: close, open, high, low, close });
  });
  return points;
};

type HistoryPoint = { date: string; value: number; open: number; high: number; low: number; close: number };

// Cache curto por moeda/intervalo: os provedores gratuitos limitam acessos (429).
const INTRADAY_CACHE_MS = 60000;
const intradayCache = new Map<string, { at: number; points: HistoryPoint[] }>();

// Ticks da AwesomeAPI (mesma fonte do app) primeiro — cobre todas as moedas —
// e o Yahoo Finance como reserva. Assim os períodos curtos nunca ficam vazios.
export async function fetchIntraday(code: string, interval: string) {
  const yahooInterval = INTRADAY_INTERVALS[interval];
  const minutes = INTRADAY_MINUTES[interval];
  if (!yahooInterval || !minutes) throw new Error("intervalo intradiário inválido");

  const key = `${code}:${interval}`;
  const cached = intradayCache.get(key);
  if (cached && Date.now() - cached.at < INTRADAY_CACHE_MS && cached.points.length >= 2) {
    return cached.points;
  }

  const ticks = await fetchAwesomeTicks(code, 300).catch((error) => {
    console.error(`[intraday] ticks ${code}: ${error?.message}`);
    return [];
  });
  let points: HistoryPoint[] = bucketTicks(ticks, minutes);

  if (points.length < 2) {
    try {
      points = await fetchYahooIntraday(code, yahooInterval);
    } catch (error) {
      console.error(`[intraday] yahoo ${code} ${yahooInterval}: ${error?.message}`);
      points = [];
    }
  }

  // Reserva 1: boletins PTAX do dia (BCB), publicados várias vezes ao dia.
  if (points.length < 2) {
    const ptax = await fetchPtaxHistory(code, 2).catch(() => []);
    const fromPtax: HistoryPoint[] = [];
    for (const item of ptax) {
      const stamp = new Date(`${String(item.date).trim().replace(" ", "T")}-03:00`).getTime();
      const value = Number(item.value);
      if (!Number.isFinite(stamp) || !Number.isFinite(value)) continue;
      fromPtax.push({ date: new Date(stamp).toISOString(), value, open: value, high: value, low: value, close: value });
    }
    fromPtax.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    if (fromPtax.length >= 2) points = fromPtax;
  }

  // Reserva 2: fechamentos diários mais recentes (dado real, granularidade grossa).
  if (points.length < 2) {
    const daily = await fetchHistory(code, 5).catch(() => []);
    if (daily.length >= 2) points = daily;
  }

  if (points.length >= 2) {
    intradayCache.set(key, { at: Date.now(), points });
    return points;
  }
  return cached?.points || points;
}

const spDayKey = (value) => {
  const stamp = new Date(value).getTime();
  if (!Number.isFinite(stamp)) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(stamp));
};

// O gráfico precisa terminar exatamente na mesma taxa exibida no ticker, no
// resumo e na cotação. A série mantém a forma e a variação percentual, mas é
// reescalada para que o último ponto seja a cotação ao vivo do momento.
export function anchorSeriesToLive(points, liveValue) {
  const list = Array.isArray(points) ? points : [];
  if (list.length < 2) return list;
  const target = Number(liveValue);
  const last = Number(list[list.length - 1]?.value);
  if (!Number.isFinite(target) || target <= 0 || !Number.isFinite(last) || last <= 0) return list;
  const ratio = target / last;
  if (Math.abs(ratio - 1) < 0.0000001) return list;
  return list.map((point) => ({
    ...point,
    value: Number(point.value) * ratio,
    open: Number(point.open) * ratio,
    high: Number(point.high) * ratio,
    low: Number(point.low) * ratio,
    close: Number(point.close) * ratio,
  }));
}

// No histórico diário só o candle de hoje recebe a cotação ao vivo.
export function anchorDailyLastToLive(points, liveValue) {
  const list = Array.isArray(points) ? points : [];
  if (!list.length) return list;
  const target = Number(liveValue);
  if (!Number.isFinite(target) || target <= 0) return list;
  const lastIndex = list.length - 1;
  const last = list[lastIndex];
  if (spDayKey(last.date) !== spDayKey(new Date())) return list;
  const updated = {
    ...last,
    value: target,
    close: target,
    high: Math.max(Number(last.high) || target, target),
    low: Math.min(Number(last.low) || target, target),
  };
  return [...list.slice(0, lastIndex), updated];
}

export async function fetchHistory(code, days) {
  const amount = Math.min(Math.max(days, 2), 365);
  const url = `https://economia.awesomeapi.com.br/json/daily/${code}-BRL/${amount}`;
  const response = await fetch(url, { headers: REQUEST_HEADERS, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`AwesomeAPI history ${response.status}`);
  const json = await response.json();
  const list = Array.isArray(json) ? json : [];
  return list
    .map((item) => {
      const close = Number(item.bid);
      const variation = Number(item.varBid);
      const open = Number.isFinite(variation) ? close - variation : close;
      const rawHigh = Number(item.high);
      const rawLow = Number(item.low);
      return {
        date: new Date(Number(item.timestamp) * 1000).toISOString(),
        value: close,
        open,
        high: Number.isFinite(rawHigh) && rawHigh > 0 ? Math.max(rawHigh, open, close) : Math.max(open, close),
        low: Number.isFinite(rawLow) && rawLow > 0 ? Math.min(rawLow, open, close) : Math.min(open, close),
        close,
      };
    })
    .reverse();
}

// Cotação de mercado por moeda (Yahoo Finance): mesma base do gráfico, então
// ticker, resumo e cotação batem com o mercado quando a AwesomeAPI limita acessos.
const fetchYahooLast = async (code) => {
  const path = `/v8/finance/chart/${code}BRL=X?interval=1d&range=5d&includePrePost=false`;
  const hosts = ["https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"];
  let response = null;
  for (const host of hosts) {
    response = await fetch(`${host}${path}`, { headers: REQUEST_HEADERS, signal: AbortSignal.timeout(12000) });
    if (response.ok) break;
    if (response.status !== 429) throw new Error(`Yahoo Finance ${response.status}`);
  }
  if (!response || !response.ok) throw new Error(`Yahoo Finance ${response?.status || "sem resposta"}`);
  const json = await response.json();
  const meta = json?.chart?.result?.[0]?.meta || {};
  const price = Number(meta.regularMarketPrice);
  if (!Number.isFinite(price) || price <= 0) throw new Error("Yahoo Finance sem preço");
  const previous = Number(meta.chartPreviousClose ?? meta.previousClose);
  const hasPrev = Number.isFinite(previous) && previous > 0;
  const dayHigh = Number(meta.regularMarketDayHigh);
  const dayLow = Number(meta.regularMarketDayLow);
  const stamp = Number(meta.regularMarketTime);
  return {
    code,
    name: meta.shortName || code,
    bid: price,
    ask: price,
    high: Number.isFinite(dayHigh) && dayHigh > 0 ? dayHigh : price,
    low: Number.isFinite(dayLow) && dayLow > 0 ? dayLow : price,
    varBid: hasPrev ? price - previous : 0,
    pctChange: hasPrev ? ((price - previous) / previous) * 100 : 0,
    timestamp: Number.isFinite(stamp) && stamp > 0 ? new Date(stamp * 1000).toISOString() : new Date().toISOString(),
  };
};

const fetchYahooRates = async (codes: string[]) => {
  const results = await Promise.allSettled(codes.map((code) => fetchYahooLast(code)));
  const rates = {};
  results.forEach((result, index) => {
    if (result.status === "fulfilled" && result.value) rates[codes[index]] = result.value;
  });
  return rates;
};

export async function getMarketSnapshot() {
  if (cache.data && Date.now() - cache.at < CACHE_MS) {
    return { ...cache.data, cached: true };
  }

  let rates = {};
  let source = "AwesomeAPI";
  let usedFallback = false;
  const errors = [];

  try {
    rates = mapAwesome(await fetchAwesomeLast());
  } catch (error) {
    errors.push(`last: ${error.message}`);
  }

  // Cotação de mercado real (Yahoo) para o que faltou — antes da fonte de referência.
  const missingForYahoo = CODES.filter((code) => !rates[code]);
  if (missingForYahoo.length) {
    const yahoo = await fetchYahooRates(missingForYahoo).catch(() => ({}));
    if (Object.keys(yahoo).length) {
      const hadReal = Object.keys(rates).length > 0;
      rates = { ...rates, ...yahoo };
      source = hadReal ? `${source} + Yahoo Finance` : "Yahoo Finance";
      usedFallback = true;
    }
  }

  // Último recurso: tabela de referência (valores médios, não a cotação de mercado).
  // As moedas preenchidas aqui são marcadas em referenceCodes: a cotação precisa
  // avisar que a taxa não é a do momento.
  const stillMissing = CODES.filter((code) => !rates[code]);
  const referenceCodes = [];
  if (stillMissing.length) {
    try {
      const reference = await fetchOpenEr();
      const fill = {};
      for (const code of stillMissing) {
        if (reference[code]) fill[code] = reference[code];
      }
      if (Object.keys(fill).length) {
        const hadReal = Object.keys(rates).length > 0;
        rates = { ...rates, ...fill };
        referenceCodes.push(...Object.keys(fill));
        source = hadReal ? `${source} + open.er-api (referência)` : "open.er-api (referência)";
        usedFallback = true;
      }
    } catch (error) {
      errors.push(`open.er: ${error.message}`);
    }
  }

  if (!Object.keys(rates).length) {
    const fallback = await fetchFallbackRates();
    if (Object.keys(fallback).length) {
      rates = { ...rates, ...fallback };
      source = "Twelve Data (fallback)";
      usedFallback = true;
    }
  }

  const timestamps = Object.values(rates).map((r) => new Date(r.timestamp).getTime());
  const newest = timestamps.length ? Math.max(...timestamps) : 0;
  const tooOld = !newest || Date.now() - newest > STALE_MS;

  const ptaxEntries = await Promise.allSettled(TICKER_CODES.map((code) => fetchPtax(code)));
  const ptax = {};
  ptaxEntries.forEach((entry, index) => {
    if (entry.status === "fulfilled" && entry.value) ptax[TICKER_CODES[index]] = entry.value;
  });

  const open = marketOpen();
  const latest = Object.values(rates).reduce(
    (acc, rate) => (new Date(rate.timestamp) > new Date(acc) ? rate.timestamp : acc),
    new Date(0).toISOString()
  );

  const data = {
    rates,
    ptax,
    referenceCodes,
    source,
    stale: !Object.keys(rates).length,
    oldData: tooOld,
    referenceOnly: usedFallback,
    marketOpen: open,
    closedSince: open ? null : latest,
    fetchedAt: new Date().toISOString(),
    cached: false,
    errors,
  };

  cache = { at: Date.now(), data };
  return data;
}