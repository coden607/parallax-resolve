'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {fuseSignals,type SensorSample} from '@/lib/sensor-fusion';
type MotionEventWithData=DeviceMotionEvent & {requestPermission?:()=>Promise<'granted'|'denied'>};
export default function SensorLab(){
 const [motion,setMotion]=useState(false),[mic,setMic]=useState(false),[samples,setSamples]=useState<SensorSample[]>([]),[status,setStatus]=useState('Sensors are off. Start a session to request permission.');
 const stream=useRef<MediaStream|null>(null),ctx=useRef<AudioContext|null>(null),raf=useRef<number|null>(null),motionHandler=useRef<((e:DeviceMotionEvent)=>void)|null>(null);
 const result=useMemo(()=>fuseSignals(samples),[samples]);
 useEffect(()=>()=>{if(raf.current!==null)cancelAnimationFrame(raf.current);stream.current?.getTracks().forEach(t=>t.stop());void ctx.current?.close()},[]);
 async function start(){
  const now=Date.now();setSamples([]);let motionOn=false,micOn=false;
  try{
   const ev=DeviceMotionEvent as typeof DeviceMotionEvent & {requestPermission?:()=>Promise<string>};
   if(typeof ev.requestPermission==='function'){const p=await ev.requestPermission();if(p!=='granted')throw new Error('Motion permission was not granted.');}
   motionHandler.current=(e:DeviceMotionEvent)=>{const a=e.accelerationIncludingGravity;if(!a)return;const magnitude=Math.sqrt((a.x||0)**2+(a.y||0)**2+(a.z||0)**2);setSamples(old=>[...old,{at:Date.now(),motion:Math.min(100,Math.abs(magnitude-9.81)*8),voiceEnergy:null,heartRate:null,hrv:null,eda:null}].slice(-300));};window.addEventListener('devicemotion',motionHandler.current);motionOn=true;setMotion(true);
  }catch(e){setStatus(e instanceof Error?e.message:'Motion sensor unavailable.');}
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw new Error('Microphone capture is unavailable in this browser.');
   stream.current=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
   ctx.current=new AudioContext();const source=ctx.current.createMediaStreamSource(stream.current);const analyser=ctx.current.createAnalyser();analyser.fftSize=256;source.connect(analyser);
   const data=new Uint8Array(analyser.fftSize);
   const tick=()=>{analyser.getByteTimeDomainData(data);let sum=0;for(const x of data){const n=(x-128)/128;sum+=n*n;}const rms=Math.sqrt(sum/data.length);append({at:Date.now(),motion:null,voiceEnergy:Math.min(100,rms*500),heartRate:null,hrv:null,eda:null});raf.current=requestAnimationFrame(tick);};
   tick();micOn=true;setMic(true);
  }catch(e){setStatus(e instanceof Error?e.message:'Microphone unavailable.');}
  if(motionOn||micOn)setStatus('Session active. Raw audio is processed locally for amplitude only; it is not recorded or uploaded.');
  else setStatus('No supported sensor permissions were granted.');
 }
 function append(s:SensorSample){setSamples(old=>[...old,s].slice(-300));}
 function stop(){if(raf.current!==null)cancelAnimationFrame(raf.current);raf.current=null;stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(motionHandler.current)window.removeEventListener('devicemotion',motionHandler.current);motionHandler.current=null;setMic(false);setMotion(false);setStatus('Session stopped. Samples remain only in this page until you leave.');}
 function clear(){stop();setSamples([]);setStatus('Session cleared.');}
 const chart=samples.slice(-60);
 return <main className="wrap"><span className="pill">Experimental · local processing</span><h1 style={{fontSize:'3rem'}}>Multimodal Signal Lab</h1><p className="muted">Explore sensor availability and within-session signal variation. This does not detect lies or determine credibility.</p>
 <div className="card grid"><h2>Sensor permissions</h2><p className="muted">Available browser sensors vary by device and browser. This prototype supports device motion and microphone amplitude. Heart rate, HRV, skin conductance, eye tracking and thermal imaging require compatible external hardware or dedicated device APIs and are not assumed to be available.</p><div className="action-row"><button className="btn" onClick={start}>Start sensor session</button><button className="btn secondary" onClick={stop}>Stop</button><button className="btn secondary" onClick={clear}>Clear</button></div><p className="muted">{status}</p><div className="action-row"><span className="tag">Motion: {motion?'on':'off'}</span><span className="tag">Microphone: {mic?'on':'off'}</span><span className="tag">{samples.length} samples</span></div></div>
 <div className="card grid" style={{marginTop:18}}><h2>Signal availability</h2>{result.signals.map(s=><div key={s.key} className="split-row"><div><b>{s.label}</b><p className="muted">{s.note}</p></div><span className="tag">{s.available? s.quality:'unavailable'}</span></div>)}<h2>Exploratory activity index</h2><div style={{fontSize:'2.5rem',fontWeight:700}}>{result.arousalIndex===null?'—':result.arousalIndex}<small className="muted" style={{fontSize:'.9rem'}}> / 100 · not deception probability</small></div><p className="muted">Sensor coverage: {result.coverage}%</p><p>{result.interpretation}</p></div>
 <div className="card grid" style={{marginTop:18}}><h2>Live signal trace</h2>{chart.length<2?<p className="muted">Start a session to populate the trace.</p>:<svg viewBox="0 0 600 160" role="img" aria-label="Recent sensor activity trace" style={{width:'100%',height:'auto'}}><line x1="0" y1="80" x2="600" y2="80" stroke="currentColor" opacity=".2"/><polyline fill="none" stroke="#7dd3fc" strokeWidth="2" points={chart.map((s,i)=>{const v=s.voiceEnergy??s.motion??0;return (i/(chart.length-1)*600)+','+(150-v*1.4)}).join(' ')}/></svg>}<p className="muted">Trace shows microphone amplitude when available, otherwise movement. It is not a deception signal.</p></div>
 <div className="card grid" style={{marginTop:18}}><h2>Accuracy & validation</h2><p><b>Validated deception accuracy: Not established.</b></p><p className="muted">No accuracy percentage or ROC curve is displayed because this app has no independently labeled, representative validation dataset. A valid evaluation needs preregistered ground truth, participant-independent train/test splits, sensitivity, specificity, balanced accuracy, calibration, confidence intervals, and external replication. Sensor anomaly scores must not be relabeled as accuracy.</p><p className="muted">Next validation stage: consented research protocol, synchronized sensors, baseline/rest periods, counterbalanced tasks, independent outcome adjudication, and held-out participants.</p></div>
 </main>
}