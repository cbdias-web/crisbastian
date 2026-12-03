import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { num, dateBR, timeBR } from '@/cambio/lib/format';

// Normaliza OHLC: usa open/high/low quando a fonte entrega e deriva dos fechamentos quando não.
const normalize = (series) => {
  let prevClose = null;
  return (series || [])
    .map((point) => {
      const close = Number(point.close ?? point.value);
      if (!Number.isFinite(close) || close <= 0) return null;
      const openRaw = Number(point.open);
      const open = Number.isFinite(openRaw) && openRaw > 0 ? openRaw : prevClose ?? close;
      const highRaw = Number(point.high);
      const lowRaw = Number(point.low);
      const high = Number.isFinite(highRaw) && highRaw > 0 ? Math.max(highRaw, open, close) : Math.max(open, close);
      const low = Number.isFinite(lowRaw) && lowRaw > 0 ? Math.min(lowRaw, open, close) : Math.min(open, close);
      prevClose = close;
      return { ...point, open, high, low, close, up: close >= open };
    })
    .filter(Boolean);
};

const Candle = ({ x, y, width, height, payload, domainMin }) => {
  const { open, high, low, close, up } = payload;
  const color = up ? 'hsl(var(--positive))' : 'hsl(var(--negative))';
  // A barra vai da base do eixo Y (domainMin) até "high": y = high, y + height = domainMin.
  const span = high - domainMin;
  const pxPerUnit = span > 0 ? height / span : 0;
  const pointFor = (value) => y + (high - value) * pxPerUnit;
  const bodyTop = pointFor(Math.max(open, close));
  const bodyBottom = pointFor(Math.min(open, close));
  const wickBottom = pointFor(low);
  const bodyWidth = Math.max(width * 0.6, 1.5);
  const mid = x + width / 2;
  return (
    <g>
      <line x1={mid} x2={mid} y1={y} y2={Math.max(wickBottom, y + 1)} stroke={color} strokeWidth={1} />
      <rect
        x={mid - bodyWidth / 2}
        y={bodyTop}
        width={bodyWidth}
        height={Math.max(bodyBottom - bodyTop, 1)}
        fill={color}
        opacity={up ? 0.9 : 1}
        rx={1}
      />
    </g>
  );
};

const CandleTooltip = ({ active, payload, decimals, intraday }) => {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  const rows = [
    ['Abertura', point.open],
    ['Máxima', point.high],
    ['Mínima', point.low],
    ['Fechamento', point.close],
  ];
  return (
    <div className="rounded-xl border border-border bg-popover px-3 py-2 text-[11px] shadow-lg">
      <p className="mb-1 text-[10px] text-muted-foreground">
        {intraday ? `${dateBR(point.date)} · ${timeBR(point.date)}` : dateBR(point.date)}
      </p>
      {rows.map(([label, value]) => (
        <p key={label} className="flex items-center justify-between gap-5">
          <span className="text-muted-foreground">{label}</span>
          <span className="num font-semibold">{num(value, decimals)}</span>
        </p>
      ))}
    </div>
  );
};

export default function MarketCandleChart({ data, currency, intraday, axisLabel }) {
  const candles = normalize(data);
  const lows = candles.map((item) => item.low);
  const highs = candles.map((item) => item.high);
  const min = Math.min(...lows);
  const max = Math.max(...highs);
  const pad = (max - min) * 0.08 || max * 0.002;
  const yMin = min - pad;
  const yMax = max + pad;

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={candles} margin={{ top: 6, right: 6, left: -14, bottom: 0 }} barCategoryGap="18%">
        <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={axisLabel}
          tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
          axisLine={false}
          tickLine={false}
          minTickGap={24}
        />
        <YAxis
          domain={[yMin, yMax]}
          allowDataOverflow
          tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(value) => num(value, currency.decimals)}
        />
        <Tooltip
          cursor={{ fill: 'hsl(var(--muted) / 0.4)' }}
          content={<CandleTooltip decimals={currency.decimals} intraday={intraday} />}
        />
        <Bar dataKey="high" shape={<Candle domainMin={yMin} />} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}