import React, { useEffect, useMemo, useState } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getDatabase, ref, onValue, set, push, remove, update
} from 'firebase/database';
import { firebaseConfig, SHARED_PASSWORD } from './firebaseConfig';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { translations } from './i18n';
import './styles.css';

// ============ Firebase / Demo init ============
const IS_DEMO = !firebaseConfig.apiKey;
const DEMO_KEY = 'wedding_demo_v1';
const DEMO_EVENT = 'wedding-demo-change';

const DEMO_SEED = {
  settings: { goal: 100000, limit: 150 },
  vendors: {
    v1: { name: 'Hacienda San Jose', category: 'venue', location: 'Antigua Guatemala', cost: 42000, paid: 21000, status: 'partial', decidedBy: 'both', createdAt: 1700000004000 },
    v2: { name: 'Atelier Floral & Decor', category: 'flowers', location: 'Guatemala City', cost: 14500, paid: 14500, status: 'paid', decidedBy: 'her', createdAt: 1700000003000 },
    v3: { name: 'Luna Photography Studio', category: 'photo', location: 'Antigua Guatemala', cost: 12000, paid: 6000, status: 'chosen', decidedBy: 'both', createdAt: 1700000002000 },
    v4: { name: 'Sonora Live Quartet', category: 'music', location: 'Guatemala City', cost: 9500, paid: 0, status: 'considering', decidedBy: 'me', createdAt: 1700000001000 },
  },
  guests: {
    g1: { name: 'Carlos & Elena Mendez', addedBy: 'me', priority: 'important', relation: 'family', event: 'both', plusOne: false, createdAt: 1700000006000 },
    g2: { name: 'Sofia Morales', addedBy: 'her', priority: 'important', relation: 'family', event: 'both', plusOne: true, createdAt: 1700000005000 },
    g3: { name: 'Diego Ramirez', addedBy: 'me', priority: 'yes', relation: 'friend', event: 'church', plusOne: true, createdAt: 1700000004000 },
    g4: { name: 'Valeria Castro', addedBy: 'her', priority: 'yes', relation: 'college', event: 'both', plusOne: false, createdAt: 1700000003000 },
    g5: { name: 'Andres Herrera', addedBy: 'me', priority: 'maybe', relation: 'work', event: 'church', plusOne: false, createdAt: 1700000002000 },
    g6: { name: 'Camila Navarro', addedBy: 'her', priority: 'yes', relation: 'friend', event: 'both', plusOne: true, createdAt: 1700000001000 },
  },
  notes: {
    n1: { text: 'Warm terracotta, olive green, and ivory palette for reception tables.', who: 'her', category: 'decor', status: 'decided', link: '', createdAt: 1700000002000 },
    n2: { text: 'Confirm shuttle pickup schedule between hotel and ceremony garden.', who: 'me', category: 'logistics', status: 'idea', link: '', createdAt: 1700000001000 },
  },
};

function readDemoStore() {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* fall through to seed */ }
  localStorage.setItem(DEMO_KEY, JSON.stringify(DEMO_SEED));
  return JSON.parse(JSON.stringify(DEMO_SEED));
}

function writeDemoStore(store) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(store));
  window.dispatchEvent(new CustomEvent(DEMO_EVENT));
}

function getAtPath(obj, path) {
  return path.split('/').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), obj);
}

function setAtPath(obj, path, value) {
  const parts = path.split('/');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

function deleteAtPath(obj, path) {
  const parts = path.split('/');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]]) return;
    cur = cur[parts[i]];
  }
  delete cur[parts[parts.length - 1]];
}

let db = null;
if (!IS_DEMO) {
  const app = initializeApp(firebaseConfig);
  db = getDatabase(app);
  const auth = getAuth(app);
  signInAnonymously(auth).catch((e) => console.error('Anonymous sign-in failed:', e));
}

