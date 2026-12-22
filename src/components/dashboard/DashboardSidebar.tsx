import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    LayoutDashboard, Users, Settings, FileText, Calendar as CalendarIcon, Wallet,
    Briefcase, FileBarChart, Table2, Unplug, ChevronDown, LogOut, LucideIcon, Pin, PinOff, X
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import useAuthStore from '../../store/useAuthStore';
import useWorkspaceStore from '../../store/useWorkspaceStore';
import { hasAnyPermission, canAccessPendingApproval } from '../../utils/permission.util';
import BrandLogo from '../BrandLogo';
import WorkspaceBrandMenu from './WorkspaceBrandMenu';

interface SubMenuItem {
    label: string;
    path: string;
    requiredPermissions?: string[];
    moduleKey?: string;
}

interface SidebarItem {
    icon: LucideIcon;
    label: string;
    path?: string;
    subItems?: SubMenuItem[];
    requiredPermissions?: string[];
    moduleKey?: string;
}

interface SidebarSection {
    title: string;
    items: SidebarItem[];
}

const sidebarMenus: SidebarSection[] = [
    {
        title: 'Main',
        items: [
            { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard', moduleKey: 'DASHBOARD' },
            { icon: CalendarIcon, label: 'Attendance', path: '/attendance', requiredPermissions: ['view_attendance', 'mark_attendance'], moduleKey: 'ATTENDANCE' }
        ]
    },
    {
        title: 'Management',
        items: [
            {
                icon: Users, label: 'Admin Management', moduleKey: 'ADMIN_MANAGEMENT',
                subItems: [
                    { label: 'Users', path: '/admin/users', requiredPermissions: ['USERS_VIEW', 'ASSIGNED_USERS_VIEW'] },
                    { label: 'Roles', path: '/admin/roles', requiredPermissions: ['ROLES_VIEW'] },
                    { label: 'Departments', path: '/admin/departments', requiredPermissions: ['DEPARTMENTS_VIEW'] },
                    { label: 'Organization Chart', path: '/admin/organisation-chart', requiredPermissions: ['USERS_VIEW', 'ASSIGNED_USERS_VIEW', 'DEPARTMENTS_VIEW'] },
                    { label: 'Roster Sheet', path: '/admin/roster', requiredPermissions: ['USERS_VIEW', 'ASSIGNED_USERS_VIEW', 'SYSTEM_CONFIG'] },
                    {
                        label: 'Location Tracker',
                        path: '/location-tracker',
                        requiredPermissions: [
                            'LOCATION_TRACKING_VIEW_LIVE',
                            'LOCATION_TRACKING_VIEW_HISTORY',
                            'LOCATION_TRACKING_REPLAY',
                            'LOCATION_TRACKING_VIEW_ALL',
                            'LOCATION_TRACKING_VIEW_ASSIGNED',
                            'SYSTEM_CONFIG'
                        ]
                    },
                    { label: 'Offices', path: '/admin/offices', requiredPermissions: ['SYSTEM_CONFIG'] }
                ]
            },
            {
                icon: Wallet, label: 'Salary Management', moduleKey: 'SALARY_MANAGEMENT',
                subItems: [
                    { label: 'Salary Calculation', path: '/salary/calculation', requiredPermissions: ['SALARY_CALCULATION_VIEW', 'SALARY_CALCULATION_GENERATE'] },
                    { label: 'Approval Stages', path: '/salary/stages', requiredPermissions: ['SALARY_STAGES_VIEW', 'SALARY_STAGES_CREATE', 'SALARY_STAGES_EDIT'] },
                    { label: 'Pending Approvals', path: '/salary/approvals', requiredPermissions: ['SALARY_APPROVALS_VIEW', 'SALARY_APPROVALS_APPROVE'] }
                ]
            },
            {
                icon: Settings, label: 'Master Configuration', moduleKey: 'MASTER_CONFIGURATION',
                subItems: [
                    { label: 'Lead Sources', path: '/admin/lead-source', requiredPermissions: ['LEAD_SOURCES_VIEW', 'SYSTEM_CONFIG'] },
                    { label: 'Products', path: '/admin/products', requiredPermissions: ['PRODUCTS_VIEW', 'SYSTEM_CONFIG'] },
                    { label: 'Lead Stages', path: '/admin/lead-stages', requiredPermissions: ['LEAD_STAGES_VIEW', 'SYSTEM_CONFIG'] },
                    { label: 'Stage Rules', path: '/admin/stage-rules', requiredPermissions: ['LEAD_STAGE_RULES_VIEW', 'SYSTEM_CONFIG'] },
                    { label: 'Target Cycles', path: '/admin/target-cycles', requiredPermissions: ['TARGET_CYCLES_VIEW', 'SYSTEM_CONFIG'] },
                    { label: 'Lead Dynamic Forms', path: '/admin/lead-dynamics', requiredPermissions: ['LEAD_DYNAMICS_VIEW', 'SYSTEM_CONFIG'] },
                    { label: 'Lead Life Cycle', path: '/admin/lead-life-cycles', requiredPermissions: ['SYSTEM_CONFIG'] },
                    { label: 'Calendar', path: '/calendar', requiredPermissions: ['LEADS_VIEW_ALL', 'LEADS_VIEW_OWN', 'LEADS_VIEW_TEAM', 'SYSTEM_CONFIG'] },
                    { label: 'Holiday List', path: '/admin/holidays', requiredPermissions: ['SYSTEM_CONFIG'] },
                    { label: 'LOB Reasons', path: '/admin/lob-reasons', requiredPermissions: ['LOB_REASONS_VIEW', 'LOB_REASONS_CREATE', 'Create LOB Reasons', 'SYSTEM_CONFIG'] },
                    { label: 'Follow-Up Extension Reasons', path: '/admin/followup-extension-reasons', requiredPermissions: ['view_followup_extension_reasons', 'SYSTEM_CONFIG'] }
                ]
            }
        ]
    },
    {
        title: 'Leads & reports',
        items: [
            {
                icon: Briefcase, label: 'Leads', moduleKey: 'LEADS',
                subItems: [
                    { label: 'All Leads', path: '/leads', requiredPermissions: ['LEADS_VIEW_ALL', 'LEADS_VIEW_OWN', 'LEADS_VIEW_TEAM', 'LEADS_CREATE'] },
                    { label: 'Closed Leads', path: '/leads/closed', requiredPermissions: ['LEADS_CLOSE', 'LEADS_REOPEN', 'LEADS_VIEW_ALL', 'LEADS_VIEW_OWN', 'LEADS_VIEW_TEAM'] },
                    { label: 'WhatsApp Chats', path: '/leads/whatsapp', requiredPermissions: ['WHATSAPP_CHAT_VIEW'], moduleKey: 'WHATSAPP_TEMPLATES' },
                    { label: 'Bulk Assign', path: '/leads/bulk-assign', requiredPermissions: ['LEADS_BULK_ASSIGN', 'LEADS_ASSIGN'] },
                    { label: 'Pending Approval', path: '/leads/pending-approval', requiredPermissions: ['LEAD_APPROVAL_VIEW'] },
                    {
                      label: 'Follow-Up Settings',
                      path: '/leads/settings',
                      requiredPermissions: ['manage_followup_settings', 'view_followup_capacity', 'bulk_extend_followups'],
                    },
                ]
            },
            {
                icon: FileText, label: 'Reports', path: '/reports', requiredPermissions: ['REPORTS_VIEW', 'REPORTS_GENERATE'], moduleKey: 'REPORTS'
            },
            { icon: Table2, label: 'Sheets', path: '/sheets', requiredPermissions: ['SHEETS_VIEW'], moduleKey: 'SHEETS' },
            { icon: FileBarChart, label: 'LOB Analysis', path: '/lob-analysis', requiredPermissions: ['LOB_ANALYSIS_VIEW'], moduleKey: 'LOB_ANALYSIS' }
        ]
    },
    {
        title: 'System',
        items: [
            { icon: Unplug, label: 'Unlock Staff', path: '/unlock-staff', requiredPermissions: ['USERS_UNLOCK', 'USERS_EDIT', 'SYSTEM_CONFIG'], moduleKey: 'UNLOCK_STAFF' },
            {
                icon: Settings, label: 'Settings',
                subItems: [
                    { label: 'Meta Ads', path: '/admin/meta-ads', requiredPermissions: ['LEAD_SOURCES_VIEW', 'SYSTEM_CONFIG'], moduleKey: 'META_ADS' },
                    { label: 'Telephony', path: '/admin/telephony', requiredPermissions: ['SYSTEM_CONFIG'], moduleKey: 'TELEPHONY' },
                    { label: 'WhatsApp', path: '/settings/whatsapp', requiredPermissions: ['SYSTEM_CONFIG'], moduleKey: 'WHATSAPP_TEMPLATES' },
                    { label: 'WhatsApp Templates', path: '/settings/whatsapp-templates', requiredPermissions: ['WHATSAPP_TEMPLATES_VIEW', 'SYSTEM_CONFIG', 'manage_followup_settings', 'LEADS_VIEW_ALL', 'LEADS_VIEW_OWN', 'LEADS_VIEW_TEAM'], moduleKey: 'WHATSAPP_TEMPLATES' },
                    { label: 'Automations', path: '/settings/automations', requiredPermissions: ['AUTOMATION_VIEW', 'SYSTEM_CONFIG'], moduleKey: 'AUTOMATIONS' },
                ]
            }
        ]
    }
];

const isSubItemActive = (path: string, pathname: string): boolean =>
    path === pathname ||
    (path === '/settings/automations' && pathname.startsWith('/settings/automations')) ||
    (path === '/admin/meta-ads' && pathname === '/settings/meta-ads') ||
    (path === '/admin/telephony' && pathname === '/settings/telephony');

const findActiveGroup = (pathname: string): string | undefined =>
    sidebarMenus
        .flatMap((section) => section.items)
        .find((item) => item.subItems?.some((sub) => isSubItemActive(sub.path, pathname)))?.label;

// The icon keeps its place in the rail and in the open panel; only the text next to it appears.
const iconCellClass = 'flex h-10 w-10 shrink-0 items-center justify-center lg:h-9';
// A glass bubble; on the current page it carries the leaf green of the logo.
const iconBubbleClass =
    'ui-pop flex h-8 w-8 items-center justify-center rounded-[10px] transition-[background-color,box-shadow,color] duration-200';
// A short bar in front of the current page inside an open group.
const activeMarkClass =
    'before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-accent';
const focusClass = 'outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white';

interface MenuItemProps {
    item: SidebarItem;
    isOpen: boolean;
    isActive: boolean;
    isExpanded: boolean;
    setActiveMenu: (label: string | null) => void;
    openPanel?: () => void;
    onNavigate?: () => void;
}

const MenuItem: React.FC<MenuItemProps> = ({ item, isOpen, isActive, isExpanded, setActiveMenu, openPanel, onNavigate }) => {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const hasSubItems = Boolean(item.subItems?.length);
    const isHighlighted = isActive && !(isOpen && hasSubItems);

    const handleClick = () => {
        if (item.path) {
            navigate(item.path);
            setActiveMenu(null);
            onNavigate?.();
        } else if (hasSubItems) {
            if (isOpen) {
                setActiveMenu(isExpanded ? null : item.label);
            } else {
                setActiveMenu(item.label);
                openPanel?.();
            }
        }
    };

    return (
        <div>
            <button
                type="button"
                onClick={handleClick}
                aria-label={item.label}
                aria-expanded={hasSubItems ? isOpen && isExpanded : undefined}
                aria-current={isActive && !hasSubItems ? 'page' : undefined}
                className={`group relative flex w-full cursor-pointer items-center rounded-control text-left text-sm font-medium transition-colors duration-200 ${focusClass} ${
                    isHighlighted
                        ? 'bg-white/14 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18)]'
                        : `${isActive ? 'text-white' : 'text-emerald-100'} hover:bg-white/8 hover:text-white`
                }`}
            >
                <span className={iconCellClass}>
                    <span
                        className={`${iconBubbleClass} ${
                            isHighlighted
                                ? 'bg-linear-145 from-[#a5dc7d] to-accent text-emerald-950 shadow-[0_6px_16px_-6px_rgb(110_188_67/0.8)]'
                                : 'bg-white/8'
                        }`}
                    >
                        <item.icon size={18} aria-hidden="true" />
                    </span>
                </span>
                {isOpen && (
                    <>
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        {hasSubItems && (
                            <ChevronDown
                                size={16}
                                aria-hidden="true"
                                className={`mr-3 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${
                                    isExpanded ? 'rotate-180' : ''
                                }`}
                            />
                        )}
                    </>
                )}
            </button>

            <AnimatePresence initial={false}>
                {isOpen && hasSubItems && isExpanded && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: 'easeInOut' }}
                        className="overflow-hidden"
                    >
                        <div className="ml-5 space-y-px border-l border-white/15 py-0.5 pl-3">
                            {item.subItems?.map((sub) => {
                                const isSubActive = isSubItemActive(sub.path, pathname);
                                return (
                                    <button
                                        key={sub.path}
                                        type="button"
                                        onClick={() => {
                                            navigate(sub.path);
                                            onNavigate?.();
                                        }}
                                        aria-current={isSubActive ? 'page' : undefined}
                                        className={`block w-full cursor-pointer truncate relative rounded-control px-3 py-2 text-left text-sm transition-colors lg:py-1.5 ${focusClass} ${
                                            isSubActive
                                                ? `bg-white/14 font-medium text-white ${activeMarkClass}`
                                                : 'text-emerald-100 hover:bg-white/8 hover:text-white'
                                        }`}
                                    >
                                        {sub.label}
                                    </button>
                                );
                            })}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

interface DashboardSidebarProps {
    /** False shows the icon rail only. */
    isOpen: boolean;
    isMobile?: boolean;
    isPinned?: boolean;
    onTogglePinned?: () => void;
    openPanel?: () => void;
    onNavigate?: () => void;
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
    isOpen,
    isMobile = false,
    isPinned = false,
    onTogglePinned,
    openPanel,
    onNavigate,
}) => {
    const location = useLocation();
    const [activeMenu, setActiveMenu] = useState<string | null>(() => findActiveGroup(location.pathname) ?? 'Dashboard');
    const navigate = useNavigate();
    const logout = useAuthStore((state) => state.logout);
    const user = useAuthStore((state) => state.user);
    const hasModule = useWorkspaceStore((state) => state.hasModule);

    useEffect(() => {
        const activeGroup = findActiveGroup(location.pathname);
        if (activeGroup) setActiveMenu(activeGroup);
    }, [location.pathname]);

    const handleLogout = () => {
        logout();
        navigate('/login');
        onNavigate?.();
    };

    const visibleSections = sidebarMenus
        .map((section) => ({
            ...section,
            items: section.items
                .map((item) => {
                    // Check top-level item module entitlement
                    if (item.moduleKey && !hasModule(item.moduleKey)) {
                        return null;
                    }

                    if (item.subItems?.length) {
                        const visibleSubItems = item.subItems.filter(
                            (subItem) => {
                                // Check sub-item module entitlement
                                if (subItem.moduleKey && !hasModule(subItem.moduleKey)) {
                                    return false;
                                }

                                if (subItem.path === '/leads/pending-approval') {
                                    return canAccessPendingApproval(user?.permissions || []);
                                }
                                return !subItem.requiredPermissions ||
                                    hasAnyPermission(user?.permissions || [], subItem.requiredPermissions);
                            }
                        );

                        if (visibleSubItems.length === 0) return null;

                        return {
                            ...item,
                            subItems: visibleSubItems,
                        };
                    }

                    if (item.requiredPermissions && !hasAnyPermission(user?.permissions || [], item.requiredPermissions)) {
                        return null;
                    }

                    return item;
                })
                .filter(Boolean) as SidebarItem[],
        }))
        .filter((section) => section.items.length > 0);

    const headerButtonClass = `flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-control text-emerald-200 transition-colors hover:bg-white/10 hover:text-white ${focusClass}`;

    return (
        <div
            id={isMobile ? 'mobile-dashboard-sidebar' : undefined}
            className={`flex h-full flex-col overflow-hidden ui-rail select-none ${isMobile ? 'w-[85vw] max-w-[300px] rounded-r-3xl' : 'w-full rounded-r-3xl'}`}
        >
            <div className="flex shrink-0 items-center border-b border-white/10 px-3 pb-3">
                <WorkspaceBrandMenu isCollapsed={!isOpen} isMobile={isMobile} />
            </div>

            {/* Shown first, but after the workspace menu in the keyboard order: the pin button only exists once
                that menu has focus and the panel is open, so Tab must still be able to reach it. */}
            <div className="order-first flex h-14 shrink-0 items-center gap-1 pr-3 pl-5">
                {/* The S keeps its place when the panel opens. */}
                <BrandLogo
                    variant={isOpen ? 'wordmark' : 'symbol'}
                    tone="white"
                    width={isOpen ? 126 : 25}
                    height={22}
                    className="pointer-events-none mr-auto"
                />
                {isOpen && !isMobile && (
                    <button
                        type="button"
                        onClick={onTogglePinned}
                        title={isPinned ? 'Unpin sidebar (⌘B)' : 'Keep sidebar open (⌘B)'}
                        aria-label="Keep sidebar open"
                        aria-pressed={isPinned}
                        className={headerButtonClass}
                    >
                        {isPinned ? <PinOff size={16} aria-hidden="true" /> : <Pin size={16} aria-hidden="true" />}
                    </button>
                )}
                {isMobile && (
                    <button type="button" onClick={onNavigate} aria-label="Close navigation menu" className={headerButtonClass}>
                        <X size={20} aria-hidden="true" />
                    </button>
                )}
            </div>

            <nav
                aria-label="Main menu"
                className="flex-1 overflow-x-hidden overflow-y-auto px-3 py-3 [scrollbar-width:none]"
            >
                {visibleSections.map((section, sectionIndex) => (
                    <div key={section.title} className={sectionIndex > 0 ? 'mt-2' : ''}>
                        {/* Same height open or closed, so the icons do not move. */}
                        {sectionIndex > 0 && (
                            <div className="flex h-7 items-center">
                                {isOpen ? (
                                    <h3 className="truncate px-2.5 text-xs text-emerald-200">{section.title}</h3>
                                ) : (
                                    <div className="mx-2.5 h-px flex-1 bg-white/10" />
                                )}
                            </div>
                        )}
                        <div className="space-y-0.5">
                            {section.items.map((item) => (
                                <MenuItem
                                    key={item.label}
                                    item={item}
                                    isOpen={isOpen}
                                    isActive={
                                        item.path === location.pathname ||
                                        Boolean(item.subItems?.some((sub) => isSubItemActive(sub.path, location.pathname)))
                                    }
                                    isExpanded={activeMenu === item.label}
                                    setActiveMenu={setActiveMenu}
                                    openPanel={openPanel}
                                    onNavigate={onNavigate}
                                />
                            ))}
                        </div>
                    </div>
                ))}
            </nav>

            <div
                className="flex h-14 shrink-0 items-center border-t border-white/10 px-3"
                onClick={isOpen ? undefined : openPanel}
            >
                <span className={iconCellClass}>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-sm font-medium text-white">
                        {user?.name?.[0]?.toUpperCase() || 'U'}
                    </span>
                </span>
                {isOpen && (
                    <>
                        <div className="min-w-0 flex-1 pr-1 pl-1">
                            <p className="truncate text-sm font-medium text-white">{user?.name || 'User'}</p>
                            <p className="truncate text-xs text-emerald-200 capitalize">
                                {typeof user?.role === 'string' ? user.role : user?.role?.name || 'Member'}
                            </p>
                        </div>
                        <button type="button" onClick={handleLogout} title="Sign Out" aria-label="Sign Out" className={headerButtonClass}>
                            <LogOut size={16} aria-hidden="true" />
                        </button>
                    </>
                )}
            </div>
        </div>
    );
};

export default DashboardSidebar;
