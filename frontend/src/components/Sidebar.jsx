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
  X,
  PhoneCall,
  MapPin,
  Briefcase,
  HardHat,
  CalendarCheck,
  Award,
  ClipboardCheck,
  ShieldCheck,
  PackageCheck,
  ArrowDownUp,
  DollarSign,
  TrendingUp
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
        { id: 'Design Approvals', label: 'Design Approvals', icon: Award },
        { id: 'Materials', label: 'Materials Catalogue', icon: Layers }
      ]
    },
    {
      title: 'ESTIMATION & COMMERCIAL',
      items: [
        { id: 'BOQ & BOM', label: 'My BOM & BOQ', icon: Calculator },
        { id: 'Proposals', label: 'Quotations & Proposals', icon: FileText },
        { id: 'Work Orders', label: 'Work Orders', icon: Briefcase },
        { id: 'Payments', label: 'Payments & Invoices', icon: CreditCard }
      ]
    },
    {
      title: 'EXECUTION & SUPPORT',
      items: [
        { id: 'Project Tracking', label: 'Project Tracking', icon: CheckSquare },
        { id: 'Daily Site Reports', label: 'Site Updates', icon: ClipboardCheck },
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
        { id: 'Analytics', label: 'Analytics', icon: BarChart3 },
        { id: 'Reports', label: 'Management Reports', icon: TrendingUp }
      ]
    },
    {
      title: 'CRM & SALES',
      items: [
        { id: 'Leads', label: 'Leads Pipeline', icon: UserPlus },
        { id: 'Follow-ups', label: 'Follow-Ups', icon: PhoneCall },
        { id: 'Site Visits', label: 'Site Visits', icon: MapPin },
        { id: 'Customers', label: 'Customers 360', icon: Users },
        { id: 'Properties', label: 'Properties', icon: Building2 }
      ]
    },
    {
      title: 'DESIGN MANAGEMENT',
      items: [
        { id: '2D Designer', label: '2D Planner', icon: Compass },
        { id: '3D Visualization', label: '3D Visualization', icon: Box },
        { id: 'Design Approvals', label: 'Design Approvals', icon: Award },
        { id: 'Materials', label: 'Materials Catalogue', icon: Layers }
      ]
    },
    {
      title: 'COMMERCIAL MANAGEMENT',
      items: [
        { id: 'BOQ & BOM', label: 'Estimates · BOQ & BOM', icon: Calculator },
        { id: 'Proposals', label: 'Quotations', icon: FileText },
        { id: 'Work Orders', label: 'Work Orders', icon: Briefcase }
      ]
    },
    {
      title: 'PROJECT OPERATIONS',
      items: [
        { id: 'Projects', label: 'Projects', icon: FolderKanban },
        { id: 'Work Execution', label: 'Work Execution & Handover', icon: Award },
        { id: 'Project Tracking', label: 'Tasks & Milestones', icon: CheckSquare },
        { id: 'Daily Site Reports', label: 'Daily Site Reports', icon: ClipboardCheck },
        { id: 'Quality & Safety', label: 'Quality & Safety', icon: ShieldCheck }
      ]
    },
    {
      title: 'PROCUREMENT & STORES',
      items: [
        { id: 'Suppliers', label: 'Suppliers', icon: Package },
        { id: 'Vendors', label: 'Vendors & Contractors', icon: Truck },
        { id: 'Purchase Requests', label: 'Purchase Requests', icon: FileSpreadsheet },
        { id: 'Procurement', label: 'Purchase Orders', icon: ShoppingCart },
        { id: 'Goods Receipt Notes', label: 'Goods Receipt Notes', icon: PackageCheck },
        { id: 'Inventory', label: 'Inventory & Site Issue', icon: ArrowDownUp }
      ]
    },
    {
      title: 'WORKFORCE',
      items: [
        { id: 'Labour Management', label: 'Labour Management', icon: HardHat },
        { id: 'Attendance', label: 'Attendance', icon: CalendarCheck },
        { id: 'Labour Allocation', label: 'Labour Allocation', icon: Users },
        { id: 'Wage Management', label: 'Wage Management', icon: DollarSign }
      ]
    },
    {
      title: 'FINANCE',
      items: [
        { id: 'Payments', label: 'Customer Payments', icon: CreditCard },
        { id: 'Supplier Payments', label: 'Supplier Payments', icon: Receipt },
        { id: 'Vendor Payments', label: 'Vendor Payments', icon: Receipt },
        { id: 'Labour Payments', label: 'Labour Payments', icon: DollarSign },
        { id: 'Expenses', label: 'Expenses & Margins', icon: TrendingUp }
      ]
    },
    {
      title: 'ADMINISTRATION',
      items: [
        { id: 'Employees', label: 'Employees', icon: Users },
        { id: 'Users & Roles', label: 'Users & Roles', icon: Shield },
        { id: 'Documents', label: 'Documents', icon: FolderOpen },
        { id: 'Support', label: 'Client Tickets', icon: MessageSquare },
        { id: 'AI Assistant', label: 'AI Studio Assistant', icon: Bot },
        { id: 'Audit Logs', label: 'Audit Logs', icon: ClipboardList },
        { id: 'Settings', label: 'Settings', icon: Settings }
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
