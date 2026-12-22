import {
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';

export interface ScatterGroup<T extends object> {
  name: string;
  color: string;
  data: T[];
}

interface InteractiveScatterChartProps<T extends object> {
  groups: Array<ScatterGroup<T>>;
  xKey: keyof T & string;
  yKey: keyof T & string;
  zKey?: keyof T & string;
  xLabel: string;
  yLabel: string;
  height?: number;
}

export function InteractiveScatterChart<T extends object>({
  groups,
  xKey,
  yKey,
  zKey,
  xLabel,
  yLabel,
  height = 300,
}: InteractiveScatterChartProps<T>) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 12, right: 20, bottom: 20, left: 10 }}>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="rgba(148, 163, 184, 0.12)"
          />
          <XAxis
            type="number"
            dataKey={xKey as string}
            name={xLabel}
            stroke="#64748b"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            label={{
              value: xLabel,
              position: 'insideBottom',
              offset: -10,
              fill: '#94a3b8',
              fontSize: 11,
            }}
          />
          <YAxis
            type="number"
            dataKey={yKey as string}
            name={yLabel}
            stroke="#64748b"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            label={{
              value: yLabel,
              angle: -90,
              position: 'insideLeft',
              fill: '#94a3b8',
              fontSize: 11,
              style: { textAnchor: 'middle' },
            }}
          />
          {zKey ? (
            <ZAxis type="number" dataKey={zKey as string} range={[55, 220]} />
          ) : null}
          <Tooltip
            cursor={{ strokeDasharray: '3 3', stroke: '#4d5464' }}
            contentStyle={{
              backgroundColor: '#14171f',
              borderColor: '#2e3442',
              borderRadius: '0.375rem',
              fontSize: '12px',
              color: '#e6e8ec',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
          {groups.map((group) => (
            <Scatter
              key={group.name}
              name={group.name}
              data={group.data}
              fill={group.color}
              fillOpacity={0.82}
              isAnimationActive={false}
            />
          ))}
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
