"use client";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../../lib/supabase";

type Service = { service_id:number; name:string; platform:string; action:string; reward:number; available:number; delay:number };
type Order = { order_id:number; url:string; account:string; reward?:number };
export default function PRSocialWorkerDashboard() {
  const [services,setServices]=useState<Service[]>([]);
  const [orders,setOrders]=useState<Order[]>([]);
  const [token,setToken]=useState("");
  const [admin,setAdmin]=useState(false);
  const [health,setHealth]=useState<any>(null);
  const [platform,setPlatform]=useState("tiktok");
  const [usernames,setUsernames]=useState("");
  const [serviceId,setServiceId]=useState("");
  const [count,setCount]=useState("10");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("Loading…");
  const [lastFetched,setLastFetched]=useState("");

  const refresh=useCallback(async()=>{
    setBusy(true);
    try {
      const [h,s,session]=await Promise.all([
        fetch("/api/prsocial/health",{cache:"no-store"}),
        fetch("/api/prsocial/services",{cache:"no-store"}),
        supabase?.auth.getSession()
      ]);
      const hd=await h.json(); const sd=await s.json();
      setHealth(hd); setServices(Array.isArray(sd.services)?sd.services:[]);
      setToken(session?.data.session?.access_token||"");
      setAdmin(session?.data.session?.user?.app_metadata?.worker_role==="admin");
      setMessage(sd.error||hd.message||hd.error||"Provider catalogue loaded.");
      if (Array.isArray(sd.services)&&sd.services.length) setServiceId(v=>v||String(sd.services.find((x:Service)=>x.available>0)?.service_id||sd.services[0].service_id));
    } catch { setMessage("Could not contact the application server."); }
    finally { setBusy(false); }
  },[]);
  useEffect(()=>{void refresh();},[refresh]);

  async function callApi(path:string,body:any) {
    if (!token||!admin) throw new Error("Please sign in with your Waqas Worker administrator account.");
    const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify(body)});
    const d=await r.json();
    if(!r.ok||d.error) throw new Error(d.error||"Provider request failed.");
    return d;
  }
  async function link(e:FormEvent) {
    e.preventDefault();setBusy(true);
    try {
      const d=await callApi("/api/prsocial/accounts",{platform,usernames:usernames.split(/[\\n,]+/).map(x=>x.trim()).filter(Boolean)});
      setMessage("Linked: "+(d.added||0)+" new; "+(d.already_yours||0)+" already linked; check queued: "+(d.check_queued||0)+".");
    } catch(e) {setMessage(e instanceof Error?e.message:"Account linking failed.");}
    finally {setBusy(false);}
  }
  async function getOrders(e:React.FormEvent) {
    e.preventDefault();setBusy(true);setOrders([]);
    try {
      const selectedService=services.find(s=>String(s.service_id)===serviceId);
      const d=await callApi("/api/prsocial/orders",{service_id:Number(serviceId),count:Number(count),service_name:selectedService?.name,platform:selectedService?.platform,action:selectedService?.action});
      setOrders(Array.isArray(d.orders)?d.orders:[]);
      setLastFetched(new Date().toLocaleString());
      setMessage("PR.SOCIAL issued "+(d.issued||0)+" orders; saved "+(d.saved_tasks||0)+" to Available Tasks; duplicates "+((d.duplicate_order_ids||[]).length)+". Time limit: "+(d.ttl||600)+" seconds.");
    } catch(e) {setMessage(e instanceof Error?e.message:"Could not get orders.");}
    finally {setBusy(false);}
  }
  async function report(o:Order) {
    if(!window.confirm("Have you actually completed this order using the assigned account?"))return;
    setBusy(true);
    try {
      const d=await callApi("/api/prsocial/report",{reports:[{order_id:o.order_id,account:o.account}]});
      const item=(d.results||[]).find((x:any)=>x.order_id===o.order_id&&x.account===o.account);
      if(item?.ok) setOrders(v=>v.filter(x=>!(x.order_id===o.order_id&&x.account===o.account)));
      setMessage(item?.ok?"Completion accepted by PR.SOCIAL.":("Report result: "+(item?.error||"not accepted")));
    } catch(e) {setMessage(e instanceof Error?e.message:"Report failed.");}
    finally {setBusy(false);}
  }

  const panel:React.CSSProperties={background:"#131720",border:"1px solid #29313e",borderRadius:14,padding:18,marginBottom:14};
  const input:React.CSSProperties={display:"block",width:"100%",background:"#090d14",color:"white",border:"1px solid #394354",borderRadius:8,padding:10,marginTop:6};
  const button:React.CSSProperties={background:"#d9b765",color:"#111",border:0,borderRadius:8,padding:"11px 16px",fontWeight:700};
  const muted:React.CSSProperties={color:"#a0a7b2",fontSize:13};
  const th:React.CSSProperties={textAlign:"left",padding:9,color:"#d9b765",borderBottom:"1px solid #394354",whiteSpace:"nowrap"};
  const td:React.CSSProperties={padding:9,borderBottom:"1px solid #29313e",fontSize:13,verticalAlign:"top"};
  return <main style={{minHeight:"100vh",background:"#090b10",color:"#f4f1e8",padding:20,fontFamily:"Arial,sans-serif"}}>
    <div style={{maxWidth:1100,margin:"0 auto"}}>
      <a href="/" style={{color:"#d9b765"}}>← WAQAS WORKER</a>
      <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12,margin:"24px 0"}}>
        <div><small style={{color:"#d9b765",letterSpacing:2}}>PROVIDER TASK INTEGRATION</small><h1 style={{margin:"8px 0"}}>PR.SOCIAL Tasks</h1><p style={muted}>Service catalogue · Account linking · Order intake · Completion reporting</p></div>
        <button style={button} disabled={busy} onClick={refresh}>Refresh</button>
      </header>
      <section style={panel}>
        <div style={{display:"flex",gap:35,flexWrap:"wrap"}}>
          <div><small style={muted}>API</small><h2 style={{color:health?.connected?"#71d6a0":"#e9a36c"}}>{health?.connected?"Connected":"Not connected"}</h2></div>
          <div><small style={muted}>ORDER ENGINE</small><h2>{health?.redis===true?"Online":health?.redis===false?"Offline":"Unknown"}</h2></div>
          <div><small style={muted}>SERVICES</small><h2>{services.length}</h2></div>
          <div><small style={muted}>ACCESS</small><h2>{admin?"Admin":"Admin login required"}</h2></div>
        </div>
        <p style={muted}>{message}</p>
      </section>
      <section style={panel}>
        <h2>1. Link accounts to PR.SOCIAL</h2>
        <p style={muted}>PR.SOCIAL issues tasks only to accounts linked to this API key.</p>
        <form onSubmit={link} style={{display:"grid",gridTemplateColumns:"1fr 2fr auto",gap:12,alignItems:"end"}}>
          <label style={muted}>Platform<select style={input} value={platform} onChange={e=>setPlatform(e.target.value)}>{["tiktok","instagram","youtube","telegram","twitter","facebook"].map(x=><option key={x}>{x}</option>)}</select></label>
          <label style={muted}>Usernames (comma or line separated)<textarea required style={input} value={usernames} onChange={e=>setUsernames(e.target.value)} placeholder="@account_one, @account_two"/></label>
          <button style={button} disabled={busy||!admin}>Link accounts</button>
        </form>
      </section>
      <section style={panel}>
        <h2>2. Complete PR.SOCIAL service catalogue</h2>
        <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse"}}><thead><tr>{["ID","Service","Platform","Action","Reward USD","Open","Delay"].map(x=><th style={th} key={x}>{x}</th>)}</tr></thead><tbody>{services.map(s=><tr key={s.service_id}><td style={td}>{s.service_id}</td><td style={td}>{s.name}</td><td style={td}>{s.platform}</td><td style={td}>{s.action}</td><td style={td}>{"$"+Number(s.reward||0).toFixed(4)}</td><td style={td}>{s.available}</td><td style={td}>{s.delay}s</td></tr>)}</tbody></table></div>
      </section>
      <section style={panel}>
        <h2>3. Receive orders in Waqas Worker</h2>
        <p style={muted}>Orders taken from PR.SOCIAL are saved directly into the main Waqas Worker Available Tasks list. Each task keeps its assigned account and target link. Workers submit proof; after admin approval, the completion is reported to PR.SOCIAL.</p>
        <form onSubmit={getOrders} style={{display:"grid",gridTemplateColumns:"2fr 1fr auto",gap:12,alignItems:"end"}}>
          <label style={muted}>Service<select required style={input} value={serviceId} onChange={e=>setServiceId(e.target.value)}><option value="">Choose service</option>{services.map(s=><option key={s.service_id} value={s.service_id}>{"#"+s.service_id+" · "+s.name+" · "+s.available+" open"}</option>)}</select></label>
          <label style={muted}>Count<input style={input} type="number" min="1" max="200" value={count} onChange={e=>setCount(e.target.value)}/></label>
          <button style={button} disabled={busy||!admin||!serviceId}>Get orders</button>
        </form>
        <p style={muted}>Last fetched: {lastFetched||"—"} · Loaded: {orders.length}</p>
        {orders.length>0?<div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse"}}><thead><tr>{["Order","Assigned account","Target","Reward","Action"].map(x=><th style={th} key={x}>{x}</th>)}</tr></thead><tbody>{orders.map((o,i)=><tr key={o.order_id+"-"+o.account+"-"+i}><td style={td}>{o.order_id}</td><td style={td}>{o.account}</td><td style={{...td,maxWidth:280,overflowWrap:"anywhere"}}><a href={o.url} target="_blank" rel="noreferrer" style={{color:"#d9b765"}}>{o.url}</a></td><td style={td}>{"$"+Number(o.reward||0).toFixed(4)}</td><td style={td}><button style={button} disabled={busy||!admin} onClick={()=>void report(o)}>Report completed</button></td></tr>)}</tbody></table></div>:<p style={muted}>No orders loaded. Link eligible accounts, select a service and press Get orders.</p>}
      </section>
      <p style={muted}>API token remains server-side. Only Waqas Worker administrators can link accounts, pull orders and report completions. Report only work that has actually been completed.</p>
    </div>
  </main>;
}
