import React, { useState, useRef, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CalendarPlus, DollarSign, FilePlus2, Send, RotateCcw, Sparkles, Stethoscope } from 'lucide-react';
import { sendMessage, resetChat } from '../store';

const ChatInterface = () => {
  const dispatch = useDispatch();
  const { messages, isLoading } = useSelector((state) => state.chat);
  const formFields = useSelector((state) => state.form.fields);
  const [input, setInput] = useState('');
  const chatEndRef = useRef(null);

  const quickPrompts = [
    "Lunch with Dr. Sarah Jenkins today. Spent $65. Discussed phase-3 trial guidelines. Next step is sending details.",
    "Call with Dr. John Watson. Discussed drug interactions. Next step is email follow-up.",
    "Dr. Emily Vance email. Exchanged notes on cardiology metrics.",
  ];

  const composerElements = [
    { icon: Stethoscope, label: 'Clinical topic', text: ' Discussed clinical outcomes, patient eligibility, and treatment workflow.' },
    { icon: CalendarPlus, label: 'Follow-up', text: ' Next step is scheduling a follow-up visit next week.' },
    { icon: DollarSign, label: 'Expense', text: ' Expense amount was $0.' },
    { icon: FilePlus2, label: 'Samples', text: ' HCP requested product samples and prescribing information.' },
  ];

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSend = (textToSend) => {
    const msg = textToSend || input;
    if (!msg.trim()) return;

    dispatch(sendMessage({ message: msg, currentForm: formFields }));
    setInput('');
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleQuickPrompt = (prompt) => {
    handleSend(prompt);
  };

  const appendComposerText = (text) => {
    setInput((current) => `${current}${text}`.trimStart());
  };

  return (
    <div className="glass-panel chat-container">
      <div className="panel-header">
        <div className="panel-title">
          <Sparkles size={18} className="text-primary" />
          <span>AI Logging Assistant</span>
        </div>
        <button 
          onClick={() => dispatch(resetChat())}
          className="quick-prompt-btn" 
          title="Reset conversation"
          style={{ padding: '0.25rem 0.5rem', display: 'flex', alignItems: 'center', gap: '4px' }}
        >
          <RotateCcw size={14} />
          Reset
        </button>
      </div>

      <div className="chat-messages">
        {messages.map((msg, index) => (
          <div key={index} className={`message-bubble ${msg.role}`}>
            <div>{msg.content}</div>
            <div className="message-meta">
              {msg.role === 'user' ? 'You' : 'Assistant'}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="message-bubble assistant">
            <div className="typing-indicator">
              <span className="typing-dot"></span>
              <span className="typing-dot"></span>
              <span className="typing-dot"></span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      <div className="quick-prompts-container">
        <div className="quick-prompts-title">Quick logging suggestions</div>
        <div className="quick-prompts-list">
          {quickPrompts.map((prompt, idx) => (
            <button
              key={idx}
              onClick={() => handleQuickPrompt(prompt)}
              className="quick-prompt-btn"
              disabled={isLoading}
            >
              {prompt.slice(0, 45)}...
            </button>
          ))}
        </div>
      </div>

      <div className="chat-input-area">
        <div className="composer-shell">
          <div className="composer-elements" aria-label="Add details to message">
            {composerElements.map(({ icon: Icon, label, text }) => (
              <button
                key={label}
                type="button"
                className="composer-chip"
                onClick={() => appendComposerText(text)}
                disabled={isLoading}
                title={`Add ${label.toLowerCase()} detail`}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Describe the HCP interaction, clinical topic, expense, and follow-up..."
            className="chat-input"
            disabled={isLoading}
            rows={3}
          />
        </div>
        <button
          onClick={() => handleSend()}
          className="send-btn"
          disabled={isLoading || !input.trim()}
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  );
};

export default ChatInterface;
