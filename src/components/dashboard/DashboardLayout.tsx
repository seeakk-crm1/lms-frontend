import React, { useState, ReactNode, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import DashboardSidebar from '../dashboard/DashboardSidebar';
import DashboardHeader from '../dashboard/DashboardHeader';
import { useSidebarPanel } from '../../hooks/useSidebarPanel';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';

interface DashboardLayoutProps {
    children: ReactNode;
}

const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
    const { panelRef, isPinned, isOpen: isSidebarOpen, togglePinned, openPanel } = useSidebarPanel();

    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);
    const toggleMobileMenu = useCallback(() => {
        setMobileMenuOpen((prev) => !prev);
    }, []);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
                const target = event.target as HTMLElement;
                if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
                    return;
                }
                event.preventDefault();
                togglePinned();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [togglePinned]);

    useEffect(() => {
        if (!mobileMenuOpen) {
            return;
        }

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                closeMobileMenu();
            }
        };

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', handleEscape);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', handleEscape);
        };
    }, [mobileMenuOpen, closeMobileMenu]);

    return (
        <div className="app-shell h-screen w-full ui-backdrop flex overflow-hidden font-sans text-gray-900 selection:bg-emerald-200 selection:text-emerald-900 print:h-auto print:overflow-visible print:bg-white print:static">
            {/* Desktop Sidebar */}
            {/* The rail keeps its width while the open panel covers the page, so the page does not move. */}
            <div
                className={`relative hidden shrink-0 transition-[width] duration-200 motion-reduce:transition-none lg:block ${
                    isPinned ? 'w-64' : 'w-16'
                }`}
            >
                <aside
                    ref={panelRef}
                    style={{ zIndex: isSidebarOpen && !isPinned ? OVERLAY_Z_INDEX.DROPDOWN : 20 }}
                    className={`absolute inset-y-0 left-0 overflow-hidden rounded-r-3xl transition-[width] duration-200 motion-reduce:transition-none ${
                        isSidebarOpen ? 'w-64' : 'w-16'
                    } ${isSidebarOpen && !isPinned ? 'shadow-float' : ''}`}
                >
                    <DashboardSidebar
                        isOpen={isSidebarOpen}
                        isPinned={isPinned}
                        onTogglePinned={togglePinned}
                        openPanel={openPanel}
                    />
                </aside>
            </div>

            {/* Mobile Sidebar Overlay */}
            <AnimatePresence>
                {mobileMenuOpen && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-emerald-950/45 z-40 lg:hidden"
                            onClick={closeMobileMenu}
                        />
                        <motion.div
                            initial={{ x: '-100%' }}
                            animate={{ x: 0 }}
                            exit={{ x: '-100%' }}
                            transition={{ duration: 0.25, ease: 'easeOut' }}
                            className="fixed inset-y-0 left-0 z-50 lg:hidden"
                        >
                            <DashboardSidebar isMobile isOpen onNavigate={closeMobileMenu} />
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            {/* Main Content Area */}
            <main className="flex-1 min-w-0 flex flex-col h-full overflow-hidden relative print:h-auto print:overflow-visible print:static">
                <DashboardHeader
                    isMobileMenuOpen={mobileMenuOpen}
                    onToggleMobileMenu={toggleMobileMenu}
                />
                {children}
            </main>
        </div>
    );
};

export default DashboardLayout;
