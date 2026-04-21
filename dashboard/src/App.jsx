import { useState, useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import {
  Rocket, Users, Building2, ClipboardCheck, MessageSquare,
  ShieldCheck, RefreshCw, Search, Package, Upload,
  CheckCircle2, AlertCircle, Clock, Eye, X
} from 'lucide-react';
import axios from 'axios';
import LiveForm from './components/LiveForm';

const API = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/live-form/:userId" element={<LiveForm />} />
      </Routes>
    </Router>
  );
}

// ─── DASHBOARD ───────────────────────────────────────────────────────────────

const TABS = [
  { id: 'sessions', label: 'Sesiones', icon: MessageSquare },
  { id: 'reports',  label: 'Reportes',  icon: ClipboardCheck },
  { id: 'companies',label: 'Empresas',  icon: Building2 },
  { id: 'assets',   label: 'Assets',    icon: Package },
];

function Dashboard() {
  const [tab, setTab] = useState('sessions');
  const [search, setSearch] = useState('');

  return (
    <div style={{ minHeight: '100vh', padding: '2rem', maxWidth: '80rem', margin: '0 auto' }}>
      {/* Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div className="glass" style={{ padding: '0.75rem', background: 'rgba(59,130,246,0.1)' }}>
            <Rocket style={{ width: 28, height: 28, color: '#60a5fa' }} />
          </div>
          <div>
            <h1 className="gradient-text" style={{ fontSize: '1.8rem', fontWeight: 800, margin: 0 }}>Núcleo</h1>
            <p style={{ color: '#6b7280', fontSize: '0.8rem', margin: 0 }}>Panel de Control — Solo Devs</p>
          </div>
        </div>
        <div style={{ position: 'relative' }}>
          <Search style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', width: 16, height: 16, color: '#6b7280' }} />
          <input
            className="glass"
            placeholder="Buscar..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '2.2rem', paddingRight: '1rem', paddingTop: '0.5rem', paddingBottom: '0.5rem', width: 220, color: 'white', background: 'transparent', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, outline: 'none', fontFamily: 'inherit' }}
          />
        </div>
      </header>

      {/* Tabs */}
      <nav style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem' }}>
        {TABS.map(t => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.5rem',
                padding: '0.5rem 1.2rem', borderRadius: 12, border: 'none', cursor: 'pointer',
                fontFamily: 'inherit', fontSize: '0.9rem', fontWeight: 600,
                background: active ? 'rgba(96,165,250,0.15)' : 'rgba(255,255,255,0.04)',
                color: active ? '#60a5fa' : '#6b7280',
                borderBottom: active ? '2px solid #60a5fa' : '2px solid transparent',
                transition: 'all 0.2s',
              }}
            >
              <Icon style={{ width: 16, height: 16 }} />
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* Content */}
      {tab === 'sessions'  && <SessionsTab  search={search} />}
      {tab === 'reports'   && <ReportsTab   search={search} />}
      {tab === 'companies' && <CompaniesTab search={search} />}
      {tab === 'assets'    && <AssetsTab    search={search} />}
    </div>
  );
}

// ─── SESSIONS TAB ─────────────────────────────────────────────────────────────

