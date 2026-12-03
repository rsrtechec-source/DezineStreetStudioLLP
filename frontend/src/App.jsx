import React, { useState, useEffect } from 'react';
import './styles/theme.css';
import { Bot } from 'lucide-react';
import Sidebar from './components/Sidebar';
import TopNav from './components/TopNav';
import CommandPalette from './components/CommandPalette';
import { ToastNotification } from './components/UI';
import { CreateProjectModal, AddCustomerModal, NotificationDrawer } from './components/Modals';

import PublicWebsite from './pages/PublicWebsite';
import AdminDashboard from './pages/AdminDashboard';
import CustomerDashboard from './pages/CustomerDashboard';
import ProjectWorkspace from './pages/ProjectWorkspace';
import DesignStudioPage from './pages/DesignStudioPage';
import MaterialsPage from './pages/MaterialsPage';
import BoqBomPage from './pages/BoqBomPage';
import ProposalsPage from './pages/ProposalsPage';
import RequirementWizardPage from './pages/RequirementWizardPage';
import CustomersPage from './pages/CustomersPage';
import AnalyticsPage from './pages/AnalyticsPage';
import AIAssistantPage from './pages/AIAssistantPage';
import { LeadsCrmPage, FollowUpsPage, SiteVisitsPage } from './pages/CrmPages';
import WorkOrdersPage from './pages/WorkOrdersPage';
import { VendorsPage, SuppliersPage } from './pages/PartnersPage';
import { LabourWorkersPage, AttendancePage, LabourAllocationPage, WageManagementPage } from './pages/LabourPage';
import { DesignApprovalsPage, DailyReportsPage, QualitySafetyPage, WorkExecutionPage } from './pages/SiteOperationsPage';
import { PurchaseRequestsPage, GoodsReceiptNotesPage, InventoryTransactionsPage } from './pages/ProcurementSuitePage';
import FinanceSuitePage from './pages/FinanceSuitePage';
import ReportsPage from './pages/ReportsPage';
import EmployeesPage from './pages/EmployeesPage';
import {
  PropertiesPage,
  ProcurementPage,
  FinancePage,
  ExecutionTasksPage,
  DocumentsPage,
  SupportPage,
  UsersRolesPage,
  AuditLogsPage,
  SettingsPage
} from './pages/OperationsPages';

