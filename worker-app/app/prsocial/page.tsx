"use client";
import { useCallback, useEffect, useState } from "react";
type Health = { connected:boolean; provider?:string; version?:string; redis?:boolean; error?:string };
type Service = { service_id:number; name:string; platform:string; action:string; reward:number; available:number; delay:number };
export default function PRSocialWorkerDashboard() {
  const [health,setHealth]=useState<Health|null>(null);
  const [services,setServices]=useState<Service[]>([]);
  const [info,setInfo]=useState("Loading provider information…");
  const [busy,setBusy]=useState(false);
  const [checked,setChecked]=useState("");
  const refresh=useCallback(async()=>{
    setBusy(true);
    try {
      const [h,s]=await Promise.all([fetch("/api/prsocial/health",{cache:"no-store"}),fetch("/api/prsocial/services",{cache:"no-store"})]);
      const hd=await h.json(); const sd=await s.json();
      setHealth(hd); setServices(Array.isArray(sd.services)?sd.services:[]);
      setInfo(sd.error || (sd.configured?"Catalogue loaded. Restricted engagement services are hidden.":"Add the Worker API key in Vercel Environment Variables."));
      setChecked(new Date().toLocaleString());
    } catch { setInfo("Could not contact the application server."); }
    finally { setBusy(false); }
  },[]);
  useEffect(()=>{ void refresh(); },[refresh]);
  return <main style={{minHeight:"100vh",background:"#090b10",color:"#f4f1e8",padding:"28px 18px",fontFamily:"Arial,sans-serif"}}>
    <div style={{maxWidth:1050,margin:"0 auto"}}>
      <a href="/" style={{color:"#d9b765",textDecoration:"none"}}>← WAQAS WORKER</a>
      <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:16,flexWrap:"wrap",margin:"26px 0"}}>
        <div><div style={{color:"#d9b765",letterSpacing:3,fontSize:12}}>DEVELOPER INTEGRATION</div><h1 style={{fontSize:32,margin:"8px 0"}}>PR.SOCIAL Worker API</h1><p style={muted}>Secure connection monitor and approved service catalogue</p></div>
        <button onClick={refresh} disabled={busy} style={{background:"#d9b765",color:"#111",border:0,borderRadius:10,padding:"12px 18px",fontWeight:700}}>{busy?"Checking…":"Refresh connection"}</button>
      </header>
      <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:14}}>
        <article style={card}><small style={muted}>API CONNECTION</small><h2 style={{color:health?.connected?"#71d6a0":"#e9a36c"}}>{health?.connected?"Connected":"Not connected"}</h2><p style={muted}>{health?.error||health?.provider||"Checking provider…"}</p></article>
        <article style={card}><small style={muted}>API VERSION</small><h2>{health?.version||"—"}</h2><p style={muted}>Live provider response</p></article>
        <article style={card}><small style={muted}>ORDER ENGINE</small><h2 style={{color:health?.redis?"#71d6a0":"#e9a36c"}}>{health?.redis===true?"Online":health?.redis===false?"Unavailable":"—"}</h2><p style={muted}>Provider-side status</p></article>
        <article style={card}><small style={muted}>APPROVED SERVICES</small><h2>{services.length}</h2><p style={muted}>After safety filtering</p></article>
      </section>
      <section style={{...card,marginTop:16}}>
        <h2 style={{marginTop:0}}>Service catalogue</h2><p style={muted}>{info}</p>
        {services.length===0?<div style={{border:"1px dashed #444957",borderRadius:12,padding:22,color:"#a6a8b0"}}>No approved service types are currently available to display.</div>:<div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",textAlign:"left"}}><thead><tr>{["Service","Platform","Action","Reward (USD)","Available","Delay"].map(x=><th key={x} style={th}>{x}</th>)}</tr></thead><tbody>{services.map(s=><tr key={s.service_id}><td style={td}>{s.name} <small style={muted}>#{s.service_id}</small></td><td style={td}>{s.platform}</td><td style={td}>{s.action}</td><td style={td}>{"$"+Number(s.reward).toFixed(4)}</td><td style={td}>{s.available}</td><td style={td}>{s.delay}s</td></tr>)}</tbody></table></div>}
      </section>
      <footer style={{color:"#777d89",fontSize:12,marginTop:18}}>Last checked: {checked||"—"} · API token stays server-side and is never sent to the browser.</footer>
    </div>
  </main>;
}
const card:React.CSSProperties={background:"#131720",border:"1px solid #272e3a",borderRadius:16,padding:20};
const muted:React.CSSProperties={color:"#9ba2ae",fontSize:13};
const th:React.CSSProperties={color:"#d9b765",fontSize:12,padding:"12px 10px",borderBottom:"1px solid #343b48",whiteSpace:"nowrap"};
const td:React.CSSProperties={padding:"14px 10px",borderBottom:"1px solid #252c37",fontSize:14,whiteSpace:"nowrap"};
