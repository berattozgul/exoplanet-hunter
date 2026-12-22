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
  plot_bgcolor: '#0e1015',
  font: {
    family: 'IBM Plex Sans, system-ui, sans-serif',
    color: '#a5adb9',
    size: 11,
  },
  margin: { t: 22, r: 20, b: 46, l: 62 },
  hovermode: 'closest',
  hoverlabel: {
    bgcolor: '#14171f',
    bordercolor: '#2e3442',
    font: { family: 'IBM Plex Mono, monospace', size: 11, color: '#e6e8ec' },
  },
  legend: {
    orientation: 'h',
    yanchor: 'bottom',
    y: 1.02,
    xanchor: 'left',
    x: 0,
    font: { size: 11, color: '#a5adb9' },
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
    filename: 'exoplanet_hunter_figure',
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
