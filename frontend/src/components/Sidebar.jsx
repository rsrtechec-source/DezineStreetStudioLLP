import React from 'react';
import {
  LayoutDashboard,
  Building2,
  FolderKanban,
  Compass,
  Box,
  Layers,
  Calculator,
  FileSpreadsheet,
  FileText,
  CreditCard,
  FolderOpen,
  CheckSquare,
  MessageSquare,
  Bot,
  LifeBuoy,
  Users,
  UserPlus,
  Truck,
  Package,
  ShoppingCart,
  Receipt,
  BarChart3,
  Settings,
  Shield,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Wand2,
  X
} from 'lucide-react';

export default function Sidebar({
  activeNav,
  setActiveNav,
  user,
  onLogout,
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen
}) {
  const isCustomer = user?.role === 'CUSTOMER';

  const customerSections = [
    {
      title: 'RESIDENCE',
      items: [
        { id: 'Overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'My Properties', label: 'My Properties', icon: Building2 },
        { id: 'My Projects', label: 'My Projects', icon: FolderKanban },
        { id: 'Requirement Wizard', label: 'New Project Wizard', icon: Wand2 }
      ]
    },
    {
      title: 'DESIGN STUDIO',
      items: [
        { id: '2D Designer', label: '2D Floor Planner', icon: Compass },
        { id: '3D Visualization', label: '3D Visualization', icon: Box },
        { id: 'Materials', label: 'Materials Catalogue', icon: Layers }
      ]
    },
    {
      title: 'ESTIMATION & COMMERCIAL',
      items: [
        { id: 'BOQ & BOM', label: 'My BOM & BOQ', icon: Calculator },
        { id: 'Proposals', label: 'Proposals & Quotes', icon: FileText },
        { id: 'Payments', label: 'Payments & Invoices', icon: CreditCard }
      ]
    },
    {
      title: 'EXECUTION & SUPPORT',
      items: [
        { id: 'Project Tracking', label: 'Project Tracking', icon: CheckSquare },
        { id: 'Documents', label: 'Documents', icon: FolderOpen },
        { id: 'AI Assistant', label: 'AI Design Assistant', icon: Bot },
        { id: 'Support', label: 'Support & Messages', icon: LifeBuoy },
        { id: 'Profile', label: 'My Profile', icon: Settings }
      ]
    }
  ];

  const adminSections = [
    {
      title: 'EXECUTIVE',
      items: [
        { id: 'Overview', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'Analytics', label: 'Reports & Analytics', icon: BarChart3 }
      ]
    },
    {
      title: 'CRM & CLIENTS',
      items: [
        { id: 'Leads', label: 'CRM / Leads', icon: UserPlus },
        { id: 'Customers', label: 'Customers', icon: Users },
        { id: 'Properties', label: 'Properties', icon: Building2 }
      ]
    },
    {
      title: 'PROJECTS & STUDIO',
      items: [
        { id: 'Projects', label: 'All Projects', icon: FolderKanban },
        { id: '2D Designer', label: '2D Design Studio', icon: Compass },
        { id: '3D Visualization', label: '3D Visualization', icon: Box },
        { id: 'Materials', label: 'Materials Catalogue', icon: Layers }
      ]
    },
    {
      title: 'ESTIMATION & PROPOSALS',
      items: [
        { id: 'BOQ & BOM', label: 'BOQ / BOM & Costing', icon: Calculator },
        { id: 'Proposals', label: 'Proposals & Quotes', icon: FileText }
      ]
    },
    {
      title: 'OPERATIONS & FINANCE',
      items: [
        { id: 'Project Tracking', label: 'Execution & Tasks', icon: CheckSquare },
        { id: 'Procurement', label: 'Vendors & POs', icon: ShoppingCart },
        { id: 'Payments', label: 'Finance & Invoices', icon: Receipt },
        { id: 'Support', label: 'Client Tickets', icon: MessageSquare }
      ]
    },
    {
      title: 'INTELLIGENCE & ADMIN',
      items: [
        { id: 'AI Assistant', label: 'AI Studio Assistant', icon: Bot },
        { id: 'Users & Roles', label: 'Users & Roles', icon: Shield },
        { id: 'Audit Logs', label: 'Audit Logs', icon: ClipboardList },
        { id: 'Settings', label: 'System Settings', icon: Settings }
      ]
    }
  ];

  const sections = isCustomer ? customerSections : adminSections;

  const handleSelect = (id) => {
    setActiveNav(id);
    if (setMobileOpen) setMobileOpen(false);
  };

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
      <div className="sidebar-header">
        <div className="brand-badge" onClick={() => handleSelect('Overview')}>
          <div className="brand-logo-icon">
            <Building2 size={18} />
          </div>
          {!collapsed && (
            <div>
              <div className="brand-title">AURA INTERIORS</div>
              <span className="brand-sub">{isCustomer ? 'Client Concierge' : 'Studio ERP'}</span>
            </div>
          )}
        </div>

        <button
          className="btn-icon"
          style={{ width: 28, height: 28, border: 'none', background: 'rgba(255,255,255,0.08)', color: '#E8E5DE' }}
          onClick={() => (mobileOpen ? setMobileOpen(false) : setCollapsed(!collapsed))}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {mobileOpen ? <X size={15} /> : collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>
      </div>

      <nav className="sidebar-nav">
        {sections.map((sec) => (
          <div key={sec.title}>
            {!collapsed && <div className="nav-section-title">{sec.title}</div>}
            {sec.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => handleSelect(item.id)}
                  title={collapsed ? item.label : undefined}
                >
                  <Icon size={17} />
                  {!collapsed && <span>{item.label}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="user-avatar-sm">{user?.name?.[0]?.toUpperCase() || 'U'}</div>
        {!collapsed && (
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#FFF', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.name}
            </div>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--bronze)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              {user?.role?.replace(/_/g, ' ')}
            </div>
          </div>
        )}
        <button
          className="btn-icon"
          style={{ width: 30, height: 30, border: 'none', background: 'transparent', color: '#B8A995' }}
          onClick={onLogout}
          title="Sign out"
        >
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  );
}
