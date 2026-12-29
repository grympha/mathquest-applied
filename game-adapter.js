import {SAVE_KEY,LEVELS,initial,validate,load} from './engine.js';
import {sha,MAX_BYTES} from './cloud-wire.js';
const FORMAT='mathquest-applied-progress', SAFETY_KEY=SAVE_KEY+'-before-cloud';
const kinds=new Set(LEVELS.flatMap(l=>l.topics.flatMap(t=>t.kinds)));
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k), plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
function exact(o,keys){return plain(o)&&Object.keys(o).length===keys.length&&keys.every(k=>own(o,k))}
function validId(v){return typeof v==='string'&&(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)||/^\d{1,16}\.\d{1,10}$/.test(v))}
function validKey(k){try{if(typeof k!=='string'||k.length>=300)return false;const i=k.indexOf(':');if(!kinds.has(k.slice(0,i)))return false;const obj=JSON.parse(k.slice(i+1));return plain(obj)&&Object.entries(obj).length>0&&Object.entries(obj).every(([key,v])=>/^[a-zA-Z]{1,16}$/.test(key)&&(Number.isFinite(v)||(Array.isArray(v)&&v.length<=12&&v.every(Number.isFinite))))}catch{return false}}
function recent(v){return Array.isArray(v)&&v.length<=120&&v.every(validKey)}
function canonical(raw){
 if(!exact(raw,['v','level','lang','levels'])||raw.v!==1||!LEVELS.some(l=>l.id===raw.level)||![0,1].includes(raw.lang)||!exact(raw.levels,LEVELS.map(l=>l.id)))throw Error('Invalid MathQuest progress');
 const out=initial();out.level=raw.level;out.lang=raw.lang;
 for(const l of LEVELS){const data=raw.levels[l.id],dest=out.levels[l.id],topics=[...l.topics.map(t=>t.id),'challenge'];
  if(!exact(data,['current','summary','recent','lastRecorded'])||!exact(data.summary,topics)||!recent(data.recent)||!(data.lastRecorded===null||validId(data.lastRecorded)))throw Error('Invalid MathQuest level');
  const a=data.current;
  if(a!==null){if(!exact(a,['v','level','topic','mode','seed','id','started','avoid','answers','index','finished'])||a.level!==l.id||!validId(a.id)||!recent(a.avoid)||a.seed<0||a.seed>4294967295||!validate(a))throw Error('Invalid MathQuest attempt');
   dest.current={v:1,level:a.level,topic:a.topic,mode:a.mode,seed:a.seed,id:a.id,started:a.started,avoid:[...a.avoid],answers:[...a.answers],index:a.index,finished:a.finished};
  }
  for(const id of topics){const s=data.summary[id];if(!exact(s,['attempts','best'])||!Number.isSafeInteger(s.attempts)||s.attempts<0||!Number.isInteger(s.best)||s.best<0||s.best>(id==='challenge'?20:6))throw Error('Invalid MathQuest score');dest.summary[id]={attempts:s.attempts,best:s.best}}
  dest.recent=[...data.recent];dest.lastRecorded=data.lastRecorded;
 }
 return out;
}
const parse=s=>canonical(JSON.parse(s));
function readable(s){const raw=s.getItem(SAVE_KEY);if(!raw)throw Error('No local learning progress');return parse(raw)}
export function hasProgress(s){try{readable(s);return true}catch{return false}}
export async function pack(s){const state=readable(s),payload=JSON.stringify(state),hash=await sha(payload),text=JSON.stringify({format:FORMAT,version:1,state,hash});return {text,hash}}
export async function unpack(text){if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_BYTES)throw Error('Backup too large');const box=JSON.parse(text);if(!exact(box,['format','version','state','hash'])||box.format!==FORMAT||box.version!==1)throw Error('Not a MathQuest Applied backup');const state=canonical(box.state),hash=await sha(JSON.stringify(state));if(hash!==box.hash)throw Error('Invalid backup checksum');return {state,hash}}
export async function apply(s,text){const {state}=await unpack(text);const before=s.getItem(SAVE_KEY),previous=s.getItem(SAFETY_KEY);try{if(before)s.setItem(SAFETY_KEY,before);s.setItem(SAVE_KEY,JSON.stringify(state))}catch{try{if(before===null)s.removeItem(SAVE_KEY);else s.setItem(SAVE_KEY,before);if(previous===null)s.removeItem(SAFETY_KEY);else s.setItem(SAFETY_KEY,previous)}catch{}throw Error('Local storage could not restore progress')}}
export function summary(s,ms=false){try{const v=readable(s);let passed=0,attempts=0;for(const l of LEVELS){const level=v.levels[l.id];for(const [id,x] of Object.entries(level.summary)){if(id!=='challenge'&&x.best>=5)passed++;attempts+=x.attempts}}return ms?passed+'/16 kes lulus · '+attempts+' cubaan':passed+'/16 cases passed · '+attempts+' attempts'}catch{return ms?'Tiada kemajuan sah':'No valid local progress'}}
export function initialise(s){s.setItem(SAVE_KEY,JSON.stringify(initial()))}
