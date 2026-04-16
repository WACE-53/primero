import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { 
  Rocket, 
  Users, 
  Building2, 
  ClipboardCheck, 
  MessageSquare, 
  ShieldCheck,
  RefreshCw,
  Search,
  LayoutDashboard,
  ExternalLink
} from 'lucide-react';
import axios from 'axios';
import LiveForm from './components/LiveForm';

const App = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<DashboardView />} />
        <Route path="/live-form/:userId" element={<LiveForm />} />
      </Routes>
    </Router>
  );
};

const DashboardView = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchReports = async () => {
    try {
      const response = await axios.get('http://localhost:3000/api/reports');
      setReports(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching reports:', error);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
    const interval = setInterval(fetchReports, 10000);
    return () => clearInterval(interval);
  }, []);

  const filteredReports = reports.filter(r => 
    r.vendor.toLowerCase().includes(searchTerm.toLowerCase()) || 
    r.content.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen p-8 text-white max-w-6xl mx-auto">
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-center mb-12 gap-6">
        <div className="flex items-center gap-4">
          <div className="p-3 glass rounded-2xl bg-blue-500/10">
            <Rocket className="w-8 h-8 text-blue-400" />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold gradient-text">Núcleo</h1>
            <p className="text-gray-400 text-sm">Panel Technical Analyst</p>
          </div>
        </div>

        <div className="flex gap-4 items-center">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input 
              type="text" 
              placeholder="Buscar proyectos..." 
              className="glass pl-10 pr-4 py-2 rounded-xl focus:outline-none w-64"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <button 
            onClick={fetchReports}
            className="p-2 glass rounded-xl"
          >
            <RefreshCw className={`w-5 h-5 text-blue-400 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <StatCard label="Proyectos Totales" value={reports.length} icon={ClipboardCheck} color="blue" />
        <StatCard label="Sesiones Activas" value="?" icon={MessageSquare} color="purple" />
        <StatCard label="Agentes Activos" value={[...new Set(reports.map(r => r.vendor))].length} icon={Users} color="emerald" />
      </div>

      {/* Reports List */}
      <section>
        <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-blue-400" />
          Fichas Técnicas Generadas
        </h2>

        {loading && reports.length === 0 ? (
          <div className="flex justify-center p-20 opacity-50"><RefreshCw className="animate-spin" /></div>
        ) : filteredReports.length === 0 ? (
          <div className="glass p-12 text-center text-gray-500">No hay reportes aún.</div>
        ) : (
          <div className="grid grid-cols-1 gap-6">
            {filteredReports.map((report, idx) => (
              <ReportCard key={idx} report={report} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
// ... (StatCard y ReportCard se mantienen igual o se exportan)

// ... (DashboardView y otros componentes arriba)

const StatCard = ({ label, value, icon: Icon, color }) => (
  <motion.div 
    whileHover={{ scale: 1.02 }}
    className="glass p-6 rounded-2xl flex items-center gap-5 card-hover"
  >
    <div className={`p-4 rounded-xl stat-bg-${color}`}>
      <Icon className={`w-6 h-6 text-${color}-400`} />
    </div>
    <div>
      <p className="text-sm text-gray-400 font-medium">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  </motion.div>
);

const ReportCard = ({ report }) => (
  <motion.div 
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="glass p-8 rounded-2xl card-hover relative overflow-hidden"
  >
    <div className="absolute top-0 right-0 p-4 opacity-5">
      <Building2 className="w-24 h-24" />
    </div>

    <div className="flex flex-col md:flex-row justify-between mb-6 gap-4 border-b border-white/10 pb-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center font-bold text-sm">
          {report.vendor ? report.vendor[0] : 'N'}
        </div>
        <div>
          <h3 className="font-bold text-lg">{report.vendor || 'Desconocido'}</h3>
          <p className="text-xs text-blue-400 uppercase tracking-widest font-semibold flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> Reporte Validado
          </p>
        </div>
      </div>
      <div className="text-right">
        <p className="text-xs text-gray-500">{new Date(report.date).toLocaleString()}</p>
      </div>
    </div>

    <div className="prose prose-invert max-w-none">
      <pre className="whitespace-pre-wrap font-sans text-gray-300 leading-relaxed bg-white/5 p-4 rounded-xl border border-white/5">
        {report.content}
      </pre>
    </div>
  </motion.div>
);

export default App;

const ReportCard = ({ report }) => (
  <motion.div 
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, scale: 0.95 }}
    className="glass p-8 rounded-2xl card-hover relative overflow-hidden"
  >
    <div className="absolute top-0 right-0 p-4 opacity-5">
      <Building2 className="w-24 h-24" />
    </div>

    <div className="flex flex-col md:flex-row justify-between mb-6 gap-4 border-b border-white/10 pb-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center font-bold text-sm">
          {report.vendor[0]}
        </div>
        <div>
          <h3 className="font-bold text-lg">{report.vendor}</h3>
          <p className="text-xs text-blue-400 uppercase tracking-widest font-semibold flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> Reporte Validado
          </p>
        </div>
      </div>
      <div className="text-right">
        <p className="text-xs text-gray-500">{new Date(report.date).toLocaleString()}</p>
      </div>
    </div>

    <div className="prose prose-invert max-w-none">
      <pre className="whitespace-pre-wrap font-sans text-gray-300 leading-relaxed bg-white/5 p-4 rounded-xl border border-white/5">
        {report.content}
      </pre>
    </div>
  </motion.div>
);

export default Dashboard;
