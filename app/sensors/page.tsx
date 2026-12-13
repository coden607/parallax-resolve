'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fuseSignals, type SensorSample } from '@/lib/sensor-fusion';

type MotionEventWithData = DeviceMotionEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };
type LightSensorLike = {
  illuminance: number | null;
  start: () => void;
  stop: () => void;
  addEventListener: (name: string, fn: () => void) => void;
  removeEventListener: (name: string, fn: () => void) => void;
};
type SensorWindow = Window & { AmbientLightSensor?: new () => LightSensorLike };

const emptySample = (): SensorSample => ({
  at: Date.now(), motion: null, rotation: null, voiceEnergy: null,
  voiceZcr: null, ambientLight: null, heartRate: null, hrv: null, eda: null,
});
export default function SensorLab() {
  const [motion, setMotion] = useState(false);
  const [mic, setMic] = useState(false);
  const [light, setLight] = useState(false);
  const [active, setActive] = useState(false);
  const [samples, setSamples] = useState<SensorSample[]>([]);
  const [baseline, setBaseline] = useState<SensorSample[]>([]);
  const [status, setStatus] = useState('Sensors are off. Start a session to request permission.');
  const latest = useRef(emptySample());
  const stream = useRef<MediaStream | null>(null);
  const ctx = useRef<AudioContext | null>(null);
  const raf = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const motionHandler = useRef<((e: DeviceMotionEvent) => void) | null>(null);
  const lightSensor = useRef<LightSensorLike | null>(null);
  const result = useMemo(() => fuseSignals(samples, baseline), [samples, baseline]);

  function appendSample() {
    setSamples((old) => [...old, { ...latest.current, at: Date.now() }].slice(-600));
  }
  function stop() {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = null;
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (motionHandler.current) window.removeEventListener('devicemotion', motionHandler.current);
    motionHandler.current = null;
    if (lightSensor.current) {
      try { lightSensor.current.stop(); } catch { /* already stopped */ }
      lightSensor.current = null;
    }
    const audio = ctx.current;
    ctx.current = null;
    if (audio && audio.state !== 'closed') void audio.close();
    setMic(false); setMotion(false); setLight(false); setActive(false);
    setStatus('Session stopped. Samples remain in this page until cleared or you leave.');
  }
  useEffect(() => () => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    if (timer.current !== null) clearInterval(timer.current);
    stream.current?.getTracks().forEach((track) => track.stop());
    if (motionHandler.current) window.removeEventListener('devicemotion', motionHandler.current);
    if (lightSensor.current) { try { lightSensor.current.stop(); } catch { /* no-op */ } }
    if (ctx.current && ctx.current.state !== 'closed') void ctx.current.close();
  }, []);

  async function start() {
    if (active) return;
    setSamples([]); setBaseline([]); latest.current = emptySample();
    let motionOn = false, micOn = false, lightOn = false;
    try {
      const ev = DeviceMotionEvent as typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> };
      if (typeof ev.requestPermission === 'function') {
        const permission = await ev.requestPermission();
        if (permission !== 'granted') throw new Error('Motion permission was not granted.');
      }
      motionHandler.current = (event: DeviceMotionEvent) => {
        const a = event.accelerationIncludingGravity;
        if (a && [a.x, a.y, a.z].every((n) => typeof n === 'number')) {
          const magnitude = Math.sqrt((a.x ?? 0) ** 2 + (a.y ?? 0) ** 2 + (a.z ?? 0) ** 2);
          latest.current.motion = Math.min(100, Math.abs(magnitude - 9.81) * 8);
        }
        const r = event.rotationRate;
        if (r && [r.alpha, r.beta, r.gamma].some((n) => typeof n === 'number')) {
          latest.current.rotation = Math.min(100, Math.sqrt((r.alpha ?? 0) ** 2 + (r.beta ?? 0) ** 2 + (r.gamma ?? 0) ** 2) / 4);
        }
      };
      window.addEventListener('devicemotion', motionHandler.current);
      motionOn = true; setMotion(true);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Motion sensor unavailable.');
    }
    try {
      const Ambient = (window as SensorWindow).AmbientLightSensor;
      if (Ambient) {
        const sensor = new Ambient();
        sensor.addEventListener('reading', () => {
          if (typeof sensor.illuminance === 'number') latest.current.ambientLight = sensor.illuminance;
        });
        sensor.start(); lightSensor.current = sensor; lightOn = true; setLight(true);
      }
    } catch { /* Browser or permission policy does not expose ambient light. */ }
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone capture is unavailable in this browser.');
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      const audioContext = new AudioContext();
      ctx.current = audioContext;
      const source = audioContext.createMediaStreamSource(stream.current);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 512; source.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0, crossings = 0, previous = data[0] < 128;
        for (let i = 0; i < data.length; i++) {
          const n = (data[i] - 128) / 128; sum += n * n;
          const positive = data[i] >= 128;
          if (positive !== previous) crossings++;
          previous = positive;
        }
        const rms = Math.sqrt(sum / data.length);
        latest.current.voiceEnergy = Math.min(100, rms * 500);
        latest.current.voiceZcr = Math.min(100, (crossings / data.length) * 200);
        raf.current = requestAnimationFrame(tick);
      };
      tick(); micOn = true; setMic(true);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Microphone unavailable.');
    }
    if (motionOn || micOn || lightOn) {
      setActive(true);
      timer.current = setInterval(appendSample, 250);
      setStatus('Session active. Audio is analyzed locally for amplitude and waveform features; raw audio is not recorded or uploaded.');
    } else setStatus('No supported sensor permissions were granted.');
  }
  function clear() {
    stop(); setSamples([]); setBaseline([]); latest.current = emptySample();
    setStatus('Session and baseline cleared.');
  }
  function captureBaseline() {
    if (samples.length < 12) {
      setStatus('Collect at least 3 seconds of readings before setting a baseline.');
      return;
    }
    setBaseline(samples.slice(-Math.min(samples.length, 120)));
    setStatus('Baseline captured from the latest readings. Changes are relative to this session only.');
  }
  const chart = samples.slice(-80);
  return <main className="wrap">
    <span className="pill">Experimental · local processing</span>
    <h1 style={{ fontSize: '3rem' }}>Multimodal Signal Lab</h1>
    <p className="muted">Android-first capability detection. Measures available signals and within-session changes; it does not diagnose conditions or detect lies.</p>
    <div className="card grid">
      <h2>Phone sensor access</h2>
      <p className="muted">This page requests motion and microphone access, and opportunistically reads ambient light when the browser exposes that API. Sensor availability depends on the phone, browser, OS permissions and secure-context policy.</p>
      <div className="action-row">
        <button className="btn" onClick={start} disabled={active}>Start sensor session</button>
        <button className="btn secondary" onClick={stop} disabled={!active}>Stop</button>
        <button className="btn secondary" onClick={clear}>Clear</button>
        <button className="btn secondary" onClick={captureBaseline} disabled={samples.length < 12}>Set baseline</button>
      </div>
      <p className="muted">{status}</p>
      <div className="action-row">
        <span className="tag">Motion / gyro: {motion ? 'on' : 'off'}</span>
        <span className="tag">Microphone: {mic ? 'on' : 'off'}</span>
        <span className="tag">Ambient light: {light ? 'on' : 'unavailable'}</span>
        <span className="tag">Samples: {samples.length}</span>
        <span className="tag">Baseline: {baseline.length ? 'set' : 'not set'}</span>
      </div>
    </div>
    <div className="card grid" style={{ marginTop: 18 }}>
      <h2>Signal inventory and baseline deviation</h2>
      {result.signals.map((signal) => <div key={signal.key} className="split-row">
        <div><b>{signal.label}</b><p className="muted">{signal.note}</p>
          <small className="muted">Current: {signal.value === null ? '—' : signal.value.toFixed(2)} {signal.unit} · Baseline: {signal.baseline === null ? '—' : signal.baseline.toFixed(2)} {signal.unit}</small>
        </div>
        <span className="tag">{signal.available ? signal.quality : 'unavailable'}{signal.deviation === null ? '' : ` · Δ ${signal.deviation}/100`}</span>
      </div>)}
      <h2>Baseline-relative response index</h2>
      <div style={{ fontSize: '2.5rem', fontWeight: 700 }}>{result.responseIndex === null ? '—' : result.responseIndex}<small className="muted" style={{ fontSize: '.9rem' }}> / 100 · exploratory only</small></div>
      <p className="muted">Sensor coverage: {result.coverage}% · {result.interpretation}</p>
    </div>
    <div className="card grid" style={{ marginTop: 18 }}>
      <h2>Live synchronized trace</h2>
      {chart.length < 2 ? <p className="muted">Start a session to populate the trace.</p> : <svg viewBox="0 0 600 160" role="img" aria-label="Recent normalized sensor trace" style={{ width: '100%', height: 'auto' }}>
        <line x1="0" y1="80" x2="600" y2="80" stroke="currentColor" opacity=".2" />
        <polyline fill="none" stroke="#7dd3fc" strokeWidth="2" points={chart.map((sample, i) => {
          const value = sample.voiceEnergy ?? sample.motion ?? sample.rotation ?? 0;
          return `${i / (chart.length - 1) * 600},${150 - value * 1.4}`;
        }).join(' ')} />
      </svg>}
      <p className="muted">Trace prioritizes microphone amplitude, then movement and rotation. Environmental and physiological signals are listed separately because their units differ.</p>
    </div>
    <div className="card grid" style={{ marginTop: 18 }}>
      <h2>Not yet available from ordinary phone-browser APIs</h2>
      <p className="muted">Heart rate / pulse, beat-to-beat HRV, electrodermal activity (skin conductance), skin temperature, blood oxygen, blood pressure, respiration belts, eye tracking and thermal measurements require compatible hardware, manufacturer APIs or validated camera-based methods. Proximity sensors are generally not exposed to web pages. These will be integrated only where the device provides a documented, permissioned interface.</p>
      <p className="muted">Potential response domains include autonomic activation (pulse, HRV, EDA), respiratory changes, vocal activity, movement and environmental context. These are nonspecific correlates—not reliable truth markers.</p>
    </div>
    <div className="card grid" style={{ marginTop: 18 }}>
      <h2>Accuracy and validation</h2>
      <p><b>Validated deception accuracy: Not established.</b></p>
      <p className="muted">No accuracy percentage or ROC curve is shown because this application has no independently labeled, representative validation dataset. A valid evaluation needs preregistered ground truth, participant-independent train/test splits, sensitivity, specificity, balanced accuracy, calibration, confidence intervals and external replication. Signal deviation is not classification accuracy.</p>
    </div>
  </main>;
}