function SessionsTab({ search }) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetch = async () => {
    try {
      const r = await axios.get(`${API}/api/sessions`);
      setSessions(r.data);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetch(); const i = setInterval(fetch, 8000); return () => clearInterval(i); }, []);

  const filtered = sessions.filter(s =>
    (s.user_name || '').toLowerCase().includes(search.toLowerCase())
  );

  const PILLARS = [
    { key: 'infra',  label: 'Infraestructura', color: '#60a5fa' },
    { key: 'pagos',  label: 'Pagos',            color: '#c084fc' },
    { key: 'carga',  label: 'Carga datos',      color: '#34d399' },
    { key: 'escala', label: 'Escalabilidad',    color: '#fb923c' },
  ];

  return (
    <section>
      <SectionHeader title="Sesiones Activas" count={filtered.length} onRefresh={fetch} loading={loading} />
      {loading && filtered.length === 0
        ? <Spinner />
        : filtered.length === 0
          ? <Empty text="No hay sesiones activas ahora." />
          : (
            <div style={{ display: 'grid', gap: '1rem' }}>
              {filtered.map(s => {
                const done = PILLARS.filter(p => s.pillars[p.key]).length;
                return (
                  <div key={s.user_id} className="glass card-hover" style={{ padding: '1.5rem', borderRadius: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <Avatar name={s.user_name} />
                        <div>
                          <p style={{ fontWeight: 700, margin: 0 }}>{s.user_name || 'Agente'}</p>
                          <p style={{ color: '#6b7280', fontSize: '0.75rem', margin: 0 }}>ID: {s.user_id}</p>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span style={{ fontSize: '0.75rem', color: done === 4 ? '#34d399' : '#fb923c' }}>
                          {done}/4 pilares
                        </span>
                        <a
                          href={`http://localhost:5173/live-form/${s.user_id}`}
                          target="_blank" rel="noreferrer"
                          style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', color: '#60a5fa', textDecoration: 'none' }}
                        >
                          <Eye style={{ width: 14, height: 14 }} /> Ver en vivo
                        </a>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem' }}>
                      {PILLARS.map(p => (
                        <div key={p.key} style={{ padding: '0.5rem 0.75rem', borderRadius: 10, background: s.pillars[p.key] ? 'rgba(52,211,153,0.1)' : 'rgba(255,255,255,0.04)', borderLeft: `3px solid ${s.pillars[p.key] ? p.color : 'rgba(255,255,255,0.1)'}` }}>
                          <p style={{ fontSize: '0.65rem', color: '#6b7280', margin: '0 0 2px' }}>{p.label}</p>
                          <p style={{ fontSize: '0.75rem', color: s.pillars[p.key] ? 'white' : '#4b5563', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {s.pillars[p.key] || '—'}
                          </p>
                        </div>
                      ))}
                    </div>
                    <p style={{ fontSize: '0.7rem', color: '#4b5563', margin: '0.75rem 0 0', textAlign: 'right' }}>
                      <Clock style={{ width: 12, height: 12, display: 'inline', marginRight: 4 }} />
                      {new Date(s.last_update).toLocaleString('es-BO')}
                    </p>
                  </div>
                );
              })}
            </div>
          )
      }
    </section>
  );
}

// ─── REPORTS TAB ──────────────────────────────────────────────────────────────

function ReportsTab({ search }) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);

  const fetch = async () => {
    try {
      const r = await axios.get(`${API}/api/reports`);
      setReports(r.data);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetch(); }, []);

  const filtered = reports.filter(r =>
    (r.vendor || '').toLowerCase().includes(search.toLowerCase()) ||
    (r.business || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <section>
      <SectionHeader title="Fichas Técnicas" count={filtered.length} onRefresh={fetch} loading={loading} />
      {loading && filtered.length === 0
        ? <Spinner />
        : filtered.length === 0
          ? <Empty text="No hay reportes generados aún." />
          : (
            <div style={{ display: 'grid', gap: '1rem' }}>
              {filtered.map(r => (
                <div key={r.id} className="glass card-hover" style={{ padding: '1.5rem', borderRadius: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: expanded === r.id ? '1rem' : 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <Avatar name={r.vendor} />
                      <div>
                        <p style={{ fontWeight: 700, margin: 0 }}>{r.vendor || 'Desconocido'}</p>
                        <p style={{ fontSize: '0.75rem', color: '#60a5fa', margin: 0 }}>{r.business || 'Empresa sin detectar'}</p>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <p style={{ fontSize: '0.75rem', color: '#6b7280', margin: 0 }}>
                        {new Date(r.created_at).toLocaleString('es-BO')}
                      </p>
                      <button
                        onClick={() => setExpanded(expanded === r.id ? null : r.id)}
                        style={{ background: 'rgba(96,165,250,0.1)', border: 'none', borderRadius: 8, padding: '0.3rem 0.8rem', color: '#60a5fa', cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.8rem' }}
                      >
                        {expanded === r.id ? 'Cerrar' : 'Ver ficha'}
                      </button>
                    </div>
                  </div>
                  {expanded === r.id && (
                    <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '0.85rem', color: '#d1d5db', background: 'rgba(255,255,255,0.04)', padding: '1rem', borderRadius: 12, margin: 0 }}>
                      {r.content}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )
      }
    </section>
  );
}

// ─── COMPANIES TAB ────────────────────────────────────────────────────────────

function CompaniesTab({ search }) {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [visits, setVisits] = useState([]);

  const fetch = async () => {
    try {
      const r = await axios.get(`${API}/api/companies`);
      setCompanies(r.data);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetch(); }, []);

  const selectCompany = async (c) => {
    if (selected?.id === c.id) { setSelected(null); setVisits([]); return; }
    setSelected(c);
    const r = await axios.get(`${API}/api/companies/${encodeURIComponent(c.name)}/visits`);
    setVisits(r.data);
  };

  const filtered = companies.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <section>
      <SectionHeader title="Empresas Visitadas" count={filtered.length} onRefresh={fetch} loading={loading} />
      {loading && filtered.length === 0
        ? <Spinner />
        : filtered.length === 0
          ? <Empty text="Ninguna empresa registrada aún." />
          : (
            <div style={{ display: 'grid', gap: '1rem' }}>
              {filtered.map(c => (
                <div key={c.id}>
                  <div
                    className="glass card-hover"
                    onClick={() => selectCompany(c)}
                    style={{ padding: '1.2rem 1.5rem', borderRadius: 16, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(192,132,252,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Building2 style={{ width: 20, height: 20, color: '#c084fc' }} />
                      </div>
                      <div>
                        <p style={{ fontWeight: 700, margin: 0 }}>{c.name}</p>
                        <p style={{ fontSize: '0.75rem', color: '#6b7280', margin: 0 }}>{c.sector || 'Sin sector'}</p>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                      <div style={{ textAlign: 'right' }}>
                        <p style={{ fontSize: '0.75rem', color: '#34d399', margin: 0 }}>{c.visit_count} visita{c.visit_count !== 1 ? 's' : ''}</p>
                        <p style={{ fontSize: '0.7rem', color: '#4b5563', margin: 0 }}>
                          {c.last_visit ? new Date(c.last_visit).toLocaleDateString('es-BO') : '—'}
                        </p>
                      </div>
                      <span style={{ fontSize: '0.75rem', color: '#60a5fa' }}>{selected?.id === c.id ? '▲' : '▼'}</span>
                    </div>
                  </div>

                  {selected?.id === c.id && (
                    <div style={{ margin: '0.5rem 0 0 1rem', padding: '1rem', background: 'rgba(255,255,255,0.02)', borderRadius: '0 0 12px 12px', borderLeft: '2px solid rgba(192,132,252,0.3)' }}>
                      {visits.length === 0
                        ? <p style={{ color: '#6b7280', fontSize: '0.85rem', margin: 0 }}>Sin visitas registradas.</p>
                        : visits.map((v, i) => (
                          <div key={i} style={{ display: 'flex', gap: '1rem', marginBottom: i < visits.length - 1 ? '0.75rem' : 0 }}>
                            <Avatar name={v.vendor_name} size={32} />
                            <div>
                              <p style={{ fontWeight: 600, margin: 0, fontSize: '0.85rem' }}>{v.vendor_name}</p>
                              <p style={{ fontSize: '0.75rem', color: '#9ca3af', margin: '2px 0' }}>{new Date(v.visited_at).toLocaleString('es-BO')}</p>
                              {v.summary && <p style={{ fontSize: '0.8rem', color: '#d1d5db', margin: 0, fontStyle: 'italic' }}>"{v.summary}"</p>}
                            </div>
                          </div>
                        ))
                      }
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
      }
    </section>
  );
}

// ─── ASSETS TAB ───────────────────────────────────────────────────────────────

function AssetsTab({ search }) {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });
  const fileRef = useRef(null);

  const fetch = async () => {
    try {
      const r = await axios.get(`${API}/api/assets`);
      setAssets(r.data);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetch(); }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!fileRef.current?.files[0] || !form.name) return;
    setUploading(true);
    const fd = new FormData();
    fd.append('file', fileRef.current.files[0]);
    fd.append('name', form.name);
    fd.append('description', form.description);
    try {
      await axios.post(`${API}/api/assets`, fd);
      setForm({ name: '', description: '' });
      fileRef.current.value = '';
      await fetch();
    } finally { setUploading(false); }
  };

  const filtered = assets.filter(a =>
    a.name.toLowerCase().includes(search.toLowerCase()) ||
    (a.description || '').toLowerCase().includes(search.toLowerCase())
  );

  const isImage = (type) => type && type.startsWith('image/');

  return (
    <section>
      {/* Upload form */}
      <div className="glass" style={{ padding: '1.5rem', borderRadius: 16, marginBottom: '1.5rem' }}>
        <p style={{ fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Upload style={{ width: 16, height: 16, color: '#60a5fa' }} /> Subir archivo
        </p>
        <form onSubmit={handleUpload} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.75rem', alignItems: 'end' }}>
          <input
            placeholder="Nombre del archivo *"
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            required
            style={inputStyle}
          />
          <input
            placeholder="Descripción (opcional)"
            value={form.description}
            onChange={e => setForm({ ...form, description: e.target.value })}
            style={inputStyle}
          />
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <input ref={fileRef} type="file" required style={{ color: '#9ca3af', fontSize: '0.8rem', maxWidth: 180 }} />
            <button
              type="submit"
              disabled={uploading}
              style={{ padding: '0.5rem 1.2rem', borderRadius: 10, border: 'none', background: 'rgba(96,165,250,0.2)', color: '#60a5fa', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600, opacity: uploading ? 0.5 : 1 }}
            >
              {uploading ? 'Subiendo...' : 'Subir'}
            </button>
          </div>
        </form>
      </div>

      <SectionHeader title="Biblioteca de Assets" count={filtered.length} onRefresh={fetch} loading={loading} />

      {loading && filtered.length === 0
        ? <Spinner />
        : filtered.length === 0
          ? <Empty text="No hay assets subidos aún." />
          : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
              {filtered.map(a => (
                <div key={a.id} className="glass card-hover" style={{ padding: '1rem', borderRadius: 14 }}>
                  <div style={{ width: '100%', height: 100, background: 'rgba(255,255,255,0.04)', borderRadius: 10, marginBottom: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                    {isImage(a.file_type)
                      ? <img src={a.file_url ? `${API}${a.file_url}` : ''} alt={a.name} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'cover' }} />
                      : <Package style={{ width: 32, height: 32, color: '#4b5563' }} />
                    }
                  </div>
                  <p style={{ fontWeight: 600, margin: '0 0 4px', fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.name}</p>
                  {a.description && <p style={{ fontSize: '0.75rem', color: '#6b7280', margin: '0 0 4px' }}>{a.description}</p>}
                  <p style={{ fontSize: '0.7rem', color: '#4b5563', margin: 0 }}>{a.file_type || 'archivo'}</p>
                </div>
              ))}
            </div>
          )
      }
    </section>
  );
}

// ─── SHARED COMPONENTS ────────────────────────────────────────────────────────

function SectionHeader({ title, count, onRefresh, loading }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
      <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
        {title}
        <span style={{ marginLeft: '0.5rem', fontSize: '0.8rem', color: '#6b7280', fontWeight: 400 }}>({count})</span>
      </h2>
      <button onClick={onRefresh} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#60a5fa', padding: 4 }}>
        <RefreshCw style={{ width: 16, height: 16, animation: loading ? 'spin 1s linear infinite' : 'none' }} />
      </button>
    </div>
  );
}

function Avatar({ name, size = 40 }) {
  const letter = (name || '?')[0].toUpperCase();
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: size * 0.35, flexShrink: 0 }}>
      {letter}
    </div>
  );
}

function Spinner() {
  return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem', opacity: 0.4 }}><RefreshCw style={{ width: 24, height: 24, animation: 'spin 1s linear infinite' }} /></div>;
}

function Empty({ text }) {
  return <div className="glass" style={{ padding: '3rem', textAlign: 'center', color: '#6b7280', borderRadius: 16 }}>{text}</div>;
}

const inputStyle = {
  padding: '0.5rem 0.75rem',
  borderRadius: 10,
  border: '1px solid rgba(255,255,255,0.1)',
  background: 'rgba(255,255,255,0.04)',
  color: 'white',
  fontFamily: 'inherit',
  fontSize: '0.875rem',
  outline: 'none',
  width: '100%',
  boxSizing: 'border-box',
};
