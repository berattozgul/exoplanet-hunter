import * as Plotly from 'plotly.js-dist-min';
import type {
  PlotlyConfig,
  PlotlyData,
  PlotlyLayout,
} from 'plotly.js-dist-min';
import { useEffect, useRef } from 'react';

interface PlotlyChartProps {
  data: PlotlyData[];
  layout?: PlotlyLayout;
  config?: PlotlyConfig;
  height?: number;
  className?: string;
}

const DARK_BASE_LAYOUT: PlotlyLayout = {
  paper_bgcolor: 'rgba(0,0,0,0)',
  plot_bgcolor: 'rgba(5,9,20,0.65)',
  font: {
    family: 'Inter, system-ui, sans-serif',
    color: '#cbd5e1',
    size: 11,
  },
  margin: { t: 24, r: 22, b: 48, l: 64 },
  hovermode: 'closest',
  hoverlabel: {
    bgcolor: '#070c1a',
    bordercolor: '#334155',
    font: { family: 'JetBrains Mono, monospace', size: 11, color: '#e2e8f0' },
  },
  legend: {
    orientation: 'h',
    yanchor: 'bottom',
    y: 1.02,
    xanchor: 'left',
    x: 0,
    font: { size: 11, color: '#cbd5e1' },
    bgcolor: 'rgba(0,0,0,0)',
  },
};

const DEFAULT_CONFIG: PlotlyConfig = {
  responsive: true,
  displaylogo: false,
  scrollZoom: true,
  modeBarButtonsToRemove: ['lasso2d', 'autoScale2d'],
  toImageButtonOptions: {
    format: 'png',
    filename: 'exoplanet_hunter_light_curve',
    scale: 2,
  },
};

export function PlotlyChart({
  data,
  layout,
  config,
  height = 400,
  className = '',
}: PlotlyChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const mergedLayout: PlotlyLayout = {
      ...DARK_BASE_LAYOUT,
      ...layout,
      height,
    };

    const mergedConfig: PlotlyConfig = {
      ...DEFAULT_CONFIG,
      ...config,
    };

    void Plotly.react(el, data, mergedLayout, mergedConfig);
  }, [data, layout, config, height]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver(() => {
      if (containerRef.current) {
        Plotly.Plots.resize(containerRef.current);
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      Plotly.purge(el);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', height }}
      className={className}
    />
  );
}
