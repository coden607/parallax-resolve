export type SensorSample = {
  at: number;
  motion: number | null;
  rotation: number | null;
  voiceEnergy: number | null;
  voiceZcr: number | null;
  ambientLight: number | null;
  magneticField: number | null;
  airPressure: number | null;
  heartRate: number | null;
  hrv: number | null;
  eda: number | null;
};
export type SensorSignal = {
  key: string;
  label: string;
  available: boolean;
  value: number | null;
  baseline: number | null;
  deviation: number | null;
  unit: string;
  quality: 'unavailable' | 'low' | 'moderate' | 'high';
  note: string;
  category: 'response' | 'context';
};
export type FusionResult = {
  signals: SensorSignal[];
  responseIndex: number | null;
  coverage: number;
  interpretation: string;
};
const clamp = (n: number) => Math.max(0, Math.min(100, n));
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const mad = (values: number[], center: number) =>
  median(values.map((v) => Math.abs(v - center))) ?? 0;
export function fuseSignals(samples: SensorSample[], baseline: SensorSample[] = []): FusionResult {
  const latest = samples.slice(-60);
  const definitions: {
    key: keyof Omit<SensorSample, 'at'>;
    label: string;
    unit: string;
    note: string;
    category: 'response' | 'context';
  }[] = [
    { key: 'motion', label: 'Linear movement / acceleration', unit: 'activity 0–100', category: 'response', note: 'Behavioral activity, posture changes and device handling; not a stress marker.' },
    { key: 'rotation', label: 'Rotation / orientation change', unit: 'activity 0–100', category: 'response', note: 'Behavioral phone rotation and handling; not a physiological response by itself.' },
    { key: 'voiceEnergy', label: 'Voice amplitude', unit: 'relative 0–100', category: 'response', note: 'Microphone amplitude only. Room noise, distance and speaking volume are major confounds.' },
    { key: 'voiceZcr', label: 'Voice spectral activity proxy', unit: 'relative 0–100', category: 'response', note: 'Zero-crossing-rate proxy from microphone waveform; not validated emotion, stress or deception detection.' },
    { key: 'ambientLight', label: 'Ambient light', unit: 'lux', category: 'context', note: 'Environmental context only; helps flag changing recording conditions.' },
    { key: 'magneticField', label: 'Magnetic field magnitude', unit: 'µT', category: 'context', note: 'Environmental/device-orientation context; nearby magnets and electronics affect readings.' },
    { key: 'airPressure', label: 'Barometric pressure', unit: 'hPa', category: 'context', note: 'Environmental altitude/weather context, not a physiological measure.' },
    { key: 'heartRate', label: 'Heart rate', unit: 'bpm', category: 'response', note: 'Requires a compatible wearable or validated camera PPG; affected by activity, health, medication and emotion.' },
    { key: 'hrv', label: 'Heart-rate variability', unit: 'ms', category: 'response', note: 'Requires beat-to-beat intervals from a compatible sensor; sensitive to breathing, posture, sleep and activity.' },
    { key: 'eda', label: 'Electrodermal activity', unit: 'µS', category: 'response', note: 'Requires an external skin-contact sensor; phone browsers cannot measure skin conductance.' },
  ];
  const signals = definitions.map((d) => {
    const values = latest.map((s) => s[d.key]).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const baselineValues = baseline.map((s) => s[d.key]).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const value = median(values);
    const base = median(baselineValues);
    const spread = base === null ? 0 : mad(baselineValues, base);
    const deviation = value === null || base === null ? null : Math.round(clamp((Math.abs(value - base) / Math.max(spread * 1.4826, Math.abs(base) * 0.05, 0.01)) * 20));
    const quality = !values.length ? 'unavailable' : values.length >= 40 ? 'high' : values.length >= 12 ? 'moderate' : 'low';
    return {
      key: d.key, label: d.label, available: values.length > 0, value,
      baseline: base, deviation, unit: d.unit, quality, note: d.note, category: d.category,
    } satisfies SensorSignal;
  });
  const deviations = signals.filter((s) => s.category === 'response' && s.deviation !== null).map((s) => s.deviation as number);
  const available = signals.filter((s) => s.available).length;
  const coverage = Math.round((available / definitions.length) * 100);
  const responseIndex = deviations.length ? Math.round(deviations.reduce((a, b) => a + b, 0) / deviations.length) : null;
  const interpretation = !available
    ? 'No sensor readings are available. Grant access to supported phone sensors or connect a compatible wearable.'
    : !baseline.length
      ? 'Signals are being measured. Capture a quiet, consented baseline before comparing within-session changes.'
      : responseIndex === null
        ? 'No modalities have enough baseline and live data to calculate a deviation.'
        : 'Baseline-relative signal deviation only. It is not a diagnosis, emotion label, credibility assessment, or lie probability. Changes have many non-deception causes.';
  return { signals, responseIndex, coverage, interpretation };
}
