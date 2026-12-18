"use client";

import { useMemo, useState } from "react";

type Task = { id: string; title: string; category: string; reward: number; detail: string; status: "Available" | "In progress" | "Submitted" };
const seed: Task[] = [
  { id: "WK-1042", title: "Design an Instagram post", category: "Graphic design", reward: 4, detail: "Create an original promotional graphic using the supplied brand brief.", status: "Available" },
  { id: "WK-1043", title: "Edit a 20-second Reel", category: "Video editing", reward: 7, detail: "Edit supplied footage, add captions and deliver an MP4 file.", status: "Available" },
  { id: "WK-1044", title: "Write a product description", category: "Content writing", reward: 3, detail: "Write an original, clear product description of 100–150 words.", status: "In progress" },
  { id: "WK-1045", title: "Community moderation", category: "Community", reward: 5, detail: "Review comments and flag spam or abusive content according to the brief.", status: "Available" }
];

const nav = ["Overview", "Available tasks", "My submissions", "Earnings", "Profile"];
const usd = (n: number) => "$" + n.toFixed(2);

export default function Home() {
  const [active, setActive] = useState("Overview");
  const [tasks, setTasks] = useState(seed);
  const [notice, setNotice] = useState("Preview mode: connect authentication and database before inviting workers.");
  const [selected, setSelected] = useState<Task | null>(null);
  const [proof, setProof] = useState("");
  const [filter, setFilter] = useState("All");
  const [admin, setAdmin] = useState(false);

  const available = useMemo(() => tasks.filter(t => t.status === "Available" && (filter === "All" || t.category === filter)), [tasks, filter]);
  const submitted = tasks.filter(t => t.status === "Submitted");
  const categories = ["All", ...Array.from(new Set(tasks.map(t => t.category)))];

  function takeTask(id: string) {
    setTasks(current => current.map(t => t.id === id ? { ...t, status: "In progress" } : t));
    setSelected(null);
    setNotice("Task reserved in this preview. Live task assignment will be enabled after backend setup.");
    setActive("My submissions");
  }

  function submitProof() {
    if (!selected || !proof.trim()) { setNotice("Add a delivery link or a short completion note first."); return; }
    setTasks(current => current.map(t => t.id === selected.id ? { ...t, status: "Submitted" } : t));
    setSelected(null);
    setProof("");
    setNotice("Submission saved in this preview only. Admin review and persistent storage are not connected yet.");
    setActive("My submissions");
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brandMark">W<span>W</span></div><div><strong>WAQAS <em>WORKER</em></strong><small>WORKER PORTAL</small></div></div>
        <div className="navCaption">WORKSPACE</div>
        <nav>{nav.map(item => <button key={item} className={active === item ? "navItem active" : "navItem"} onClick={() => { setActive(item); setSelected(null); }}>{item}</button>)}</nav>
        <div className="sidebarBottom"><span className="statusDot" /> Preview environment <small>v1.0 • Setup in progress</small></div>
      </aside>

      <section className="main">
        <header className="topbar">
          <div><div className="eyebrow">WAQAS WORKER / WORKSPACE</div><h1>{active}</h1></div>
          <div className="topActions"><button className="outlineBtn" onClick={() => setAdmin(v => !v)}>{admin ? "Worker view" : "Admin preview"}</button><div className="avatar">W</div></div>
        </header>

        <div className="notice"><span>i</span>{notice}</div>

        {active === "Overview" && <>
          <section className="welcome">
            <div><div className="eyebrow gold">INDEPENDENT WORK • CLEAR REWARDS</div><h2>Build skills.<br/><em>Earn with your work.</em></h2><p>Find genuine digital tasks, submit your work, and track approved rewards in one place.</p><button className="primaryBtn" onClick={() => setActive("Available tasks")}>Explore tasks <b>↗</b></button></div>
            <div className="welcomeOrb"><div className="orbInner">WW</div><span>WORK • CREATE • GROW</span></div>
          </section>
          <div className="statGrid">
            <article className="stat"><small>AVAILABLE TASKS</small><strong>{tasks.filter(t => t.status === "Available").length}</strong><span>Ready to review</span></article>
            <article className="stat"><small>IN PROGRESS</small><strong>{tasks.filter(t => t.status === "In progress").length}</strong><span>Your active work</span></article>
            <article className="stat"><small>SUBMITTED</small><strong>{submitted.length}</strong><span>Waiting for review</span></article>
            <article className="stat"><small>PREVIEW EARNINGS</small><strong>{usd(0)}</strong><span>Demo data only</span></article>
          </div>
          <div className="sectionHeading"><div><h2>Recommended tasks</h2><p>Choose a task that matches your skills.</p></div><button className="textBtn" onClick={() => setActive("Available tasks")}>View all →</button></div>
          <div className="taskGrid">{tasks.filter(t => t.status === "Available").slice(0,3).map(t => <TaskCard key={t.id} task={t} onOpen={() => setSelected(t)} />)}</div>
        </>}

        {active === "Available tasks" && <><div className="sectionHeading"><div><h2>Find your next task</h2><p>Only legitimate creative and marketing work is listed here.</p></div><select value={filter} onChange={e => setFilter(e.target.value)}>{categories.map(c => <option key={c}>{c}</option>)}</select></div><div className="taskGrid">{available.map(t => <TaskCard key={t.id} task={t} onOpen={() => setSelected(t)} />)}{available.length === 0 && <div className="empty">No available tasks in this category.</div>}</div></>}

        {active === "My submissions" && <><div className="sectionHeading"><div><h2>Your work</h2><p>Track reserved and submitted tasks.</p></div></div><div className="tableWrap"><table><thead><tr><th>TASK</th><th>REWARD</th><th>STATUS</th></tr></thead><tbody>{tasks.filter(t => t.status !== "Available").map(t => <tr key={t.id}><td><b>{t.title}</b><small>{t.id}</small></td><td>{usd(t.reward)}</td><td><span className={t.status === "Submitted" ? "tag submitted" : "tag progress"}>{t.status}</span></td></tr>)}</tbody></table></div></>}

        {active === "Earnings" && <><div className="statGrid"><article className="stat"><small>APPROVED</small><strong>$0.00</strong><span>Demo only</span></article><article className="stat"><small>PENDING REVIEW</small><strong>{usd(submitted.reduce((s,t) => s+t.reward,0))}</strong><span>Not yet approved</span></article><article className="stat"><small>WITHDRAWN</small><strong>$0.00</strong><span>No payments connected</span></article><article className="stat"><small>AVAILABLE</small><strong>$0.00</strong><span>Demo only</span></article></div><div className="panel"><h2>Payment information</h2><p>Approved earnings and withdrawals will appear here after worker accounts, review rules, and payment processing are configured.</p></div></>}

        {active === "Profile" && <div className="panel profilePanel"><div className="avatar large">W</div><div><h2>Worker profile</h2><p>Authentication is not connected yet. Worker identity, contact details, and account settings will be added in the next setup stage.</p></div></div>}

        {admin && <section className="adminPanel"><div className="sectionHeading"><div><h2>Admin overview</h2><p>Preview only — live admin access requires secure authentication.</p></div><span className="adminBadge">ADMIN PREVIEW</span></div><div className="adminStats"><div><small>WORKERS</small><b>0 connected</b></div><div><small>SUBMISSIONS</small><b>{submitted.length} demo</b></div><div><small>PR SOCIAL API</small><b>Not connected</b></div></div><p className="finePrint">The PR.SOCIAL token must be stored server-side as an environment secret. This preview does not call PR.SOCIAL or create real earnings.</p></section>}
      </section>

      {selected && <div className="modalBackdrop" onClick={() => setSelected(null)}><section className="modal" onClick={e => e.stopPropagation()}><button className="closeBtn" onClick={() => setSelected(null)}>×</button><div className="eyebrow gold">{selected.category} • {selected.id}</div><h2>{selected.title}</h2><p>{selected.detail}</p><div className="rewardLine">Reward <strong>{usd(selected.reward)}</strong></div>{selected.status === "Available" ? <button className="primaryBtn full" onClick={() => takeTask(selected.id)}>Reserve task</button> : <><label>Delivery link or completion note<textarea value={proof} onChange={e => setProof(e.target.value)} placeholder="Paste your work link or describe the completed work…" /></label><button className="primaryBtn full" onClick={submitProof}>Submit for review</button></>}</section></div>}
    </main>
  );
}

function TaskCard({ task, onOpen }: { task: Task; onOpen: () => void }) {
  return <article className="taskCard"><div className="taskTop"><span className="taskIcon">{task.category === "Video editing" ? "▶" : task.category === "Content writing" ? "✎" : task.category === "Community" ? "◎" : "✦"}</span><span className="tag">{task.category}</span></div><h3>{task.title}</h3><p>{task.detail}</p><div className="taskBottom"><strong>{usd(task.reward)}</strong><button onClick={onOpen}>View task ↗</button></div></article>;
}