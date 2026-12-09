// The chart ink: categorical hues and neutral inks for both themes, shared by the ECharts layer
// (charts.ts) and the canvas views that draw without it (the livebook's maps and grids).
import type { Theme } from './plate';

// validated with the dataviz validator against #ffffff (light) and #1e2939 (dark): adjacent CVD
// ΔE ≥ 9.1 / 8.4, normal-vision ΔE ≥ 19.6 / 19.3; three light slots sit below 3:1, relieved by
// direct labels and the table view
export const SERIES: Record<Theme, string[]> = {
  light: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'],
  dark: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767'],
};
export const INK: Record<Theme, { primary: string; secondary: string; grid: string; muted: string; surface: string }> = {
  light: { primary: '#111827', secondary: '#4b5563', grid: '#e5e7eb', muted: '#9ca3af', surface: '#ffffff' },
  dark: { primary: '#f9fafb', secondary: '#d1d5db', grid: '#374151', muted: '#6b7280', surface: '#1e2939' },
};
