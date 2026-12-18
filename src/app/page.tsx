"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type Service = { id:string; platform:string; service_name:string; description:string|null; price_per_1000:number; active:boolean };
type Order = { id:string; user_id:string; service_id:string; post_link:string; quantity:number; status:string; total_cost:number; created_at:string };
type Payment = { id:string; user_id:string; payment_method:string; amount:number; reference_number:string|null; status:string };
type Tx = { id:string; transaction_type:string; amount:number; status:string; created_at:string };
type Profile = { id:string; email:string|null; full_name:string|null };
type Wallet = { user_id:string; balance:number };
type ReferralCommission = { id:string; commission_amount:number; order_total:number; created_at:string; status:string };
type LeaderboardRow = { referral_code:string; referral_orders:number; total_earned:number };
type Ticket = { id:string; user_id:string; order_id:string|null; subject:string; message:string; attachment_path:string|null; attachment_url?:string|null; status:string; admin_reply:string|null; created_at:string; replied_at:string|null };
const money = (n:number) => "PKR " + Number(n||0).toLocaleString("en-PK",{maximumFractionDigits:2});
const usd = (n:number) => "$" + Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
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
  const [cornerMenuOpen,setCornerMenuOpen] = useState(false);
  const [mobileNavOpen,setMobileNavOpen] = useState(false);
  const [services,setServices] = useState<Service[]>([]);
  const [orders,setOrders] = useState<Order[]>([]);
  const [lastOrderSync,setLastOrderSync] = useState<Date|null>(null);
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
  const [tickets,setTickets] = useState<Ticket[]>([]);
  const [ticketSubject,setTicketSubject] = useState("");
  const [ticketMessage,setTicketMessage] = useState("");
  const [ticketOrderId,setTicketOrderId] = useState("");
  const [ticketFile,setTicketFile] = useState<File|null>(null);
  const [adminTicketReply,setAdminTicketReply] = useState<Record<string,string>>({});

  const isAdmin = session?.user.app_metadata?.role === "admin";
  const refresh = useCallback(async (s:Session) => {
    if (!supabase) return;
    const admin = s.user.app_metadata?.role === "admin";
    const uid = s.user.id;
    const client = supabase;
    const [w,sv,ord,pay,tx,profile,commissions,leaderboard,ticketResult] = await Promise.all([
      supabase.from("wallets").select("balance").eq("user_id",uid).maybeSingle(),
      supabase.from("services").select("*").order("platform"),
      supabase.from("orders").select("*").order("created_at",{ascending:false}).limit(admin?100:30),
      supabase.from("payment_requests").select("*").order("created_at",{ascending:false}).limit(admin?100:30),
      supabase.from("transactions").select("*").order("created_at",{ascending:false}).limit(admin?100:30),
      supabase.from("profiles").select("referral_code").eq("id",uid).maybeSingle(),
      supabase.from("referral_commissions").select("id,commission_amount,order_total,created_at,status").eq("referrer_id",uid).order("created_at",{ascending:false}).limit(100),
      supabase.rpc("get_referral_leaderboard"),
      supabase.from("support_tickets").select("*").order("created_at",{ascending:false}).limit(admin?100:30)
    ]);
    setBalance(Number(w.data?.balance||0)); setReferralCode(profile.data?.referral_code||""); setReferralCommissions(commissions.data||[]); setReferralLeaderboard(leaderboard.data||[]); setServices(sv.data||[]);
    setOrders(ord.data||[]); setPayments(pay.data||[]); setTransactions(tx.data||[]);
    const ticketRows = (ticketResult.data||[]) as Ticket[];
    const ticketsWithUrls = await Promise.all(ticketRows.map(async t => {
      if(!t.attachment_path) return {...t,attachment_url:null};
      const {data} = await client.storage.from("ticket-attachments").createSignedUrl(t.attachment_path,3600);
      return {...t,attachment_url:data?.signedUrl||null};
    }));
    setTickets(ticketsWithUrls);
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

  useEffect(() => {
    if(!supabase || !session) return;
    const client = supabase;
    let active = true;
    const loadOrders = async () => {
      const {data,error} = await client.from("orders").select("*").order("created_at",{ascending:false}).limit(isAdmin?100:30);
      if(active && !error) { setOrders((data||[]) as Order[]); setLastOrderSync(new Date()); }
    };
    void loadOrders();
    const timer = window.setInterval(() => void loadOrders(),30000);
    return () => { active=false; window.clearInterval(timer); };
  },[session?.user.id,isAdmin]);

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
  const nav=["Dashboard","New Campaign","Services","My Orders","Customer Support","Wallet","Transactions","Referral","Settings",...(isAdmin?["Admin"]:[])];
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
  async function createTicket(e:FormEvent) {
    e.preventDefault(); if(!supabase||!session) return;
    if(ticketFile && (!["image/jpeg","image/png","image/webp"].includes(ticketFile.type) || ticketFile.size>5*1024*1024)) { setNotice("Please attach a JPG, PNG or WEBP image up to 5 MB."); return; }
    setBusy(true); let attachmentPath:string|null=null;
    try {
      if(ticketFile) {
        const safeName=ticketFile.name.replace(/[^a-zA-Z0-9._-]/g,"_");
        attachmentPath=session.user.id+"/"+Date.now()+"-"+safeName;
        const {error:uploadError}=await supabase.storage.from("ticket-attachments").upload(attachmentPath,ticketFile,{contentType:ticketFile.type,upsert:false});
        if(uploadError) throw uploadError;
      }
      const {error}=await supabase.from("support_tickets").insert({user_id:session.user.id,order_id:ticketOrderId.trim()||null,subject:ticketSubject.trim(),message:ticketMessage.trim(),attachment_path:attachmentPath});
      if(error) throw error;
      setTicketSubject("");setTicketMessage("");setTicketOrderId("");setTicketFile(null);
      setNotice("Support ticket submitted successfully."); await refresh(session);
    } catch(err) { if(attachmentPath) await supabase.storage.from("ticket-attachments").remove([attachmentPath]); setNotice(err instanceof Error?err.message:"Could not submit ticket."); }
    finally { setBusy(false); }
  }
  async function updateTicket(id:string,updates:Partial<Ticket>) {
    if(!supabase||!session||!isAdmin) return; setBusy(true);
    const payload:Record<string,unknown>={...updates,updated_at:new Date().toISOString()};
    if(typeof updates.admin_reply==="string") payload.replied_at=new Date().toISOString();
    const {error}=await supabase.from("support_tickets").update(payload).eq("id",id);
    setNotice(error?.message||"Ticket updated."); if(!error) await refresh(session); setBusy(false);
  }

  async function addService(e:FormEvent) {
    e.preventDefault(); if(!supabase||!session) return; setBusy(true);
    const {error}=await supabase.from("services").insert({platform:newPlatform,service_name:newService,description:newDescription||null,price_per_1000:Number(newPrice),active:true});
    setNotice(error?.message||"Service added."); if(!error){setNewService("");setNewDescription("");setNewPrice("");await refresh(session);} setBusy(false);
  }

  return <main className="app">
    <div className="mobileTopbar">
      <button type="button" className={mobileNavOpen?"mobileHamburger isOpen":"mobileHamburger"} aria-label={mobileNavOpen?"Close navigation":"Open navigation"} aria-expanded={mobileNavOpen} onClick={()=>setMobileNavOpen(v=>!v)}><span></span><span></span><span></span></button>
      <div className="mobileBrandLockup">
        <span className="wmCrest" aria-label="Waqas SMM crowned WM logo">
          <svg viewBox="0 0 100 100" role="img" aria-hidden="true">
            <defs><linearGradient id="wmGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff2b0"/><stop offset=".38" stopColor="#e6b94f"/><stop offset=".72" stopColor="#a96b18"/><stop offset="1" stopColor="#ffe99a"/></linearGradient></defs>
            <path d="M15 31 25 42 35 22 49 40 64 19 74 41 86 29 80 57 21 57Z" fill="url(#wmGold)" stroke="#fff0ae" strokeWidth="2.5" strokeLinejoin="round"/>
            <circle cx="15" cy="29" r="4" fill="#ffe8a0"/><circle cx="35" cy="19" r="4" fill="#ffe8a0"/><circle cx="64" cy="16" r="4" fill="#ffe8a0"/><circle cx="86" cy="27" r="4" fill="#ffe8a0"/>
            <path d="M17 64 Q50 76 83 64" fill="none" stroke="url(#wmGold)" strokeWidth="4" strokeLinecap="round"/>
            <text x="50" y="75" textAnchor="middle" fontSize="32" fontWeight="900" letterSpacing="-4" fill="url(#wmGold)" stroke="#6d4717" strokeWidth=".8" paintOrder="stroke">WM</text>
          </svg>
        </span>
        <span className="mobileBrandWords"><b>WAQAS <i>SMM</i></b><small>SOCIAL MEDIA MARKETING</small></span>
      </div>
    </div>
    {mobileNavOpen&&<button type="button" className="mobileNavBackdrop" aria-label="Close navigation" onClick={()=>setMobileNavOpen(false)} />}
    <aside className={mobileNavOpen?"sidebar mobileNavOpen":"sidebar"}>
      <div className="sidebarTop">
        <div className="brand"><b>WAQAS <i>SMM</i></b><small>MARKETING WORKSPACE</small></div>
        <div className="cornerMenuWrap">
          <button type="button" className={cornerMenuOpen?"cornerMenuButton isOpen":"cornerMenuButton"} aria-label="Open quick menu" aria-expanded={cornerMenuOpen} onClick={()=>setCornerMenuOpen(v=>!v)}>
            <span></span><span></span><span></span>
          </button>
          {cornerMenuOpen&&<div className="cornerMenu">
            <div className="menuHeading"><span>WORKSPACE</span><b>Quick menu</b><small>Shortcuts & account</small></div>
            <button type="button" className="menuItem" onClick={()=>{setTab("Settings");setCornerMenuOpen(false);}}>
              <span className="menuIcon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/><path d="m19.4 15 .1.1a1.8 1.8 0 0 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3 .9v.2a1.8 1.8 0 0 1-3.6 0v-.2a1.8 1.8 0 0 0-3-.9l-.1.1a1.8 1.8 0 0 1-2.5-2.5l.1-.1a1.8 1.8 0 0 0-.9-3h-.2a1.8 1.8 0 0 1 0-3.6h.2a1.8 1.8 0 0 0 .9-3l-.1-.1a1.8 1.8 0 0 1 2.5-2.5l.1.1a1.8 1.8 0 0 0 3-.9v-.2a1.8 1.8 0 0 1 3.6 0v.2a1.8 1.8 0 0 0 3 .9l.1-.1a1.8 1.8 0 0 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 .9 3h.2a1.8 1.8 0 0 1 0 3.6h-.2a1.8 1.8 0 0 0-.9 3Z"/></svg></span>
              <span><b>Settings</b><small>Manage your account</small></span><span className="menuArrow">↗</span>
            </button>
            <button type="button" className="menuItem" onClick={()=>{setTab("Customer Support");setCornerMenuOpen(false);}}>
              <span className="menuIcon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13v-2a8 8 0 0 1 16 0v2"/><path d="M4 13h3v6H6a2 2 0 0 1-2-2v-4Zm16 0h-3v6h1a2 2 0 0 0 2-2v-4ZM17 19a5 5 0 0 1-5 2"/></svg></span>
              <span><b>Customer support</b><small>We’re here to help</small></span><span className="menuArrow">↗</span>
            </button>
            <a className="menuItem" href="https://t.me/redlofer" target="_blank" rel="noopener noreferrer" onClick={()=>setCornerMenuOpen(false)}>
              <span className="menuIcon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 3-7.2 18-3.8-7-7-3.8L21 3Z"/><path d="M10 14 21 3"/></svg></span>
              <span><b>Telegram support</b><small>Chat with our team</small></span><span className="menuArrow">↗</span>
            </a>
            <a className="menuItem" href="https://t.me/WaqasInsights" target="_blank" rel="noopener noreferrer" onClick={()=>setCornerMenuOpen(false)}>
              <span className="menuIcon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 3V5Z"/><path d="M8 9h8M8 12h5"/></svg></span>
              <span><b>Telegram channel</b><small>Updates & announcements</small></span><span className="menuArrow">↗</span>
            </a>
            <div className="menuDivider"></div>
            <button type="button" className="menuItem menuSignOut" onClick={()=>{setCornerMenuOpen(false);void signOut();}}>
              <span className="menuIcon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg></span>
              <span><b>Sign out</b><small>End this session</small></span>
            </button>
          </div>}
        </div>
      </div>
      <div className="navlabel">WORKSPACE</div>
      <nav>{nav.map(n=><button key={n} className={tab===n?"nav active":"nav"} onClick={()=>{setTab(n);setNotice("");setMobileNavOpen(false);}}>{n}</button>)}</nav>
      <a className="telegramSupport" href="https://t.me/redlofer" target="_blank" rel="noopener noreferrer">✈ Telegram Support</a>
      <a className="telegramChannel3d" href="https://t.me/WaqasInsights" target="_blank" rel="noopener noreferrer" aria-label="Open Waqas Insights Telegram channel">
        <span className="telegram3dIcon"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23"/><path d="m10 23 26-10-6.5 25-7.2-9-5.7 4.6 1-8.1L34 17 15.5 28.2Z"/></svg></span>
        <span className="telegram3dText"><b>Waqas Insights</b><small>Join our Telegram channel</small></span><span className="telegram3dArrow">↗</span>
      </a>
      <div className="account"><b>{session.user.email}</b><button onClick={signOut}>Sign out</button></div>
    </aside>
    <section className="content">
      <header><div><small className="eyebrow">WAQAS SMM / WORKSPACE</small><h1>{tab}</h1></div><span className="pill">{isAdmin?"Administrator":"Account active"}</span></header>
      {notice&&<p className="notice">{notice}</p>}
      {tab==="Dashboard"&&<>
        <div className="hero"><small>GROW YOUR DIGITAL PRESENCE</small><h2>Grow your brand.<br/><i>Promote smarter.</i></h2><p>Manage your social campaigns from one simple dashboard.</p><button className="primary" onClick={()=>setTab("New Campaign")}>Create campaign →</button></div>
        <div className="stats"><div className="panel"><small>WALLET BALANCE</small><h2>{money(balance)}</h2></div><div className="panel"><small>YOUR ORDERS</small><h2>{orders.length}</h2></div><div className="panel"><small>ACTIVE SERVICES</small><h2>{services.filter(s=>s.active).length}</h2></div></div>
        <h2 className="platformHeading">Choose a platform</h2><div className="cards platformCards">{platforms.map(p=><button className={"panel platform platform-"+p.toLowerCase()} key={p} onClick={()=>setTab("Services")}><span className="platformIcon3d" aria-hidden="true">{p==="YouTube"?<svg viewBox="0 0 48 48"><path d="M44 15.2a5.8 5.8 0 0 0-4.1-4.1C36.3 10 24 10 24 10s-12.3 0-15.9 1.1A5.8 5.8 0 0 0 4 15.2 60 60 0 0 0 3 24a60 60 0 0 0 1 8.8 5.8 5.8 0 0 0 4.1 4.1C11.7 38 24 38 24 38s12.3 0 15.9-1.1a5.8 5.8 0 0 0 4.1-4.1A60 60 0 0 0 45 24a60 60 0 0 0-1-8.8Z"/><path className="iconCut" d="m20 17 12 7-12 7Z"/></svg>:p==="TikTok"?<svg viewBox="0 0 48 48"><path d="M29 5h7c.5 5 3.3 8.2 8 9v7c-4.2 0-7.8-1.4-11-4v14.2A12.8 12.8 0 1 1 20 18.5v7.2a5.7 5.7 0 1 0 5.7 5.5V5Z"/><path className="iconCut" d="M29 5h7c.5 5 3.3 8.2 8 9v7c-4.2 0-7.8-1.4-11-4"/></svg>:p==="Instagram"?<svg viewBox="0 0 48 48"><rect x="7" y="7" width="34" height="34" rx="10"/><circle cx="24" cy="24" r="8"/><circle className="iconCut" cx="34" cy="14" r="2.2"/></svg>:p==="Facebook"?<svg viewBox="0 0 48 48"><path d="M28 43V26h6l1-7h-7v-4c0-2 1-3 3-3h4V6h-6c-7 0-10 4-10 10v3h-5v7h5v17Z"/></svg>:<svg viewBox="0 0 48 48"><path d="m5 22 36-15-9 35-10-13-8 7 1-12Z"/><path className="iconCut" d="m15 24 26-17-19 22"/></svg>}</span><span className="platformName">{p}</span><small>Explore services <b>↗</b></small></button>)}</div>
      </>}
      {tab==="Services"&&<><h2>Available services</h2><div className="cards">{services.filter(s=>s.active||isAdmin).map(s=><div className="panel" key={s.id}><small>{s.platform}{s.active?"":" · PAUSED"}</small><h3>{s.service_name}</h3><p>{s.description}</p><h3>{usd(s.price_per_1000)} / 1,000</h3>{isAdmin?<button className="secondary" disabled={busy} onClick={async()=>{if(!supabase)return;setBusy(true);const {error}=await supabase.from("services").update({active:!s.active}).eq("id",s.id);setNotice(error?.message||"Service updated.");if(!error)await refresh(session);setBusy(false);}}>{s.active?"Pause":"Activate"}</button>:<button className="primary" onClick={()=>{setServiceId(s.id);setTab("New Campaign");}}>Order service</button>}</div>)}</div>{!services.length&&<p className="panel">No services added yet.</p>}</>}
      {tab==="New Campaign"&&<form className="panel form" onSubmit={createOrder}><h2>Create campaign</h2><label>Service<select value={serviceId} onChange={e=>setServiceId(e.target.value)}>{services.filter(s=>s.active).map(s=><option key={s.id} value={s.id}>{s.platform} — {s.service_name}</option>)}</select></label><p className="hint">Rate: {usd(chosen?.price_per_1000||0)} per 1,000 · Estimated total: {usd((chosen?.price_per_1000||0)*Number(quantity||0)/1000)}</p><label>Post / profile URL<input type="url" required value={postLink} onChange={e=>setPostLink(e.target.value)} placeholder="https://…"/></label><label>Quantity<input type="number" min="1" max="1000000" required value={quantity} onChange={e=>setQuantity(e.target.value)}/></label><button className="primary" disabled={busy||!services.some(s=>s.active)}>Submit order request</button><small>Admin approval is required before your wallet is charged.</small></form>}
      {tab==="My Orders"&&<div className="orderTrackingPage">
        <div className="orderTrackingIntro panel">
          <div><small className="eyebrow">ORDER CENTER</small><h2>Track every campaign</h2><p>Follow order status, review campaign details and check the latest updates in one place.</p></div>
          <div className="trackingRefresh"><span className="syncDot"></span><small>{lastOrderSync?"Auto-refresh · every 30 sec":"Connecting…"}</small><button type="button" className="secondary" disabled={busy} onClick={async()=>{if(session){await refresh(session);setLastOrderSync(new Date());}}}>↻ Refresh</button></div>
        </div>
        <div className="orderOverview">
          <div className="panel"><small>TOTAL ORDERS</small><strong>{orders.length}</strong><span>All campaigns</span></div>
          <div className="panel"><small>IN PROGRESS</small><strong>{orders.filter(o=>["processing","pending"].includes(o.status.toLowerCase())).length}</strong><span>Awaiting or running</span></div>
          <div className="panel"><small>COMPLETED</small><strong>{orders.filter(o=>o.status.toLowerCase()==="completed").length}</strong><span>Successfully finished</span></div>
        </div>
        <div className="panel orderFilters">
          <label>Search orders<input value={orderSearch} onChange={e=>setOrderSearch(e.target.value)} placeholder="Search by order ID or campaign link"/></label>
          <label>Status<select value={orderStatusFilter} onChange={e=>setOrderStatusFilter(e.target.value)}>{["All","pending","processing","completed","rejected","cancelled","partial","failed"].map(x=><option key={x} value={x}>{x==="All"?"All statuses":x.charAt(0).toUpperCase()+x.slice(1)}</option>)}</select></label>
        </div>
        <div className="orderCardList">
          {orders.filter(o=>(orderStatusFilter==="All"||o.status.toLowerCase()===orderStatusFilter)&&(o.post_link.toLowerCase().includes(orderSearch.toLowerCase())||o.id.toLowerCase().includes(orderSearch.toLowerCase()))).map(o=>{
            const status=o.status.toLowerCase();
            const stage=status==="completed"?2:status==="processing"?1:status==="pending"?0:-1;
            const progress=stage===2?100:stage===1?62:stage===0?24:100;
            const service=services.find(item=>item.id===o.service_id);
            const date=new Date(o.created_at);
            const terminal=status==="rejected"||status==="cancelled"||status==="failed"||status==="partial";
            return <article className="panel orderTrackCard" key={o.id}>
              <div className="orderCardTop">
                <div><small className="orderKicker">ORDER #{o.id.slice(0,8).toUpperCase()}</small><h3>{service?service.platform+" · "+service.service_name:"Social media campaign"}</h3><span className="orderDate">{date.toLocaleDateString()} · {date.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</span></div>
                <span className={"orderStatus status-"+status}>{status.replaceAll("_"," ")}</span>
              </div>
              <div className="orderProgressMeta"><b>{terminal?"Order update":stage===2?"Campaign completed":stage===1?"Campaign in progress":"Request received"}</b><span>{terminal?"Final status":progress+"% stage progress"}</span></div>
              <div className={"orderProgressBar "+(terminal?"isTerminal":"")}><span style={{width:progress+"%"}}/></div>
              <div className={"orderSteps "+(terminal?"terminalSteps":"")}>
                {["Request received","Processing","Completed"].map((label,index)=><div className={index<=stage&&!terminal?"orderStep reached":"orderStep"} key={label}><i>{index<stage&&!terminal?"✓":index+1}</i><span>{label}</span></div>)}
              </div>
              {terminal&&<p className="orderTerminalNote">{status==="partial"?"This order was marked partially completed. Contact support if you need a review.":"This order is "+status+". Contact support if you need help."}</p>}
              <div className="orderDetailsGrid">
                <div><small>QUANTITY</small><b>{Number(o.quantity).toLocaleString()}</b></div>
                <div><small>ORDER TOTAL</small><b>{money(o.total_cost)}</b></div>
                <div className="orderTarget"><small>CAMPAIGN LINK</small><a href={o.post_link} target="_blank" rel="noopener noreferrer">{o.post_link}</a></div>
              </div>
              <div className="orderCardFooter"><span>Order reference: <code>{o.id}</code></span><button type="button" className="linkButton" onClick={()=>void navigator.clipboard.writeText(o.id).then(()=>setNotice("Order ID copied."))}>Copy order ID</button></div>
            </article>;
          })}
          {!orders.length&&<div className="panel emptyOrders"><span>◷</span><h3>No orders yet</h3><p>Your campaigns will appear here as soon as you submit an order request.</p><button className="primary" onClick={()=>setTab("New Campaign")}>Create your first campaign</button></div>}
          {orders.length>0&&!orders.some(o=>(orderStatusFilter==="All"||o.status.toLowerCase()===orderStatusFilter)&&(o.post_link.toLowerCase().includes(orderSearch.toLowerCase())||o.id.toLowerCase().includes(orderSearch.toLowerCase())))&&<p className="panel empty">No orders match these filters.</p>}
        </div>
        <p className="trackingFootnote">Status is synced automatically every 30 seconds. Progress shows the order workflow stage; live delivered counts become available when a fulfilment provider is connected.</p>
      </div>}
      {tab==="Wallet"&&<><div className="hero"><small>YOUR CURRENT BALANCE</small><h2>{money(balance)}</h2><p>Funds are credited after payment verification.</p></div>{(paymentMethod==="JazzCash"||paymentMethod==="Easypaisa")&&<div className="panel"><small>PAYMENT ACCOUNT DETAILS</small><h2>Muhammad Waqas</h2><p><b>Account number:</b> 03481574114</p><p><b>Available methods:</b> JazzCash / Easypaisa</p><p className="hint">Send your payment to this account, then enter the transaction reference below and submit your request. Your wallet will be credited after admin verification.</p></div>}{paymentMethod==="Binance / USDT"&&<div className="panel"><small>BINANCE DEPOSIT DETAILS</small><h2>USDT · BEP20 (BSC)</h2><p><b>Network:</b> BNB Smart Chain (BEP20) — select BEP20 only</p><p><b>Wallet address:</b><br/><code>0x043a8c390744550bb2f2a3ab3b5af6b180c81206</code></p><div style={{display:"flex",justifyContent:"center",padding:"16px"}}><img src={"https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=0x043a8c390744550bb2f2a3ab3b5af6b180c81206"} alt="USDT BEP20 deposit QR code" width="240" height="240"/></div><p className="hint">Send USDT on the BEP20 network only. Sending through another network may result in permanent loss. After transfer, enter the transaction hash (TxID) below. Funds are credited after admin verification.</p></div>}{paymentMethod==="Bank Transfer"&&<div className="panel"><small>BANK DEPOSIT DETAILS</small><h2>Meezan Bank</h2><p><b>Account Name:</b> Muhammad Waqas</p><p><b>IBAN:</b><br/><code>PK11MEZN0000300114513649</code></p><div style={{display:"flex",justifyContent:"center",padding:"16px"}}><img src={"https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=PK11MEZN0000300114513649"} alt="Meezan Bank IBAN QR code" width="240" height="240"/></div><p className="hint">Scan the QR code or copy the IBAN to make your bank transfer. Enter the transaction reference below. Funds are credited after admin verification.</p></div>}<form className="panel form" onSubmit={createPayment}><h2>Request wallet top-up</h2><label>Payment method<select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}>{["JazzCash","Easypaisa","Bank Transfer","Binance / USDT"].map(x=><option key={x}>{x}</option>)}</select></label><label>Amount (PKR)<input type="number" min="1" max="10000000" step=".01" required value={amount} onChange={e=>setAmount(e.target.value)}/></label><label>Transaction reference<input value={reference} onChange={e=>setReference(e.target.value)} placeholder="Transaction ID"/></label><button className="primary" disabled={busy}>Submit payment request</button></form></>}
      {tab==="Referral"&&<><div className="hero"><small>YOUR REFERRAL LINK · 5% COMMISSION</small><h2>Invite friends.<br/><i>Earn rewards.</i></h2><p>Share your link. When a referred user completes a paid order, 5% of that order total is credited to your wallet.</p><div className="panel"><b>{referralCode||"Preparing your referral code…"}</b><p style={{wordBreak:"break-all"}}>{typeof window!=="undefined"&&referralCode?window.location.origin+"/?ref="+referralCode:""}</p><button className="primary" disabled={!referralCode} onClick={()=>{void navigator.clipboard.writeText(window.location.origin+"/?ref="+referralCode).then(()=>setNotice("Referral link copied."));}}>Copy referral link</button></div></div><div className="stats"><div className="panel"><small>REFERRAL EARNINGS</small><h2>{money(referralCommissions.reduce((sum,x)=>sum+Number(x.commission_amount||0),0))}</h2></div><div className="panel"><small>COMPLETED REFERRAL ORDERS</small><h2>{referralCommissions.length}</h2></div></div><div className="panel"><h2>🏆 Top 10 Referral Leaders</h2><p className="hint">Ranked by total completed referral commission. Referral codes are shown instead of personal details.</p><Table headers={["Rank","Referral code","Completed orders","Total earned"]} rows={referralLeaderboard.map((x,i)=>[String(i+1),x.referral_code,String(x.referral_orders),money(x.total_earned)])}/></div><div className="panel"><h2>Referral commissions</h2><Table headers={["Order total","Your 5% commission","Date"]} rows={referralCommissions.map(x=>[money(x.order_total),money(x.commission_amount),new Date(x.created_at).toLocaleDateString()])}/><p className="hint">Commission is credited automatically when your referred user order is marked completed by the admin.</p></div></>}
      {tab==="Customer Support"&&<>
        <form className="panel form" onSubmit={createTicket}><h2>Submit a support ticket</h2><p className="hint">Tell us what happened. Add your Order ID and a screenshot if it helps.</p><label>Subject<input required minLength={3} maxLength={120} value={ticketSubject} onChange={e=>setTicketSubject(e.target.value)} placeholder="e.g. Order not starting"/></label><label>Related Order ID (optional)<select value={ticketOrderId} onChange={e=>setTicketOrderId(e.target.value)}><option value="">No order selected</option>{orders.map(o=><option key={o.id} value={o.id}>{o.id.slice(0,8)} · {o.status}</option>)}</select></label><label>Describe your issue<textarea required minLength={5} maxLength={5000} rows={5} value={ticketMessage} onChange={e=>setTicketMessage(e.target.value)} placeholder="Explain the issue clearly…"/></label><label>Screenshot (optional, JPG/PNG/WEBP · max 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setTicketFile(e.target.files?.[0]||null)}/></label>{ticketFile&&<small>{ticketFile.name}</small>}<button className="primary" disabled={busy}>Submit ticket</button></form>
        <div className="panel"><h2>My support tickets</h2><Table headers={["Ticket","Order ID","Status","Created","Screenshot"]} rows={tickets.map(t=>[t.subject,t.order_id?t.order_id.slice(0,8):"—",t.status.replaceAll("_"," "),new Date(t.created_at).toLocaleDateString(),t.attachment_url?<a href={t.attachment_url} target="_blank" rel="noopener noreferrer">View image</a>:"—"])}/>
        {tickets.map(t=><div className="panel" key={t.id}><small>TICKET · {t.id.slice(0,8)} · {t.status.replaceAll("_"," ").toUpperCase()}</small><h3>{t.subject}</h3><p>{t.message}</p>{t.admin_reply&&<div className="notice"><b>Support reply:</b><p>{t.admin_reply}</p></div>}</div>)}
        </div>
      </>}
      {tab==="Transactions"&&<div className="panel"><h2>Wallet transactions</h2><Table headers={["Type","Amount","Status","Date"]} rows={transactions.map(t=>[t.transaction_type.replaceAll("_"," "),money(t.amount),t.status,new Date(t.created_at).toLocaleDateString()])}/><h3>Payment requests</h3><Table headers={["Method","Amount","Status"]} rows={payments.map(p=>[p.payment_method,money(p.amount),p.status])}/></div>}
      {tab==="Settings"&&<div className="panel"><h2>Account</h2><p>{session.user.email}</p><p>Role: {isAdmin?"Administrator":"Customer"}</p><button className="secondary" onClick={signOut}>Sign out</button></div>}
      {tab==="Admin"&&isAdmin&&<>
        <div className="panel"><h2>Find customer orders</h2><div className="form"><label>Search by order ID, customer or link<input value={adminOrderSearch} onChange={e=>setAdminOrderSearch(e.target.value)} placeholder="Enter order ID, email or URL"/></label><label>Filter orders by status<select value={adminOrderStatus} onChange={e=>setAdminOrderStatus(e.target.value)}>{["All","pending","processing","completed","rejected","cancelled","partial","failed"].map(x=><option key={x} value={x}>{x==="All"?"All statuses":x.charAt(0).toUpperCase()+x.slice(1)}</option>)}</select></label></div></div>
        <div className="stats"><div className="panel"><small>PENDING PAYMENTS</small><h2>{payments.filter(p=>p.status==="pending").length}</h2></div><div className="panel"><small>PENDING ORDERS</small><h2>{orders.filter(o=>o.status==="pending").length}</h2></div><div className="panel"><small>USERS</small><h2>{profiles.length}</h2></div></div>
        <div className="panel"><h2>Payment verification</h2><Table headers={["Customer","Method / Ref","Amount","Status","Actions"]} rows={payments.map(p=>[userName(p.user_id),p.payment_method+" / "+(p.reference_number||"—"),money(p.amount),p.status,p.status==="pending"?<span className="actions"><button className="mini approve" disabled={busy} onClick={()=>void adminAction("admin_approve_payment",p.id)}>Approve</button><button className="mini reject" disabled={busy} onClick={()=>void adminAction("admin_reject_payment",p.id)}>Reject</button></span>:"—"])}/></div>
        <div className="panel"><h2>Order fulfilment</h2><Table headers={["Customer / Link","Qty","Cost","Status","Actions"]} rows={orders.filter(o=>(adminOrderStatus==="All"||o.status.toLowerCase()===adminOrderStatus)&&(o.post_link.toLowerCase().includes(adminOrderSearch.toLowerCase())||o.id.toLowerCase().includes(adminOrderSearch.toLowerCase())||userName(o.user_id).toLowerCase().includes(adminOrderSearch.toLowerCase())||(profiles.find(p=>p.id===o.user_id)?.email||"").toLowerCase().includes(adminOrderSearch.toLowerCase()))).map(o=>[userName(o.user_id)+" · "+o.post_link,String(o.quantity),money(o.total_cost),o.status,o.status==="pending"?<span className="actions"><button className="mini approve" disabled={busy} onClick={()=>void adminAction("admin_approve_order",o.id)}>Approve & charge</button><button className="mini reject" disabled={busy} onClick={()=>void adminAction("admin_reject_order",o.id)}>Reject</button></span>:o.status==="processing"?<span className="actions"><button className="mini approve" disabled={busy} onClick={()=>void adminAction("admin_complete_order",o.id)}>Complete</button><button className="mini reject" disabled={busy} onClick={()=>void adminAction("admin_refund_order",o.id)}>Refund</button></span>:"—"])}/></div>
        <form className="panel form" onSubmit={addService}><h2>Add service</h2><label>Platform<select value={newPlatform} onChange={e=>setNewPlatform(e.target.value)}>{platforms.map(p=><option key={p}>{p}</option>)}</select></label><label>Service name<input required value={newService} onChange={e=>setNewService(e.target.value)}/></label><label>Description<input value={newDescription} onChange={e=>setNewDescription(e.target.value)}/></label><label>Price per 1,000 (USD)<input type="number" min=".01" step=".01" required value={newPrice} onChange={e=>setNewPrice(e.target.value)}/></label><button className="primary" disabled={busy}>Add service</button></form>
        <div className="panel"><h2>Customer support tickets</h2><Table headers={["Customer","Subject / Message","Order ID","Status","Attachment"]} rows={tickets.map(t=>[userName(t.user_id),<span>{t.subject}<br/><small>{t.message}</small></span>,t.order_id?t.order_id.slice(0,8):"—",t.status.replaceAll("_"," "),t.attachment_url?<a href={t.attachment_url} target="_blank" rel="noopener noreferrer">View image</a>:"—"])}/>
        {tickets.map(t=><div className="panel" key={t.id}><small>{userName(t.user_id)} · {t.id.slice(0,8)}</small><h3>{t.subject}</h3><p>{t.message}</p>{t.attachment_url&&<p><a href={t.attachment_url} target="_blank" rel="noopener noreferrer">Open attached screenshot</a></p>}<label>Status<select value={t.status} onChange={e=>void updateTicket(t.id,{status:e.target.value})}><option value="open">Open</option><option value="in_progress">In Progress</option><option value="resolved">Resolved</option></select></label><label>Reply to customer<textarea rows={3} value={adminTicketReply[t.id]??t.admin_reply??""} onChange={e=>setAdminTicketReply(v=>({...v,[t.id]:e.target.value}))}/></label><button className="primary" disabled={busy} onClick={()=>void updateTicket(t.id,{admin_reply:adminTicketReply[t.id]??t.admin_reply??""})}>Save reply</button></div>)}
        </div>
        <div className="panel"><h2>Customer wallets</h2><Table headers={["Customer","Email","Balance"]} rows={wallets.map(w=>[userName(w.user_id),profiles.find(p=>p.id===w.user_id)?.email||"—",money(w.balance)])}/></div>
      </>}
      <a className="floatingTelegramSupport" href="https://t.me/WaqasInsights" target="_blank" rel="noopener noreferrer" aria-label="Customer Support on Telegram" title="Customer Support">
        <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23"/><path d="m10 23 26-10-6.5 25-7.2-9-5.7 4.6 1-8.1L34 17 15.5 28.2Z"/></svg>
        <span>Customer Support</span>
      </a>
      <footer>© {new Date().getFullYear()} Waqas SMM · Built for smarter social growth.</footer>
    </section>
  </main>;
}

function Table({headers,rows}:{headers:string[];rows:React.ReactNode[][]}) {
  return <div className="tablewrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table>{!rows.length&&<p className="empty">No records yet.</p>}</div>;
}