function dbPush(path, data) {
  if (IS_DEMO) {
    const store = readDemoStore();
    if (!store[path]) store[path] = {};
    store[path]['demo-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)] = data;
    writeDemoStore(store);
    return;
  }
  push(ref(db, path), data);
}

function dbUpdate(path, patch) {
  if (IS_DEMO) {
    const store = readDemoStore();
    const cur = getAtPath(store, path) || {};
    setAtPath(store, path, { ...cur, ...patch });
    writeDemoStore(store);
    return;
  }
  update(ref(db, path), patch);
}

function dbRemove(path) {
  if (IS_DEMO) {
    const store = readDemoStore();
    deleteAtPath(store, path);
    writeDemoStore(store);
    return;
  }
  remove(ref(db, path));
}

function dbSet(path, value) {
  if (IS_DEMO) {
    const store = readDemoStore();
    setAtPath(store, path, value);
    writeDemoStore(store);
    return;
  }
  set(ref(db, path), value);
}

// ============ Constants ============
const CIVIL_DATE = IS_DEMO ? new Date(Date.now() + 45 * 86400000) : new Date(2026, 10, 7);
const CHURCH_DATE = IS_DEMO ? new Date(Date.now() + 87 * 86400000) : new Date(2026, 11, 19);

// ============ Helpers ============
const daysUntil = (d) => Math.max(0, Math.ceil((d - new Date()) / 86400000));
const fmtQ = (n) => 'Q ' + (Number(n) || 0).toLocaleString();

// ============ App ============
export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('lang') || (IS_DEMO ? 'en' : 'es'));
  const [authed, setAuthed] = useState(() => IS_DEMO ? sessionStorage.getItem('authed') !== '0' : sessionStorage.getItem('authed') === '1');
  const [tab, setTab] = useState('home');
  const t = translations[lang];

  useEffect(() => { localStorage.setItem('lang', lang); }, [lang]);

  const toggleLang = () => setLang(l => l === 'es' ? 'en' : 'es');

  if (!authed) return <Login t={t} onLogin={() => { sessionStorage.setItem('authed','1'); setAuthed(true); }} toggleLang={toggleLang} lang={lang} />;

  return (
    <div className="app">
      <Header t={t} lang={lang} toggleLang={toggleLang} onLogout={() => { sessionStorage.setItem('authed', '0'); setAuthed(false); }} />
      <Countdowns t={t} />
      <Tabs t={t} tab={tab} setTab={setTab} />
      <main className="content">
        {tab === 'home' && <Home t={t} />}
        {tab === 'vendors' && <Vendors t={t} />}
        {tab === 'guests' && <Guests t={t} />}
        {tab === 'budget' && <Budget t={t} />}
        {tab === 'notes' && <Notes t={t} />}
      </main>
    </div>
  );
}

// ============ Login ============
function Login({ t, onLogin, toggleLang, lang }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    if (pw === SHARED_PASSWORD) onLogin();
    else { setErr(true); setPw(''); }
  };
  return (
    <div className="login">
      <button className="lang-btn lang-btn-corner" onClick={toggleLang}>{lang === 'es' ? 'EN' : 'ES'}</button>
      <div className="login-card">
        <div className="heart">💍</div>
        <h1>{t.appTitle}</h1>
        <p className="sub">{t.subtitle}</p>
        <form onSubmit={submit}>
          <input
            type="password"
            value={pw}
            onChange={(e) => { setPw(e.target.value); setErr(false); }}
            placeholder={t.password}
            autoFocus
          />
          {err && <p className="err">{t.wrongPassword}</p>}
          <button type="submit" className="btn-primary">{t.login}</button>
        </form>
      </div>
    </div>
  );
}

// ============ Header ============
function Header({ t, lang, toggleLang, onLogout }) {
  return (
    <header className="header">
      <div>
        <h1>💍 {t.appTitle}</h1>
        <p className="sub">{t.subtitle}</p>
      </div>
      <div className="header-actions">
        <button className="lang-btn" onClick={toggleLang}>{lang === 'es' ? 'EN' : 'ES'}</button>
        <button className="icon-btn" onClick={onLogout} title={t.logout}>⎋</button>
      </div>
    </header>
  );
}

