import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { History, RefreshCw, AlertCircle } from 'lucide-react';
import { fetchLogs } from '../store';

const HistoryPanel = () => {
  const dispatch = useDispatch();
  const { items, status, error } = useSelector((state) => state.logs);

  useEffect(() => {
    dispatch(fetchLogs());
  }, [dispatch]);

  const getTypeTagClass = (type) => {
    const t = type.toLowerCase();
    if (t.includes('call')) return 'tag tag-call';
    if (t.includes('person') || t.includes('meeting')) return 'tag tag-in-person';
    if (t.includes('email')) return 'tag tag-email';
    if (t.includes('video')) return 'tag tag-video';
    if (t.includes('dinner') || t.includes('lunch')) return 'tag tag-dinner';
    return 'tag tag-default';
  };

  return (
    <div className="glass-panel history-section" style={{ maxHeight: '400px', display: 'flex', flexDirection: 'column' }}>
      <div className="panel-header">
        <div className="panel-title">
          <History size={18} className="text-primary" />
          <span>Past Interaction Logs</span>
        </div>
        <button
          onClick={() => dispatch(fetchLogs())}
          className="quick-prompt-btn"
          style={{ padding: '0.25rem 0.5rem', display: 'flex', alignItems: 'center', gap: '4px' }}
        >
          <RefreshCw size={12} className={status === 'loading' ? 'animate-spin' : ''} />
          Reload
        </button>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: '1rem' }}>
        {status === 'loading' && items.length === 0 ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
            <RefreshCw className="animate-spin text-primary" size={24} />
          </div>
        ) : error ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'red', padding: '1rem', justifyContent: 'center' }}>
            <AlertCircle size={18} /> {error}
          </div>
        ) : items.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
            No past logs found. Log your first interaction above!
          </div>
        ) : (
          <table className="log-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>HCP Name</th>
                <th>Specialty</th>
                <th>Type</th>
                <th>Topics</th>
                <th>Next Steps</th>
                <th>Expenses</th>
              </tr>
            </thead>
            <tbody>
              {items.map((log) => (
                <tr key={log.id}>
                  <td>{log.interaction_date}</td>
                  <td><strong>{log.hcp?.name || 'Unknown'}</strong></td>
                  <td>{log.hcp?.specialty || 'General'}</td>
                  <td>
                    <span className={getTypeTagClass(log.interaction_type)}>
                      {log.interaction_type}
                    </span>
                  </td>
                  <td>{log.discussion_topics || '—'}</td>
                  <td>{log.next_steps || '—'}</td>
                  <td>
                    {log.expense_amount > 0 ? (
                      <span style={{ color: '#fbbf24', fontWeight: '500' }}>
                        ${log.expense_amount.toFixed(2)}
                      </span>
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default HistoryPanel;
