// Builds local.html: the shared library page, runnable by double-clicking (no claude.ai needed).
// Data is saved in this browser's localStorage, starting from seed-data.json.
// Usage: node build-local.js
const fs = require("fs");
const path = require("path");
const dir = __dirname;
const page = fs.readFileSync(path.join(dir, "shared", "index.html"), "utf8");
const seed = fs.readFileSync(path.join(dir, "seed-data.json"), "utf8");

const shim = `<script>
/* Local stand-in for the claude.ai runtime: a tiny document store in localStorage. */
(function(){
  const KEY="familyLibrary.local.v2";
  const SEED=${seed};
  let data;
  try{ data=JSON.parse(localStorage.getItem(KEY)); }catch(e){}
  if(!data||!data.books) data=JSON.parse(JSON.stringify(SEED));
  const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify(data)); }catch(e){ alert("Couldn't save: browser storage is full or blocked."); } };
  save();
  const listeners={};
  const snap=name=>{ const c=data[name]||{}; return {docs:Object.keys(c).map(id=>({id,exists:true,data:()=>c[id],metadata:{fromCache:false,hasPendingWrites:false}})),
    metadata:{fromCache:false,hasPendingWrites:false}}; };
  const notify=name=>(listeners[name]||[]).forEach(fn=>setTimeout(()=>fn(snap(name)),0));
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  const merge=(a,b)=>{ const o={...a}; for(const k in b){ o[k]=(b[k]&&typeof b[k]==="object"&&!Array.isArray(b[k])&&o[k]&&typeof o[k]==="object")?merge(o[k],b[k]):b[k]; } return o; };
  function doc(name,id){ return { id,
    async get(){ const v=(data[name]||{})[id]; return {id,exists:!!v,data:()=>v}; },
    async set(v){ (data[name]=data[name]||{})[id]=JSON.parse(JSON.stringify(v)); save(); notify(name); },
    async update(v){ const c=data[name]||{}; if(!c[id]) throw {code:"invalid_argument",message:"missing"}; c[id]=merge(c[id],JSON.parse(JSON.stringify(v))); save(); notify(name); },
    async delete(){ if(data[name]) delete data[name][id]; save(); notify(name); } }; }
  const db={ collection(name){ return {
    doc:id=>doc(name,id||uid()),
    async add(v){ const d=doc(name,uid()); await d.set(v); return d; },
    onSnapshot(fn){ (listeners[name]=listeners[name]||[]).push(fn); setTimeout(()=>fn(snap(name)),0); return ()=>{listeners[name]=listeners[name].filter(f=>f!==fn);}; } }; } };
  window.claude={ use: async n => n==="db"?db : n==="user"?{can:async()=>true,isOwner:async()=>true} : null };

  /* Backup controls for the local copy */
  window.addEventListener("DOMContentLoaded",()=>{
    const bar=document.createElement("div");
    bar.style.cssText="max-width:1440px;margin:0 auto 10px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;font:600 13px Nunito,system-ui,sans-serif;color:#6b6278";
    bar.innerHTML='<span style="flex:1">Local copy: saved in this browser only, not shared with the family page online.</span>'+
      '<button id="lx" style="border:0;border-radius:99px;padding:6px 14px;font:inherit;cursor:pointer;background:#fbf8f4">Download backup</button>'+
      '<label style="border-radius:99px;padding:6px 14px;cursor:pointer;background:#fbf8f4">Restore backup<input id="li" type="file" accept=".json" hidden></label>';
    document.querySelector(".wrap").prepend(bar);
    document.getElementById("lx").onclick=()=>{ const a=document.createElement("a");
      a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:"application/json"}));
      a.download="family-library-backup-"+new Date().toISOString().slice(0,10)+".json"; a.click(); };
    document.getElementById("li").onchange=e=>{ const f=e.target.files[0]; if(!f) return; f.text().then(t=>{
      try{ const d=JSON.parse(t); if(!d.books) throw 0; if(confirm("Replace everything in this local copy with the backup?")){ data=d; save(); location.reload(); } }
      catch(_){ alert("That file isn't a library backup."); } }); };
  });
})();
</script>`;

const out = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>
</head><body>
${shim}
${page}
</body></html>`;
fs.writeFileSync(path.join(dir, "local.html"), out);
console.log("Wrote local.html (" + Math.round(out.length / 1024) + " KB)");
