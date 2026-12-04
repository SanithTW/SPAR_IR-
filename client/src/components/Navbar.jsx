import React, { useState, useEffect, useRef } from 'react';
import { Bell, Search, Plus, LogOut, CheckCheck, Menu } from 'lucide-react';
import BrandLogo from './BrandLogo';
import { notificationsApi } from '../services/api';

function initials(name = '') {
  const parts = name.replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
}

export default function Navbar({ user, onLogout, onOpenIssueModal, searchQuery, setSearchQuery, onToggleSidebar }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifs, setShowNotifs] = useState(false);
  const notifRef = useRef(null);

  const fetchNotifs = async () => {
    try {
      const res = await notificationsApi.getAll();
      setNotifications(res.notifications || []);
      setUnreadCount(res.unread_count || 0);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 15000); // refresh notifs every 15s
    return () => clearInterval(interval);
  }, [user]);

  // Close notifications dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotifs(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await notificationsApi.markAllRead();
      fetchNotifs();
    } catch (e) {
      console.error(e);
    }
  };

  const getRoleLabel = (role) => {
    if (role === 'admin') return 'Admin · Marketing';
    if (role === 'user') return 'Marketing / Mgmt';
    return 'IR Branch';
  };

  return (
    <header
      className="app-topbar glass"
      style={{
        height: '66px',
        margin: '0.75rem 1rem 0',
        padding: '0 0.65rem 0 0.75rem',
        borderRadius: '999px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
        position: 'sticky',
        top: '0.75rem',
        zIndex: 50
      }}
    >
      {/* Left: menu (mobile), logo and portal name */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
        <button
          onClick={onToggleSidebar}
          className="mobile-only topbar-icon-btn"
          aria-label="Toggle navigation menu"
        >
          <Menu size={20} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
          <div style={{ borderRadius: '10px', overflow: 'hidden', boxShadow: '0 4px 12px -4px rgba(213, 30, 39, 0.45)', flexShrink: 0 }}>
            <BrandLogo size="normal" />
          </div>
          <div className="desktop-only" style={{ lineHeight: 1.15 }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#64748b' }}>Sri Lanka</div>
            <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.01em' }}>POSM Tracker</div>
          </div>
        </div>
      </div>

      {/* Center: global search */}
      <div
        className="desktop-only"
        style={{ position: 'relative', flex: '0 1 380px', minWidth: '180px' }}
      >
        <Search
          size={16}
          color="#94a3b8"
          style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
        />
        <input
          type="text"
          placeholder="Search branches, campaigns, items..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label="Search"
          style={{
            width: '100%',
            height: '42px',
            padding: '0 1rem 0 2.5rem',
            borderRadius: '999px',
            fontSize: '0.85rem'
          }}
        />
      </div>

      {/* Right: actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexShrink: 0 }}>
        {user?.role === 'admin' && (
          <button
            onClick={onOpenIssueModal}
            className="btn-spar"
            style={{ height: '42px', padding: '0 1.05rem', fontSize: '0.84rem' }}
          >
            <Plus size={17} strokeWidth={2.6} />
            <span className="desktop-only">Issue Item</span>
          </button>
        )}

        {/* Notifications */}
        <div style={{ position: 'relative' }} ref={notifRef}>
          <button
            onClick={() => setShowNotifs(!showNotifs)}
            aria-label="Notifications"
            className="topbar-icon-btn"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: '-3px',
                  right: '-3px',
                  background: 'var(--spar-gradient)',
                  color: '#ffffff',
                  fontSize: '0.66rem',
                  fontWeight: 800,
                  minWidth: '18px',
                  height: '18px',
                  padding: '0 4px',
                  borderRadius: '9px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '2px solid #ffffff'
                }}
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifs && (
            <div
              className="animate-fade-in glass"
              style={{
                position: 'absolute',
                right: 0,
                top: '52px',
                width: '360px',
                maxWidth: 'calc(100vw - 1.5rem)',
                background: 'rgba(255,255,255,0.96)',
                color: '#0f172a',
                borderRadius: '20px',
                overflow: 'hidden',
                zIndex: 100,
                boxShadow: '0 24px 48px -16px rgba(15, 23, 42, 0.3)'
              }}
            >
              <div
                style={{
                  padding: '0.9rem 1.1rem',
                  borderBottom: '1px solid rgba(15,23,42,0.06)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Bell size={16} color="#d51e27" />
                  <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>Notifications</span>
                  {unreadCount > 0 && (
                    <span className="badge badge-problem" style={{ padding: '2px 8px', fontSize: '0.68rem' }}>
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    style={{
                      background: 'transparent',
                      color: '#d51e27',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <CheckCheck size={14} /> Mark all read
                  </button>
                )}
              </div>

              <div style={{ maxHeight: '340px', overflowY: 'auto' }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: '2.25rem 1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
                    No notifications right now
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      style={{
                        padding: '0.8rem 1.1rem',
                        borderBottom: '1px solid rgba(15,23,42,0.04)',
                        background: n.is_read ? 'transparent' : 'rgba(213, 30, 39, 0.05)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.2rem'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.825rem', color: '#1e293b' }}>{n.title}</span>
                        <span style={{ fontSize: '0.68rem', color: '#94a3b8', flexShrink: 0 }}>
                          {n.created_at ? n.created_at.slice(5, 16) : ''}
                        </span>
                      </div>
                      <p style={{ fontSize: '0.775rem', color: '#475569', lineHeight: 1.4 }}>{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User chip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            background: 'rgba(255,255,255,0.85)',
            border: '1px solid rgba(15,23,42,0.07)',
            padding: '0.3rem 0.85rem 0.3rem 0.3rem',
            borderRadius: '999px',
            height: '42px'
          }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #0a8f3f 0%, #006b2c 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '0.74rem',
              flexShrink: 0
            }}
          >
            {initials(user?.name)}
          </div>
          <div className="desktop-only" style={{ textAlign: 'left', lineHeight: 1.2, maxWidth: '170px' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.name || 'User'}
            </div>
            <div style={{ fontSize: '0.68rem', color: '#64748b' }}>{getRoleLabel(user?.role)}</div>
          </div>
        </div>

        <button onClick={onLogout} aria-label="Sign out" title="Sign out" className="topbar-icon-btn">
          <LogOut size={17} />
        </button>
      </div>
    </header>
  );
}
