import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Network, 
  CreditCard, 
  Database, 
  TrendingUp, 
  Save, 
  CheckCircle2, 
  Clock,
  AlertCircle 
} from 'lucide-react';
import axios from 'axios';

const LiveForm = () => {
  const { userId } = useParams();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editMode, setEditMode] = useState({});

  const fetchSession = async () => {
    try {
      const response = await axios.get(`http://localhost:3000/api/session/${userId}`);
      setSession(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching session:', error);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSession();
    const interval = setInterval(fetchSession, 5000);
    return () => clearInterval(interval);
  }, [userId]);

  const handleUpdate = async (field, value) => {
    setSaving(true);
    try {
      await axios.post(`http://localhost:3000/api/session/${userId}`, {
        pillars: { [field]: value }
      });
      setEditMode({ ...editMode, [field]: false });
      fetchSession();
    } catch (error) {
      console.error('Error updating pillar:', error);
    }
    setSaving(false);
  };

  if (loading) return <div className="flex justify-center p-20 text-blue-400">Cargando Formulario...</div>;
  if (!session) return <div className="flex justify-center p-20 text-red-400">Sesión no encontrada</div>;

  const pillarCards = [
    { id: 'infra', label: 'Infraestructura', icon: Network, color: 'blue' },
    { id: 'pagos', label: 'Métodos de Pago', icon: CreditCard, color: 'purple' },
    { id: 'carga', label: 'Carga de Datos', icon: Database, color: 'emerald' },
    { id: 'escala', label: 'Escalabilidad', icon: TrendingUp, color: 'orange' },
  ];

  return (
    <div className="min-h-screen p-8 text-white max-w-4xl mx-auto">
      <header className="mb-12 text-center">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-4xl font-extrabold gradient-text mb-2">Formulario Vivo de Núcleo</h1>
          <p className="text-gray-400">El asesor de ventas puede ver y editar el relevamiento en tiempo real.</p>
        </motion.div>
      </header>

      <div className="grid grid-cols-1 gap-8">
        <AnimatePresence>
          {pillarCards.map((card) => (
            <FormCard 
              key={card.id}
              card={card}
              value={session.pillars[card.id]}
              onSave={(val) => handleUpdate(card.id, val)}
              saving={saving}
            />
          ))}
        </AnimatePresence>
      </div>

      <footer className="mt-12 text-center text-gray-500 text-sm">
        <div className="flex justify-center gap-4 items-center">
          <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> Activo ahora</span>
          <span className="flex items-center gap-1"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> Auto-guardado</span>
        </div>
      </footer>
    </div>
  );
};

const FormCard = ({ card, value, onSave, saving }) => {
  const [val, setVal] = useState(value || '');
  const [isEditing, setIsEditing] = useState(false);
  const Icon = card.icon;

  useEffect(() => {
    if (!isEditing) setVal(value || '');
  }, [value, isEditing]);

  const isEmpty = !value;

  return (
    <motion.div 
      layout
      className={`glass p-6 rounded-2xl relative overflow-hidden border-l-4 border-l-${card.color}-500/50`}
    >
      <div className="flex justify-between items-start mb-4">
        <div className="flex gap-4 items-center">
          <div className={`p-3 rounded-xl bg-${card.color}-500/10`}>
            <Icon className={`w-6 h-6 text-${card.color}-400`} />
          </div>
          <div>
            <h3 className="font-bold text-lg">{card.label}</h3>
            {isEmpty ? (
              <span className="text-xs text-orange-400 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> Pendiente de información
              </span>
            ) : (
              <span className="text-xs text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Detectado por IA
              </span>
            )}
          </div>
        </div>
        
        <button 
          onClick={() => isEditing ? onSave(val) : setIsEditing(true)}
          className={`p-2 glass rounded-xl transition-all ${isEditing ? 'bg-blue-500/20 text-blue-400' : 'hover:bg-white/5'}`}
        >
          {isEditing ? <Save className="w-5 h-5" /> : <TrendingUp className="w-5 h-5" />}
        </button>
      </div>

      <div className="mt-4">
        {isEditing ? (
          <textarea
            value={val}
            onChange={(e) => setVal(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            rows="3"
            placeholder={`Información sobre ${card.label}...`}
          />
        ) : (
          <p className={`text-gray-300 ${isEmpty ? 'italic opacity-50' : ''}`}>
            {value || `Esperando información sobre ${card.label.toLowerCase()}...`}
          </p>
        )}
      </div>
    </motion.div>
  );
};

export default LiveForm;
