import React, { useState } from 'react';
import toast from 'react-hot-toast';
import useAuthStore from '../store/useAuthStore';
import { performSelfUnlockApi } from '../services/target.api';
import TargetLockDetails, { type TargetLockDetailsData } from './TargetLockDetails';

type LockedScreenProps = {
  targetLock?: TargetLockDetailsData | null;
  isTargetLocked?: boolean;
};

const LockedScreen: React.FC<LockedScreenProps> = ({ targetLock, isTargetLocked }) => {
  const user = useAuthStore((state) => state.user);
  const [isUnlocking, setIsUnlocking] = useState(false);

  const handleSelfUnlock = async () => {
    try {
      setIsUnlocking(true);
      const res = await performSelfUnlockApi();
      toast.success(res.message || 'Account successfully self-unlocked!');
      window.location.reload();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to unlock account.');
    } finally {
      setIsUnlocking(false);
    }
  };

  if (isTargetLocked && targetLock) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 py-12">
        <div className="border border-white/80 bg-white/97 shadow-float rounded-surface p-2 max-w-md w-full border-t-4 border-t-red-500">
          <TargetLockDetails 
            lock={targetLock} 
            onSelfUnlock={handleSelfUnlock} 
            isUnlocking={isUnlocking} 
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 py-12">
      <div className="border border-white/80 bg-white/97 shadow-float rounded-surface p-8 max-w-md w-full text-center border-t-4 border-t-red-500">
        <div className="mx-auto flex items-center justify-center h-20 w-20 rounded-full bg-red-50 text-red-700 mb-6">
          <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
        </div>
        <h3 className="text-2xl font-semibold text-ink mb-3">Account Locked</h3>
        <p className="text-ink-faint text-sm leading-relaxed mb-6">
          Your account is temporarily locked due to incomplete targets.
        </p>
        <div className="p-4 bg-gray-50 rounded-surface border border-line text-xs text-ink-faint font-medium leading-relaxed">
          Please complete your designated targets or contact your supervisor/admin with unlock privileges to restore
          access.
        </div>
      </div>
    </div>
  );
};

export default LockedScreen;
