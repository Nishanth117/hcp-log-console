import React from 'react';
import { useSelector } from 'react-redux';
import ChatInterface from './components/ChatInterface';
import StructuredForm from './components/StructuredForm';
import HistoryPanel from './components/HistoryPanel';
import { Activity, ClipboardCheck, ShieldCheck, Stethoscope, User, Users } from 'lucide-react';

function App() {
  const logs = useSelector((state) => state.logs.items);
  const formFields = useSelector((state) => state.form.fields);
  const verifiedLogs = logs.filter((log) => log.hcp?.name).length;
  const pendingActions = logs.filter((log) => log.next_steps && log.next_steps.trim()).length;

  return (
    <div className="app-container">
      <header className="dashboard-header">
        <div className="logo-section">
          <div className="logo-icon">
            <ShieldCheck size={20} color="#ffffff" />
          </div>
          <div>
            <span className="logo-text">Healthcare Dashboard</span>
            <div className="logo-subtitle">HCP engagement console</div>
          </div>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: '600' }}>Mangali Nishanth</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Sales Representative</div>
          </div>
          <div style={{ 
            width: '2rem', 
            height: '2rem', 
            borderRadius: '50%', 
            background: 'var(--border-color)', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center' 
          }}>
            <User size={16} color="var(--text-secondary)" />
          </div>
        </div>
      </header>

      <main className="dashboard-main">
        <section className="dashboard-overview">
          <div className="metric-card">
            <div className="metric-icon"><Activity size={18} /></div>
            <div>
              <span className="metric-label">Interactions</span>
              <strong className="metric-value">{logs.length}</strong>
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-icon"><Users size={18} /></div>
            <div>
              <span className="metric-label">Verified HCPs</span>
              <strong className="metric-value">{verifiedLogs}</strong>
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-icon"><ClipboardCheck size={18} /></div>
            <div>
              <span className="metric-label">Open Follow-ups</span>
              <strong className="metric-value">{pendingActions}</strong>
            </div>
          </div>
          <div className="metric-card current-card">
            <div className="metric-icon"><Stethoscope size={18} /></div>
            <div>
              <span className="metric-label">Current HCP</span>
              <strong className="metric-value">{formFields.hcp_name || 'Not selected'}</strong>
            </div>
          </div>
        </section>

        <ChatInterface />
        <StructuredForm />
        <HistoryPanel />
      </main>
    </div>
  );
}

export default App;