// ============ Countdowns ============
function Countdowns({ t }) {
  const civil = daysUntil(CIVIL_DATE);
  const church = daysUntil(CHURCH_DATE);
  return (
    <div className="countdowns">
      <div className="countdown-card civil">
        <div className="cd-label">⚖️ {t.civil}</div>
        <div className="cd-num">{civil}</div>
        <div className="cd-sub">{t.days} · {t.civilDate}</div>
      </div>
      <div className="countdown-card church">
        <div className="cd-label">⛪ {t.church}</div>
        <div className="cd-num">{church}</div>
        <div className="cd-sub">{t.days} · {t.churchDate}</div>
      </div>
    </div>
  );
}

// ============ Tabs ============
function Tabs({ t, tab, setTab }) {
  const tabs = [
    { id: 'home', icon: '🏠', label: t.home },
    { id: 'vendors', icon: '📦', label: t.vendors },
    { id: 'guests', icon: '👥', label: t.guests },
    { id: 'budget', icon: '💰', label: t.budget },
    { id: 'notes', icon: '💭', label: t.notes }
  ];
  return (
    <nav className="tabs">
      {tabs.map(x => (
        <button key={x.id} className={tab === x.id ? 'tab active' : 'tab'} onClick={() => setTab(x.id)}>
          <span className="tab-icon">{x.icon}</span>
          <span className="tab-label">{x.label}</span>
        </button>
      ))}
    </nav>
  );
}

// ============ Firebase / Demo hooks ============
function useFirebaseList(path) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    if (IS_DEMO) {
      const sync = () => {
        const val = getAtPath(readDemoStore(), path) || {};
        setItems(Object.entries(val).map(([id, data]) => ({ id, ...data })));
      };
      sync();
      window.addEventListener(DEMO_EVENT, sync);
      return () => window.removeEventListener(DEMO_EVENT, sync);
    }
    const r = ref(db, path);
    return onValue(r, (snap) => {
      const val = snap.val() || {};
      setItems(Object.entries(val).map(([id, data]) => ({ id, ...data })));
    });
  }, [path]);
  return items;
}

function useFirebaseValue(path, defaultVal) {
  const [val, setVal] = useState(defaultVal);
  useEffect(() => {
    if (IS_DEMO) {
      const sync = () => {
        const v = getAtPath(readDemoStore(), path);
        setVal(v === null || v === undefined ? defaultVal : v);
      };
      sync();
      window.addEventListener(DEMO_EVENT, sync);
      return () => window.removeEventListener(DEMO_EVENT, sync);
    }
    const r = ref(db, path);
    return onValue(r, (snap) => {
      const v = snap.val();
      setVal(v === null || v === undefined ? defaultVal : v);
    });
  }, [path]);
  return val;
}

// ============ Home (summary) ============
function Home({ t }) {
  const vendors = useFirebaseList('vendors');
  const guests = useFirebaseList('guests');
  const goal = useFirebaseValue('settings/goal', 100000);
  const limit = useFirebaseValue('settings/limit', 150);

  const committed = vendors.reduce((s, v) => s + (+v.cost || 0), 0);
  const paid = vendors.reduce((s, v) => s + (+v.paid || 0), 0);
  const likely = guests.filter(g => g.priority !== 'no').length;
  const over = likely > limit;

  return (
    <div className="home-grid">
      <div className="stat-card">
        <div className="stat-label">{t.committed}</div>
        <div className="stat-num">{fmtQ(committed)}</div>
        <div className="stat-sub">{t.paidTotal}: {fmtQ(paid)}</div>
      </div>
      <div className="stat-card">
        <div className="stat-label">{t.remaining}</div>
        <div className="stat-num" style={{ color: (goal - committed) < 0 ? '#A32D2D' : 'inherit' }}>{fmtQ(goal - committed)}</div>
        <div className="stat-sub">{t.budgetGoal}: {fmtQ(goal)}</div>
      </div>
      <div className="stat-card full">
        <div className="stat-label">{t.guests}</div>
        <div className="stat-num">
          <span style={{ color: over ? '#A32D2D' : 'inherit' }}>{likely}</span>
          <span className="stat-num-sub"> / {limit}</span>
        </div>
        <div className="stat-sub" style={{ color: over ? '#A32D2D' : '#27500A' }}>
          {over ? t.overLimit : t.withinLimit}
        </div>
        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{ width: Math.min(100, (likely/limit)*100) + '%', background: over ? '#A32D2D' : '#1D9E75' }}
          />
        </div>
      </div>
    </div>
  );
}

