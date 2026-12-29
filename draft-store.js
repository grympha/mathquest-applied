// Device-only unsubmitted work. Never included in scoring, cloud records or backups.
import {SAVE_KEY,validInput} from './engine.js';
export const DRAFT_KEY=SAVE_KEY+'-drafts-v1';
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const goodId=id=>typeof id==='string'&&/^[A-Za-z0-9_.-]{1,100}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
const canDraft=a=>a?.finished===null&&goodId(a.id)&&Number.isInteger(a.index)&&a.index>=0&&a.index<a.answers.length&&(a.topic==='challenge'||a.answers[a.index]===null);
function validDraft(q,v){if(q.mode==='number')return typeof v==='string'&&v.length<=64&&/^[0-9+eE.\-]*$/.test(v);return validInput(q,v)}
export function createDraftStore(storage){
 function read(){try{const d=JSON.parse(storage.getItem(DRAFT_KEY)||'null');return d?.v===1&&plain(d.attempts)?d.attempts:{}}catch{return {}}}
 function put(attempts){try{storage.setItem(DRAFT_KEY,JSON.stringify({v:1,attempts}));return true}catch{return false}}
 function get(a,q){if(!canDraft(a))return null;const records=read(),r=own(records,a.id)?records[a.id]:null;const x=r?.seed===a.seed&&r?.level===a.level&&r?.topic===a.topic&&plain(r?.entries)&&own(r.entries,a.index)?r.entries[a.index]:null;return x&&x.base===a.answers[a.index]&&validDraft(q,x.value)?x.value:null}
 function set(a,q,v){if(!canDraft(a)||!validDraft(q,v))return false;const all=read(),existing=own(all,a.id)?all[a.id]:null;const entries=existing?.seed===a.seed&&existing?.topic===a.topic&&existing?.level===a.level&&plain(existing.entries)?existing.entries:{};const next={...entries,[a.index]:{base:a.answers[a.index],value:v}};return put({...all,[a.id]:{seed:a.seed,level:a.level,topic:a.topic,entries:next}})}
 function remove(a,index=null){if(!a||!goodId(a.id))return true;const all=read();if(!own(all,a.id))return true;const next={...all};if(index===null)delete next[a.id];else if(plain(next[a.id]?.entries)){next[a.id]={...next[a.id],entries:{...next[a.id].entries}};delete next[a.id].entries[index];if(!Object.keys(next[a.id].entries).length)delete next[a.id]}return put(next)}
 function prune(state){const active=new Set(Object.values(state.levels).map(l=>l.current).filter(a=>a?.finished===null&&goodId(a.id)).map(a=>a.id)),all=read(),next=Object.fromEntries(Object.entries(all).filter(([id])=>active.has(id)));return Object.keys(all).length===Object.keys(next).length||put(next)}
 return {get,set,remove,prune};
}
