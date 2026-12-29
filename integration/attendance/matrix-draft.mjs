// Unsaved register cells. A draft belongs to one account, school, year, section and period, and every
// cell keeps the value the server had when it was first edited (its base), for a three-way comparison.
const LEGACY='nippur-matrix-draft:';
export function draftKey({userId,school,year},section,period=0){
  if(!userId||!school||!year||!section)throw Error('تعذر تحديد صاحب المسودة');
  return ['nippur-draft-v2',school,userId,year,section,period].join(':');
}
export const state=(cell,server='')=>cell.mark===server?'saved':cell.base===server?'clean':'conflict';
const parse=text=>{try{const v=JSON.parse(text);return v&&typeof v==='object'?v:{};}catch{return {};}};
// Re-read before every write so another tab of the same account does not lose its cells.
export function createStore(storage,key){
  let memory={},broken=false;
  const all=()=>{if(broken)return {...memory};try{return parse(storage.getItem(key)||'{}');}catch{broken=true;return {...memory};}};
  const set=changes=>{const cells=all();for(const [k,v] of Object.entries(changes)){if(v)cells[k]=v;else delete cells[k];}memory=cells;
    try{if(Object.keys(cells).length)storage.setItem(key,JSON.stringify(cells));else storage.removeItem(key);broken=false;}catch{broken=true;}return !broken;};
  return {all,set};
}
// Drafts written by 1.0.0 carry no owner, so they are only restored when the user asks.
export function legacyDrafts(storage,section){
  const keys=[],cells={};
  try{for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k?.startsWith(LEGACY+section+':'))keys.push(k);}
    for(const k of keys){const old=parse(storage.getItem(k));for(const [cell,mark] of Object.entries(old.edits||{}))if(mark)cells[cell]={mark,base:old.base?.[cell]||''};}}catch{}
  return {cells,count:Object.keys(cells).length,remove(){try{for(const k of keys)storage.removeItem(k);}catch{}}};
}
