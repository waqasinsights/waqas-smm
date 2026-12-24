"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

type Task = { id: string; title: string; category: string; description: string; reward: number; status: string; created_at: string; provider?: string | null; provider_order_id?: number | null; provider_service_id?: number | null; provider_account?: string | null; provider_url?: string | null; provider_reward?: number | null; provider_reported_at?: string | null; due_at?: string | null };
type Assignment = { id: string; task_id: string; worker_id: string; status: string; reserved_at: string; task?: Task };
type Submission = { id: string; assignment_id: string; worker_id: string; delivery_url: string; note: string; status: string; admin_note: string; created_at: string; assignment?: { task_id: string; task?: Task } };
type Earning = { id: string; amount: number; entry_type: string; description: string; created_at: string };
type Payout = { id: string; worker_id: string; amount: number; method: string; account_details: string; status: string; created_at: string };
type WorkerProfile = { user_id: string; display_name: string; phone: string; created_at: string };
const nav = ["Overview", "Available tasks", "My submissions", "Earnings", "Profile"];
const money = (n: number) => { const value = Number(n || 0); return "$" + value.toFixed(value !== 0 && Math.abs(value) < 0.01 ? 4 : 2); };

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState("Overview");
  const [notice, setNotice] = useState("Welcome to WAQAS WORKER.");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [earnings, setEarnings] = useState<Earning[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [profile, setProfile] = useState({ display_name: "", phone: "" });
  const [authMode, setAuthMode] = useState<"login" | "signup" | "reset">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [filter, setFilter] = useState("All");
  const [selected, setSelected] = useState<Task | null>(null);
  const [delivery, setDelivery] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutMethod, setPayoutMethod] = useState("JazzCash");
  const [payoutDetails, setPayoutDetails] = useState("");
  const [taskForm, setTaskForm] = useState({ title: "", category: "YouTube", description: "", reward: "5", provider_account: "", provider_url: "" });

  const refreshData = useCallback(async (current: User) => {
    if (!supabase) return;
    const isAdmin = current.app_metadata?.worker_role === "admin";
    setAdmin(isAdmin);
    const profileQuery = await supabase.from("worker_profiles").select("display_name,phone").eq("user_id", current.id).maybeSingle();
    if (profileQuery.data) setProfile({ display_name: profileQuery.data.display_name || "", phone: profileQuery.data.phone || "" });
    else await supabase.from("worker_profiles").insert({ user_id: current.id, display_name: String(current.user_metadata?.full_name || current.email?.split("@")[0] || ""), phone: "" });

    const [taskRes, assignmentRes, submissionRes, earningRes, payoutRes, workerRes] = await Promise.all([
      supabase.from("worker_tasks").select("*").order("created_at", { ascending: false }),
      supabase.from("worker_assignments").select("*").order("reserved_at", { ascending: false }),
      supabase.from("worker_submissions").select("*").order("created_at", { ascending: false }),
      supabase.from("worker_earnings").select("*").order("created_at", { ascending: false }),
      supabase.from("worker_payout_requests").select("*").order("created_at", { ascending: false }),
      isAdmin ? supabase.from("worker_profiles").select("user_id,display_name,phone,created_at").order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null })
    ]);
    if (taskRes.error) setNotice(taskRes.error.message);
    else setTasks(taskRes.data || []);
    if (assignmentRes.error) setNotice(assignmentRes.error.message);
    else setAssignments(assignmentRes.data || []);
    if (submissionRes.error) setNotice(submissionRes.error.message);
    else setSubmissions(submissionRes.data || []);
    if (earningRes.error) setNotice(earningRes.error.message);
    else setEarnings(earningRes.data || []);
    if (payoutRes.error) setNotice(payoutRes.error.message);
    else setPayouts(payoutRes.data || []);
    if (workerRes.error) setNotice(workerRes.error.message);
    else setWorkers(workerRes.data || []);
  }, []);

  useEffect(() => {
    if (!supabase) { setLoading(false); setNotice("Supabase environment is not configured yet. Please redeploy after setup."); return; }
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setUser(data.session?.user || null);
      if (data.session?.user) await refreshData(data.session.user);
      if (alive) setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user || null;
      setUser(nextUser);
      if (nextUser) {
        setTimeout(() => { if (alive) void refreshData(nextUser); }, 0);
      } else {
        setAdmin(false); setTasks([]); setAssignments([]); setSubmissions([]); setEarnings([]); setPayouts([]); setWorkers([]);
      }
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [refreshData]);

  const assignedTaskIds = useMemo(() => new Set(assignments.map(a => a.task_id)), [assignments]);
  const available = tasks.filter(t => t.status === "published" && (!t.due_at || new Date(t.due_at).getTime() > Date.now()) && !assignedTaskIds.has(t.id) && (filter === "All" || t.category === filter));
  const categories = ["All", ...Array.from(new Set(tasks.map(t => t.category)))];
  const pendingSubmissions = submissions.filter(s => s.status === "pending");
  const approvedTotal = earnings.filter(e => e.entry_type !== "withdrawal").reduce((sum, e) => sum + Number(e.amount), 0);
  const withdrawnTotal = earnings.filter(e => e.entry_type === "withdrawal").reduce((sum, e) => sum + Number(e.amount), 0);
  const pendingPayoutTotal = payouts.filter(p => p.status === "pending" || p.status === "approved").reduce((sum, p) => sum + Number(p.amount), 0);
  const balance = approvedTotal - withdrawnTotal - pendingPayoutTotal;

  async function authSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    try {
      if (authMode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: authEmail, password: authPassword, options: { data: { full_name: authName } } });
        if (error) throw error;
        if (data.session?.user) await supabase.from("worker_profiles").upsert({ user_id: data.session.user.id, display_name: authName });
        setNotice(data.session ? "Account created. Welcome!" : "Registration received. Email confirmation link check karein, phir login karein.");
      } else if (authMode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(authEmail, { redirectTo: window.location.origin });
        if (error) throw error;
        setNotice("Password reset email sent. Inbox check karein.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword });
        if (error) throw error;
        setNotice("Login successful.");
      }
    } catch (err) { setNotice(err instanceof Error ? err.message : "Authentication failed."); }
    finally { setBusy(false); }
  }

  async function reserveTask(task: Task) {
    if (!supabase || !user) return;
    if (task.due_at && new Date(task.due_at).getTime() <= Date.now()) { setNotice("This provider task has expired. Refresh the task list."); return; }
    setBusy(true);
    const { error } = await supabase.from("worker_assignments").insert({ task_id: task.id, worker_id: user.id, provider_order_id: task.provider === "pr.social" ? task.provider_order_id : null });
    setBusy(false);
    if (error) setNotice(error.code === "23505" ? "This task has already been reserved by you or another worker." : error.message);
    else { setNotice("Task reserved. Complete the work and submit your delivery."); setSelected(null); setActive("My submissions"); await refreshData(user); }
  }

  async function submitWork(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user || !selected) return;
    const assignment = assignments.find(a => a.task_id === selected.id);
    if (!assignment) { setNotice("Task reservation not found. Refresh and try again."); return; }
    const previous = submissions.find(s => s.assignment_id === assignment.id);
    setBusy(true);
    const result = previous?.status === "rejected"
      ? await supabase.from("worker_submissions").update({ delivery_url: delivery.trim(), note: deliveryNote.trim(), status: "pending", admin_note: "", reviewed_by: null, reviewed_at: null }).eq("id", previous.id)
      : await supabase.from("worker_submissions").insert({ assignment_id: assignment.id, worker_id: user.id, delivery_url: delivery.trim(), note: deliveryNote.trim() });
    setBusy(false);
    if (result.error) setNotice(result.error.message);
    else { setNotice("Your work has been submitted for admin review."); setSelected(null); setDelivery(""); setDeliveryNote(""); await refreshData(user); }
  }

  async function createTask(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user) return;
    setBusy(true);
    const { error } = await supabase.from("worker_tasks").insert({ ...taskForm, provider: "manual", provider_account: taskForm.provider_account.trim() || null, provider_url: taskForm.provider_url.trim() || null, reward: Number(taskForm.reward), created_by: user.id, status: "published" });
    setBusy(false);
    if (error) setNotice(error.message);
    else { setNotice("New task published."); setTaskForm({ title: "", category: "YouTube", description: "", reward: "5", provider_account: "", provider_url: "" }); await refreshData(user); }
  }

  async function reviewSubmission(s: Submission, decision: "approved" | "rejected") {
    if (!supabase || !user) return;
    setBusy(true);
    try {
      const assignment = assignments.find(a => a.id === s.assignment_id);
      const task = tasks.find(t => t.id === assignment?.task_id);
      if (decision === "approved" && task?.provider === "pr.social" && task.provider_order_id && task.provider_account && !task.provider_reported_at) {
        const session = await supabase.auth.getSession();
        const response = await fetch("/api/prsocial/report", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + (session.data.session?.access_token || "") },
          body: JSON.stringify({ reports: [{ order_id: task.provider_order_id, account: task.provider_account }] })
        });
        const reportData = await response.json();
        const reportItem = Array.isArray(reportData.results) ? reportData.results.find((x: any) => Number(x.order_id) === task.provider_order_id && x.account === task.provider_account) : null;
        if (!response.ok || reportData.error || !reportItem?.ok) throw new Error(reportData.error || reportItem?.error || "PR.SOCIAL did not accept the completion report. Submission was not approved.");
        const mark = await supabase.from("worker_tasks").update({ provider_reported_at: new Date().toISOString() }).eq("id", task.id);
        if (mark.error) throw mark.error;
      }
      const { error } = await supabase.rpc("worker_review_submission", { p_submission_id: s.id, p_decision: decision, p_admin_note: "" });
      if (error) throw error;
      setNotice("Submission " + decision + ". " + (decision === "approved" && task?.provider === "pr.social" ? "PR.SOCIAL completion was reported." : ""));
      await refreshData(user);
    } catch (err) { setNotice(err instanceof Error ? err.message : "Submission review failed."); }
    finally { setBusy(false); }
  }

  async function requestPayout(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user) return;
    const amount = Number(payoutAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > balance) { setNotice("Enter an amount within your available balance."); return; }
    setBusy(true);
    const { error } = await supabase.rpc("worker_request_payout", { p_amount: amount, p_method: payoutMethod, p_account_details: payoutDetails.trim() });
    setBusy(false);
    if (error) setNotice(error.message);
    else { setNotice("Payout request sent to admin for review. Payment is not automatic."); setPayoutAmount(""); setPayoutDetails(""); await refreshData(user); }
  }

  async function toggleTaskStatus(task: Task) {
    if (!supabase || !user) return;
    const nextStatus = task.status === "published" ? "paused" : "published";
    setBusy(true);
    const { error } = await supabase.from("worker_tasks").update({ status: nextStatus, updated_at: new Date().toISOString() }).eq("id", task.id);
    setBusy(false);
    if (error) setNotice(error.message);
    else { setNotice("Task " + nextStatus + "."); await refreshData(user); }
  }

  async function updatePayout(p: Payout, status: "approved" | "rejected" | "paid") {
    if (!supabase || !user) return;
    setBusy(true);
    const result = status === "paid"
      ? await supabase.rpc("worker_mark_payout_paid", { p_payout_id: p.id })
      : await supabase.from("worker_payout_requests").update({ status, reviewed_by: user.id, reviewed_at: new Date().toISOString() }).eq("id", p.id);
    setBusy(false);
    if (result.error) setNotice(result.error.message);
    else { setNotice("Payout marked " + status + "."); await refreshData(user); }
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user) return;
    setBusy(true);
    if (newPassword) {
      if (newPassword.length < 8) { setBusy(false); setNotice("New password must be at least 8 characters."); return; }
      const passwordResult = await supabase.auth.updateUser({ password: newPassword });
      if (passwordResult.error) { setBusy(false); setNotice(passwordResult.error.message); return; }
      setNewPassword("");
    }
    const { error } = await supabase.from("worker_profiles").upsert({ user_id: user.id, ...profile, updated_at: new Date().toISOString() });
    setBusy(false);
    setNotice(error ? error.message : "Profile updated.");
  }

  if (loading) return <main className="authShell"><div className="authCard">Loading WAQAS WORKER…</div></main>;
  if (!user) return <main className="authShell"><form className="authCard" onSubmit={authSubmit}>
    <div className="brand authBrand"><div className="brandMark">W<span>W</span></div><div><strong>WAQAS <em>WORKER</em></strong><small>WORKER PORTAL</small></div></div>
    <div className="eyebrow gold">WORK • CREATE • GROW</div><h1>{authMode === "signup" ? "Create your worker account" : authMode === "reset" ? "Reset password" : "Welcome back"}</h1>
    <p className="authIntro">Genuine digital tasks, clear rewards, and transparent review.</p>
    {authMode === "signup" && <label>Full name<input required value={authName} onChange={e=>setAuthName(e.target.value)} placeholder="Your full name"/></label>}
    <label>Email address<input required type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="you@example.com"/></label>
    {authMode !== "reset" && <label>Password<input required minLength={8} type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="At least 8 characters"/></label>}
    <button className="primaryBtn full" disabled={busy}>{busy ? "Please wait…" : authMode === "signup" ? "Create account" : authMode === "reset" ? "Send reset link" : "Login"}</button>
    <div className="authLinks">
      {authMode !== "login" && <button type="button" onClick={()=>setAuthMode("login")}>Back to login</button>}
      {authMode === "login" && <><button type="button" onClick={()=>setAuthMode("signup")}>Create worker account</button><button type="button" onClick={()=>setAuthMode("reset")}>Forgot password?</button></>}
    </div>
    <div className="notice authNotice"><span>i</span>{notice}</div>
    <p className="finePrint">Never pay a fee to reserve a task. Rewards are approved only after genuine work is reviewed.</p>
  </form></main>;

  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brandMark">W<span>W</span></div><div><strong>WAQAS <em>WORKER</em></strong><small>WORKER PORTAL</small></div></div>
      <div className="navCaption">WORKSPACE</div>
      <nav>{nav.map(item=><button key={item} className={active===item?"navItem active":"navItem"} onClick={()=>setActive(item)}>{item}</button>)}{admin&&<button className={active==="Admin"?"navItem active":"navItem"} onClick={()=>setActive("Admin")}>Admin panel</button>}</nav>
      <div className="sidebarBottom"><span className="statusDot"/> Live account <small>{admin?"Administrator":"Worker account"}</small></div>
    </aside>
    <section className="main">
      <header className="topbar"><div><div className="eyebrow">WAQAS WORKER / WORKSPACE</div><h1>{active}</h1></div><div className="topActions"><span className="userEmail">{user.email}</span><button className="outlineBtn" onClick={async()=>{await supabase?.auth.signOut();setNotice("Signed out.");}}>Logout</button><div className="avatar">{(profile.display_name||user.email||"W").charAt(0).toUpperCase()}</div></div></header>
      <div className="notice"><span>i</span>{notice}</div>
      {active==="Overview"&&<>
        <section className="welcome"><div><div className="eyebrow gold">INDEPENDENT WORK • CLEAR REWARDS</div><h2>Build skills.<br/><em>Earn with your work.</em></h2><p>Find genuine digital tasks, submit your work, and track approved rewards in one place.</p><button className="primaryBtn" onClick={()=>setActive("Available tasks")}>Explore tasks <b>↗</b></button></div><div className="welcomeOrb"><div className="orbInner">WW</div><span>WORK • CREATE • GROW</span></div></section>
        <div className="statGrid"><article className="stat"><small>AVAILABLE TASKS</small><strong>{available.length}</strong><span>Ready to review</span></article><article className="stat"><small>IN PROGRESS</small><strong>{assignments.filter(a=>a.status==="reserved").length}</strong><span>Your active work</span></article><article className="stat"><small>SUBMITTED</small><strong>{submissions.filter(s=>s.status==="pending").length}</strong><span>Waiting for review</span></article><article className="stat"><small>AVAILABLE BALANCE</small><strong>{money(balance)}</strong><span>Approved rewards</span></article></div>
        <div className="sectionHeading"><div><h2>Recommended tasks</h2><p>Choose a task that matches your skills.</p></div><button className="textBtn" onClick={()=>setActive("Available tasks")}>View all →</button></div>
        <div className="taskGrid">{available.slice(0,3).map(t=><TaskCard key={t.id} task={t} onOpen={()=>setSelected(t)}/>)}</div>
      </>}
      {active==="Available tasks"&&<><div className="sectionHeading"><div><h2>Find your next task</h2><p>Provider and other available tasks are listed here. Follow each task's instructions and submit proof.</p></div><select value={filter} onChange={e=>setFilter(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></div><div className="taskGrid">{available.map(t=><TaskCard key={t.id} task={t} onOpen={()=>setSelected(t)}/>) }{available.length===0&&<div className="empty">No tasks available right now.</div>}</div></>}
      {active==="My submissions"&&<><div className="sectionHeading"><div><h2>Your reserved work</h2><p>Submit completed work for review.</p></div></div><div className="tableWrap"><table><thead><tr><th>TASK</th><th>REWARD</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{assignments.map(a=>{const task=tasks.find(t=>t.id===a.task_id);const sub=submissions.find(s=>s.assignment_id===a.id);return <tr key={a.id}><td><b>{task?.title||"Task"}</b><small>{a.id.slice(0,8)}</small></td><td>{money(Number(task?.reward||0))}</td><td><span className="tag progress">{sub?.status||a.status}</span></td><td>{task&&((!sub&&a.status==="reserved")||(sub?.status==="rejected"))&&<button className="smallAction" onClick={()=>setSelected(task)}>{sub?.status==="rejected"?"Resubmit":"Submit work"}</button>}</td></tr>})}</tbody></table></div>{assignments.length===0&&<div className="empty">You have not reserved any tasks yet.</div>}</>}
      {active==="Earnings"&&<><div className="statGrid"><article className="stat"><small>APPROVED EARNINGS</small><strong>{money(approvedTotal)}</strong><span>Task rewards and adjustments</span></article><article className="stat"><small>WITHDRAWN</small><strong>{money(withdrawnTotal)}</strong><span>Marked paid by admin</span></article><article className="stat"><small>AVAILABLE</small><strong>{money(balance)}</strong><span>Eligible balance</span></article><article className="stat"><small>PENDING PAYOUTS</small><strong>{payouts.filter(p=>p.status==="pending").length}</strong><span>Awaiting admin review</span></article></div><div className="panel"><h2>Request a payout</h2><p>Payments are manually reviewed and processed by the WAQAS WORKER admin.</p><form className="inlineForm" onSubmit={requestPayout}><label>Amount (USD)<input required type="number" min="0.01" step="0.01" max={balance} value={payoutAmount} onChange={e=>setPayoutAmount(e.target.value)}/></label><label>Method<select value={payoutMethod} onChange={e=>setPayoutMethod(e.target.value)}><option>JazzCash</option><option>EasyPaisa</option><option>Bank Transfer</option><option>USDT</option></select></label><label>Account / wallet details<input required minLength={4} value={payoutDetails} onChange={e=>setPayoutDetails(e.target.value)} placeholder="Account name and number / wallet"/></label><button className="primaryBtn" disabled={busy||balance<=0}>Request payout</button></form></div><div className="sectionHeading"><h2>Payout history</h2></div><div className="tableWrap"><table><thead><tr><th>DATE</th><th>AMOUNT</th><th>METHOD</th><th>STATUS</th></tr></thead><tbody>{payouts.map(p=><tr key={p.id}><td>{new Date(p.created_at).toLocaleDateString()}</td><td>{money(Number(p.amount))}</td><td>{p.method}</td><td>{p.status}</td></tr>)}</tbody></table></div></>}
      {active==="Profile"&&<div className="panel"><h2>Worker profile</h2><p>Update the details used for your worker account.</p><form className="profileForm" onSubmit={saveProfile}><label>Full name<input value={profile.display_name} onChange={e=>setProfile(p=>({...p,display_name:e.target.value}))}/></label><label>Email<input disabled value={user.email||""}/></label><label>Phone / WhatsApp<input value={profile.phone} onChange={e=>setProfile(p=>({...p,phone:e.target.value}))}/></label><label>New password (optional)<input type="password" minLength={8} value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="Leave blank to keep current password"/></label><button className="primaryBtn" disabled={busy}>Save profile</button></form></div>}
      {active==="Admin"&&admin&&<><section className="adminPanel"><div className="sectionHeading"><div><h2>Admin management</h2><p>Manage legitimate tasks, submissions and payout requests.</p></div><span className="adminBadge">ADMIN ACCESS</span></div><div className="adminStats"><div><small>WORKERS WITH TASKS</small><b>{new Set(assignments.map(a=>a.worker_id)).size}</b></div><div><small>PENDING SUBMISSIONS</small><b>{pendingSubmissions.length}</b></div><div><small>PAYOUT REQUESTS</small><b>{payouts.filter(p=>p.status==="pending").length}</b></div></div></section><div className="panel"><h2>Publish a task</h2><form className="profileForm" onSubmit={createTask}><label>Task title<input required minLength={4} value={taskForm.title} onChange={e=>setTaskForm(f=>({...f,title:e.target.value}))}/></label><label>Category<select value={taskForm.category} onChange={e=>setTaskForm(f=>({...f,category:e.target.value}))}><option>YouTube</option><option>TikTok</option><option>Instagram</option><option>Telegram</option></select></label><label>Description<textarea required minLength={10} value={taskForm.description} onChange={e=>setTaskForm(f=>({...f,description:e.target.value}))}/></label><label>Target account / username<input value={taskForm.provider_account} onChange={e=>setTaskForm(f=>({...f,provider_account:e.target.value}))} placeholder="@username or channel name"/></label><label>Target profile / post link<input type="url" value={taskForm.provider_url} onChange={e=>setTaskForm(f=>({...f,provider_url:e.target.value}))} placeholder="https://…"/></label><label>Reward (USD)<input required type="number" min="0" step="0.01" value={taskForm.reward} onChange={e=>setTaskForm(f=>({...f,reward:e.target.value}))}/></label><button className="primaryBtn" disabled={busy}>Publish task</button></form></div><div className="sectionHeading"><h2>Manage tasks</h2></div><div className="tableWrap"><table><thead><tr><th>TASK</th><th>REWARD</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{tasks.map(t=><tr key={t.id}><td><b>{t.title}</b><small>{t.category}</small></td><td>{money(Number(t.reward))}</td><td>{t.status}</td><td>{t.status!=="closed"&&<button className="smallAction" disabled={busy} onClick={()=>toggleTaskStatus(t)}>{t.status==="published"?"Pause":"Publish"}</button>}</td></tr>)}</tbody></table></div><div className="sectionHeading"><h2>Registered workers</h2></div><div className="tableWrap"><table><thead><tr><th>WORKER</th><th>PHONE / WHATSAPP</th><th>JOINED</th></tr></thead><tbody>{workers.map(w=><tr key={w.user_id}><td><b>{w.display_name||"Worker"}</b><small>{w.user_id.slice(0,8)}</small></td><td>{w.phone||"Not provided"}</td><td>{new Date(w.created_at).toLocaleDateString()}</td></tr>)}</tbody></table></div><div className="sectionHeading"><h2>Review submissions</h2></div><div className="tableWrap"><table><thead><tr><th>WORKER</th><th>DELIVERY</th><th>STATUS</th><th>REVIEW</th></tr></thead><tbody>{submissions.map(s=><tr key={s.id}><td>{s.worker_id.slice(0,8)}</td><td><a href={s.delivery_url} target="_blank" rel="noreferrer">Open delivery ↗</a><small>{s.note}</small></td><td>{s.status}</td><td>{s.status==="pending"&&<div className="actionRow"><button className="smallAction" disabled={busy} onClick={()=>reviewSubmission(s,"approved")}>Approve</button><button className="smallAction danger" disabled={busy} onClick={()=>reviewSubmission(s,"rejected")}>Reject</button></div>}</td></tr>)}</tbody></table></div><div className="sectionHeading"><h2>Manage payouts</h2></div><div className="tableWrap"><table><thead><tr><th>WORKER</th><th>AMOUNT</th><th>METHOD / DETAILS</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{payouts.map(p=><tr key={p.id}><td>{p.worker_id.slice(0,8)}</td><td>{money(Number(p.amount))}</td><td>{p.method}<small>{p.account_details}</small></td><td>{p.status}</td><td>{p.status!=="paid"&&p.status!=="rejected"&&<div className="actionRow"><button className="smallAction" disabled={busy} onClick={()=>updatePayout(p,"paid")}>Mark paid</button><button className="smallAction danger" disabled={busy} onClick={()=>updatePayout(p,"rejected")}>Reject</button></div>}</td></tr>)}</tbody></table></div></>}
    </section>
    {selected&&<div className="modalBackdrop" onClick={()=>setSelected(null)}><section className="modal" onClick={e=>e.stopPropagation()}><button className="closeBtn" onClick={()=>setSelected(null)}>×</button><div className="eyebrow gold">{selected.category}</div><h2>{selected.title}</h2><p>{selected.description}</p>{(selected.provider_account || selected.provider_url) && <div className="providerTaskInfo"><b>Target account:</b> {selected.provider_account || "Not specified"}{selected.provider_url && <><br/><b>Target link:</b> <a href={selected.provider_url} target="_blank" rel="noreferrer">Open target profile / post ↗</a></>}</div>}<div className="rewardLine">Reward <strong>{money(Number(selected.reward))}</strong></div>{!assignments.some(a=>a.task_id===selected.id)?<button className="primaryBtn full" disabled={busy} onClick={()=>reserveTask(selected)}>Reserve task</button>:<form onSubmit={submitWork}><label>Delivery URL<input required type="url" value={delivery} onChange={e=>setDelivery(e.target.value)} placeholder="https://…"/></label><label>Completion note<textarea value={deliveryNote} onChange={e=>setDeliveryNote(e.target.value)} placeholder="Briefly describe your completed work"/></label><button className="primaryBtn full" disabled={busy}>Submit for review</button></form>}</section></div>}
  </main>;
}

function TaskCard({task,onOpen}:{task:Task;onOpen:()=>void}) {
  return <article className="taskCard"><div className="taskTop"><span className="taskIcon">{task.category==="Video editing"?"▶":task.category==="Content writing"?"✎":task.category==="Community moderation"?"◎":"✦"}</span><span className="tag">{task.category}</span></div><h3>{task.title}</h3><p>{task.description}</p>{(task.provider_account || task.provider_url) && <div className="providerTaskInfo"><b>Target account:</b> {task.provider_account || "Not specified"}{task.provider_url && <><br/><a href={task.provider_url} target="_blank" rel="noreferrer">Open target profile / post ↗</a></>}</div>}<div className="taskBottom"><strong>{money(Number(task.reward))}</strong><button onClick={onOpen}>View task ↗</button></div></article>;
}
