import React, { useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { PageHeader } from '../components/UI';

export default function AIAssistantPage({ user, projects = [], api, compact = false, onClose }) {
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id || '');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [chat, setChat] = useState([
    {
      sender: 'assistant',
      text: `Hello **${user?.name}**! I am **Aura Interiors AI**.\n\nAsk me about your project's BOQ, material comparisons (BWP Ply vs HDHMR), room layouts, or package budgets. All AI figures are advisory until validated in the BOQ engine.`
    }
  ]);

  const suggestions = user?.role === 'CUSTOMER'
    ? [
        'Explain my project BOQ and material split',
        'Compare BWP Plywood vs HDHMR for wardrobes',
        'Suggest a modern living room layout & lighting plan'
      ]
    : [
        'Summarize project budget & BOQ breakdown',
        'Compare Standard vs Premium package costs',
        'Recommend materials for modular kitchen wet zones'
      ];

  const handleSend = async (customText) => {
    const text = customText || message;
    if (!text.trim()) return;
    setMessage('');
    setChat((prev) => [...prev, { sender: 'user', text }]);
    setLoading(true);
    try {
      const res = await api('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: text, projectId: selectedProjectId })
      });
      setChat((prev) => [...prev, { sender: 'assistant', text: res.reply }]);
    } catch (err) {
      setChat((prev) => [...prev, { sender: 'assistant', text: `Error: ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={compact ? { display: 'flex', flexDirection: 'column', height: '100%' } : undefined}>
      {!compact && (
        <PageHeader
          title="Aura Interiors AI Design & Estimation Assistant"
          subtitle="Context-isolated AI assistant connected to your authorized projects, room dimensions, and material catalogue"
          actions={
            projects.length > 0 && (
              <select className="form-select" style={{ width: 240, height: 36 }} value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value)}>
                <option value="">General Consultation</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            )
          }
        />
      )}

      {!compact && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          {suggestions.map((s) => (
            <button key={s} className="btn btn-secondary btn-sm" onClick={() => handleSend(s)} disabled={loading}>
              <Sparkles size={12} color="#A88A63" /> {s}
            </button>
          ))}
        </div>
      )}

      <div className="ai-chat-card" style={compact ? { height: '100%', border: 'none', borderRadius: 0 } : undefined}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--ivory)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--charcoal)', color: 'var(--bronze)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Bot size={16} />
            </div>
            <div>
              <strong style={{ fontSize: 13.5 }}>Aura Interiors AI Consultant</strong>
              <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>Authorized Context · {user?.role}</div>
            </div>
          </div>
          {onClose && <button className="btn-icon" style={{ width: 30, height: 30 }} onClick={onClose}><X size={14} /></button>}
        </div>

        <div className="ai-messages-container">
          {chat.map((m, i) => (
            <div key={i} className={`ai-bubble ${m.sender}`}>
              <div style={{ whiteSpace: 'pre-wrap' }}>{m.text}</div>
            </div>
          ))}
          {loading && <div className="ai-bubble assistant"><em>Analyzing architectural context...</em></div>}
        </div>

        <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border)', display: 'flex', gap: 8, background: 'var(--white)' }}>
          <input
            className="form-input"
            placeholder="Ask about BOQ, plywood vs HDHMR, layout ideas..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          />
          <button className="btn btn-primary" onClick={() => handleSend()} disabled={loading}>
            <Send size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
