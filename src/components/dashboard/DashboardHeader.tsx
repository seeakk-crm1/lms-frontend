import React from 'react';
import { Search, Menu, Plus, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../../store/useAuthStore';
import { hasPermission } from '../../utils/permissions';
import NotificationBell from './NotificationBell';
import ProfileMenu from './ProfileMenu';
import BrandLogo from '../BrandLogo';

interface DashboardHeaderProps {
    isMobileMenuOpen: boolean;
    onToggleMobileMenu: () => void;
}

const DashboardHeader: React.FC<DashboardHeaderProps> = ({
    isMobileMenuOpen,
    onToggleMobileMenu,
}) => {
    const { user } = useAuthStore();
    const navigate = useNavigate();
    const canCreateLead = hasPermission(user, 'LEADS_CREATE');
    const workspaceName = user?.workspace?.companyName?.trim() || 'Workspace';
    const workspaceLogo = user?.workspace?.logoUrl || null;

    const handleAddLead = () => {
        navigate('/leads', { state: { openCreateLead: true } });
    };

    return (
        <header className="h-14 sm:h-16 bg-white border-b border-line flex items-center justify-between px-3 sm:px-5 shrink-0 relative z-30 w-full ">
            {/* Left Section: Mobile Menu & Search */}
            <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                {/* Mobile Hamburger (hidden on large screens) */}
                <button
                    type="button"
                    onClick={onToggleMobileMenu}
                    aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                    aria-expanded={isMobileMenuOpen}
                    aria-controls="mobile-dashboard-sidebar"
                    className="ui-icon-btn lg:hidden"
                >
                    {isMobileMenuOpen ? (
                        <X size={20} className="sm:w-5 sm:h-5" />
                    ) : (
                        <Menu size={20} className="sm:w-5 sm:h-5" />
                    )}
                </button>

                {/* Mobile Logo */}
                <div className="lg:hidden flex items-center shrink-0 py-1">
                    {workspaceLogo ? (
                        <div className="flex h-8 w-10 items-center justify-center overflow-hidden rounded-control border border-line bg-white pointer-events-none select-none">
                            <img
                                src={workspaceLogo}
                                alt={workspaceName}
                                className="h-full w-full object-contain p-1"
                            />
                        </div>
                    ) : (
                        <BrandLogo
                            alt={workspaceName}
                            width={82}
                            height={26}
                            className="pointer-events-none select-none"
                            imgClassName="object-left"
                        />
                    )}
                </div>

                {/* Global Search */}
                <div className="hidden sm:flex relative max-w-sm lg:max-w-md w-full group">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search size={15} className="text-ink-faint" />
                    </div>
                    <input
                        type="search"
                        className="ui-input h-9 pl-9 pr-14"
                        placeholder="Search leads, users, configurations..."
                    />
                    <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none">
                        <kbd className="hidden lg:inline-flex items-center gap-0.5 text-xs text-ink-faint">
                            <span>⌘</span>K
                        </kbd>
                    </div>
                </div>
            </div>

            {/* Right Section: Actions & Profile */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0 ml-2 sm:ml-4">
                {/* Quick Add Button */}
                {canCreateLead && (
                    <button
                        type="button"
                        onClick={handleAddLead}
                        className="ui-btn ui-btn-secondary hidden md:inline-flex"
                    >
                        <Plus size={16} aria-hidden="true" />
                        <span>Add Lead</span>
                    </button>
                )}

                {/* Quick Add - Mobile icon only */}
                {canCreateLead && (
                    <button
                        type="button"
                        onClick={handleAddLead}
                        className="ui-btn ui-btn-secondary w-10 px-0 md:hidden"
                        aria-label="Add Lead"
                    >
                        <Plus size={18} aria-hidden="true" />
                    </button>
                )}

                <div className="w-px h-6 bg-line mx-0.5 hidden sm:block" />

                <NotificationBell />

                <ProfileMenu />
            </div>
        </header>
    );
};

export default DashboardHeader;
