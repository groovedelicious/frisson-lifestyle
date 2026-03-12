import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { T, defaultCategories, dayNames, monthNames, DEFAULT_TARGETS, DEFAULT_THRESHOLDS } from './theme'
import { defaultLibrary } from './data/library'
import { getDailyQuote } from './data/quotes'
import { dashboardTourSteps, libraryTourSteps } from './data/tours'
import { getWeekKey, getWeekDates, getDayIndex } from './utils'
import * as db from './db'

// ============================================================
// SHARED
// ============================================================
function ActivityImage({ name, size = 44, customUrl = null }) {
  const [failed, setFailed] = useState(false)
  const seed = name.split("").reduce((a, c) => a + c.charCodeAt(0), 0)
  const hue = seed % 360
  const url = customUrl || `https://picsum.photos/seed/${seed}/${size * 2}/${size * 2}`
  if (failed) return (<div style={{ width: size, height: size, borderRadius: 10, flexShrink: 0, background: `hsl(${hue}, 25%, 92%)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.45, color: `hsl(${hue}, 35%, 45%)`, fontFamily: "'Playfair Display', Georgia, serif", fontWeight: 700 }}>{name.charAt(0).toUpperCase()}</div>)
  return (<div style={{ width: size, height: size, borderRadius: 10, overflow: "hidden", flexShrink: 0, background: T.border }}><img src={url} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} onError={() => setFailed(true)} /></div>)
}

function ImageUploader({ currentUrl, onUpload, uploading }) {
  const fileRef = useRef(null)
  return (<div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
    {currentUrl ? <div style={{ width: 56, height: 56, borderRadius: 10, overflow: "hidden", flexShrink: 0, border: `1px solid ${T.border}` }}><img src={currentUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>
      : <div style={{ width: 56, height: 56, borderRadius: 10, background: T.bgWarm, border: `1px dashed ${T.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, color: T.textDim, flexShrink: 0 }}>📷</div>}
    <div style={{ flex: 1 }}><button onClick={() => fileRef.current?.click()} disabled={uploading} style={{ background: T.bgWarm, border: `1px solid ${T.border}`, borderRadius: 8, padding: "8px 14px", fontSize: 12, fontWeight: 600, cursor: uploading ? "default" : "pointer", color: T.textMuted }}>{uploading ? "Uploading..." : currentUrl ? "Change Image" : "Upload Image"}</button><div style={{ fontSize: 10, color: T.textDim, marginTop: 4 }}>Optional. JPG or PNG.</div></div>
    <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" style={{ display: "none" }} onChange={e => { if (e.target.files?.[0]) onUpload(e.target.files[0]) }} />
  </div>)
}

// ============================================================
// FOUR-STAGE GAUGE
// ============================================================
function FrissonGauge({ score, target, size = 220, thresholds }) {
  const radius = (size - 24) / 2
  const circ = 2 * Math.PI * radius
  const pct = target > 0 ? Math.round((score / target) * 100) : 0
  const progress = Math.min(score, target * 1.5) / (target * 1.2)
  const offset = circ - (Math.min(progress, 1) * 0.75 * circ)

  // Four-stage colour
  let colour = T.gaugeRed
  let label = "Get moving"
  if (pct >= thresholds.green) { colour = T.gaugeGlow; label = "EXCEPTIONAL ✦✦" }
  else if (pct >= thresholds.orange) { colour = T.gaugeGreen; label = pct >= 100 ? "TARGET HIT ✦" : `${pct}%` }
  else if (pct >= thresholds.red) { colour = T.gaugeOrange; label = `${pct}%` }
  else { label = pct > 0 ? `${pct}%` : "Start here" }

  const isGlow = pct >= thresholds.green
  return (
    <div style={{ position: "relative", width: size, height: size, margin: "0 auto" }}>
      <svg width={size} height={size} style={{ transform: "rotate(135deg)" }}>
        <circle cx={size/2} cy={size/2} r={radius} fill="none" stroke={T.border} strokeWidth={10} strokeDasharray={`${circ*0.75} ${circ*0.25}`} strokeLinecap="round" />
        <circle cx={size/2} cy={size/2} r={radius} fill="none" stroke={colour} strokeWidth={10}
          strokeDasharray={`${circ*0.75} ${circ*0.25}`} strokeDashoffset={offset} strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 1s ease-out, stroke 0.5s ease", filter: isGlow ? `drop-shadow(0 0 8px ${T.gaugeGlow}66)` : "none" }} />
      </svg>
      <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -45%)", textAlign: "center" }}>
        <div style={{ fontSize: size*0.22, fontWeight: 800, color: pct >= thresholds.orange ? colour : T.text, fontFamily: "'Playfair Display', Georgia, serif", lineHeight: 1, animation: isGlow ? "glow 2s ease-in-out infinite alternate" : "none" }}>{score}</div>
        <div style={{ fontSize: size*0.07, color: T.textMuted, letterSpacing: "0.15em", textTransform: "uppercase", marginTop: 4, fontFamily: "'Source Sans 3', sans-serif" }}>of {target} target</div>
        <div style={{ fontSize: size*0.06, color: colour, marginTop: 2, fontWeight: 600 }}>{label}</div>
      </div>
    </div>
  )
}

// ============================================================
// TIME FRAME TOGGLE
// ============================================================
function TimeFrameToggle({ value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 4, justifyContent: "center", margin: "16px 0 8px", background: T.bgWarm, borderRadius: 12, padding: 4, maxWidth: 320, marginLeft: "auto", marginRight: "auto" }}>
      {["week", "month", "year"].map(tf => (
        <button key={tf} onClick={() => onChange(tf)} style={{
          flex: 1, padding: "12px 20px", borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: "pointer",
          border: "none", textTransform: "capitalize", transition: "all 0.2s ease",
          background: value === tf ? T.bgCard : "transparent",
          color: value === tf ? T.accent : T.textDim,
          boxShadow: value === tf ? "0 1px 4px rgba(0,0,0,0.06)" : "none",
        }}>{tf}</button>
      ))}
    </div>
  )
}