// ============ Vendors ============
function Vendors({ t }) {
  const vendors = useFirebaseList('vendors');
  const [form, setForm] = useState({ name: '', category: 'venue', location: '', cost: '', paid: '', status: 'considering', decidedBy: 'both' });
  const [showForm, setShowForm] = useState(false);

  const catOpts = ['venue','food','photo','video','music','dress','suit','cake','flowers','decor','invites','transport','rings','honeymoon','other'];
  const statusOpts = ['considering','chosen','partial','paid','rejected'];
  const decidedOpts = ['me','her','both'];

  const catKey = (c) => 'cat' + c.charAt(0).toUpperCase() + c.slice(1);
  const statusKey = (s) => 'status' + s.charAt(0).toUpperCase() + s.slice(1);

  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    dbPush('vendors', {
      ...form,
      cost: +form.cost || 0,
      paid: +form.paid || 0,
      createdAt: Date.now()
    });
    setForm({ name: '', category: 'venue', location: '', cost: '', paid: '', status: 'considering', decidedBy: 'both' });
    setShowForm(false);
  };

  const updateField = (id, field, val) => {
    dbUpdate(`vendors/${id}`, { [field]: (field === 'cost' || field === 'paid') ? (+val || 0) : val });
  };

  const del = (id) => {
    if (confirm(t.confirmDelete)) dbRemove(`vendors/${id}`);
  };

  return (
    <div>
      <button className="btn-primary fab" onClick={() => setShowForm(!showForm)}>
        {showForm ? '×' : '+ ' + t.addVendor}
      </button>

      {showForm && (
        <form className="form-card" onSubmit={submit}>
          <input value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} placeholder={t.vendorName} autoFocus />
          <div className="form-row">
            <select value={form.category} onChange={(e) => setForm({...form, category: e.target.value})}>
              {catOpts.map(c => <option key={c} value={c}>{t[catKey(c)]}</option>)}
            </select>
            <select value={form.status} onChange={(e) => setForm({...form, status: e.target.value})}>
              {statusOpts.map(s => <option key={s} value={s}>{t[statusKey(s)]}</option>)}
            </select>
          </div>
          <input value={form.location} onChange={(e) => setForm({...form, location: e.target.value})} placeholder={t.location} />
          <div className="form-row">
            <input type="number" value={form.cost} onChange={(e) => setForm({...form, cost: e.target.value})} placeholder={t.totalCost} />
            <input type="number" value={form.paid} onChange={(e) => setForm({...form, paid: e.target.value})} placeholder={t.paid} />
          </div>
          <select value={form.decidedBy} onChange={(e) => setForm({...form, decidedBy: e.target.value})}>
            {decidedOpts.map(d => <option key={d} value={d}>{t[d]}</option>)}
          </select>
          <button type="submit" className="btn-primary">{t.save}</button>
        </form>
      )}

      {vendors.length === 0 && <p className="empty">{t.empty}</p>}

      {vendors.sort((a,b) => (b.createdAt||0) - (a.createdAt||0)).map(v => (
        <div key={v.id} className={`item-card status-${v.status}`}>
          <div className="item-head">
            <div>
              <div className="item-title">{v.name}</div>
              <div className="item-sub">{t[catKey(v.category)] || v.category} · {t[v.decidedBy] || ''}</div>
            </div>
            <button className="icon-btn" onClick={() => del(v.id)}>🗑</button>
          </div>
          {v.location && <div className="item-row">📍 {v.location}</div>}
          <div className="item-row">
            <select value={v.status} onChange={(e) => updateField(v.id, 'status', e.target.value)} className={`status-pill status-${v.status}`}>
              {statusOpts.map(s => <option key={s} value={s}>{t[statusKey(s)]}</option>)}
            </select>
          </div>
          <div className="item-row money">
            <label>{t.paid}: <input type="number" value={v.paid || 0} onChange={(e) => updateField(v.id, 'paid', e.target.value)} /></label>
            <label>{t.totalCost}: <input type="number" value={v.cost || 0} onChange={(e) => updateField(v.id, 'cost', e.target.value)} /></label>
          </div>
          <div className="item-row pending">
            {t.pending}: <strong>{fmtQ((v.cost||0) - (v.paid||0))}</strong>
          </div>
        </div>
      ))}
    </div>
  );
}

