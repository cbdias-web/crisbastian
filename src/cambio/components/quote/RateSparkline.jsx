import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { num } from '@/cambio/lib/format';

export default function RateSparkline({ series, decimals = 4, up = true, height = 90 }) {
  const data = (series || []).filter((point) => Number.isFinite(Number(point.value)));
  if (!data.length) {
    return (
      <div
        className="flex items-center justify-center rounded-lg border border-dashed border-border text-[11px] text-muted-foreground"
        style={{ height }}
      >
        Carregando histórico…
      </div>
    );
  }

  const stroke = up ? 'hsl(var(--positive))' : 'hsl(var(--negative))';

  return (
    <div style={{ height }} className="-ml-1">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 2, bottom: 0, left: 2 }}>
          <defs>
            <linearGradient id={`spark-${up ? 'up' : 'down'}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity={0.35} />
              <stop offset="100%" stopColor={stroke} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis domain={['dataMin', 'dataMax']} hide />
          <Tooltip
            contentStyle={{
              background: 'hsl(var(--popover))',
              border: '1px solid hsl(var(--border))',
              borderRadius: 10,
              fontSize: 11,
              padding: '4px 8px',
            }}
            labelStyle={{ color: 'hsl(var(--muted-foreground))', fontSize: 10 }}
            formatter={(value) => [num(value, decimals), 'Cotação']}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={stroke}
            strokeWidth={1.8}
            fill={`url(#spark-${up ? 'up' : 'down'})`}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}