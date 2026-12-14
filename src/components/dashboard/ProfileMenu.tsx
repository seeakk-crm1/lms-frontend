import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LogOut, Settings2, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../../store/useAuthStore';
import { getPrimaryRoleName } from '../../utils/permissions';
import UserProfileModal from './UserProfileModal';
import { getImageUrl } from '../../utils/getImageUrl';

type UserProfileTab = 'profile' | 'security';

const ProfileMenu: React.FC = () => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { user, logout } = useAuthStore();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<UserProfileTab>('profile');
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const displayName =
    typeof user?.name === 'string' && user.name.trim()
      ? user.name.trim()
      : typeof user?.email === 'string' && user.email.trim()
        ? user.email.trim()
        : 'User';
  const displayRole = getPrimaryRoleName(user);
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    if (!isMenuOpen) return undefined;

    const handleClickOutside = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isMenuOpen]);

  const openProfileModal = (tab: UserProfileTab) => {
    setActiveTab(tab);
    setIsMenuOpen(false);
    setIsProfileModalOpen(true);
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      setIsMenuOpen(false);
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const [imgError, setImgError] = useState(false);
  const avatarUrl = getImageUrl(user?.profileImageUrl);

  useEffect(() => {
    setImgError(false);
  }, [user?.profileImageUrl]);

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setIsMenuOpen((current) => !current)}
          aria-label="Open profile menu"
          aria-haspopup="menu"
          aria-expanded={isMenuOpen}
          className={`flex cursor-pointer items-center gap-2.5 rounded-control p-1 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 ${
            isMenuOpen ? 'bg-gray-100' : 'hover:bg-accent-faint'
          }`}
        >
          <div className="hidden min-w-0 sm:flex flex-col items-end">
            <span className="text-sm font-medium leading-tight text-ink">{displayName}</span>
            <span className="text-xs text-ink-faint capitalize">{displayRole}</span>
          </div>
          <div className="relative">
            <div
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-accent-soft text-sm font-semibold text-emerald-900"
            >
              {avatarUrl && !imgError ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-full h-full object-cover"
                  onError={() => setImgError(true)}
                />
              ) : (
                displayName.charAt(0).toUpperCase()
              )}
            </div>

          </div>
        </button>

        <AnimatePresence>
          {isMenuOpen ? (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 340, damping: 28, mass: 0.8 }}
              className="ui-float absolute right-0 top-[calc(100%+8px)] z-[80] w-80 max-w-[calc(100vw-2rem)] overflow-hidden"
              role="menu"
              aria-label="Profile menu"
            >
              <div className="border-b border-line p-4">
                <div className="flex items-center gap-3">
                  <div>
                    <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-accent-soft text-base font-semibold text-emerald-900">
                      {avatarUrl && !imgError ? (
                        <img
                          src={avatarUrl}
                          alt={displayName}
                          className="w-full h-full object-cover"
                          onError={() => setImgError(true)}
                        />
                      ) : (
                        initials
                      )}
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-semibold text-ink">{displayName}</h3>
                    <p className="truncate text-sm text-ink-faint">{user?.email || 'No email available'}</p>
                    <p className="mt-0.5 text-xs text-ink-soft capitalize">{displayRole}</p>
                  </div>
                </div>
              </div>

              <div className="p-1.5">
                <button
                  type="button"
                  onClick={() => openProfileModal('profile')}
                  className="flex w-full items-center gap-3 cursor-pointer rounded-control px-2.5 py-2 text-left outline-none transition-colors hover:bg-accent-faint focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <Settings2 size={18} className="shrink-0 text-ink-faint" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">Profile settings</p>
                    <p className="text-xs text-ink-faint">Update your name, username, and phone details.</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => openProfileModal('security')}
                  className="flex w-full items-center gap-3 cursor-pointer rounded-control px-2.5 py-2 text-left outline-none transition-colors hover:bg-accent-faint focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <ShieldCheck size={18} className="shrink-0 text-ink-faint" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">Security</p>
                    <p className="text-xs text-ink-faint">Change your password and review account protection.</p>
                  </div>
                </button>
              </div>

              <div className="border-t border-line p-1.5">
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="flex w-full cursor-pointer items-center gap-3 rounded-control px-2.5 py-2 text-sm font-medium text-red-700 outline-none transition-colors hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <LogOut size={18} aria-hidden="true" />
                  {isLoggingOut ? 'Signing out...' : 'Sign out'}
                </button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <UserProfileModal
        open={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        initialTab={activeTab}
      />
    </>
  );
};

export default ProfileMenu;
