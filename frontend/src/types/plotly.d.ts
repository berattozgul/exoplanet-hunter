declare module 'plotly.js-dist-min' {
  export type PlotlyData = Record<string, unknown>;
  export type PlotlyLayout = Record<string, unknown>;
  export type PlotlyConfig = Record<string, unknown>;

  export interface PlotlyHTMLElement extends HTMLDivElement {
    on?: (eventName: string, handler: (data: unknown) => void) => void;
    removeAllListeners?: (eventName: string) => void;
  }

  export function react(
    root: HTMLElement,
    data: PlotlyData[],
    layout?: PlotlyLayout,
    config?: PlotlyConfig
  ): Promise<PlotlyHTMLElement>;

  export function relayout(
    root: HTMLElement,
    update: Record<string, unknown>
  ): Promise<PlotlyHTMLElement>;

  export function purge(root: HTMLElement): void;

  export const Plots: {
    resize: (root: HTMLElement) => void;
  };
}
