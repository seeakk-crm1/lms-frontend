import React, { lazy, Suspense } from 'react';
import { Ban, Lock } from 'lucide-react';
import useWorkspaceStore from '../store/useWorkspaceStore';
import SeeakkProductLoader from './common/SeeakkProductLoader';

const PaymentPage = lazy(() => import('../pages/subscription/PaymentPage'));
const PaymentPendingPage = lazy(() => import('../pages/subscription/PaymentPendingPage'));

interface BillingAccessGateProps {
  children: React.ReactNode;
}

const BillingAccessGate: React.FC<BillingAccessGateProps> = ({ children }) => {
  const billingStatus = useWorkspaceStore((state) => state.billingStatus);
  const isLoaded = useWorkspaceStore((state) => state.isLoaded);

  // If the workspace config hasn't loaded yet, show loader to avoid flashing unstyled content.
  if (!isLoaded) {
    return <SeeakkProductLoader fullScreen={true} />; 
  }

  if (billingStatus === 'LOCKED' || billingStatus === 'COMPANY_LOCKED') {
    return (
      <div className="glass-page ui-backdrop min-h-screen flex items-center justify-center p-4">
        <div className="border border-white/80 bg-white/97 shadow-float rounded-3xl p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4 text-amber-800">
            <Lock size={28} aria-hidden="true" />
          </div>
          <h2 className="text-xl font-semibold text-ink mb-2">Workspace Locked</h2>
          <p className="text-gray-600 text-sm mb-6">
            This workspace is currently locked by administration. Please contact SEEAKK support for assistance.
          </p>
        </div>
      </div>
    );
  }

  if (billingStatus === 'SUSPENDED' || billingStatus === 'COMPANY_SUSPENDED') {
    return (
      <div className="glass-page ui-backdrop min-h-screen flex items-center justify-center p-4">
        <div className="border border-white/80 bg-white/97 shadow-float rounded-3xl p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4 text-red-700">
            <Ban size={28} aria-hidden="true" />
          </div>
          <h2 className="text-xl font-semibold text-ink mb-2">Workspace Suspended</h2>
          <p className="text-gray-600 text-sm mb-6">
            This workspace has been suspended by platform administration. Please contact SEEAKK support.
          </p>
        </div>
      </div>
    );
  }

  if (billingStatus === 'PAYMENT_REQUIRED' || billingStatus === 'EXPIRED') {
    return (
      <Suspense fallback={<SeeakkProductLoader fullScreen={true} />}>
        <PaymentPage />
      </Suspense>
    );
  }

  if (billingStatus === 'PAYMENT_PENDING') {
    return (
      <Suspense fallback={<SeeakkProductLoader fullScreen={true} />}>
        <PaymentPendingPage />
      </Suspense>
    );
  }

  // If status is ACTIVE, GRACE, or legacy (null/undefined), render application routes
  return <>{children}</>;
};

export default BillingAccessGate;