// ============ Guests ============
function Guests({ t }) {
  const guests = useFirebaseList('guests');
  const limit = useFirebaseValue('settings/limit', 150);
  const [form, setForm] = useState({ name: '', addedBy: 'me', priority: 'yes', relation: 'family', event: 'both', plusOne: false });
  const [showForm, setShowForm] = useState(false);
  const [view, setView] = useState('all');

  const prioOpts = ['important','yes','unsure','maybe','no'];
  const relOpts = ['family','friend','work','college','other'];
  const evtOpts = ['civil','church','both'];
  const prioKey = (p) => 'pri' + p.charAt(0).toUpperCase() + p.slice(1);
  const relKey = (r) => 'rel' + r.charAt(0).toUpperCase() + r.slice(1);
  const evtKey = (e) => 'evt' + e.charAt(0).toUpperCase() + e.slice(1);

  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    dbPush('guests', { ...form, createdAt: Date.now() });
    setForm({ name: '', addedBy: form.addedBy, priority: 'yes', relation: 'family', event: 'both', plusOne: false });
    setShowForm(false);
  };

  const updateField = (id, field, val) => {
    dbUpdate(`guests/${id}`, { [field]: val });
  };

  const del = (id) => { if (confirm(t.confirmDelete)) dbRemove(`guests/${id}`); };

  const filtered = view === 'all' ? guests : guests.filter(g => g.addedBy === view);
  const likely = guests.filter(g => g.priority !== 'no').length;
  const totalWithPlus = guests.filter(g => g.priority !== 'no').reduce((s,g) => s + 1 + (g.plusOne ? 1 : 0), 0);
  const over = likely > limit;

  return (
    <div>
      <div className="limit-card">
        <div className="limit-row">
          <label>{t.guestLimit}: <input type="number" value={limit} onChange={(e) => dbSet('settings/limit', +e.target.value || 0)} /></label>
          <div className={`count-badge ${over ? 'over' : 'ok'}`}>
            <strong>{likely}</strong> / {limit} {t.likely}
          </div>
        </div>
        <div className="limit-sub">{guests.length} {t.total} · +1s: {totalWithPlus - likely}</div>
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: Math.min(100, (likely/limit)*100) + '%', background: over ? '#A32D2D' : '#1D9E75' }} />
        </div>
      </div>

      <div className="view-toggle">
        <button onClick={() => setView('all')} className={view==='all'?'active':''}>{t.viewAll}</button>
        <button onClick={() => setView('me')} className={view==='me'?'active':''}>👨 {t.viewMine}</button>
        <button onClick={() => setView('her')} className={view==='her'?'active':''}>👩 {t.viewHers}</button>
      </div>

      <button className="btn-primary fab" onClick={() => setShowForm(!showForm)}>
        {showForm ? '×' : '+ ' + t.addGuest}
      </button>

      {showForm && (
        <form className="form-card" onSubmit={submit}>
          <input value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} placeholder={t.name} autoFocus />
          <div className="form-row">
            <select value={form.addedBy} onChange={(e) => setForm({...form, addedBy: e.target.value})}>
              <option value="me">👨 {t.me}</option>
              <option value="her">👩 {t.her}</option>
            </select>
            <select value={form.priority} onChange={(e) => setForm({...form, priority: e.target.value})}>
              {prioOpts.map(p => <option key={p} value={p}>{t[prioKey(p)]}</option>)}
            </select>
          </div>
          <div className="form-row">
            <select value={form.relation} onChange={(e) => setForm({...form, relation: e.target.value})}>
              {relOpts.map(r => <option key={r} value={r}>{t[relKey(r)]}</option>)}
            </select>
            <select value={form.event} onChange={(e) => setForm({...form, event: e.target.value})}>
              {evtOpts.map(ev => <option key={ev} value={ev}>{t[evtKey(ev)]}</option>)}
            </select>
          </div>
          <label className="checkbox">
            <input type="checkbox" checked={form.plusOne} onChange={(e) => setForm({...form, plusOne: e.target.checked})} />
            {t.plusOne}
          </label>
          <button type="submit" className="btn-primary">{t.save}</button>
        </form>
      )}

      {filtered.length === 0 && <p className="empty">{t.empty}</p>}

      {filtered.sort((a,b) => (b.createdAt||0) - (a.createdAt||0)).map(g => (
        <div key={g.id} className={`item-card priority-${g.priority}`}>
          <div className="item-head">
            <div>
              <div className="item-title">{g.name} {g.plusOne && <span className="plus-one">+1</span>}</div>
              <div className="item-sub">{g.addedBy === 'me' ? '👨' : '👩'} · {t[relKey(g.relation)] || ''} · {t[evtKey(g.event)] || ''}</div>
            </div>
            <button className="icon-btn" onClick={() => del(g.id)}>🗑</button>
          </div>
          <div className="item-row">
            <select value={g.priority} onChange={(e) => updateField(g.id, 'priority', e.target.value)} className={`status-pill priority-${g.priority}`}>
              {prioOpts.map(p => <option key={p} value={p}>{t[prioKey(p)]}</option>)}
            </select>
          </div>
        </div>
      ))}
    </div>
  );
}