// ============================================================
// TOUR
// ============================================================
function TourOverlay({ steps, onClose }) {
  const [step, setStep] = useState(0); const c = steps[step]; const isLast = step === steps.length - 1
  return (<div style={{ position: "fixed", inset: 0, background: T.bgOverlay, zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, backdropFilter: "blur(6px)", animation: "fadeIn 0.3s ease" }}>
    <div style={{ background: T.bgCard, border: `1px solid ${T.border}`, borderRadius: 16, padding: "32px 28px", maxWidth: 420, width: "100%", animation: "scaleIn 0.3s ease", boxShadow: "0 20px 60px rgba(0,0,0,0.15)" }}>
      <div style={{ display: "flex", gap: 6, justifyContent: "center", marginBottom: 20 }}>{steps.map((_, i) => (<div key={i} style={{ width: i === step ? 20 : 6, height: 6, borderRadius: 3, transition: "all 0.3s ease", background: i === step ? T.accent : T.border }} />))}</div>
      <div style={{ fontSize: 40, textAlign: "center", marginBottom: 16 }}>{c.icon}</div>
      <h3 style={{ fontSize: 22, fontWeight: 800, color: T.text, textAlign: "center", fontFamily: "'Playfair Display', Georgia, serif", margin: "0 0 12px" }}>{c.title}</h3>
      <div style={{ fontSize: 14, color: T.textMuted, lineHeight: 1.7, textAlign: "center", whiteSpace: "pre-line" }}>{c.body}</div>
      <div style={{ display: "flex", gap: 10, marginTop: 24, justifyContent: "center" }}>
        {step > 0 && <button onClick={() => setStep(s => s - 1)} style={{ background: "transparent", border: `1px solid ${T.border}`, color: T.textMuted, borderRadius: 10, padding: "10px 20px", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>Back</button>}
        <button onClick={() => isLast ? onClose() : setStep(s => s + 1)} style={{ background: T.accent, border: "none", color: "#fff", borderRadius: 10, padding: "10px 28px", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>{isLast ? "Let's Go" : "Next"}</button>
      </div>
      {!isLast && <button onClick={onClose} style={{ background: "none", border: "none", color: T.textDim, fontSize: 12, cursor: "pointer", display: "block", margin: "12px auto 0" }}>Skip tour</button>}
    </div>
  </div>)
}

// ============================================================
// ACTIVITY MODAL
// ============================================================
function ActivityModal({ categories, onSave, onDelete, onClose, onAddCategory, editActivity, userId }) {
  const isEdit = !!editActivity
  const [name, setName] = useState(editActivity?.name || ""); const [desc, setDesc] = useState(editActivity?.description || "")
  const [frisson, setFrisson] = useState(editActivity?.frisson || 5); const [category, setCategory] = useState(editActivity?.category || categories[0]?.name || "")
  const [icon, setIcon] = useState(editActivity?.icon || "⚡"); const [imageUrl, setImageUrl] = useState(editActivity?.image_url || null)
  const [uploading, setUploading] = useState(false); const [showNewCat, setShowNewCat] = useState(false); const [confirmDelete, setConfirmDelete] = useState(false)
  const [newCatName, setNewCatName] = useState(""); const [newCatColour, setNewCatColour] = useState("#C2703E"); const [newCatIcon, setNewCatIcon] = useState("📌")
  const colours = ["#3D8B37", "#C2703E", "#6B5DC4", "#C44D3F", "#2E8A8A", "#9B59B6", "#8A7A4A", "#4A6A8A"]
  const icons = ["⚡", "🌟", "💪", "🎉", "🧠", "❤️", "🏔️", "🌊", "🔥", "🎯", "🛤️", "🎭", "📌", "🌈", "💎", "🦅"]
  const inp = { width: "100%", padding: "10px 12px", background: T.bgWarm, border: `1px solid ${T.border}`, borderRadius: 8, color: T.text, fontSize: 14, fontFamily: "'Source Sans 3', sans-serif", outline: "none", boxSizing: "border-box" }
  const lbl = { fontSize: 11, letterSpacing: "0.12em", color: T.textDim, textTransform: "uppercase", fontWeight: 600, marginBottom: 6, display: "block" }
  return (<div style={{ position: "fixed", inset: 0, background: T.bgOverlay, zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, backdropFilter: "blur(6px)" }}>
    <div style={{ background: T.bgCard, border: `1px solid ${T.border}`, borderRadius: 16, padding: "28px 24px", maxWidth: 440, width: "100%", maxHeight: "85vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.12)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}><h3 style={{ fontSize: 20, fontWeight: 800, color: T.text, fontFamily: "'Playfair Display', Georgia, serif", margin: 0 }}>{isEdit ? "Edit Activity" : "New Activity"}</h3><button onClick={onClose} style={{ background: "none", border: "none", color: T.textDim, fontSize: 20, cursor: "pointer" }}>×</button></div>
      <label style={lbl}>Photo</label><ImageUploader currentUrl={imageUrl} onUpload={async f => { setUploading(true); try { setImageUrl(await db.uploadActivityImage(userId, f)) } catch(e){console.error(e)} setUploading(false) }} uploading={uploading} />
      <label style={lbl}>Icon</label><div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>{icons.map(ic => (<button key={ic} onClick={() => setIcon(ic)} style={{ width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, borderRadius: 8, border: `1.5px solid ${icon === ic ? T.accent : T.border}`, background: icon === ic ? T.accentBg : "transparent", cursor: "pointer" }}>{ic}</button>))}</div>
      <label style={lbl}>Activity Name</label><input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Cliff jumping" style={{ ...inp, marginBottom: 14 }} />
      <label style={lbl}>Description</label><input value={desc} onChange={e => setDesc(e.target.value)} placeholder="What makes this Frisson?" style={{ ...inp, marginBottom: 14 }} />
      <label style={lbl}>Category</label>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>{categories.map(cat => (<button key={cat.name} onClick={() => setCategory(cat.name)} style={{ padding: "5px 12px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer", border: `1px solid ${category === cat.name ? cat.colour + "66" : T.border}`, background: category === cat.name ? cat.colour + "14" : "transparent", color: category === cat.name ? cat.colour : T.textMuted }}>{cat.icon} {cat.name}</button>))}<button onClick={() => setShowNewCat(!showNewCat)} style={{ padding: "5px 12px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer", border: `1px dashed ${T.border}`, background: "transparent", color: T.textDim }}>+ New</button></div>
      {showNewCat && <div style={{ background: T.bgWarm, border: `1px solid ${T.border}`, borderRadius: 10, padding: 14, marginBottom: 14 }}><label style={lbl}>Name</label><input value={newCatName} onChange={e => setNewCatName(e.target.value)} style={{ ...inp, marginBottom: 10 }} /><label style={lbl}>Colour</label><div style={{ display: "flex", gap: 6, marginBottom: 10 }}>{colours.map(c => (<button key={c} onClick={() => setNewCatColour(c)} style={{ width: 28, height: 28, borderRadius: 6, background: c, border: `2px solid ${newCatColour === c ? T.text : "transparent"}`, cursor: "pointer" }} />))}</div><button onClick={() => { if (newCatName.trim()) { onAddCategory({ name: newCatName.trim(), colour: newCatColour, icon: newCatIcon }); setCategory(newCatName.trim()); setShowNewCat(false); setNewCatName("") } }} style={{ background: T.accent, color: "#fff", border: "none", borderRadius: 8, padding: "8px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Add</button></div>}
      <label style={{ ...lbl, marginTop: 14 }}>Frisson Intensity</label>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}><input type="range" min={1} max={10} value={frisson} onChange={e => setFrisson(parseInt(e.target.value))} style={{ flex: 1, accentColor: T.accent }} /><span style={{ fontWeight: 800, fontSize: 22, color: T.accent, fontFamily: "'Playfair Display', Georgia, serif", minWidth: 32, textAlign: "center" }}>{frisson}</span></div>
      <button onClick={() => { if (name.trim()) { onSave({ ...(editActivity || {}), id: editActivity?.id || Date.now(), name: name.trim(), description: desc.trim() || "A custom Frisson activity.", frisson, category, icon, image_url: imageUrl }); onClose() } }} disabled={!name.trim()} style={{ width: "100%", background: name.trim() ? T.accent : T.border, color: name.trim() ? "#fff" : T.textDim, border: "none", borderRadius: 10, padding: "12px 20px", fontSize: 15, fontWeight: 700, cursor: name.trim() ? "pointer" : "default" }}>{isEdit ? "Save Changes" : "Add to Library"}</button>
      {isEdit && onDelete && <div style={{ marginTop: 16, textAlign: "center" }}>{!confirmDelete ? <button onClick={() => setConfirmDelete(true)} style={{ background: "none", border: "none", color: T.danger, fontSize: 13, cursor: "pointer" }}>Delete this activity</button> : <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12 }}><span style={{ fontSize: 13, color: T.danger }}>Are you sure?</span><button onClick={() => { onDelete(editActivity.id); onClose() }} style={{ background: T.danger, color: "#fff", border: "none", borderRadius: 8, padding: "6px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Yes</button><button onClick={() => setConfirmDelete(false)} style={{ background: "none", border: `1px solid ${T.border}`, color: T.textMuted, borderRadius: 8, padding: "6px 14px", fontSize: 12, cursor: "pointer" }}>Cancel</button></div>}</div>}
    </div>
  </div>)
}

// ============================================================
// SCHEDULE MODAL
// ============================================================
function ScheduleModal({ fullLibrary, categories, onSchedule, onClose }) {
  const [sel, setSel] = useState(null); const [cn, setCn] = useState(""); const [cf, setCf] = useState(5)
  const [date, setDate] = useState(new Date(Date.now()+86400000).toISOString().split("T")[0])
  const [rt, setRt] = useState("none"); const [red, setRed] = useState(""); const [rd, setRd] = useState(3)
  const [search, setSearch] = useState(""); const [mode, setMode] = useState("library")
  const filtered = fullLibrary.filter(a => !search || a.name.toLowerCase().includes(search.toLowerCase())).slice(0, 8)
  const inp = { width: "100%", padding: "10px 12px", background: T.bgWarm, border: `1px solid ${T.border}`, borderRadius: 8, color: T.text, fontSize: 14, outline: "none", boxSizing: "border-box" }
  const lbl = { fontSize: 11, letterSpacing: "0.12em", color: T.textDim, textTransform: "uppercase", fontWeight: 600, marginBottom: 6, display: "block", marginTop: 14 }
  const handleSchedule = () => {
    const a = sel || { name: cn, frisson: cf, category: "Custom", icon: "⚡" }; if (!a.name?.trim()) return
    const sid = rt !== "none" ? `s_${Date.now()}` : null; const dates = []
    if (rt === "none") dates.push(date)
    else if (rt === "daily_for_n") { for (let i = 0; i < rd; i++) { const d = new Date(date+"T00:00:00"); d.setDate(d.getDate()+i); dates.push(d.toISOString().split("T")[0]) } }
    else if (rt === "weekly") { let d = new Date(date+"T00:00:00"); const end = red ? new Date(red+"T00:00:00") : new Date(d); if(!red) end.setMonth(end.getMonth()+3); while(d<=end) { dates.push(d.toISOString().split("T")[0]); d = new Date(d); d.setDate(d.getDate()+7) } }
    onSchedule(a, dates, sid); onClose()
  }
  return (<div style={{ position: "fixed", inset: 0, background: T.bgOverlay, zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, backdropFilter: "blur(6px)" }}>
    <div style={{ background: T.bgCard, border: `1px solid ${T.border}`, borderRadius: 16, padding: "28px 24px", maxWidth: 460, width: "100%", maxHeight: "85vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.12)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 16 }}><h3 style={{ fontSize: 20, fontWeight: 800, color: T.text, fontFamily: "'Playfair Display', Georgia, serif", margin: 0 }}>Schedule Activity</h3><button onClick={onClose} style={{ background: "none", border: "none", color: T.textDim, fontSize: 20, cursor: "pointer" }}>×</button></div>
      <div style={{ display: "flex", gap: 6, marginBottom: 16 }}>{[["library","From Library"],["custom","Custom"]].map(([m,l]) => <button key={m} onClick={() => { setMode(m); setSel(null) }} style={{ flex: 1, padding: "8px 12px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer", border: `1px solid ${mode === m ? T.accent+"66" : T.border}`, background: mode === m ? T.accentBg : "transparent", color: mode === m ? T.accent : T.textMuted }}>{l}</button>)}</div>
      {mode === "library" && <><input type="text" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} style={{ ...inp, marginBottom: 10 }} /><div style={{ maxHeight: 200, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4, marginBottom: 8 }}>{filtered.map(a => { const isSel = sel?.name === a.name; return <button key={a.id} onClick={() => setSel(a)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 8, cursor: "pointer", textAlign: "left", background: isSel ? T.accentBg : "transparent", border: `1px solid ${isSel ? T.accent+"44" : T.border}` }}><span style={{ fontSize: 18 }}>{a.icon}</span><span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: T.text }}>{a.name}</span><span style={{ fontWeight: 800, fontSize: 14, color: T.accent, fontFamily: "'Playfair Display', Georgia, serif" }}>{a.frisson}</span></button> })}</div></>}
      {mode === "custom" && <><label style={lbl}>Activity Name</label><input value={cn} onChange={e => setCn(e.target.value)} placeholder="What are you planning?" style={{ ...inp, marginBottom: 8 }} /><label style={lbl}>Frisson</label><div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}><input type="range" min={1} max={10} value={cf} onChange={e => setCf(parseInt(e.target.value))} style={{ flex: 1, accentColor: T.accent }} /><span style={{ fontWeight: 800, fontSize: 20, color: T.accent, fontFamily: "'Playfair Display', Georgia, serif" }}>{cf}</span></div></>}
      <label style={lbl}>Start Date</label><input type="date" value={date} onChange={e => setDate(e.target.value)} style={{ ...inp, marginBottom: 8 }} />
      <label style={lbl}>Repeat</label><div style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>{[["none","One-off"],["daily_for_n","Multi-day"],["weekly","Weekly"]].map(([v,l]) => <button key={v} onClick={() => setRt(v)} style={{ padding: "6px 14px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer", border: `1px solid ${rt === v ? T.accent+"66" : T.border}`, background: rt === v ? T.accentBg : "transparent", color: rt === v ? T.accent : T.textMuted }}>{l}</button>)}</div>
      {rt === "daily_for_n" && <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}><span style={{ fontSize: 13, color: T.textMuted }}>Days:</span><input type="number" min={2} max={60} value={rd} onChange={e => setRd(parseInt(e.target.value)||2)} style={{ ...inp, width: 70, textAlign: "center" }} /></div>}
      {rt === "weekly" && <div style={{ marginBottom: 10 }}><label style={lbl}>Until (blank = 3 months)</label><input type="date" value={red} onChange={e => setRed(e.target.value)} style={inp} /></div>}
      <button onClick={handleSchedule} disabled={!sel && !cn.trim()} style={{ width: "100%", background: (sel || cn.trim()) ? T.accent : T.border, color: (sel || cn.trim()) ? "#fff" : T.textDim, border: "none", borderRadius: 10, padding: "12px 20px", fontSize: 15, fontWeight: 700, cursor: (sel || cn.trim()) ? "pointer" : "default", marginTop: 8 }}>Schedule</button>
    </div>
  </div>)
}

// ============================================================
// SETTINGS VIEW
// ============================================================
function SettingsView({ session, targets, thresholds, onSave, displayName, onDisplayNameSave }) {
  const [wt, setWt] = useState(targets.weekly); const [mt, setMt] = useState(targets.monthly); const [yt, setYt] = useState(targets.yearly)
  const [tr, setTr] = useState(thresholds.red); const [to, setTo] = useState(thresholds.orange); const [tg, setTg] = useState(thresholds.green)
  const [dn, setDn] = useState(displayName || ""); const [saved, setSaved] = useState(false)
  const user = session?.user
  const avatar = user?.user_metadata?.avatar_url
  const email = user?.email

  const handleSave = () => {
    onSave({ weekly: wt, monthly: mt, yearly: yt }, { red: tr, orange: to, green: tg })
    if (dn.trim() !== displayName) onDisplayNameSave(dn.trim())
    setSaved(true); setTimeout(() => setSaved(false), 2000)
  }

  const lbl = { fontSize: 11, letterSpacing: "0.12em", color: T.textDim, textTransform: "uppercase", fontWeight: 600, marginBottom: 8, display: "block", marginTop: 16 }
  const card = { background: T.bgCard, border: `1px solid ${T.border}`, borderRadius: 14, padding: "20px", marginBottom: 16, boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }

  return (
    <div>
      <h2 style={{ fontSize: 22, fontWeight: 800, color: T.text, fontFamily: "'Playfair Display', Georgia, serif", margin: "20px 0 16px" }}>Settings</h2>

      {/* Profile */}
      <div style={card}>
        <div style={{ fontSize: 11, letterSpacing: "0.15em", color: T.textDim, textTransform: "uppercase", fontWeight: 600, marginBottom: 12 }}>Profile</div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
          {avatar ? <img src={avatar} alt="" referrerPolicy="no-referrer" style={{ width: 48, height: 48, borderRadius: 24, border: `2px solid ${T.border}` }} /> : <div style={{ width: 48, height: 48, borderRadius: 24, background: T.accentBg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, color: T.accent, fontWeight: 700 }}>{(user?.user_metadata?.full_name || "?").charAt(0)}</div>}
          <div><div style={{ fontSize: 15, fontWeight: 700, color: T.text }}>{user?.user_metadata?.full_name || "Frisson User"}</div><div style={{ fontSize: 13, color: T.textMuted }}>{email}</div></div>
        </div>
        <label style={lbl}>Display Name</label>
        <input value={dn} onChange={e => setDn(e.target.value)} placeholder="Your name in the app" style={{ width: "100%", padding: "10px 12px", background: T.bgWarm, border: `1px solid ${T.border}`, borderRadius: 8, color: T.text, fontSize: 14, outline: "none", boxSizing: "border-box" }} />
        <div style={{ fontSize: 11, color: T.textDim, marginTop: 4 }}>This is how the app greets you. Leave blank to use your Google name.</div>
      </div>

      {/* Targets */}
      <div style={card}>
        <div style={{ fontSize: 11, letterSpacing: "0.15em", color: T.textDim, textTransform: "uppercase", fontWeight: 600, marginBottom: 12 }}>Frisson Targets</div>
        {[["Weekly Target", wt, setWt, "Points to aim for each week"],
          ["Monthly Target", mt, setMt, "Points to aim for each month"],
          ["Yearly Target", yt, setYt, "Your annual Frisson ambition"]
        ].map(([label, val, setter, hint]) => (
          <div key={label} style={{ marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: T.text }}>{label}</span>
              <input type="number" min={1} max={9999} value={val} onChange={e => setter(parseInt(e.target.value) || 1)} style={{ width: 70, padding: "6px 10px", background: T.bgWarm, border: `1px solid ${T.border}`, borderRadius: 8, color: T.accent, fontSize: 16, fontWeight: 800, textAlign: "center", fontFamily: "'Playfair Display', Georgia, serif", outline: "none" }} />
            </div>
            <div style={{ fontSize: 11, color: T.textDim, marginTop: 2 }}>{hint}</div>
          </div>
        ))}
      </div>

      {/* Gauge thresholds */}
      <div style={card}>
        <div style={{ fontSize: 11, letterSpacing: "0.15em", color: T.textDim, textTransform: "uppercase", fontWeight: 600, marginBottom: 12 }}>Gauge Colour Zones</div>
        <div style={{ fontSize: 12, color: T.textMuted, marginBottom: 14, lineHeight: 1.6 }}>Set the percentage thresholds for each colour zone on the gauge. Below the first number is red, between the first and second is orange, between the second and third is green, and above the third is glowing green.</div>
        {[["Red to Orange at", tr, setTr, T.gaugeRed, T.gaugeOrange],
          ["Orange to Green at", to, setTo, T.gaugeOrange, T.gaugeGreen],
          ["Green to Glow at", tg, setTg, T.gaugeGreen, T.gaugeGlow],
        ].map(([label, val, setter, colFrom, colTo]) => (
          <div key={label} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
            <div style={{ width: 12, height: 12, borderRadius: 3, background: colFrom }} />
            <span style={{ fontSize: 13, color: T.text, flex: 1 }}>{label}</span>
            <input type="number" min={1} max={200} value={val} onChange={e => setter(parseInt(e.target.value) || 1)} style={{ width: 60, padding: "6px 8px", background: T.bgWarm, border: `1px solid ${T.border}`, borderRadius: 8, color: T.text, fontSize: 14, fontWeight: 700, textAlign: "center", outline: "none" }} />
            <span style={{ fontSize: 12, color: T.textDim }}>%</span>
            <div style={{ width: 12, height: 12, borderRadius: 3, background: colTo }} />
          </div>
        ))}
      </div>

      {/* Save */}
      <button onClick={handleSave} style={{
        width: "100%", padding: "14px 20px", background: saved ? T.success : T.accent,
        color: "#fff", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 700, cursor: "pointer",
        transition: "background 0.3s ease", boxShadow: "0 4px 12px rgba(194,112,62,0.2)",
      }}>{saved ? "Saved ✓" : "Save Settings"}</button>

      <div style={{ marginTop: 24, paddingTop: 16, borderTop: `1px solid ${T.border}` }}>
        <button onClick={() => db.signOut()} style={{ background: "none", border: `1px solid ${T.border}`, color: T.danger, borderRadius: 10, padding: "10px 20px", fontSize: 14, fontWeight: 600, cursor: "pointer", width: "100%" }}>Sign Out</button>
      </div>
    </div>
  )
}

// ============================================================
// REMAINING COMPONENTS (cards, strips, calendar, history)
// ============================================================
function WeekStrip({ weekKey, activities, scheduled, onDayClick, selectedDay }) {
  const days = getWeekDates(weekKey); const today = new Date().toISOString().split("T")[0]
  return (<div style={{ display: "flex", gap: 6, justifyContent: "center", margin: "16px 0" }}>{days.map((d, i) => {
    const ds = d.toISOString().split("T")[0]; const sc = activities.filter(a => a.date === ds).reduce((s,a) => s+a.frisson, 0)
    const hs = scheduled.some(s => s.date === ds); const it = ds === today; const is = ds === selectedDay
    return (<button key={i} onClick={() => onDayClick(ds)} style={{ flex: 1, maxWidth: 56, padding: "8px 4px", background: is ? T.accentBg : T.bgCard, border: `1.5px solid ${is ? T.accent : it ? T.accentDim : T.border}`, borderRadius: 10, cursor: "pointer", textAlign: "center", transition: "all 0.2s ease", boxShadow: is ? "0 2px 8px rgba(194,112,62,0.12)" : "none" }}>
      <div style={{ fontSize: 10, color: it ? T.accent : T.textDim, letterSpacing: "0.1em", textTransform: "uppercase", fontWeight: 600 }}>{dayNames[i]}</div>
      <div style={{ fontSize: 16, color: T.text, fontWeight: 700, fontFamily: "'Playfair Display', Georgia, serif", margin: "2px 0" }}>{d.getDate()}</div>
      <div style={{ fontSize: 10, fontWeight: 700, color: sc > 0 ? T.accent : hs ? T.adventure : T.textDim }}>{sc > 0 ? `+${sc}` : hs ? "○" : "·"}</div>
    </button>)
  })}</div>)
}

function ActivityCard({ activity, onLog, onClick, categories: cats, isCustom = false }) {
  const cat = cats.find(c => c.name === activity.category); const cc = cat?.colour || T.accent; const bg = isCustom ? T.customBg : T.bgCard
  return (<div onClick={() => onClick?.(activity)} style={{ background: bg, border: `1px solid ${isCustom ? T.customBorder : T.border}`, borderLeft: isCustom ? `3px solid ${T.accent}` : `1px solid ${isCustom ? T.customBorder : T.border}`, borderRadius: 12, padding: "12px 14px", display: "flex", alignItems: "center", gap: 12, transition: "all 0.2s ease", cursor: "pointer" }}
    onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.06)" }} onMouseLeave={e => { e.currentTarget.style.boxShadow = "none" }}>
    <ActivityImage name={activity.name} size={44} customUrl={activity.image_url || null} />
    <div style={{ flex: 1, minWidth: 0 }}><div style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ fontSize: 14, fontWeight: 600, color: T.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{activity.name}</span>{isCustom && <span style={{ fontSize: 9, color: T.accentDim, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", flexShrink: 0, background: T.accentBg, padding: "1px 5px", borderRadius: 4 }}>MINE</span>}</div><div style={{ fontSize: 12, color: T.textMuted, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{activity.description}</div></div>
    <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}><span style={{ fontSize: 11, color: cc, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase" }}>{activity.category}</span><div style={{ background: cc+"14", color: cc, fontWeight: 800, fontSize: 15, padding: "3px 10px", borderRadius: 8, fontFamily: "'Playfair Display', Georgia, serif" }}>{activity.frisson}</div>
    {onLog && <button onClick={e => { e.stopPropagation(); onLog(activity) }} style={{ background: T.accent, color: "#fff", border: "none", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", letterSpacing: "0.05em" }} onMouseEnter={e => e.currentTarget.style.background=T.accentLight} onMouseLeave={e => e.currentTarget.style.background=T.accent}>+ LOG</button>}</div>
  </div>)
}

function LoggedActivityCard({ activity, onRemove }) {
  return (<div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: T.bgCard, border: `1px solid ${T.border}`, borderRadius: 10 }}><ActivityImage name={activity.name} size={32} /><div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{activity.name}</div><div style={{ fontSize: 11, color: T.textMuted }}>{activity.notes || activity.category}</div></div><div style={{ fontWeight: 800, fontSize: 14, color: T.accent, fontFamily: "'Playfair Display', Georgia, serif" }}>+{activity.frisson}</div>{onRemove && <button onClick={() => onRemove(activity.id)} style={{ background: "none", border: "none", color: T.textDim, cursor: "pointer", fontSize: 16, padding: "2px 6px" }}>×</button>}</div>)
}

function ScheduledActivityCard({ item, onComplete, onRemove }) {
  return (<div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: T.adventureBg, border: `1px solid ${T.adventure}22`, borderRadius: 10 }}><ActivityImage name={item.name} size={32} /><div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{item.name}</div><div style={{ fontSize: 11, color: T.adventure }}>Planned</div></div><div style={{ fontWeight: 800, fontSize: 14, color: T.adventure, fontFamily: "'Playfair Display', Georgia, serif" }}>{item.frisson}</div><button onClick={() => onComplete(item)} style={{ background: T.success, color: "#fff", border: "none", borderRadius: 8, padding: "5px 10px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>Done ✓</button><button onClick={() => onRemove(item.id)} style={{ background: "none", border: "none", color: T.textDim, cursor: "pointer", fontSize: 16 }}>×</button></div>)
}

function WeekHistory({ history }) {
  if (!history.length) return null; const mx = Math.max(...history.map(w => w.score), 15)
  return (<div style={{ margin: "20px 0" }}><div style={{ fontSize: 11, color: T.textDim, letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: 10, fontWeight: 600 }}>Recent Weeks</div><div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 80 }}>{history.map((w, i) => { const h = Math.max((w.score/mx)*64, 4); return (<div key={i} style={{ flex: 1, textAlign: "center" }}><div style={{ height: 64, display: "flex", alignItems: "flex-end", justifyContent: "center" }}><div style={{ width: "100%", maxWidth: 28, height: h, background: w.score >= 15 ? T.success : T.accent+"44", borderRadius: "4px 4px 0 0", transition: "height 0.5s ease" }} /></div><div style={{ fontSize: 9, color: T.textDim, marginTop: 4 }}>{w.label}</div></div>) })}</div></div>)
}

function CalendarView({ scheduled, activities, onOpenSchedule, categories }) {
  const [mo, setMo] = useState(0); const now = new Date(); now.setMonth(now.getMonth()+mo)
  const yr = now.getFullYear(); const mn = now.getMonth(); const fd = new Date(yr,mn,1)
  const sd = fd.getDay() === 0 ? 6 : fd.getDay()-1; const dim = new Date(yr,mn+1,0).getDate()
  const today = new Date().toISOString().split("T")[0]; const cells = []; for (let i=0;i<sd;i++) cells.push(null); for (let d=1;d<=dim;d++) cells.push(d)
  return (<div>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "20px 0 16px" }}><button onClick={() => setMo(m=>m-1)} style={{ background: "none", border: "none", color: T.textMuted, cursor: "pointer", fontSize: 18 }}>‹</button><div style={{ fontSize: 18, fontWeight: 800, color: T.text, fontFamily: "'Playfair Display', Georgia, serif" }}>{monthNames[mn]} {yr}</div><button onClick={() => setMo(m=>m+1)} style={{ background: "none", border: "none", color: T.textMuted, cursor: "pointer", fontSize: 18 }}>›</button></div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 2, marginBottom: 4 }}>{dayNames.map(d => <div key={d} style={{ textAlign: "center", fontSize: 10, color: T.textDim, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", padding: "4px 0" }}>{d}</div>)}</div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 2 }}>{cells.map((day, i) => { if (!day) return <div key={`e${i}`} />; const ds = `${yr}-${String(mn+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`; const dsc = scheduled.filter(s=>s.date===ds); const dlg = activities.filter(a=>a.date===ds); const sc = dlg.reduce((s,a)=>s+a.frisson,0); const ssc = dsc.reduce((s,a)=>s+a.frisson,0); const it = ds===today; const hi = dsc.length>0||dlg.length>0
      return (<div key={ds} style={{ padding: "6px 2px", borderRadius: 8, textAlign: "center", minHeight: 52, background: it ? T.accentBg : hi ? T.bgWarm : "transparent", border: `1px solid ${it ? T.accent+"33" : hi ? T.borderLight : "transparent"}` }}><div style={{ fontSize: 13, fontWeight: it ? 800 : 600, color: it ? T.accent : ds<today ? T.textDim : T.text, fontFamily: "'Playfair Display', Georgia, serif" }}>{day}</div>{sc>0 && <div style={{ fontSize: 9, fontWeight: 700, color: T.success, marginTop: 2 }}>+{sc} ✓</div>}{ssc>0 && <div style={{ fontSize: 9, fontWeight: 700, color: T.adventure, marginTop: 1 }}>+{ssc} ○</div>}</div>) })}</div>
    <button onClick={onOpenSchedule} style={{ width: "100%", marginTop: 16, padding: "12px 20px", background: T.accent, color: "#fff", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 12px rgba(194,112,62,0.2)" }}>+ Schedule an Adventure</button>
    {scheduled.filter(s=>s.date>=today).length > 0 && <div style={{ marginTop: 20 }}><div style={{ fontSize: 11, color: T.textDim, letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: 10, fontWeight: 600 }}>Coming Up</div><div style={{ display: "flex", flexDirection: "column", gap: 6 }}>{scheduled.filter(s=>s.date>=today).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,10).map(s => { const cat = categories.find(c=>c.name===s.category); return (<div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: T.bgCard, border: `1px solid ${T.border}`, borderRadius: 10 }}><span style={{ fontSize: 18 }}>{s.icon}</span><div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{s.name}</div><div style={{ fontSize: 11, color: T.textMuted }}>{s.date}{s.series_id ? " · repeating" : ""}</div></div><div style={{ fontWeight: 800, fontSize: 14, color: cat?.colour || T.accent, fontFamily: "'Playfair Display', Georgia, serif" }}>{s.frisson}</div></div>) })}</div></div>}
  </div>)
}

function HelpButton({ onClick }) {
  return (<button onClick={onClick} style={{ position: "fixed", bottom: 20, right: 20, zIndex: 50, width: 44, height: 44, borderRadius: 22, background: T.bgCard, border: `1.5px solid ${T.border}`, color: T.accent, fontSize: 18, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 12px rgba(0,0,0,0.08)" }} onMouseEnter={e => { e.currentTarget.style.borderColor = T.accent }} onMouseLeave={e => { e.currentTarget.style.borderColor = T.border }}>?</button>)
}

// ============================================================
// MAIN APP
// ============================================================
export default function App() {
  const [session, setSession] = useState(null); const [authLoading, setAuthLoading] = useState(true)
  const [activities, setActivities] = useState([]); const [scheduled, setScheduled] = useState([])
  const [customLibraryItems, setCustomLibraryItems] = useState([]); const [categories, setCategories] = useState(defaultCategories)
  const [currentView, setCurrentView] = useState("dashboard"); const [selectedDay, setSelectedDay] = useState(new Date().toISOString().split("T")[0])
  const [libraryFilter, setLibraryFilter] = useState("All"); const [librarySearch, setLibrarySearch] = useState("")
  const [weekOffset, setWeekOffset] = useState(0); const [showQuickLog, setShowQuickLog] = useState(false)
  const [customName, setCustomName] = useState(""); const [customFrisson, setCustomFrisson] = useState(5)
  const [notification, setNotification] = useState(null)
  const [showDashboardTour, setShowDashboardTour] = useState(false); const [showLibraryTour, setShowLibraryTour] = useState(false)
  const [hasSeenDashboardTour, setHasSeenDashboardTour] = useState(false); const [hasSeenLibraryTour, setHasSeenLibraryTour] = useState(false)
  const [showActivityModal, setShowActivityModal] = useState(false); const [showScheduleModal, setShowScheduleModal] = useState(false)
  const [editingActivity, setEditingActivity] = useState(null)
  const [targets, setTargets] = useState(DEFAULT_TARGETS); const [thresholds, setThresholds] = useState(DEFAULT_THRESHOLDS)
  const [displayName, setDisplayName] = useState(""); const [timeFrame, setTimeFrame] = useState("week")

  const notify = useCallback((msg) => { setNotification(msg); setTimeout(() => setNotification(null), 2500) }, [])

  useEffect(() => { db.getSession().then(s => { setSession(s); setAuthLoading(false) }); const { data: { subscription } } = db.onAuthStateChange(s => { setSession(s); setAuthLoading(false) }); return () => subscription.unsubscribe() }, [])

  useEffect(() => {
    if (!session?.user) return; const uid = session.user.id
    Promise.all([db.fetchActivities(uid), db.fetchCustomLibrary(uid), db.fetchCustomCategories(uid), db.fetchPreferences(uid), db.fetchScheduledActivities(uid)])
      .then(([acts, cl, cc, prefs, sched]) => {
        setActivities(acts); setCustomLibraryItems(cl); setScheduled(sched)
        if (cc.length > 0) setCategories([...defaultCategories, ...cc])
        if (prefs) {
          setHasSeenDashboardTour(!!prefs.seen_dashboard_tour); setHasSeenLibraryTour(!!prefs.seen_library_tour)
          if (prefs.weekly_target) setTargets(t => ({ ...t, weekly: prefs.weekly_target }))
          if (prefs.monthly_target) setTargets(t => ({ ...t, monthly: prefs.monthly_target }))
          if (prefs.yearly_target) setTargets(t => ({ ...t, yearly: prefs.yearly_target }))
          if (prefs.threshold_red) setThresholds(t => ({ ...t, red: prefs.threshold_red }))
          if (prefs.threshold_orange) setThresholds(t => ({ ...t, orange: prefs.threshold_orange }))
          if (prefs.threshold_green) setThresholds(t => ({ ...t, green: prefs.threshold_green }))
          if (prefs.display_name) setDisplayName(prefs.display_name)
        }
        if (!prefs || !prefs.seen_dashboard_tour) setTimeout(() => setShowDashboardTour(true), 600)
      }).catch(console.error)
  }, [session])

  useEffect(() => { if (currentView === "library" && !hasSeenLibraryTour && session?.user) setTimeout(() => setShowLibraryTour(true), 400) }, [currentView, hasSeenLibraryTour, session])

  // Computed scores
  const currentWeekKey = useMemo(() => { const d = new Date(); d.setDate(d.getDate() + weekOffset * 7); return getWeekKey(d) }, [weekOffset])
  const weekDates = useMemo(() => getWeekDates(currentWeekKey).map(d => d.toISOString().split("T")[0]), [currentWeekKey])
  const weekScore = useMemo(() => activities.filter(a => weekDates.includes(a.date)).reduce((s,a) => s+a.frisson, 0), [activities, weekDates])

  const monthScore = useMemo(() => {
    const now = new Date(); const y = now.getFullYear(); const m = now.getMonth()
    return activities.filter(a => { const p = a.date.split("-"); return parseInt(p[0]) === y && parseInt(p[1]) === m + 1 }).reduce((s,a) => s+a.frisson, 0)
  }, [activities])

  const yearScore = useMemo(() => {
    const y = new Date().getFullYear()
    return activities.filter(a => new Date(a.date+"T00:00:00").getFullYear() === y).reduce((s,a) => s+a.frisson, 0)
  }, [activities])

  const gaugeScore = timeFrame === "week" ? weekScore : timeFrame === "month" ? monthScore : yearScore
  const gaugeTarget = timeFrame === "week" ? targets.weekly : timeFrame === "month" ? targets.monthly : targets.yearly

  const dayActivities = activities.filter(a => a.date === selectedDay)
  const dayScheduled = scheduled.filter(s => s.date === selectedDay)
  const fullLibrary = [...defaultLibrary.map(a => ({ ...a, _isCustom: false })), ...customLibraryItems.map(a => ({ ...a, _isCustom: true }))]
  const allCatNames = ["All", ...categories.map(c => c.name)]
  const filteredLibrary = fullLibrary.filter(a => libraryFilter === "All" || a.category === libraryFilter).filter(a => !librarySearch || a.name.toLowerCase().includes(librarySearch.toLowerCase())).sort((a,b) => a.frisson - b.frisson)
  const dailyQuote = getDailyQuote()
  const weekHistory = useMemo(() => { const w = []; for (let i=4;i>=0;i--) { const d = new Date(); d.setDate(d.getDate()-i*7); const wk = getWeekKey(d); const wd = getWeekDates(wk).map(dd => dd.toISOString().split("T")[0]); w.push({ label: i===0?"This wk":i===1?"Last wk":`${i}w ago`, score: activities.filter(a=>wd.includes(a.date)).reduce((s,a)=>s+a.frisson,0) }) }; return w }, [activities])

  // Handlers
  const handleLogActivity = useCallback(async (item, date = selectedDay) => { try { const s = await db.logActivity(session.user.id, { ...item, date, notes: "" }); setActivities(p => [s,...p]); notify(`+${item.frisson} Frisson: ${item.name}`) } catch(e) { console.error(e); notify("Failed to save.") } }, [session, selectedDay, notify])
  const handleLogCustom = useCallback(async () => { if (!customName.trim()) return; try { const s = await db.logActivity(session.user.id, { name: customName, frisson: customFrisson, category: "Custom", icon: "⚡", date: selectedDay, notes: "" }); setActivities(p => [s,...p]); notify(`+${customFrisson} Frisson: ${customName}`); setCustomName(""); setCustomFrisson(5); setShowQuickLog(false) } catch(e) { console.error(e); notify("Failed.") } }, [session, customName, customFrisson, selectedDay, notify])
  const handleRemoveActivity = useCallback(async id => { try { await db.removeActivity(id); setActivities(p => p.filter(a => a.id !== id)) } catch(e) { console.error(e); notify("Failed.") } }, [notify])
  const handleSaveActivity = useCallback(async item => { try { if (editingActivity) { const s = await db.updateCustomActivity(editingActivity.id, item); setCustomLibraryItems(p => p.map(a => a.id === editingActivity.id ? s : a)); notify(`Updated "${item.name}"`) } else { const s = await db.addCustomActivity(session.user.id, item); setCustomLibraryItems(p => [...p, s]); notify(`Added "${item.name}"`) } } catch(e) { console.error(e); notify("Failed.") } setEditingActivity(null) }, [session, editingActivity, notify])
  const handleDeleteActivity = useCallback(async id => { try { await db.deleteCustomActivity(id); setCustomLibraryItems(p => p.filter(a => a.id !== id)); notify("Deleted") } catch(e) { console.error(e) } }, [notify])
  const handleAddCategory = useCallback(async cat => { try { const s = await db.addCustomCategory(session.user.id, cat); setCategories(p => [...p, s]); notify(`Category "${cat.name}" created`) } catch(e) { console.error(e) } }, [session, notify])
  const handleCardClick = useCallback(a => { if (a._isCustom) { setEditingActivity(a); setShowActivityModal(true) } }, [])
  const handleSchedule = useCallback(async (a, dates, sid) => { try { const saved = []; for (const d of dates) saved.push(await db.addScheduledActivity(session.user.id, { ...a, date: d, series_id: sid })); setScheduled(p => [...p, ...saved]); notify(`Scheduled ${dates.length} activit${dates.length===1?"y":"ies"}`) } catch(e) { console.error(e); notify("Failed.") } }, [session, notify])
  const handleCompleteScheduled = useCallback(async item => { try { const l = await db.completeScheduledActivity(session.user.id, item); setActivities(p => [l,...p]); setScheduled(p => p.filter(s => s.id !== item.id)); notify(`+${item.frisson} Frisson: ${item.name} ✓`) } catch(e) { console.error(e) } }, [session, notify])
  const handleRemoveScheduled = useCallback(async id => { try { await db.removeScheduledActivity(id); setScheduled(p => p.filter(s => s.id !== id)) } catch(e) { console.error(e) } }, [notify])
  const handleSaveSettings = useCallback(async (newTargets, newThresholds) => {
    setTargets(newTargets); setThresholds(newThresholds)
    if (session?.user) db.upsertPreferences(session.user.id, { weekly_target: newTargets.weekly, monthly_target: newTargets.monthly, yearly_target: newTargets.yearly, threshold_red: newThresholds.red, threshold_orange: newThresholds.orange, threshold_green: newThresholds.green }).catch(console.error)
  }, [session])
  const handleSaveDisplayName = useCallback(async (name) => { setDisplayName(name); if (session?.user) db.upsertPreferences(session.user.id, { display_name: name }).catch(console.error) }, [session])
  const handleCloseDashboardTour = useCallback(async () => { setShowDashboardTour(false); setHasSeenDashboardTour(true); if (session?.user) db.upsertPreferences(session.user.id, { seen_dashboard_tour: true }).catch(console.error) }, [session])
  const handleCloseLibraryTour = useCallback(async () => { setShowLibraryTour(false); setHasSeenLibraryTour(true); if (session?.user) db.upsertPreferences(session.user.id, { seen_library_tour: true }).catch(console.error) }, [session])

  if (authLoading) return (<div style={{ minHeight: "100vh", background: T.bg, display: "flex", alignItems: "center", justifyContent: "center" }}><div style={{ color: T.textMuted, fontSize: 16 }}>Loading...</div></div>)

  if (!session) return (
    <div style={{ minHeight: "100vh", background: T.bg, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Source Sans 3', sans-serif", position: "relative", overflow: "hidden" }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700;800;900&family=Source+Sans+3:wght@300;400;600;700;800&display=swap" rel="stylesheet" />
      <div style={{ position: "absolute", top: "-20%", right: "-10%", width: 500, height: 500, background: "radial-gradient(circle, rgba(194,112,62,0.08) 0%, transparent 70%)", borderRadius: "50%" }} />
      <div style={{ position: "absolute", bottom: "-10%", left: "-10%", width: 400, height: 400, background: "radial-gradient(circle, rgba(61,139,55,0.06) 0%, transparent 70%)", borderRadius: "50%" }} />
      <div style={{ position: "relative", zIndex: 1, textAlign: "center", maxWidth: 400, padding: 40 }}>
        <div style={{ fontSize: 13, letterSpacing: "0.35em", color: T.textDim, textTransform: "uppercase", marginBottom: 16, fontWeight: 600 }}>The</div>
        <h1 style={{ fontSize: 52, fontWeight: 900, color: T.text, fontFamily: "'Playfair Display', Georgia, serif", margin: 0, lineHeight: 1.1 }}>Frisson</h1>
        <div style={{ fontSize: 15, letterSpacing: "0.35em", color: T.accent, textTransform: "uppercase", marginTop: 4, marginBottom: 32, fontWeight: 600 }}>Lifestyle</div>
        <p style={{ fontSize: 14, color: T.textMuted, lineHeight: 1.7, maxWidth: 320, margin: "0 auto 40px" }}>Your intentional system for keeping life exciting, adventurous, and creatively alive.</p>
        <button onClick={() => db.signInWithGoogle()} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, width: "100%", padding: "14px 24px", background: T.bgCard, border: `1.5px solid ${T.border}`, borderRadius: 12, cursor: "pointer", color: T.text, fontSize: 15, fontWeight: 600, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = T.accent }} onMouseLeave={e => { e.currentTarget.style.borderColor = T.border }}>
          <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
          Continue with Google
        </button>
      </div>
    </div>
  )

  const weekStart = new Date(currentWeekKey); const weekEnd = new Date(weekStart); weekEnd.setDate(weekEnd.getDate()+6)
  const weekLabel = `${weekStart.getDate()} ${monthNames[weekStart.getMonth()]} — ${weekEnd.getDate()} ${monthNames[weekEnd.getMonth()]}`
  const greeting = displayName || session.user.user_metadata?.full_name?.split(' ')[0] || 'there'

  return (
    <div style={{ minHeight: "100vh", background: T.bg, fontFamily: "'Source Sans 3', sans-serif", position: "relative", color: T.text }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700;800;900&family=Source+Sans+3:wght@300;400;600;700;800&display=swap" rel="stylesheet" />
      {showDashboardTour && <TourOverlay steps={dashboardTourSteps} onClose={handleCloseDashboardTour} />}
      {showLibraryTour && <TourOverlay steps={libraryTourSteps} onClose={handleCloseLibraryTour} />}
      {showActivityModal && <ActivityModal categories={categories} onSave={handleSaveActivity} onDelete={editingActivity ? handleDeleteActivity : null} onClose={() => { setShowActivityModal(false); setEditingActivity(null) }} onAddCategory={handleAddCategory} editActivity={editingActivity} userId={session.user.id} />}
      {showScheduleModal && <ScheduleModal fullLibrary={fullLibrary} categories={categories} onSchedule={handleSchedule} onClose={() => setShowScheduleModal(false)} />}
      {notification && <div style={{ position: "fixed", top: 20, left: "50%", transform: "translateX(-50%)", background: T.accent, color: "#fff", padding: "10px 24px", borderRadius: 10, fontWeight: 700, fontSize: 14, zIndex: 100, boxShadow: "0 4px 20px rgba(194,112,62,0.25)", animation: "slideDown 0.3s ease" }}>{notification}</div>}

      {/* Header */}
      <div style={{ position: "relative", zIndex: 1, padding: "16px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: `1px solid ${T.border}`, background: T.bgCard }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}><span style={{ fontSize: 22, fontWeight: 900, color: T.text, fontFamily: "'Playfair Display', Georgia, serif" }}>Frisson</span><span style={{ fontSize: 10, letterSpacing: "0.2em", color: T.accent, textTransform: "uppercase", fontWeight: 600 }}>Lifestyle</span></div>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          {["dashboard", "schedule", "library", "settings"].map(v => (
            <button key={v} onClick={() => setCurrentView(v)} style={{ background: currentView === v ? T.accentBg : "transparent", border: `1px solid ${currentView === v ? T.accent+"44" : "transparent"}`, color: currentView === v ? T.accent : T.textMuted, padding: "6px 12px", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 600, textTransform: "capitalize", transition: "all 0.2s ease" }}>{v === "settings" ? "⚙" : v}</button>
          ))}
        </div>
      </div>

      <div style={{ position: "relative", zIndex: 1, maxWidth: 560, margin: "0 auto", padding: "0 16px 80px" }}>
        {/* DASHBOARD */}
        {currentView === "dashboard" && (<div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "20px 0 4px" }}><button onClick={() => setWeekOffset(w=>w-1)} style={{ background: "none", border: "none", color: T.textMuted, cursor: "pointer", fontSize: 18 }}>‹</button><div style={{ textAlign: "center" }}><div style={{ fontSize: 11, letterSpacing: "0.2em", color: T.textDim, textTransform: "uppercase", fontWeight: 600 }}>{weekOffset===0?"This Week":weekOffset===-1?"Last Week":weekLabel}</div><div style={{ fontSize: 14, color: T.textMuted, marginTop: 2, fontFamily: "'Playfair Display', Georgia, serif" }}>{weekLabel}</div></div><button onClick={() => setWeekOffset(w=>Math.min(w+1,0))} style={{ background: "none", border: "none", color: weekOffset<0?T.textMuted:T.textDim, cursor: weekOffset<0?"pointer":"default", fontSize: 18 }}>›</button></div>
          <TimeFrameToggle value={timeFrame} onChange={setTimeFrame} />
          <FrissonGauge score={gaugeScore} target={gaugeTarget} size={220} thresholds={thresholds} />
          <WeekStrip weekKey={currentWeekKey} activities={activities} scheduled={scheduled} onDayClick={setSelectedDay} selectedDay={selectedDay} />
          <div style={{ background: T.bgCard, border: `1px solid ${T.border}`, borderRadius: 14, padding: 16, marginTop: 8, boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}><div><div style={{ fontSize: 11, letterSpacing: "0.15em", color: T.textDim, textTransform: "uppercase", fontWeight: 600 }}>{dayNames[getDayIndex(selectedDay)]} {new Date(selectedDay+"T00:00:00").getDate()} {monthNames[new Date(selectedDay+"T00:00:00").getMonth()]}</div><div style={{ fontSize: 13, color: T.textMuted, marginTop: 2 }}>{dayActivities.length===0&&dayScheduled.length===0?"No activities":`${dayActivities.length} logged${dayScheduled.length>0?` · ${dayScheduled.length} planned`:""}`}</div></div><button onClick={() => setShowQuickLog(!showQuickLog)} style={{ background: T.accent, color: "#fff", border: "none", borderRadius: 8, padding: "8px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{showQuickLog?"Cancel":"+ Log"}</button></div>
            {showQuickLog && <div style={{ background: T.bgWarm, border: `1px solid ${T.border}`, borderRadius: 10, padding: 14, marginBottom: 12 }}><div style={{ fontSize: 11, letterSpacing: "0.15em", color: T.textDim, textTransform: "uppercase", fontWeight: 600, marginBottom: 10 }}>Quick Log</div><input type="text" placeholder="What did you do?" value={customName} onChange={e => setCustomName(e.target.value)} style={{ width: "100%", padding: "8px 12px", background: T.bgCard, border: `1px solid ${T.border}`, borderRadius: 8, color: T.text, fontSize: 14, marginBottom: 10, outline: "none", boxSizing: "border-box" }} /><div style={{ display: "flex", alignItems: "center", gap: 12 }}><span style={{ fontSize: 12, color: T.textMuted, fontWeight: 600 }}>Frisson:</span><input type="range" min={1} max={10} value={customFrisson} onChange={e => setCustomFrisson(parseInt(e.target.value))} style={{ flex: 1, accentColor: T.accent }} /><span style={{ fontWeight: 800, fontSize: 18, color: T.accent, fontFamily: "'Playfair Display', Georgia, serif", minWidth: 28, textAlign: "center" }}>{customFrisson}</span><button onClick={handleLogCustom} style={{ background: T.accent, color: "#fff", border: "none", borderRadius: 8, padding: "6px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Add</button></div></div>}
            {dayScheduled.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: dayActivities.length>0?8:0 }}>{dayScheduled.map(s => <ScheduledActivityCard key={s.id} item={s} onComplete={handleCompleteScheduled} onRemove={handleRemoveScheduled} />)}</div>}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>{dayActivities.map(a => <LoggedActivityCard key={a.id} activity={a} onRemove={handleRemoveActivity} />)}</div>
          </div>
          <WeekHistory history={weekHistory} />
          <div style={{ textAlign: "center", padding: "24px 20px", marginTop: 8 }}><div style={{ fontSize: 15, color: T.textMuted, fontStyle: "italic", fontFamily: "'Playfair Display', Georgia, serif", lineHeight: 1.6 }}>"{dailyQuote.text}"</div><div style={{ fontSize: 11, color: T.textDim, marginTop: 8, letterSpacing: "0.15em", textTransform: "uppercase" }}>{dailyQuote.author}</div></div>
        </div>)}

        {currentView === "schedule" && <CalendarView scheduled={scheduled} activities={activities} onOpenSchedule={() => setShowScheduleModal(true)} categories={categories} />}

        {currentView === "library" && (<div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", margin: "20px 0 16px" }}><div><h2 style={{ fontSize: 22, fontWeight: 800, color: T.text, fontFamily: "'Playfair Display', Georgia, serif", margin: "0 0 4px" }}>Activity Library</h2><p style={{ fontSize: 13, color: T.textMuted, margin: 0 }}>Browse, create, and log. Tap your own to edit.</p></div><button onClick={() => { setEditingActivity(null); setShowActivityModal(true) }} style={{ background: T.accent, color: "#fff", border: "none", borderRadius: 10, padding: "10px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", marginTop: 2 }}>+ New</button></div>
          <input type="text" placeholder="Search activities..." value={librarySearch} onChange={e => setLibrarySearch(e.target.value)} style={{ width: "100%", padding: "10px 14px", background: T.bgCard, border: `1px solid ${T.border}`, borderRadius: 10, color: T.text, fontSize: 14, marginBottom: 12, outline: "none", boxSizing: "border-box" }} />
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>{allCatNames.map(cn => { const cat = categories.find(c=>c.name===cn); const cl = cat?.colour||T.accent; return <button key={cn} onClick={() => setLibraryFilter(cn)} style={{ background: libraryFilter===cn?cl+"14":"transparent", border: `1px solid ${libraryFilter===cn?cl+"44":T.border}`, color: libraryFilter===cn?cl:T.textMuted, padding: "5px 12px", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>{cat?.icon?`${cat.icon} `:""}{cn}</button> })}</div>
          {[{l:"Light Spark",s:"1 to 4",r:[1,4]},{l:"Strong Pulse",s:"5 to 6",r:[5,6]},{l:"Full Charge",s:"7 to 8",r:[7,8]},{l:"Life-Defining",s:"9 to 10",r:[9,10]}].map(sec => { const items = filteredLibrary.filter(a=>a.frisson>=sec.r[0]&&a.frisson<=sec.r[1]); if(!items.length) return null; return (<div key={sec.l} style={{ marginBottom: 20 }}><div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 8 }}><span style={{ fontSize: 14, fontWeight: 700, color: T.text, fontFamily: "'Playfair Display', Georgia, serif" }}>{sec.l}</span><span style={{ fontSize: 11, color: T.textDim }}>{sec.s} points</span></div><div style={{ display: "flex", flexDirection: "column", gap: 8 }}>{items.map(a => <ActivityCard key={a.id} activity={a} onLog={handleLogActivity} onClick={handleCardClick} categories={categories} isCustom={a._isCustom} />)}</div></div>) })}
        </div>)}

        {currentView === "settings" && <SettingsView session={session} targets={targets} thresholds={thresholds} onSave={handleSaveSettings} displayName={displayName} onDisplayNameSave={handleSaveDisplayName} />}
      </div>

      {currentView !== "settings" && <HelpButton onClick={() => { if (currentView === "dashboard") setShowDashboardTour(true); else if (currentView === "library") setShowLibraryTour(true) }} />}

      <style>{`
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes scaleIn { from { opacity: 0; transform: scale(0.95) } to { opacity: 1; transform: scale(1) } }
        @keyframes slideDown { from { opacity: 0; transform: translate(-50%, -10px) } to { opacity: 1; transform: translate(-50%, 0) } }
        @keyframes glow { from { text-shadow: 0 0 4px rgba(45,184,45,0.3) } to { text-shadow: 0 0 16px rgba(45,184,45,0.6) } }
        * { box-sizing: border-box; }
        ::placeholder { color: ${T.textDim}; }
        input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 16px; height: 16px; background: ${T.accent}; border-radius: 50%; cursor: pointer; }
        input[type="range"]::-webkit-slider-runnable-track { height: 4px; background: ${T.border}; border-radius: 2px; }
        input[type="date"] { color-scheme: light; }
        input[type="number"]::-webkit-inner-spin-button { opacity: 0.5; }
      `}</style>
    </div>
  )
}
