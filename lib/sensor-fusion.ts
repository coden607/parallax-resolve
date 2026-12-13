export type SensorSample={at:number;motion:number|null;voiceEnergy:number|null;heartRate:number|null;hrv:number|null;eda:number|null};
export type SensorSignal={key:string;label:string;available:boolean;value:number|null;quality:'unavailable'|'low'|'moderate'|'high';note:string};
export type FusionResult={signals:SensorSignal[];arousalIndex:number|null;coverage:number;interpretation:string};
const clamp=(n:number)=>Math.max(0,Math.min(100,n));
export function fuseSignals(samples:SensorSample[]):FusionResult{
 const latest=samples.slice(-60);const definitions:{key:keyof Omit<SensorSample,'at'>;label:string;note:string;weight:number}[]=[
 {key:'motion',label:'Movement',note:'Movement can reflect activity, posture, device handling, or environment.',weight:1},
 {key:'voiceEnergy',label:'Voice energy',note:'Amplitude variation is not vocal stress or deception; speech content is not analyzed.',weight:1},
 {key:'heartRate',label:'Heart rate',note:'Heart rate is affected by activity, health, medication, caffeine, and emotion.',weight:1.2},
 {key:'hrv',label:'HRV',note:'HRV is sensitive to breathing, posture, activity, sleep, and device quality.',weight:1.2},
 {key:'eda',label:'Skin conductance',note:'Requires a compatible external sensor; browser APIs do not expose phone skin conductance.',weight:1}
 ];
 const signals=definitions.map(d=>{const vals=latest.map(s=>s[d.key]).filter((v):v is number=>typeof v==='number'&&Number.isFinite(v));const value=vals.length?vals[vals.length-1]:null;return {key:d.key,label:d.label,available:vals.length>0,value,quality:!vals.length?'unavailable':vals.length>=20?'moderate':'low',note:d.note} as SensorSignal});
 const available=signals.filter(s=>s.available);const coverage=Math.round(available.length/signals.length*100);
 if(!available.length)return {signals,arousalIndex:null,coverage,interpretation:'No sensor readings are available. Connect or enable supported sensors; no inference is made.'};
 // The index is deliberately a coverage-weighted activity/arousal proxy, not a deception score.
 const scores=available.map(s=>{const v=s.value??0;return clamp(v);});
 const arousalIndex=Math.round(scores.reduce((a,b)=>a+b,0)/scores.length);
 return {signals,arousalIndex,coverage,interpretation:'Exploratory multimodal activity index only. It is not calibrated against deception labels and must not be interpreted as credibility, honesty, or lie probability.'};
}