// ============ Budget ============
function Budget({ t }) {
  const vendors = useFirebaseList('vendors');
  const goal = useFirebaseValue('settings/goal', 100000);

  const committed = vendors.reduce((s, v) => s + (+v.cost || 0), 0);
  const paid = vendors.reduce((s, v) => s + (+v.paid || 0), 0);
  const pending = committed - paid;
  const remaining = goal - committed;
  const pct = goal ? Math.min(100, (committed/goal)*100) : 0;

  // Group by category
  const byCategory = {};
  vendors.forEach(v => {
    const c = v.category || 'other';
    if (!byCategory[c]) byCategory[c] = { cost: 0, paid: 0 };
    byCategory[c].cost += +v.cost || 0;
    byCategory[c].paid += +v.paid || 0;
  });
  const catKey = (c) => 'cat' + c.charAt(0).toUpperCase() + c.slice(1);

  return (
    <div>
      <div className="form-card">
        <label>
          {t.budgetGoal}
          <input type="number" value={goal} onChange={(e) => dbSet('settings/goal', +e.target.value || 0)} />
        </label>
      </div>

      <div className="home-grid">
        <div className="stat-card"><div className="stat-label">{t.committed}</div><div className="stat-num">{fmtQ(committed)}</div></div>
        <div className="stat-card"><div className="stat-label">{t.paidTotal}</div><div className="stat-num" style={{color:'#27500A'}}>{fmtQ(paid)}</div></div>
        <div className="stat-card"><div className="stat-label">{t.pending}</div><div className="stat-num" style={{color:'#854F0B'}}>{fmtQ(pending)}</div></div>
        <div className="stat-card"><div className="stat-label">{t.remaining}</div><div className="stat-num" style={{color: remaining<0?'#A32D2D':'#1D9E75'}}>{fmtQ(remaining)}</div></div>
      </div>

      <div className="form-card">
        <div style={{fontSize:13, color:'#5F5E5A', marginBottom:8}}>{Math.round(pct)}% {t.percentCommitted}</div>
        <div className="progress-bar"><div className="progress-fill" style={{width: pct + '%', background: committed > goal ? '#A32D2D' : '#1D9E75'}} /></div>
      </div>

      {Object.entries(byCategory).length > 0 && (
        <div className="form-card">
          <h3 style={{marginTop:0}}>{t.category}</h3>
          {Object.entries(byCategory).sort((a,b) => b[1].cost - a[1].cost).map(([c, v]) => (
            <div key={c} className="cat-row">
              <span>{t[catKey(c)] || c}</span>
              <span><strong>{fmtQ(v.paid)}</strong> / {fmtQ(v.cost)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============ Notes ============
function Notes({ t }) {
  const notes = useFirebaseList('notes');
  const [form, setForm] = useState({ text: '', who: 'me', category: 'decor', status: 'idea', link: '' });
  const [showForm, setShowForm] = useState(false);

  const catOpts = ['decor','music','food','outfit','logistics','honeymoon','other'];
  const statusOpts = ['idea','like','decided','rejected'];
  const nCatKey = (c) => 'nCat' + c.charAt(0).toUpperCase() + c.slice(1);
  const nStatusKey = (s) => 'nStatus' + s.charAt(0).toUpperCase() + s.slice(1);

  const submit = (e) => {
    e.preventDefault();
    if (!form.text.trim()) return;
    dbPush('notes', { ...form, createdAt: Date.now() });
    setForm({ text: '', who: form.who, category: 'decor', status: 'idea', link: '' });
    setShowForm(false);
  };

  const updateField = (id, field, val) => dbUpdate(`notes/${id}`, { [field]: val });
  const del = (id) => { if (confirm(t.confirmDelete)) dbRemove(`notes/${id}`); };

  return (
    <div>
      <button className="btn-primary fab" onClick={() => setShowForm(!showForm)}>
        {showForm ? '×' : '+ ' + t.addNote}
      </button>

      {showForm && (
        <form className="form-card" onSubmit={submit}>
          <textarea value={form.text} onChange={(e) => setForm({...form, text: e.target.value})} placeholder={t.note} rows={3} autoFocus />
          <div className="form-row">
            <select value={form.who} onChange={(e) => setForm({...form, who: e.target.value})}>
              <option value="me">👨 {t.me}</option>
              <option value="her">👩 {t.her}</option>
            </select>
            <select value={form.category} onChange={(e) => setForm({...form, category: e.target.value})}>
              {catOpts.map(c => <option key={c} value={c}>{t[nCatKey(c)]}</option>)}
            </select>
          </div>
          <select value={form.status} onChange={(e) => setForm({...form, status: e.target.value})}>
            {statusOpts.map(s => <option key={s} value={s}>{t[nStatusKey(s)]}</option>)}
          </select>
          <input value={form.link} onChange={(e) => setForm({...form, link: e.target.value})} placeholder={t.link + ' (Pinterest, IG...)'} />
          <button type="submit" className="btn-primary">{t.save}</button>
        </form>
      )}

      {notes.length === 0 && <p className="empty">{t.empty}</p>}

      {notes.sort((a,b) => (b.createdAt||0) - (a.createdAt||0)).map(n => (
        <div key={n.id} className="item-card">
          <div className="item-head">
            <div>
              <div className="item-title" style={{whiteSpace: 'pre-wrap'}}>{n.text}</div>
              <div className="item-sub">{n.who === 'me' ? '👨' : '👩'} · {t[nCatKey(n.category)] || ''}</div>
            </div>
            <button className="icon-btn" onClick={() => del(n.id)}>🗑</button>
          </div>
          {n.link && <a className="item-row link" href={n.link} target="_blank" rel="noreferrer">🔗 {n.link}</a>}
          <div className="item-row">
            <select value={n.status} onChange={(e) => updateField(n.id, 'status', e.target.value)} className="status-pill">
              {statusOpts.map(s => <option key={s} value={s}>{t[nStatusKey(s)]}</option>)}
            </select>
          </div>
        </div>
      ))}
    </div>
  );
}