const API = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:4000' : '');

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user') || 'null'));
  const [currentPath, setCurrentPath] = useState(window.location.pathname || '/');
  const [showPublicSite, setShowPublicSite] = useState(!localStorage.getItem('token'));

  const [activeNav, setActiveNav] = useState('Overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [data, setData] = useState({ metrics: {}, charts: {}, projects: [], properties: [], lowStockMaterials: [], auditLogs: [] });
  const [materials, setMaterials] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);
  const [activeProjectFull, setActiveProjectFull] = useState(null);

  const [isCreateProjOpen, setIsCreateProjOpen] = useState(false);
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isAiFloatOpen, setIsAiFloatOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  async function api(path, opts = {}) {
    const res = await fetch(API + path, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(opts.headers || {})
      }
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Request failed');
    return json;
  }

  async function loadWorkspace() {
    if (!token) return;
    try {
      const [dash, mats, notifs] = await Promise.all([
        api('/api/dashboard'),
        api('/api/materials'),
        api('/api/notifications')
      ]);
      setData(dash);
      setMaterials(mats);
      setNotifications(notifs);

      if (user?.role !== 'CUSTOMER') {
        const custs = await api('/api/customers').catch(() => []);
        setCustomers(custs);
      }

      const targetProj = selectedProject
        ? dash.projects.find((p) => p.id === selectedProject.id) || dash.projects[0]
        : dash.projects[0];

      if (targetProj) {
        setSelectedProject(targetProj);
        const full = await api(`/api/projects/${targetProj.id}`).catch(() => targetProj);
        setActiveProjectFull(full);
      }
    } catch (err) {
      if (err.message.toLowerCase().includes('token') || err.message.toLowerCase().includes('session')) {
        handleLogout();
      }
    }
  }

  useEffect(() => {
    if (token) loadWorkspace();
  }, [token, user?.id]);

  // Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pushPath = (path) => {
    setCurrentPath(path);
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  };

  useEffect(() => {
    const onPop = () => {
      const p = window.location.pathname || '/';
      setCurrentPath(p);
      if (['/', '/gallery', '/packages', '/about', '/contact', '/auth', '/login', '/register', '/forgot-password', '/admin/login'].includes(p)) {
        setShowPublicSite(true);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const getLandingNavForRole = (role) => {
    switch (role) {
      case 'SALES_EXECUTIVE': return 'Leads';
      case 'DESIGNER': return '2D Designer';
      case 'PROJECT_MANAGER': return 'Project Tracking';
      case 'SITE_SUPERVISOR': return 'Daily Site Reports';
      case 'ESTIMATOR': return 'BOQ & BOM';
      case 'FINANCE_MANAGER':
      case 'FINANCE': return 'Payments';
      case 'PROCUREMENT_MANAGER':
      case 'PROCUREMENT': return 'Purchase Requests';
      case 'LABOUR_MANAGER': return 'Labour Management';
      default: return 'Overview';
    }
  };

  const handleAuthSuccess = (newToken, newUser) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    setSelectedProject(null);
    setActiveProjectFull(null);
    const landingNav = getLandingNavForRole(newUser?.role);
    setActiveNav(landingNav);
    setShowPublicSite(false);
    pushPath(newUser?.role === 'CUSTOMER' ? '/customer/dashboard' : '/admin/dashboard');
  };

  function handleLogout() {
    const wasAdmin = user?.role && user.role !== 'CUSTOMER';
    localStorage.clear();
    setToken('');
    setUser(null);
    setSelectedProject(null);
    setActiveProjectFull(null);
    setShowPublicSite(true);
    pushPath(wasAdmin ? '/admin/login' : '/login');
  }

  async function handleCreateProject(projData) {
    try {
      const created = await api('/api/projects', { method: 'POST', body: JSON.stringify(projData) });
      notify(`Project ${created.projectNumber} created.`);
      await loadWorkspace();
      setSelectedProject(created);
      setActiveNav('Project workspace');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleCreateCustomer(custData) {
    try {
      await api('/api/customers', { method: 'POST', body: JSON.stringify(custData) });
      notify(`Customer ${custData.name} registered.`);
      loadWorkspace();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  const openProjectWorkspace = async (proj) => {
    setSelectedProject(proj);
    setActiveNav('Project workspace');
    try {
      setActiveProjectFull(await api(`/api/projects/${proj.id}`));
    } catch {}
  };

  const selectTopProject = async (proj) => {
    setSelectedProject(proj);
    try {
      setActiveProjectFull(await api(`/api/projects/${proj.id}`));
    } catch {}
  };

  const markNotificationsRead = async () => {
    await api('/api/notifications/read-all', { method: 'PATCH', body: '{}' }).catch(() => {});
    setNotifications((n) => n.map((x) => ({ ...x, isRead: true })));
  };

  // Public Website or Separate Auth Portals
  if (!token || showPublicSite) {
    return (
      <PublicWebsite
        API={API}
        onAuthSuccess={handleAuthSuccess}
        initialPath={currentPath}
        onNavigatePath={pushPath}
      />
    );
  }

  const isCustomer = user?.role === 'CUSTOMER';
  const currentFull = activeProjectFull || selectedProject;
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="app-container">
      <Sidebar
        activeNav={activeNav}
        setActiveNav={setActiveNav}
        user={user}
        onLogout={handleLogout}
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        setMobileOpen={setMobileMenuOpen}
      />

      <div className={`main-content ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <TopNav
          activeNav={activeNav}
          selectedProject={selectedProject}
          projects={data.projects}
          onSelectProject={selectTopProject}
          user={user}
          onOpenProfile={() => setActiveNav(isCustomer ? 'Profile' : 'Settings')}
          onOpenCommand={() => setIsCommandOpen(true)}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
          unreadCount={unreadCount}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenPublicSite={() => { setShowPublicSite(true); pushPath('/'); }}
          onLogout={handleLogout}
        />

        <main className="page-body">
          {activeNav === 'Overview' && (
            isCustomer ? (
              <CustomerDashboard user={user} data={data} onOpenProject={openProjectWorkspace} onNavigate={setActiveNav} />
            ) : (
              <AdminDashboard
                data={data}
                user={user}
                api={api}
                onOpenProject={openProjectWorkspace}
                onOpenCreateProject={() => setIsCreateProjOpen(true)}
                onOpenCreateCustomer={() => setIsAddCustomerOpen(true)}
                onNavigate={setActiveNav}
                onRefresh={loadWorkspace}
              />
            )
          )}

          {(activeNav === 'Projects' || activeNav === 'My Projects') && (
            isCustomer ? (
              <CustomerDashboard user={user} data={data} onOpenProject={openProjectWorkspace} onNavigate={setActiveNav} />
            ) : (
              <AdminDashboard
                data={data}
                user={user}
                api={api}
                onOpenProject={openProjectWorkspace}
                onOpenCreateProject={() => setIsCreateProjOpen(true)}
                onOpenCreateCustomer={() => setIsAddCustomerOpen(true)}
                onNavigate={setActiveNav}
                onRefresh={loadWorkspace}
              />
            )
          )}

          {activeNav === 'Project workspace' && selectedProject && (
            <ProjectWorkspace
              project={currentFull}
              user={user}
              api={api}
              onBack={() => setActiveNav('Overview')}
              onRefreshParent={loadWorkspace}
              notify={notify}
            />
          )}

          {(activeNav === 'My Properties' || activeNav === 'Properties') && (
            <PropertiesPage properties={data.properties} customers={customers} user={user} api={api} onRefresh={loadWorkspace} notify={notify} />
          )}

          {activeNav === 'Requirement Wizard' && (
            <RequirementWizardPage
              properties={data.properties}
              customers={customers}
              user={user}
              api={api}
              notify={notify}
              onComplete={async (created) => {
                await loadWorkspace();
                openProjectWorkspace(created);
              }}
            />
          )}

          {activeNav === '2D Designer' && (
            <DesignStudioPage activeProject={currentFull} initialMode="2D" api={api} notify={notify} onNavigate={setActiveNav} />
          )}

          {activeNav === '3D Visualization' && (
            <DesignStudioPage activeProject={currentFull} initialMode="3D" api={api} notify={notify} onNavigate={setActiveNav} />
          )}

          {activeNav === 'Materials' && (
            <MaterialsPage materials={materials} activeProject={selectedProject} user={user} api={api} onRefresh={loadWorkspace} notify={notify} />
          )}

          {activeNav === 'BOQ & BOM' && (
            <BoqBomPage project={currentFull} estimates={currentFull?.estimates || []} user={user} api={api} onRefresh={loadWorkspace} notify={notify} />
          )}

          {activeNav === 'Proposals' && (
            <ProposalsPage project={currentFull} projects={data.projects} proposals={currentFull?.proposals || []} estimates={currentFull?.estimates || []} user={user} api={api} onRefresh={loadWorkspace} notify={notify} onNavigate={setActiveNav} />
          )}

          {activeNav === 'Work Orders' && (
            <WorkOrdersPage projects={data.projects} user={user} api={api} notify={notify} onRefresh={loadWorkspace} />
          )}

          {activeNav === 'Design Approvals' && (
            <DesignApprovalsPage user={user} api={api} notify={notify} onRefresh={loadWorkspace} />
          )}

          {activeNav === 'Daily Site Reports' && (
            <DailyReportsPage projects={data.projects} api={api} notify={notify} onRefresh={loadWorkspace} />
          )}

          {activeNav === 'Project Tracking' && (
            <ExecutionTasksPage project={currentFull} tasks={currentFull?.tasks || []} user={user} api={api} onRefresh={loadWorkspace} notify={notify} />
          )}

          {activeNav === 'Work Execution' && !isCustomer && (
            <WorkExecutionPage projects={data.projects} api={api} notify={notify} onRefresh={loadWorkspace} />
          )}

          {activeNav === 'Quality & Safety' && !isCustomer && (
            <QualitySafetyPage projects={data.projects} api={api} notify={notify} />
          )}

          {activeNav === 'Documents' && (
            <DocumentsPage project={currentFull} documents={currentFull?.documents || []} api={api} onRefresh={loadWorkspace} notify={notify} />
          )}

          {activeNav === 'Payments' && (
            isCustomer
              ? <FinancePage user={user} projects={data.projects} api={api} notify={notify} onRefresh={loadWorkspace} />
              : <FinanceSuitePage initialSection="Customer Payments" projects={data.projects} api={api} notify={notify} onRefresh={loadWorkspace} />
          )}

          {['Supplier Payments', 'Vendor Payments', 'Labour Payments', 'Expenses'].includes(activeNav) && !isCustomer && (
            <FinanceSuitePage initialSection={activeNav} projects={data.projects} api={api} notify={notify} onRefresh={loadWorkspace} />
          )}

          {activeNav === 'Support' && (
            <SupportPage user={user} projects={data.projects} api={api} notify={notify} />
          )}

          {activeNav === 'AI Assistant' && (
            <AIAssistantPage user={user} projects={data.projects} api={api} />
          )}

          {activeNav === 'Leads' && !isCustomer && (
            <LeadsCrmPage api={api} notify={notify} onRefresh={loadWorkspace} />
          )}

          {activeNav === 'Follow-ups' && !isCustomer && (
            <FollowUpsPage api={api} notify={notify} />
          )}

          {activeNav === 'Site Visits' && !isCustomer && (
            <SiteVisitsPage projects={data.projects} api={api} notify={notify} />
          )}

          {activeNav === 'Customers' && !isCustomer && (
            <CustomersPage
              customers={customers}
              onOpenAddCustomer={() => setIsAddCustomerOpen(true)}
              onOpenProject={openProjectWorkspace}
              api={api}
              notify={notify}
              onRefresh={loadWorkspace}
            />
          )}

          {activeNav === 'Suppliers' && !isCustomer && (
            <SuppliersPage projects={data.projects} api={api} notify={notify} />
          )}

          {activeNav === 'Vendors' && !isCustomer && (
            <VendorsPage projects={data.projects} api={api} notify={notify} />
          )}

          {activeNav === 'Purchase Requests' && !isCustomer && (
            <PurchaseRequestsPage projects={data.projects} materials={materials} api={api} notify={notify} onRefresh={loadWorkspace} />
          )}

          {activeNav === 'Procurement' && !isCustomer && (
            <ProcurementPage projects={data.projects} materials={materials} api={api} notify={notify} onRefresh={loadWorkspace} />
          )}

          {activeNav === 'Goods Receipt Notes' && !isCustomer && (
            <GoodsReceiptNotesPage api={api} notify={notify} onRefresh={loadWorkspace} />
          )}

          {activeNav === 'Inventory' && !isCustomer && (
            <InventoryTransactionsPage projects={data.projects} materials={materials} api={api} notify={notify} onRefresh={loadWorkspace} />
          )}

          {activeNav === 'Labour Management' && !isCustomer && (
            <LabourWorkersPage api={api} notify={notify} />
          )}

          {activeNav === 'Attendance' && !isCustomer && (
            <AttendancePage projects={data.projects} api={api} notify={notify} />
          )}

          {activeNav === 'Labour Allocation' && !isCustomer && (
            <LabourAllocationPage projects={data.projects} api={api} notify={notify} />
          )}

          {activeNav === 'Wage Management' && !isCustomer && (
            <WageManagementPage projects={data.projects} api={api} notify={notify} />
          )}

          {activeNav === 'Analytics' && !isCustomer && (
            <AnalyticsPage data={data} />
          )}

          {activeNav === 'Reports' && !isCustomer && (
            <ReportsPage api={api} notify={notify} />
          )}

          {activeNav === 'Employees' && !isCustomer && (
            <EmployeesPage api={api} notify={notify} />
          )}

          {activeNav === 'Users & Roles' && !isCustomer && (
            <UsersRolesPage api={api} notify={notify} />
          )}

          {activeNav === 'Audit Logs' && !isCustomer && (
            <AuditLogsPage api={api} />
          )}

          {(activeNav === 'Settings' || activeNav === 'Profile') && (
            <SettingsPage user={user} api={api} notify={notify} />
          )}
        </main>
      </div>

      {/* Floating AI Assistant Trigger */}
      {activeNav !== 'AI Assistant' && (
        <button
          className="btn btn-primary no-print"
          onClick={() => setIsAiFloatOpen(!isAiFloatOpen)}
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 80,
            borderRadius: 999,
            height: 46,
            padding: '0 18px',
            boxShadow: 'var(--shadow-lg)'
          }}
        >
          <Bot size={18} color="#FF9D25" /> DEZINE AI
        </button>
      )}

      {isAiFloatOpen && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            bottom: 82,
            right: 24,
            width: 'min(410px, 92vw)',
            height: 520,
            borderRadius: 16,
            overflow: 'hidden',
            boxShadow: 'var(--shadow-lg)',
            border: '1px solid var(--border-strong)',
            zIndex: 90,
            background: 'var(--white)'
          }}
        >
          <AIAssistantPage user={user} projects={data.projects} api={api} compact onClose={() => setIsAiFloatOpen(false)} />
        </div>
      )}

      {/* Global Modals & Drawers */}
      <CreateProjectModal
        isOpen={isCreateProjOpen}
        onClose={() => setIsCreateProjOpen(false)}
        onSubmit={handleCreateProject}
        customers={customers}
        properties={data.properties}
        currentRole={user?.role}
        currentUserId={user?.id}
      />

      <AddCustomerModal
        isOpen={isAddCustomerOpen}
        onClose={() => setIsAddCustomerOpen(false)}
        onSubmit={handleCreateCustomer}
      />

      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        onNavigate={(tab, proj) => {
          if (proj) openProjectWorkspace(proj);
          else setActiveNav(tab);
        }}
        projects={data.projects}
        onOpenNewProject={() => setIsCreateProjOpen(true)}
      />

      <NotificationDrawer
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onMarkAllRead={markNotificationsRead}
      />

      <ToastNotification toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
