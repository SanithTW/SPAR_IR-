import React from 'react';
import {
  LayoutDashboard,
  Calendar,
  PlusCircle,
  Building2,
  Layers,
  FileSpreadsheet,
  Users,
  Settings,
  PackageCheck,
  Store,
  Tag,
  Newspaper,
  MessageSquare,
  X
} from 'lucide-react';

const LEGEND = [
  { color: '#94a3b8', label: 'Pending' },
  { color: '#2563eb', label: 'Issued' },
  { color: '#16a34a', label: 'Received' },
  { color: '#dc2626', label: 'Problem / Overdue' }
];

export default function Sidebar({ user, activeTab, setActiveTab, isOpen = false, onClose, unreadMessages = 0 }) {
  const isAdmin = user?.role === 'admin';
  const isBranch = user?.role === 'branch';

  // Grouped navigation: each group renders under a small caption
  const groups = [];

  if (isBranch) {
    groups.push({
      title: 'My Branch',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'my-calendar', label: 'My Calendar', icon: Calendar },
        { id: 'my-items', label: 'My Items', icon: PackageCheck }
      ]
    });
    groups.push({
      title: 'Resources',
      items: [
        { id: 'private-labels', label: 'Private Label', icon: Tag },
        { id: 'leaflets', label: 'Leaflets', icon: Newspaper },
        { id: 'messages', label: 'Messages', icon: MessageSquare }
      ]
    });
  } else {
    const work = [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'calendar', label: 'Calendar', icon: Calendar }
    ];
    if (isAdmin) work.push({ id: 'issue-item', label: 'Issue Items', icon: PlusCircle });
    work.push({ id: 'branches', label: 'Branches', icon: Building2 });
    work.push({ id: 'reports', label: 'Reports', icon: FileSpreadsheet });
    groups.push({ title: 'Workspace', items: work });

    groups.push({
      title: 'Resources',
      items: [
        { id: 'private-labels', label: 'Private Label', icon: Tag },
        { id: 'leaflets', label: 'Leaflets', icon: Newspaper },
        { id: 'messages', label: 'Messages', icon: MessageSquare }
      ]
    });

    if (isAdmin) {
      groups.push({
        title: 'Admin',
        items: [
          { id: 'sizes-types', label: 'Sizes & Types', icon: Layers },
          { id: 'users', label: 'Users', icon: Users },
          { id: 'settings', label: 'Settings', icon: Settings }
        ]
      });
    }
  }

  return (
    <>
      {/* Mobile drawer backdrop */}
      {isOpen && (
        <div
          className="mobile-only sidebar-backdrop"
          onClick={onClose}
        />
      )}

      <aside className={`app-sidebar glass ${isOpen ? 'sidebar-open' : ''}`}>
        {/* Mobile header with close button */}
        <div className="mobile-only" style={{ marginBottom: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.15rem 0.35rem 0.75rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#d51e27', letterSpacing: '0.08em' }}>MENU</span>
            <button onClick={onClose} aria-label="Close menu" className="topbar-icon-btn" style={{ width: '34px', height: '34px' }}>
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Branch account card */}
        {isBranch && (
          <div
            style={{
              margin: '0 0.15rem 1rem',
              padding: '0.85rem',
              background: 'var(--spar-gradient)',
              borderRadius: '18px',
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              color: '#ffffff',
              boxShadow: '0 12px 24px -12px rgba(213, 30, 39, 0.7)'
            }}
          >
            <div style={{ width: '36px', height: '36px', borderRadius: '12px', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Store size={18} />
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: '0.66rem', fontWeight: 700, opacity: 0.85, letterSpacing: '0.06em', textTransform: 'uppercase' }}>Branch Account</div>
              <div style={{ fontSize: '0.86rem', fontWeight: 800, whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {user?.branch_name || user?.name}
              </div>
              {user?.branch_town && (
                <div style={{ fontSize: '0.72rem', opacity: 0.9, fontWeight: 600 }}>{user.branch_town}</div>
              )}
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {groups.map((group) => (
            <div key={group.title}>
              <div style={{ fontSize: '0.66rem', fontWeight: 800, color: '#94a3b8', letterSpacing: '0.1em', textTransform: 'uppercase', padding: '0 0.95rem 0.4rem' }}>
                {group.title}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveTab(item.id);
                        if (onClose) onClose();
                      }}
                      className={`side-nav-item ${isActive ? 'active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      <Icon size={18} />
                      <span style={{ flex: 1 }}>{item.label}</span>
                      {item.id === 'messages' && unreadMessages > 0 && (
                        <span
                          aria-label={`${unreadMessages} unread messages`}
                          style={{
                            minWidth: '20px',
                            height: '20px',
                            padding: '0 6px',
                            borderRadius: '10px',
                            background: isActive ? '#ffffff' : 'var(--spar-gradient)',
                            color: isActive ? '#d51e27' : '#ffffff',
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          {unreadMessages > 99 ? '99+' : unreadMessages}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Status legend */}
        <div
          className="desktop-only"
          style={{
            marginTop: 'auto',
            padding: '0.85rem 0.95rem',
            background: 'rgba(255,255,255,0.6)',
            borderRadius: '16px',
            border: '1px solid rgba(15,23,42,0.05)'
          }}
        >
          <div style={{ fontSize: '0.66rem', color: '#94a3b8', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
            Status Legend
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem 0.5rem', marginTop: '0.55rem' }}>
            {LEGEND.map((l) => (
              <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.72rem', color: '#475569', fontWeight: 600 }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: l.color, flexShrink: 0 }} />
                {l.label}
              </div>
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}
