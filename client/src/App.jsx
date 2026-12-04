import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Login from './components/Login';
import DashboardAdmin from './components/DashboardAdmin';
import DashboardBranch from './components/DashboardBranch';
import CalendarView from './components/CalendarView';
import BranchesManagement from './components/BranchesManagement';
import SizesTypesManagement from './components/SizesTypesManagement';
import ReportsView from './components/ReportsView';
import UsersSettingsView from './components/UsersSettingsView';
import PrivateLabelView, { LEAFLET_CONFIG } from './components/PrivateLabelView';
import MessagesView from './components/MessagesView';
import IssueItemModal from './components/IssueItemModal';
import ItemDetailModal from './components/ItemDetailModal';

import {
  getToken,
  setToken,
  getStoredUser,
  setStoredUser,
  authApi,
  messagesApi,
  SESSION_EXPIRED_EVENT,
  clearApiCache,
  prefetchCommonData
} from './services/api';

export default function App() {
  const [token, setSessionToken] = useState(getToken());
  const [user, setUser] = useState(getStoredUser());
  const [activeTab, setActiveTab] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Modals state
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [loginNotice, setLoginNotice] = useState('');

  const refreshUnreadMessages = useCallback(() => {
    if (!getToken()) return;
    messagesApi.getUnreadCount()
      .then((res) => setUnreadMessages(res.unread || 0))
      .catch(() => {});
  }, []);

  // Sidebar unread badge: refresh on login and every 20s while the tab is visible
  useEffect(() => {
    if (!token || !user) return undefined;
    refreshUnreadMessages();
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') refreshUnreadMessages();
    }, 20000);
    return () => clearInterval(id);
  }, [token, user, refreshUnreadMessages]);

  // Any API call that finds the saved login expired sends us back to the login screen
  useEffect(() => {
    const onExpired = (e) => {
      setSessionToken(null);
      setUser(null);
      setActiveTab('dashboard');
      setLoginNotice(e.detail || 'Your session has expired. Please sign in again.');
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  // Check the saved login when the app opens (an expired one triggers the event above)
  useEffect(() => {
    if (!token) return;
    if (user) prefetchCommonData(user);
    authApi.getMe().then(res => {
      setUser(res.user);
      setStoredUser(res.user);
    }).catch(() => {
      // Network/server errors keep the user signed in; 401s are handled by the event listener
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLoginSuccess = (newToken, newUser) => {
    clearApiCache();
    setToken(newToken);
    setStoredUser(newUser);
    setSessionToken(newToken);
    setUser(newUser);
    setLoginNotice('');
    setActiveTab('dashboard');
    prefetchCommonData(newUser);
  };

  const handleLogout = () => {
    clearApiCache();
    setToken(null);
    setStoredUser(null);
    setSessionToken(null);
    setUser(null);
    setLoginNotice('');
    setActiveTab('dashboard');
  };

  if (!token || !user) {
    return <Login onLoginSuccess={handleLoginSuccess} notice={loginNotice} />;
  }

  const isBranch = user.role === 'branch';

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Top Brand Navbar */}
      <Navbar
        user={user}
        onLogout={handleLogout}
        onOpenIssueModal={() => setShowIssueModal(true)}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onToggleSidebar={() => setSidebarOpen(prev => !prev)}
      />

      {/* App Body: Sidebar + Main Content Area */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', position: 'relative' }}>
        <Sidebar
          user={user}
          activeTab={activeTab}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          unreadMessages={unreadMessages}
          setActiveTab={(tab) => {
            setSidebarOpen(false);
            if (tab === 'issue-item') {
              setShowIssueModal(true);
            } else {
              setActiveTab(tab);
            }
          }}
        />

        <main
          className="app-main-content"
          style={{ flex: 1, padding: '1.6rem 1.75rem 2rem', overflowY: 'auto', maxHeight: 'calc(100vh - 66px - 0.75rem)', minWidth: 0 }}
        >
          {/* Main views rendering */}
          {activeTab === 'dashboard' && (
            isBranch ? (
              <DashboardBranch
                key={`branch-${user.id}-${refreshTrigger}`}
                user={user}
                searchQuery={searchQuery}
                onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
              />
            ) : (
              <DashboardAdmin
                key={`admin-${user.id}-${refreshTrigger}`}
                searchQuery={searchQuery}
                onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
                onOpenIssueModal={() => setShowIssueModal(true)}
              />
            )
          )}

          {(activeTab === 'calendar' || activeTab === 'my-calendar') && (
            <CalendarView
              key={`cal-${user.id}-${refreshTrigger}`}
              user={user}
              searchQuery={searchQuery}
              onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
              onOpenIssueModal={() => setShowIssueModal(true)}
            />
          )}

          {activeTab === 'my-items' && isBranch && (
            <DashboardBranch
              key={`myitems-${user.id}-${refreshTrigger}`}
              user={user}
              searchQuery={searchQuery}
              onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
            />
          )}

          {activeTab === 'branches' && (
            <BranchesManagement
              key={`branches-${refreshTrigger}`}
              user={user}
              searchQuery={searchQuery}
            />
          )}

          {activeTab === 'private-labels' && (
            <PrivateLabelView
              key={`private-labels-${refreshTrigger}`}
              user={user}
              searchQuery={searchQuery}
            />
          )}

          {activeTab === 'leaflets' && (
            <PrivateLabelView
              key={`leaflets-${refreshTrigger}`}
              user={user}
              searchQuery={searchQuery}
              config={LEAFLET_CONFIG}
            />
          )}

          {activeTab === 'messages' && (
            <MessagesView
              user={user}
              searchQuery={searchQuery}
              onUnreadChange={refreshUnreadMessages}
            />
          )}

          {activeTab === 'sizes-types' && (
            <SizesTypesManagement
              key={`sizes-${refreshTrigger}`}
              user={user}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              key={`reports-${refreshTrigger}`}
              user={user}
              onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
            />
          )}

          {(activeTab === 'users' || activeTab === 'settings') && (
            <UsersSettingsView
              key={`settings-${refreshTrigger}`}
              user={user}
            />
          )}
        </main>
      </div>

      {/* Issue Item Modal (Admin) */}
      {showIssueModal && (
        <IssueItemModal
          onClose={() => setShowIssueModal(false)}
          onSuccess={() => {
            setRefreshTrigger(prev => prev + 1);
          }}
        />
      )}

      {/* Item Detail & Confirm/Problem Modal */}
      {selectedIssueId && (
        <ItemDetailModal
          issueId={selectedIssueId}
          user={user}
          onClose={() => setSelectedIssueId(null)}
          onRefresh={() => {
            setRefreshTrigger(prev => prev + 1);
          }}
        />
      )}
    </div>
  );
}
