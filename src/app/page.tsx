"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type Service = { id:string; platform:string; service_name:string; description:string|null; price_per_1000:number; active:boolean };
type Order = { id:string; user_id:string; post_link:string; quantity:number; status:string; total_cost:number };
type Payment = { id:string; user_id:string; payment_method:string; amount:number; reference_number:string|null; status:string };
type Tx = { id:string; transaction_type:string; amount:number; status:string; created_at:string };
type Profile = { id:string; email:string|null; full_name:string|null };
type Wallet = { user_id:string; balance:number };
type ReferralCommission = { id:string; commission_amount:number; order_total:number; created_at:string; status:string };
type LeaderboardRow = { referral_code:string; referral_orders:number; total_earned:number };
const money = (n:number) => "PKR " + Number(n||0).toLocaleString("en-PK",{maximumFractionDigits:2});
const platforms = ["Instagram","YouTube","TikTok","Facebook","Telegram"];

export default function Home() {
  const [session,setSession] = useState<Session|null>(null);
  const [loading,setLoading] = useState(true);
  const [mode,setMode] = useState<"login"|"signup"|"forgot"|"reset">("login");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [confirmPassword,setConfirmPassword] = useState("");
  const [fullName,setFullName] = useState("");
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const [tab,setTab] = useState("Dashboard");
  const [services,setServices] = useState<Service[]>([]);
  const [orders,setOrders] = useState<Order[]>([]);
  const [payments,setPayments] = useState<Payment[]>([]);
  const [transactions,setTransactions] = useState<Tx[]>([]);
  const [profiles,setProfiles] = useState<Profile[]>([]);
  const [wallets,setWallets] = useState<Wallet[]>([]);
  const [balance,setBalance] = useState(0);
  const [referralCode,setReferralCode] = useState("");
  const [referralCommissions,setReferralCommissions] = useState<ReferralCommission[]>([]);
  const [referralLeaderboard,setReferralLeaderboard] = useState<LeaderboardRow[]>([]);
  const [serviceId,setServiceId] = useState("");
  const [postLink,setPostLink] = useState("");
  const [quantity,setQuantity] = useState("1000");
  const [paymentMethod,setPaymentMethod] = useState("JazzCash");
  const [amount,setAmount] = useState("");
  const [reference,setReference] = useState("");
  const [newPlatform,setNewPlatform] = useState("Instagram");
  const [newService,setNewService] = useState("");
  const [newDescription,setNewDescription] = useState("");
  const [newPrice,setNewPrice] = useState("");
  const [orderSearch,setOrderSearch] = useState("");
  const [orderStatusFilter,setOrderStatusFilter] = useState("All");
  const [adminOrderSearch,setAdminOrderSearch] = useState("");
  const [adminOrderStatus,setAdminOrderStatus] = useState("All");

  const isAdmin = session?.user.app_metadata?.role === "admin";
  const refresh = useCallback(async (s:Session) => {
    if (!supabase) return;
    const admin = s.user.app_metadata?.role === "admin";
    const uid = s.user.id;
    const [w,sv,ord,pay,tx,profile,commissions,leaderboard] = await Promise.all([
      supabase.from("wallets").select("balance").eq("user_id",uid).maybeSingle(),
      supabase.from("services").select("*").order("platform"),
      supabase.from("orders").select("*").order("created_at",{ascending:false}).limit(admin?100:30),
      supabase.from("payment_requests").select("*").order("created_at",{ascending:false}).limit(admin?100:30),
      supabase.from("transactions").select("*").order("created_at",{ascending:false}).limit(admin?100:30),
      supabase.from("profiles").select("referral_code").eq("id",uid).maybeSingle(),
      supabase.from("referral_commissions").select("id,commission_amount,order_total,created_at,status").eq("referrer_id",uid).order("created_at",{ascending:false}).limit(100),
      supabase.rpc("get_referral_leaderboard")
    ]);
    setBalance(Number(w.data?.balance||0)); setReferralCode(profile.data?.referral_code||""); setReferralCommissions(commissions.data||[]); setReferralLeaderboard(leaderboard.data||[]); setServices(sv.data||[]);
    setOrders(ord.data||[]); setPayments(pay.data||[]); setTransactions(tx.data||[]);
    if(admin) {
      const [p,allW] = await Promise.all([
        supabase.from("profiles").select("id,email,full_name"),
        supabase.from("wallets").select("user_id,balance")
      ]);
      setProfiles(p.data||[]); setWallets(allW.data||[]);
    } else { setProfiles([]); setWallets([]); }
    if(!serviceId && sv.data?.[0]) setServiceId(sv.data[0].id);
  },[serviceId]);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let alive = true;
    supabase.auth.getSession().then(({data}) => {
      if (!alive) return;
      setSession(data.session);
      if(data.session) void refresh(data.session);
      setLoading(false);
    });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((event,s) => {
      if(!alive) return;
      setSession(s);
      if(event === "PASSWORD_RECOVERY") { setMode("reset"); setNotice("Choose a new password for your account."); }
      if(s) window.setTimeout(() => { if(alive) void refresh(s); },0);
      else { setBalance(0); setOrders([]); setPayments([]); setTransactions([]); }
    });
    const url = new URL(window.location.href);
    if(url.searchParams.get("reset")==="1") { setMode("reset"); setNotice("Enter and confirm your new password."); }
    return () => { alive=false; subscription.unsubscribe(); };
  },[refresh]);

  async function submitAuth(e:FormEvent) {
    e.preventDefault(); if(!supabase) return;
    setBusy(true); setNotice("");
    try {
      if(mode==="forgot") {
        const {error} = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: "https://waqas-smm.vercel.app/?reset=1"
        });
        setNotice(error ? error.message : "Password reset link sent. Check your email inbox.");
      } else if(mode==="reset") {
        if(password.length<8) throw new Error("Password must be at least 8 characters.");
        if(password!==confirmPassword) throw new Error("Passwords do not match.");
        const {error} = await supabase.auth.updateUser({password});
        if(error) throw error;
        window.history.replaceState({},document.title,window.location.pathname);
        setPassword(""); setConfirmPassword(""); setMode("login");
        setNotice("Password updated successfully. Please sign in with your new password.");
      } else {
        const result = mode==="signup"
          ? await supabase.auth.signUp({email:email.trim(),password,options:{data:{full_name:fullName,referral_code:new URLSearchParams(window.location.search).get("ref")?.trim().toUpperCase()||null}}})
          : await supabase.auth.signInWithPassword({email:email.trim(),password});
        if(result.error) throw result.error;
        setNotice(mode==="signup"&&!result.data.session ? "Account created. Check your email to confirm, then sign in." : "Welcome to Waqas SMM.");
      }
    } catch(err) { setNotice(err instanceof Error ? err.message : "Something went wrong."); }
    finally { setBusy(false); }
  }

  async function signOut() { if(supabase) await supabase.auth.signOut(); setTab("Dashboard"); }
  async function adminAction(action:string,id:string) {
    if(!supabase || !session) return;
    setBusy(true);
    const key=action.includes("payment")?"p_payment_id":"p_order_id";
    const {error}=await supabase.rpc(action,{[key]:id});
    setNotice(error?.message||"Action completed.");
    if(!error) await refresh(session);
    setBusy(false);
  }

  if(loading) return <main className="center">Loading Waqas SMM…</main>;
  if(!supabase) return <main className="center">Supabase configuration missing.</main>;

  if(!session) return <main className="auth">
    <div className="brand"><b>WAQAS <i>SMM</i></b><small>YOUR SOCIAL GROWTH WORKSPACE</small></div>
    <form className="panel authbox" onSubmit={submitAuth}>
      <small className="eyebrow">WELCOME TO WAQAS SMM</small>
      <h1>{mode==="signup"?"Create account":mode==="forgot"?"Reset your password":mode==="reset"?"Choose a new password":"Welcome back"}</h1>
      {mode!=="forgot"&&mode!=="reset"&&<div className="tabs">
        <button type="button" className={mode==="login"?"chosen":""} onClick={()=>{setMode("login");setNotice("");}}>Sign in</button>
        <button type="button" className={mode==="signup"?"chosen":""} onClick={()=>{setMode("signup");setNotice("");}}>Sign up</button>
      </div>}
      {mode==="signup"&&<label>Full name<input required value={fullName} onChange={e=>setFullName(e.target.value)}/></label>}
      {mode!=="reset"&&<label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label>}
      {mode!=="forgot"&&<label>{mode==="reset"?"New password":"Password"}<input type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} /></label>}
      {mode==="reset"&&<label>Confirm new password<input type="password" minLength={8} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} /></label>}
      <button className="primary" disabled={busy}>{busy?"Please wait…":mode==="signup"?"Create account":mode==="forgot"?"Send reset link":mode==="reset"?"Update password":"Sign in"}</button>
      {mode==="login"&&<button type="button" className="linkButton" onClick={()=>{setMode("forgot");setNotice("");}}>Forgot password?</button>}
      {(mode==="forgot"||mode==="reset")&&<button type="button" className="linkButton" onClick={()=>{setMode("login");setNotice("");}}>Back to sign in</button>}
      {notice&&<p className="notice">{notice}</p>}
    </form>
  </main>;

  const userName=(id:string)=>profiles.find(p=>p.id===id)?.full_name||profiles.find(p=>p.id===id)?.email||id.slice(0,8);
  const nav=["Dashboard","New Campaign","Services","My Orders","Wallet","Transactions","Referral","Settings",...(isAdmin?["Admin"]:[])];
  const chosen=services.find(s=>s.id===serviceId);
  async function createOrder(e:FormEvent) {
    e.preventDefault(); if(!supabase||!session) return; setBusy(true);
    const {error}=await supabase.rpc("create_order",{p_service_id:serviceId,p_post_link:postLink,p_quantity:Number(quantity)});
    setNotice(error?.message||"Order submitted for admin approval. Wallet is charged only after approval.");
    if(!error){setPostLink("");await refresh(session);setTab("My Orders");} setBusy(false);
  }
  async function createPayment(e:FormEvent) {
    e.preventDefault(); if(!supabase||!session) return; setBusy(true);
    const {error}=await supabase.rpc("create_payment_request",{p_payment_method:paymentMethod,p_amount:Number(amount),p_reference_number:reference||null});
    setNotice(error?.message||"Payment request sent for verification.");
    if(!error){setAmount("");setReference("");await refresh(session);setTab("Transactions");} setBusy(false);
  }
  async function addService(e:FormEvent) {
    e.preventDefault(); if(!supabase||!session) return; setBusy(true);
    const {error}=await supabase.from("services").insert({platform:newPlatform,service_name:newService,description:newDescription||null,price_per_1000:Number(newPrice),active:true});
    setNotice(error?.message||"Service added."); if(!error){setNewService("");setNewDescription("");setNewPrice("");await refresh(session);} setBusy(false);
  }

  return <main className="app">
    <aside className="sidebar">
      <div className="brand"><b>WAQAS <i>SMM</i></b><small>MARKETING WORKSPACE</small></div>
      <div className="navlabel">WORKSPACE</div>
      <nav>{nav.map(n=><button key={n} className={tab===n?"nav active":"nav"} onClick={()=>{setTab(n);setNotice("");}}>{n}</button>)}</nav>
      <a className="telegramSupport" href="https://t.me/redlofer" target="_blank" rel="noopener noreferrer">✈ Telegram Support</a>
      <a className="telegramSupport telegramChannel" href="https://t.me/WaqasInsights" target="_blank" rel="noopener noreferrer">✈ Waqas Insights Telegram Channel</a>
      <div className="account"><b>{session.user.email}</b><button onClick={signOut}>Sign out</button></div>
    </aside>
    <section className="content">
      <header><div><small className="eyebrow">WAQAS SMM / WORKSPACE</small><h1>{tab}</h1></div><span className="pill">{isAdmin?"Administrator":"Account active"}</span></header>
      {notice&&<p className="notice">{notice}</p>}
      {tab==="Dashboard"&&<>
        <div className="hero"><small>GROW YOUR DIGITAL PRESENCE</small><h2>Grow your brand.<br/><i>Promote smarter.</i></h2><p>Manage your social campaigns from one simple dashboard.</p><button className="primary" onClick={()=>setTab("New Campaign")}>Create campaign →</button></div>
        <div className="stats"><div className="panel"><small>WALLET BALANCE</small><h2>{money(balance)}</h2></div><div className="panel"><small>YOUR ORDERS</small><h2>{orders.length}</h2></div><div className="panel"><small>ACTIVE SERVICES</small><h2>{services.filter(s=>s.active).length}</h2></div></div>
        <h2>Choose a platform</h2><div className="cards">{platforms.map(p=><button className="panel platform" key={p} onClick={()=>setTab("Services")}>{p}<small>Explore services →</small></button>)}</div>
      </>}
      {tab==="Services"&&<><h2>Available services</h2><div className="cards">{services.filter(s=>s.active||isAdmin).map(s=><div className="panel" key={s.id}><small>{s.platform}{s.active?"":" · PAUSED"}</small><h3>{s.service_name}</h3><p>{s.description}</p><h3>{money(s.price_per_1000)} / 1,000</h3>{isAdmin?<button className="secondary" disabled={busy} onClick={async()=>{if(!supabase)return;setBusy(true);const {error}=await supabase.from("services").update({active:!s.active}).eq("id",s.id);setNotice(error?.message||"Service updated.");if(!error)await refresh(session);setBusy(false);}}>{s.active?"Pause":"Activate"}</button>:<button className="primary" onClick={()=>{setServiceId(s.id);setTab("New Campaign");}}>Order service</button>}</div>)}</div>{!services.length&&<p className="panel">No services added yet.</p>}</>}
      {tab==="New Campaign"&&<form className="panel form" onSubmit={createOrder}><h2>Create campaign</h2><label>Service<select value={serviceId} onChange={e=>setServiceId(e.target.value)}>{services.filter(s=>s.active).map(s=><option key={s.id} value={s.id}>{s.platform} — {s.service_name}</option>)}</select></label><p className="hint">Rate: {money(chosen?.price_per_1000||0)} per 1,000 · Estimated total: {money((chosen?.price_per_1000||0)*Number(quantity||0)/1000)}</p><label>Post / profile URL<input type="url" required value={postLink} onChange={e=>setPostLink(e.target.value)} placeholder="https://…"/></label><label>Quantity<input type="number" min="1" max="1000000" required value={quantity} onChange={e=>setQuantity(e.target.value)}/></label><button className="primary" disabled={busy||!services.some(s=>s.active)}>Submit order request</button><small>Admin approval is required before your wallet is charged.</small></form>}
      {tab==="My Orders"&&<div className="panel"><h2>My orders</h2><div className="form"><label>Search orders<input value={orderSearch} onChange={e=>setOrderSearch(e.target.value)} placeholder="Search by link or order ID"/></label><label>Filter by status<select value={orderStatusFilter} onChange={e=>setOrderStatusFilter(e.target.value)}>{["All","pending","processing","completed","rejected","cancelled","partial","failed"].map(x=><option key={x} value={x}>{x==="All"?"All statuses":x.charAt(0).toUpperCase()+x.slice(1)}</option>)}</select></label></div><Table headers={["Order ID","Link","Quantity","Total","Status"]} rows={orders.filter(o=>(orderStatusFilter==="All"||o.status.toLowerCase()===orderStatusFilter)&&(o.post_link.toLowerCase().includes(orderSearch.toLowerCase())||o.id.toLowerCase().includes(orderSearch.toLowerCase()))).map(o=>[o.id.slice(0,8),o.post_link,String(o.quantity),money(o.total_cost),o.status])}/></div>}
      {tab==="Wallet"&&<><div className="hero"><small>YOUR CURRENT BALANCE</small><h2>{money(balance)}</h2><p>Funds are credited after payment verification.</p></div>{(paymentMethod==="JazzCash"||paymentMethod==="Easypaisa")&&<div className="panel"><small>PAYMENT ACCOUNT DETAILS</small><h2>Muhammad Waqas</h2><p><b>Account number:</b> 03481574114</p><p><b>Available methods:</b> JazzCash / Easypaisa</p><p className="hint">Send your payment to this account, then enter the transaction reference below and submit your request. Your wallet will be credited after admin verification.</p></div>}{paymentMethod==="Binance / USDT"&&<div className="panel"><small>BINANCE DEPOSIT DETAILS</small><h2>USDT · BEP20 (BSC)</h2><p><b>Network:</b> BNB Smart Chain (BEP20) — select BEP20 only</p><p><b>Wallet address:</b><br/><code>0x043a8c390744550bb2f2a3ab3b5af6b180c81206</code></p><div style={{display:"flex",justifyContent:"center",padding:"16px"}}><img src={"https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=0x043a8c390744550bb2f2a3ab3b5af6b180c81206"} alt="USDT BEP20 deposit QR code" width="240" height="240"/></div><p className="hint">Send USDT on the BEP20 network only. Sending through another network may result in permanent loss. After transfer, enter the transaction hash (TxID) below. Funds are credited after admin verification.</p></div>}{paymentMethod==="Bank Transfer"&&<div className="panel"><small>BANK DEPOSIT DETAILS</small><h2>Meezan Bank</h2><p><b>Account Name:</b> Muhammad Waqas</p><p><b>IBAN:</b><br/><code>PK11MEZN0000300114513649</code></p><div style={{display:"flex",justifyContent:"center",padding:"16px"}}><img src={"https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=PK11MEZN0000300114513649"} alt="Meezan Bank IBAN QR code" width="240" height="240"/></div><p className="hint">Scan the QR code or copy the IBAN to make your bank transfer. Enter the transaction reference below. Funds are credited after admin verification.</p></div>}<form className="panel form" onSubmit={createPayment}><h2>Request wallet top-up</h2><label>Payment method<select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}>{["JazzCash","Easypaisa","Bank Transfer","Binance / USDT"].map(x=><option key={x}>{x}</option>)}</select></label><label>Amount (PKR)<input type="number" min="1" max="10000000" step=".01" required value={amount} onChange={e=>setAmount(e.target.value)}/></label><label>Transaction reference<input value={reference} onChange={e=>setReference(e.target.value)} placeholder="Transaction ID"/></label><button className="primary" disabled={busy}>Submit payment request</button></form></>}
      {tab==="Referral"&&<><div className="hero"><small>YOUR REFERRAL LINK · 5% COMMISSION</small><h2>Invite friends.<br/><i>Earn rewards.</i></h2><p>Share your link. When a referred user completes a paid order, 5% of that order total is credited to your wallet.</p><div className="panel"><b>{referralCode||"Preparing your referral code…"}</b><p style={{wordBreak:"break-all"}}>{typeof window!=="undefined"&&referralCode?window.location.origin+"/?ref="+referralCode:""}</p><button className="primary" disabled={!referralCode} onClick={()=>{void navigator.clipboard.writeText(window.location.origin+"/?ref="+referralCode).then(()=>setNotice("Referral link copied."));}}>Copy referral link</button></div></div><div className="stats"><div className="panel"><small>REFERRAL EARNINGS</small><h2>{money(referralCommissions.reduce((sum,x)=>sum+Number(x.commission_amount||0),0))}</h2></div><div className="panel"><small>COMPLETED REFERRAL ORDERS</small><h2>{referralCommissions.length}</h2></div></div><div className="panel"><h2>🏆 Top 10 Referral Leaders</h2><p className="hint">Ranked by total completed referral commission. Referral codes are shown instead of personal details.</p><Table headers={["Rank","Referral code","Completed orders","Total earned"]} rows={referralLeaderboard.map((x,i)=>[String(i+1),x.referral_code,String(x.referral_orders),money(x.total_earned)])}/></div><div className="panel"><h2>Referral commissions</h2><Table headers={["Order total","Your 5% commission","Date"]} rows={referralCommissions.map(x=>[money(x.order_total),money(x.commission_amount),new Date(x.created_at).toLocaleDateString()])}/><p className="hint">Commission is credited automatically when your referred user order is marked completed by the admin.</p></div></>}
      {tab==="Transactions"&&<div className="panel"><h2>Wallet transactions</h2><Table headers={["Type","Amount","Status","Date"]} rows={transactions.map(t=>[t.transaction_type.replaceAll("_"," "),money(t.amount),t.status,new Date(t.created_at).toLocaleDateString()])}/><h3>Payment requests</h3><Table headers={["Method","Amount","Status"]} rows={payments.map(p=>[p.payment_method,money(p.amount),p.status])}/></div>}
      {tab==="Settings"&&<div className="panel"><h2>Account</h2><p>{session.user.email}</p><p>Role: {isAdmin?"Administrator":"Customer"}</p><button className="secondary" onClick={signOut}>Sign out</button></div>}
      {tab==="Admin"&&isAdmin&&<>
        <div className="panel"><h2>Find customer orders</h2><div className="form"><label>Search by order ID, customer or link<input value={adminOrderSearch} onChange={e=>setAdminOrderSearch(e.target.value)} placeholder="Enter order ID, email or URL"/></label><label>Filter orders by status<select value={adminOrderStatus} onChange={e=>setAdminOrderStatus(e.target.value)}>{["All","pending","processing","completed","rejected","cancelled","partial","failed"].map(x=><option key={x} value={x}>{x==="All"?"All statuses":x.charAt(0).toUpperCase()+x.slice(1)}</option>)}</select></label></div></div>
        <div className="stats"><div className="panel"><small>PENDING PAYMENTS</small><h2>{payments.filter(p=>p.status==="pending").length}</h2></div><div className="panel"><small>PENDING ORDERS</small><h2>{orders.filter(o=>o.status==="pending").length}</h2></div><div className="panel"><small>USERS</small><h2>{profiles.length}</h2></div></div>
        <div className="panel"><h2>Payment verification</h2><Table headers={["Customer","Method / Ref","Amount","Status","Actions"]} rows={payments.map(p=>[userName(p.user_id),p.payment_method+" / "+(p.reference_number||"—"),money(p.amount),p.status,p.status==="pending"?<span className="actions"><button className="mini approve" disabled={busy} onClick={()=>void adminAction("admin_approve_payment",p.id)}>Approve</button><button className="mini reject" disabled={busy} onClick={()=>void adminAction("admin_reject_payment",p.id)}>Reject</button></span>:"—"])}/></div>
        <div className="panel"><h2>Order fulfilment</h2><Table headers={["Customer / Link","Qty","Cost","Status","Actions"]} rows={orders.filter(o=>(adminOrderStatus==="All"||o.status.toLowerCase()===adminOrderStatus)&&(o.post_link.toLowerCase().includes(adminOrderSearch.toLowerCase())||o.id.toLowerCase().includes(adminOrderSearch.toLowerCase())||userName(o.user_id).toLowerCase().includes(adminOrderSearch.toLowerCase())||(profiles.find(p=>p.id===o.user_id)?.email||"").toLowerCase().includes(adminOrderSearch.toLowerCase()))).map(o=>[userName(o.user_id)+" · "+o.post_link,String(o.quantity),money(o.total_cost),o.status,o.status==="pending"?<span className="actions"><button className="mini approve" disabled={busy} onClick={()=>void adminAction("admin_approve_order",o.id)}>Approve & charge</button><button className="mini reject" disabled={busy} onClick={()=>void adminAction("admin_reject_order",o.id)}>Reject</button></span>:o.status==="processing"?<span className="actions"><button className="mini approve" disabled={busy} onClick={()=>void adminAction("admin_complete_order",o.id)}>Complete</button><button className="mini reject" disabled={busy} onClick={()=>void adminAction("admin_refund_order",o.id)}>Refund</button></span>:"—"])}/></div>
        <form className="panel form" onSubmit={addService}><h2>Add service</h2><label>Platform<select value={newPlatform} onChange={e=>setNewPlatform(e.target.value)}>{platforms.map(p=><option key={p}>{p}</option>)}</select></label><label>Service name<input required value={newService} onChange={e=>setNewService(e.target.value)}/></label><label>Description<input value={newDescription} onChange={e=>setNewDescription(e.target.value)}/></label><label>Price per 1,000 (PKR)<input type="number" min=".01" step=".01" required value={newPrice} onChange={e=>setNewPrice(e.target.value)}/></label><button className="primary" disabled={busy}>Add service</button></form>
        <div className="panel"><h2>Customer wallets</h2><Table headers={["Customer","Email","Balance"]} rows={wallets.map(w=>[userName(w.user_id),profiles.find(p=>p.id===w.user_id)?.email||"—",money(w.balance)])}/></div>
      </>}
      <footer>© {new Date().getFullYear()} Waqas SMM · Built for smarter social growth.</footer>
    </section>
  </main>;
}

function Table({headers,rows}:{headers:string[];rows:React.ReactNode[][]}) {
  return <div className="tablewrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table>{!rows.length&&<p className="empty">No records yet.</p>}</div>;
}
