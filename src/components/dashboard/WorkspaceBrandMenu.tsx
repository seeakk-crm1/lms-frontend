import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, PencilLine } from 'lucide-react';
import useAuthStore from '../../store/useAuthStore';
import { hasPermission } from '../../utils/permissions';
import WorkspaceBrandModal from './WorkspaceBrandModal';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';

interface WorkspaceBrandMenuProps {
  isCollapsed: boolean;
  isMobile?: boolean;
}

const WorkspaceBrandMenu: React.FC<WorkspaceBrandMenuProps> = ({ isCollapsed, isMobile = false }) => {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const user = useAuthStore((state) => state.user);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [menuCoords, setMenuCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 290,
  });

  const workspaceName = user?.workspace?.companyName?.trim() || 'Workspace';
  const workspaceLogo = user?.workspace?.logoUrl || null;
  const canEditWorkspace = hasPermission(user, 'SYSTEM_CONFIG');

  const workspaceInitials = useMemo(
    () =>
      workspaceName
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase() || 'WS',
    [workspaceName],
  );

  const updateCoordinates = () => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const MENU_WIDTH = 290;
    const PADDING = 12;

    if (isCollapsed && !isMobile) {
      // Position to the right of the collapsed sidebar button
      const top = Math.max(PADDING, Math.min(rect.top, window.innerHeight - 200));
      const left = rect.right + 10;
      setMenuCoords({
        top,
        left,
        width: Math.min(MENU_WIDTH, window.innerWidth - left - PADDING),
      });
    } else {
      // Position directly below the trigger button
      const top = rect.bottom + 6;
      let left = rect.left;
      const width = Math.min(MENU_WIDTH, window.innerWidth - 2 * PADDING);

      // Keep within horizontal screen bounds
      if (left + width > window.innerWidth - PADDING) {
        left = window.innerWidth - width - PADDING;
      }
      left = Math.max(PADDING, left);

      setMenuCoords({ top, left, width });
    }
  };

  useLayoutEffect(() => {
    if (isMenuOpen) {
      updateCoordinates();
    }
  }, [isMenuOpen, isCollapsed, isMobile]);

  useEffect(() => {
    if (!isMenuOpen) return undefined;

    const handleScrollOrResize = () => {
      updateCoordinates();
    };

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setIsMenuOpen(false);
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isMenuOpen, isCollapsed, isMobile]);

  const workspaceMark = workspaceLogo ? (
    <img src={workspaceLogo} alt={workspaceName} className="h-full w-full object-contain p-0.5" />
  ) : (
    workspaceInitials
  );
  const markClass =
    'flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-control bg-white text-sm font-semibold text-emerald-900';

  return (
    <>
      <div className={`relative min-w-0 flex-1`}>
        <button
          ref={buttonRef}
          type="button"
          onClick={() => {
            setIsMenuOpen((current) => {
              const next = !current;
              if (next) updateCoordinates();
              return next;
            });
          }}
          aria-label="Open company workspace menu"
          aria-haspopup="menu"
          aria-expanded={isMenuOpen}
          className="flex h-10 w-full cursor-pointer items-center rounded-control text-left transition-colors outline-none hover:bg-accent/20 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-inset"
        >
          <span className="flex w-10 shrink-0 justify-center">
            <span className={markClass}>{workspaceMark}</span>
          </span>
          {!isCollapsed ? (
            <>
              <span className="min-w-0 flex-1 truncate pl-2 text-sm font-semibold text-white">{workspaceName}</span>
              <ChevronRight
                size={16}
                aria-hidden="true"
                className={`mx-1 shrink-0 text-emerald-100 transition-transform duration-200 ${isMenuOpen ? 'rotate-90' : ''}`}
              />
            </>
          ) : null}
        </button>

        {typeof document !== 'undefined' &&
          createPortal(
            <AnimatePresence>
              {isMenuOpen ? (
                <motion.div
                  ref={menuRef}
                  initial={{ opacity: 0, y: isCollapsed && !isMobile ? 0 : -6, x: isCollapsed && !isMobile ? -6 : 0, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
                  exit={{ opacity: 0, y: isCollapsed && !isMobile ? 0 : -6, x: isCollapsed && !isMobile ? -6 : 0, scale: 0.97 }}
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                  style={{
                    position: 'fixed',
                    zIndex: OVERLAY_Z_INDEX.DROPDOWN + 1,
                    top: `${menuCoords.top}px`,
                    left: `${menuCoords.left}px`,
                    width: `${menuCoords.width}px`,
                  }}
                  className="ui-float overflow-hidden p-1.5"
                  role="menu"
                  aria-label="Company workspace menu"
                >
                  {/* Workspace identity header */}
                  <div className="flex items-center gap-2.5 px-2 py-1.5">
                    <div className={`${markClass} border border-line`}>{workspaceMark}</div>
                    <h4 className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{workspaceName}</h4>
                  </div>

                  {/* Actions list */}
                  <div className="mt-1 border-t border-line pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMenuOpen(false);
                        setIsModalOpen(true);
                      }}
                      disabled={!canEditWorkspace}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-control p-2 text-left transition-colors outline-none hover:bg-accent-faint focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <PencilLine size={16} className="shrink-0 text-ink-faint" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-ink">Workspace Settings</span>
                        <span className="block truncate text-xs text-ink-faint">Manage workspace details</span>
                      </span>
                    </button>
                  </div>

                  {!canEditWorkspace && (
                    <div className="mt-1 rounded-control bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                      View only. Admins can change these settings.
                    </div>
                  )}
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )}
      </div>

      <WorkspaceBrandModal open={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </>
  );
};

export default WorkspaceBrandMenu;
