import {
  Brush,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface LineSeriesConfig {
  dataKey: string;
  name: string;
  color: string;
  strokeWidth?: number;
  strokeDasharray?: string;
  dot?: boolean;
}

interface InteractiveLineChartProps<T extends object> {
  data: T[];
  xKey: keyof T & string;
  xLabel?: string;
  yLabel?: string;
  yDomain?: [number | 'auto' | 'dataMin' | 'dataMax', number | 'auto' | 'dataMin' | 'dataMax'];
  series: LineSeriesConfig[];
  height?: number;
  enableBrush?: boolean;
  referenceX?: { x: number; label: string; color?: string };
  referenceY?: { y: number; label?: string; color?: string };
  valueFormatter?: (value: number, name: string) => string;
  xFormatter?: (value: number | string) => string;
}

export function InteractiveLineChart<T extends object>({
  data,
  xKey,
  xLabel,
  yLabel,
  yDomain,
  series,
  height = 300,
  enableBrush = false,
  referenceX,
  referenceY,
  valueFormatter,
  xFormatter,
}: InteractiveLineChartProps<T>) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 22, right: 18, left: 10, bottom: enableBrush ? 10 : 18 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="rgba(148, 163, 184, 0.12)"
            vertical={false}
          />
          <XAxis
            dataKey={xKey as string}
            stroke="#64748b"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            tickFormatter={xFormatter}
            label={
              xLabel
                ? {
                    value: xLabel,
                    position: 'insideBottom',
                    offset: -10,
                    fill: '#94a3b8',
                    fontSize: 11,
                  }
                : undefined
            }
          />
          <YAxis
            stroke="#64748b"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            domain={yDomain}
            width={62}
            label={
              yLabel
                ? {
                    value: yLabel,
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#94a3b8',
                    fontSize: 11,
                    style: { textAnchor: 'middle' },
                  }
                : undefined
            }
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#070c1a',
              borderColor: '#1e293b',
              borderRadius: '0.75rem',
              fontSize: '12px',
              color: '#e2e8f0',
              boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
            }}
            labelStyle={{
              color: '#93c5fd',
              fontFamily: 'var(--font-mono)',
              marginBottom: '4px',
            }}
            formatter={(val, name) => {
              const numVal = typeof val === 'number' ? val : Number(val);
              const labelName = String(name ?? '');
              if (valueFormatter && !Number.isNaN(numVal)) {
                return [valueFormatter(numVal, labelName), labelName];
              }
              return [
                Number.isNaN(numVal) ? String(val) : numVal.toFixed(5),
                labelName,
              ];
            }}
          />
          {series.length > 1 ? (
            <Legend
              wrapperStyle={{ fontSize: '11px', color: '#cbd5e1', paddingTop: '6px' }}
            />
          ) : null}

          {referenceY ? (
            <ReferenceLine
              y={referenceY.y}
              stroke={referenceY.color ?? 'rgba(148, 163, 184, 0.35)'}
              strokeDasharray="4 4"
              label={
                referenceY.label
                  ? {
                      value: referenceY.label,
                      fill: '#94a3b8',
                      fontSize: 10,
                      position: 'insideTopRight',
                    }
                  : undefined
              }
            />
          ) : null}

          {referenceX ? (
            <ReferenceLine
              x={referenceX.x}
              stroke={referenceX.color ?? '#a78bfa'}
              strokeDasharray="4 4"
              label={{
                value: referenceX.label,
                fill: '#c4b5fd',
                fontSize: 10,
                position: 'insideTopRight',
              }}
            />
          ) : null}

          {series.map((s) => (
            <Line
              key={s.dataKey}
              type="monotone"
              dataKey={s.dataKey}
              name={s.name}
              stroke={s.color}
              strokeWidth={s.strokeWidth ?? 1.8}
              strokeDasharray={s.strokeDasharray}
              dot={s.dot ?? false}
              activeDot={{ r: 4, strokeWidth: 0, fill: s.color }}
              isAnimationActive={false}
            />
          ))}

          {enableBrush ? (
            <Brush
              dataKey={xKey}
              height={22}
              stroke="#3b82f6"
              fill="#070c1a"
              travellerWidth={8}
            />
          ) : null}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
