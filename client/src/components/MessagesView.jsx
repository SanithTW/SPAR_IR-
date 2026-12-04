import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  MessageSquare,
  Send,
  Paperclip,
  Search,
  ArrowLeft,
  FileText,
  X,
  Loader2,
  Store,
  Users as UsersIcon
} from 'lucide-react';
import { messagesApi, uploadApi, loadWithCache } from '../services/api';

const THREAD_POLL_MS = 4000;
const LIST_POLL_MS = 10000;
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

// Server timestamps are UTC "YYYY-MM-DD HH:MM:SS"
function parseTs(ts) {
  if (!ts) return null;
  const d = new Date(ts.includes('T') ? ts : ts.replace(' ', 'T') + 'Z');
  return isNaN(d.getTime()) ? null : d;
}

function formatTime(ts) {
  const d = parseTs(ts);
  return d ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
}

function formatDay(ts) {
  const d = parseTs(ts);
  if (!d) return '';
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatListTime(ts) {
  const d = parseTs(ts);
  if (!d) return '';
  return d.toDateString() === new Date().toDateString()
    ? formatTime(ts)
    : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

function isImageUrl(url = '') {
  return /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url);
}

function useIsMobile() {
  const [mobile, setMobile] = useState(() => window.innerWidth <= 768);
  useEffect(() => {
    const onResize = () => setMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return mobile;
}

// Runs `fn` every `ms` while the tab is visible
function usePolling(fn, ms, enabled = true) {
  const saved = useRef(fn);
  useEffect(() => { saved.current = fn; }, [fn]);
  useEffect(() => {
    if (!enabled) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') saved.current();
    }, ms);
    return () => clearInterval(id);
  }, [ms, enabled]);
}

export default function MessagesView({ user, searchQuery = '', onUnreadChange }) {
  const isBranch = user?.role === 'branch';
  const isMobile = useIsMobile();

  const [conversations, setConversations] = useState([]);
  const [listLoading, setListLoading] = useState(!isBranch);
  const [selectedBranchId, setSelectedBranchId] = useState(isBranch ? user.branch_id : null);
  const [localSearch, setLocalSearch] = useState('');

  const loadConversations = useCallback(async () => {
    if (isBranch) return;
    try {
      await loadWithCache([messagesApi.getConversations()], ([data]) => setConversations(data || []), setListLoading);
    } catch (err) {
      console.error('Failed to load conversations:', err);
    } finally {
      setListLoading(false);
    }
  }, [isBranch]);

  useEffect(() => { loadConversations(); }, [loadConversations]);
  usePolling(loadConversations, LIST_POLL_MS, !isBranch);

  const handleThreadRead = useCallback(() => {
    setConversations((prev) => prev.map((c) => (c.branch_id === selectedBranchId ? { ...c, unread: 0 } : c)));
    onUnreadChange && onUnreadChange();
  }, [selectedBranchId, onUnreadChange]);

  const handleSent = useCallback((message) => {
    setConversations((prev) => {
      const updated = prev.map((c) => (c.branch_id === message.branch_id ? { ...c, last_message: message } : c));
      return updated.sort((a, b) => (b.last_message?.id || 0) - (a.last_message?.id || 0));
    });
  }, []);

  if (isBranch && !user.branch_id) {
    return (
      <EmptyState
        icon={<Store size={30} />}
        title="No branch assigned"
        text="Your account is not linked to a branch, so messaging is unavailable. Please contact the marketing team."
      />
    );
  }

  const term = (localSearch || searchQuery || '').trim().toLowerCase();
  const filtered = conversations.filter(
    (c) => !term || c.branch_name.toLowerCase().includes(term) || (c.branch_town || '').toLowerCase().includes(term)
  );
  const selected = conversations.find((c) => c.branch_id === selectedBranchId);

  const showList = !isBranch && (!isMobile || !selectedBranchId);
  const showThread = isBranch || !isMobile || !!selectedBranchId;

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', height: '100%' }}>
      {/* Header */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #d51e27 0%, #b3141c 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              boxShadow: '0 2px 6px rgba(213, 30, 39, 0.3)'
            }}
          >
            <MessageSquare size={20} />
          </div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Messages</h1>
        </div>
        <p style={{ margin: 0, color: '#64748b', fontSize: '0.9rem' }}>
          {isBranch
            ? 'Chat with the SPAR marketing team about deliveries, issues, and campaigns.'
            : 'Chat with IR branches about deliveries, issues, and campaigns.'}
        </p>
      </div>

      <div
        style={{
          display: 'flex',
          flex: 1,
          minHeight: 0,
          height: isMobile ? 'calc(100vh - 210px)' : 'calc(100vh - 230px)',
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}
      >
        {/* Conversation list (HQ only) */}
        {showList && (
          <div
            style={{
              width: isMobile ? '100%' : '300px',
              borderRight: isMobile ? 'none' : '1px solid #e2e8f0',
              display: 'flex',
              flexDirection: 'column',
              flexShrink: 0
            }}
          >
            <div style={{ padding: '0.75rem', borderBottom: '1px solid #f1f5f9' }}>
              <div style={{ position: 'relative' }}>
                <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  placeholder="Search branches..."
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  style={{ width: '100%', padding: '0.55rem 0.75rem 0.55rem 2rem', fontSize: '0.85rem', boxSizing: 'border-box' }}
                />
              </div>
            </div>

            <div style={{ flex: 1, overflowY: 'auto' }}>
              {listLoading ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                  <Loader2 size={22} className="spin" color="#d51e27" />
                </div>
              ) : filtered.length === 0 ? (
                <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
                  No branches found
                </div>
              ) : (
                filtered.map((c) => (
                  <ConversationRow
                    key={c.branch_id}
                    conversation={c}
                    active={c.branch_id === selectedBranchId}
                    onClick={() => setSelectedBranchId(c.branch_id)}
                  />
                ))
              )}
            </div>
          </div>
        )}

        {/* Thread */}
        {showThread && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            {selectedBranchId ? (
              <Thread
                key={selectedBranchId}
                user={user}
                branchId={selectedBranchId}
                title={isBranch ? 'SPAR Marketing Team' : selected?.branch_name || 'Branch'}
                subtitle={isBranch ? 'Admins & marketing users' : selected?.branch_town || ''}
                onBack={!isBranch && isMobile ? () => setSelectedBranchId(null) : null}
                onRead={handleThreadRead}
                onSent={handleSent}
              />
            ) : (
              <EmptyState
                icon={<MessageSquare size={30} />}
                title="Select a branch"
                text="Choose a branch on the left to view the conversation and send a message."
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ConversationRow({ conversation: c, active, onClick }) {
  const last = c.last_message;
  const preview = last
    ? `${last.sender_role === 'branch' ? '' : 'You: '}${last.body || (last.attachment_name ? `📎 ${last.attachment_name}` : '')}`
    : 'No messages yet';

  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.65rem',
        width: '100%',
        padding: '0.75rem 0.85rem',
        textAlign: 'left',
        background: active ? '#fef2f2' : 'transparent',
        borderLeft: active ? '3px solid #d51e27' : '3px solid transparent',
        borderBottom: '1px solid #f8fafc',
        cursor: 'pointer'
      }}
    >
      <div
        style={{
          width: '38px',
          height: '38px',
          borderRadius: '50%',
          background: active ? '#d51e27' : '#fee2e2',
          color: active ? '#fff' : '#d51e27',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}
      >
        <Store size={17} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.84rem', fontWeight: c.unread ? 800 : 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {c.branch_name}
          </span>
          {last && (
            <span style={{ fontSize: '0.68rem', color: c.unread ? '#d51e27' : '#94a3b8', flexShrink: 0, fontWeight: c.unread ? 700 : 500 }}>
              {formatListTime(last.created_at)}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', marginTop: '0.15rem' }}>
          <span style={{ fontSize: '0.76rem', color: c.unread ? '#334155' : '#94a3b8', fontWeight: c.unread ? 600 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {preview}
          </span>
          {c.unread > 0 && <UnreadBadge count={c.unread} />}
        </div>
      </div>
    </button>
  );
}

function UnreadBadge({ count, inverted = false }) {
  return (
    <span
      style={{
        minWidth: '18px',
        height: '18px',
        padding: '0 5px',
        borderRadius: '9px',
        background: inverted ? '#ffffff' : '#d51e27',
        color: inverted ? '#d51e27' : '#ffffff',
        fontSize: '0.66rem',
        fontWeight: 800,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0
      }}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

function Thread({ user, branchId, title, subtitle, onBack, onRead, onSent }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [attachment, setAttachment] = useState(null); // { url, name } once uploaded
  const [uploading, setUploading] = useState(false);
  const scrollRef = useRef(null);
  const fileRef = useRef(null);
  const lastIdRef = useRef(0);
  const stickToBottomRef = useRef(true);

  const merge = useCallback((incoming) => {
    if (!incoming || incoming.length === 0) return;
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const next = [...prev, ...incoming.filter((m) => !seen.has(m.id))].sort((a, b) => a.id - b.id);
      lastIdRef.current = next.length ? next[next.length - 1].id : 0;
      return next;
    });
  }, []);

  // Initial load
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await messagesApi.getThread(branchId);
        if (cancelled) return;
        merge(data);
        onRead && onRead();
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load messages');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId]);

  // Poll for new messages
  usePolling(async () => {
    try {
      const data = await messagesApi.getThread(branchId, lastIdRef.current || undefined);
      if (data && data.length) {
        merge(data);
        if (data.some((m) => m.sender_id !== user.id)) onRead && onRead();
      }
    } catch {
      // transient network errors are retried on the next poll
    }
  }, THREAD_POLL_MS, !loading);

  // Keep the view pinned to the newest message unless the user scrolled up
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (el) stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setError('Attachment must be smaller than 25MB.');
      return;
    }
    try {
      setUploading(true);
      const res = await uploadApi.uploadFile(file);
      setAttachment({ url: res.url, name: file.name });
    } catch (err) {
      setError('Upload failed: ' + (err.message || 'Unknown error'));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSend = async () => {
    const body = text.trim();
    if ((!body && !attachment) || sending || uploading) return;
    setError('');
    setSending(true);
    try {
      const message = await messagesApi.send(branchId, {
        body,
        attachment_url: attachment?.url,
        attachment_name: attachment?.name
      });
      stickToBottomRef.current = true;
      merge([message]);
      setText('');
      setAttachment(null);
      onSent && onSent(message);
    } catch (err) {
      setError(err.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  let lastDay = '';

  return (
    <>
      {/* Thread header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', padding: '0.75rem 1rem', borderBottom: '1px solid #e2e8f0', background: '#ffffff' }}>
        {onBack && (
          <button
            onClick={onBack}
            aria-label="Back to conversations"
            style={{ background: '#f1f5f9', border: 'none', borderRadius: '6px', padding: '0.35rem', display: 'flex', cursor: 'pointer' }}
          >
            <ArrowLeft size={18} color="#475569" />
          </button>
        )}
        <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#fee2e2', color: '#d51e27', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {user.role === 'branch' ? <UsersIcon size={17} /> : <Store size={17} />}
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</div>
          {subtitle && <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{subtitle}</div>}
        </div>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        style={{ flex: 1, overflowY: 'auto', padding: '1rem', background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}
      >
        {loading ? (
          <div style={{ margin: 'auto', color: '#64748b' }}>
            <Loader2 size={24} className="spin" color="#d51e27" />
          </div>
        ) : messages.length === 0 ? (
          <div style={{ margin: 'auto', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem', maxWidth: '280px' }}>
            <MessageSquare size={28} style={{ marginBottom: '0.5rem' }} />
            <div>No messages yet. Say hello to start the conversation.</div>
          </div>
        ) : (
          messages.map((m) => {
            const day = formatDay(m.created_at);
            const showDay = day !== lastDay;
            lastDay = day;
            // Branch users see HQ messages on the left; HQ sees everyone in HQ on the right
            const mine = user.role === 'branch' ? m.sender_role === 'branch' : m.sender_role !== 'branch';
            return (
              <React.Fragment key={m.id}>
                {showDay && (
                  <div style={{ alignSelf: 'center', margin: '0.6rem 0', fontSize: '0.7rem', fontWeight: 700, color: '#64748b', background: '#e2e8f0', padding: '0.2rem 0.65rem', borderRadius: '10px' }}>
                    {day}
                  </div>
                )}
                <MessageBubble message={m} mine={mine} isOwnUser={m.sender_id === user.id} />
              </React.Fragment>
            );
          })
        )}
      </div>

      {/* Composer */}
      <div style={{ borderTop: '1px solid #e2e8f0', padding: '0.65rem 0.75rem', background: '#ffffff' }}>
        {error && (
          <div style={{ fontSize: '0.78rem', color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', padding: '0.4rem 0.6rem', marginBottom: '0.5rem' }}>
            {error}
          </div>
        )}
        {(attachment || uploading) && (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', background: '#f1f5f9', borderRadius: '6px', padding: '0.3rem 0.55rem', marginBottom: '0.5rem', maxWidth: '100%' }}>
            {uploading ? <Loader2 size={13} className="spin" /> : <Paperclip size={13} color="#d51e27" />}
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{uploading ? 'Uploading...' : attachment.name}</span>
            {attachment && !uploading && (
              <button onClick={() => setAttachment(null)} aria-label="Remove attachment" style={{ background: 'none', border: 'none', padding: 0, display: 'flex', cursor: 'pointer' }}>
                <X size={13} color="#64748b" />
              </button>
            )}
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem' }}>
          <input
            ref={fileRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.gif,.pdf"
            style={{ display: 'none' }}
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading || sending}
            title="Attach a photo or PDF"
            aria-label="Attach file"
            style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
          >
            <Paperclip size={18} color="#475569" />
          </button>
          <textarea
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message... (Enter to send, Shift+Enter for new line)"
            maxLength={4000}
            style={{ flex: 1, resize: 'none', minHeight: '40px', maxHeight: '120px', padding: '0.55rem 0.75rem', fontSize: '0.875rem', boxSizing: 'border-box', fontFamily: 'inherit' }}
          />
          <button
            onClick={handleSend}
            disabled={sending || uploading || (!text.trim() && !attachment)}
            aria-label="Send message"
            style={{
              background: sending || uploading || (!text.trim() && !attachment) ? '#fca5a5' : '#d51e27',
              border: 'none',
              borderRadius: '8px',
              width: '40px',
              height: '40px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            {sending ? <Loader2 size={18} color="#fff" className="spin" /> : <Send size={18} color="#fff" />}
          </button>
        </div>
      </div>
    </>
  );
}

function MessageBubble({ message: m, mine, isOwnUser }) {
  const roleLabel = m.sender_role === 'admin' ? 'Admin' : m.sender_role === 'user' ? 'Marketing' : 'Branch';
  return (
    <div style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '78%', display: 'flex', flexDirection: 'column', alignItems: mine ? 'flex-end' : 'flex-start' }}>
      {!isOwnUser && (
        <div style={{ fontSize: '0.68rem', color: '#64748b', margin: '0 0.35rem 0.15rem', fontWeight: 600 }}>
          {m.sender_name} · {roleLabel}
        </div>
      )}
      <div
        style={{
          background: mine ? '#d51e27' : '#ffffff',
          color: mine ? '#ffffff' : '#0f172a',
          border: mine ? 'none' : '1px solid #e2e8f0',
          borderRadius: mine ? '12px 12px 4px 12px' : '12px 12px 12px 4px',
          padding: '0.5rem 0.75rem',
          fontSize: '0.86rem',
          lineHeight: 1.45,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
        }}
      >
        {m.attachment_url && (
          isImageUrl(m.attachment_url) ? (
            <a href={m.attachment_url} target="_blank" rel="noopener noreferrer" style={{ display: 'block', marginBottom: m.body ? '0.4rem' : 0 }}>
              <img src={m.attachment_url} alt={m.attachment_name || 'Attachment'} style={{ maxWidth: '220px', maxHeight: '220px', borderRadius: '8px', display: 'block' }} />
            </a>
          ) : (
            <a
              href={m.attachment_url}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                marginBottom: m.body ? '0.4rem' : 0,
                padding: '0.4rem 0.55rem',
                borderRadius: '6px',
                background: mine ? 'rgba(255,255,255,0.18)' : '#f1f5f9',
                color: 'inherit',
                textDecoration: 'none',
                fontWeight: 600,
                fontSize: '0.8rem'
              }}
            >
              <FileText size={15} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.attachment_name || 'Attachment'}</span>
            </a>
          )
        )}
        {m.body}
      </div>
      <div style={{ fontSize: '0.64rem', color: '#94a3b8', margin: '0.15rem 0.35rem 0.25rem' }}>{formatTime(m.created_at)}</div>
    </div>
  );
}

function EmptyState({ icon, title, text }) {
  return (
    <div style={{ margin: 'auto', textAlign: 'center', color: '#64748b', padding: '2rem', maxWidth: '340px' }}>
      <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: '#fee2e2', color: '#d51e27', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.75rem' }}>
        {icon}
      </div>
      <h3 style={{ margin: '0 0 0.35rem', fontSize: '1.05rem', color: '#1e293b' }}>{title}</h3>
      <p style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.5 }}>{text}</p>
    </div>
  );
}
