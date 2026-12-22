import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface InteractiveBarChartProps<T extends object> {
  data: T[];
  categoryKey: keyof T & string;
  valueKey: keyof T & string;
  valueName?: string;
  layout?: 'horizontal' | 'vertical';
  height?: number;
  colors?: string[];
  valueFormatter?: (value: number) => string;
}

const DEFAULT_COLORS = [
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#38bdf8',
  '#60a5fa',
  '#a78bfa',
];

export function InteractiveBarChart<T extends object>({
  data,
  categoryKey,
  valueKey,
  valueName = 'Value',
  layout = 'horizontal',
  height = 280,
  colors = DEFAULT_COLORS,
  valueFormatter,
}: InteractiveBarChartProps<T>) {
  const isVerticalLayout = layout === 'vertical';

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout={layout}
          margin={{
            top: 8,
            right: 20,
            left: isVerticalLayout ? 20 : 4,
            bottom: 8,
          }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="rgba(148, 163, 184, 0.12)"
            horizontal={!isVerticalLayout}
            vertical={isVerticalLayout}
          />
          {isVerticalLayout ? (
            <>
              <XAxis
                type="number"
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
              />
              <YAxis
                type="category"
                dataKey={categoryKey as string}
                width={145}
                stroke="#64748b"
                tick={{ fill: '#cbd5e1', fontSize: 11 }}
              />
            </>
          ) : (
            <>
              <XAxis
                dataKey={categoryKey as string}
                stroke="#64748b"
                tick={{ fill: '#cbd5e1', fontSize: 11 }}
              />
              <YAxis
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
              />
            </>
          )}
          <Tooltip
            cursor={{ fill: 'rgba(59, 130, 246, 0.08)' }}
            contentStyle={{
              backgroundColor: '#070c1a',
              borderColor: '#1e293b',
              borderRadius: '0.75rem',
              fontSize: '12px',
              color: '#e2e8f0',
            }}
            formatter={(val) => {
              const numVal = typeof val === 'number' ? val : Number(val);
              return [
                valueFormatter && !Number.isNaN(numVal)
                  ? valueFormatter(numVal)
                  : String(val),
                valueName,
              ];
            }}
          />
          <Bar
            dataKey={valueKey as string}
            name={valueName}
            radius={isVerticalLayout ? [0, 6, 6, 0] : [6, 6, 0, 0]}
            isAnimationActive={false}
          >
            {data.map((_, index) => (
              <Cell
                key={index}
                fill={colors[index % colors.length]}
                fillOpacity={0.9}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
