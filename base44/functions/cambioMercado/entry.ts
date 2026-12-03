import {
  getMarketSnapshot,
  fetchHistory,
  fetchIntraday,
  fetchPtaxHistory,
  anchorSeriesToLive,
  anchorDailyLastToLive,
} from "../../shared/cambioMercado.ts";

const liveRateFor = async (code) => {
  try {
    const snapshot = await getMarketSnapshot();
    const rate = snapshot?.rates?.[code];
    return Number(rate?.ask || rate?.bid) || 0;
  } catch (error) {
    return 0;
  }
};

export default async function (req) {
  try {
    const body = await req.json().catch(() => ({}));

    if (body?.history?.currency) {
      const code = String(body.history.currency).toUpperCase().slice(0, 4);

      if (body.history.interval) {
        const interval = String(body.history.interval);
        const [intraday, live] = await Promise.all([
          fetchIntraday(code, interval).catch(() => []),
          liveRateFor(code),
        ]);
        // Último ponto = cotação ao vivo, para o gráfico bater com o resto do app.
        const history = anchorSeriesToLive(intraday, live);
        return Response.json({
          history,
          liveRate: live || null,
          ptaxHistory: [],
          historySource: history.length ? "intradiário" : "indisponível",
          interval,
        });
      }

      const days = Math.min(Math.max(Number(body.history.days) || 1, 1), 365);
      const results = await Promise.allSettled([
        fetchHistory(code, days),
        fetchPtaxHistory(code, days),
        liveRateFor(code),
      ]);
      const commercial = results[0].status === "fulfilled" ? results[0].value : [];
      const ptaxHistory = results[1].status === "fulfilled" ? results[1].value : [];
      const live = results[2].status === "fulfilled" ? results[2].value : 0;

      // Se a fonte comercial falhar, o histórico da PTAX (BCB) mantém os gráficos funcionando.
      const byDay = new Map();
      for (const point of ptaxHistory) {
        const key = String(point.date).slice(0, 10);
        byDay.set(key, { date: point.date, value: point.value });
      }
      const ptaxDaily = Array.from(byDay.values()).sort((a, b) => new Date(a.date) - new Date(b.date));

      const history = commercial.length
        ? anchorDailyLastToLive(commercial, live)
        : anchorDailyLastToLive(ptaxDaily, live);

      return Response.json({
        history,
        liveRate: live || null,
        ptaxHistory,
        historySource: commercial.length ? "AwesomeAPI" : "PTAX",
      });
    }

    const snapshot = await getMarketSnapshot();
    return Response.json(snapshot);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}