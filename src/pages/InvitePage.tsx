import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Clock3, Link2Off, LoaderCircle, ShieldAlert } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import InviteForm from '../components/InviteForm';
import { useAcceptInviteMutation, useInviteValidation } from '../hooks/useInvite';
import useAuthStore from '../store/useAuthStore';
import { User } from '../types/user.types';

const InvitePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();

  const validationQuery = useInviteValidation(token);
  const acceptMutation = useAcceptInviteMutation();

  const inviteDetails = validationQuery.data?.invite;
  const errorMessage = useMemo(() => {
    if (!token) return 'This invitation link is missing its token. Please use the latest link from your email.';
    return (
      validationQuery.error &&
      (validationQuery.error as any)?.response?.data?.message
    ) || 'This invitation is invalid, expired, or has already been used.';
  }, [token, validationQuery.error]);

  const setAuth = useAuthStore((state) => state.setAuth);

  const handleSubmit = async ({ password }: { password: string; confirmPassword: string }) => {
    const result = await acceptMutation.mutateAsync({ token, password });
    
    if (result.accessToken && result.refreshToken && result.user) {
      setAuth(result.user as User, result.accessToken, result.refreshToken);
      navigate('/dashboard', { replace: true });
      return;
    }

    const loginParams = new URLSearchParams({ reason: 'invite-accepted' });
    if (inviteDetails?.email) {
      loginParams.set('email', inviteDetails.email);
    }
    navigate(`/login?${loginParams.toString()}`, { replace: true });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="glass-page ui-backdrop min-h-[100dvh] overflow-hidden  px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-6xl items-center justify-center">
        <div className="grid w-full items-center gap-10 lg:grid-cols-[0.95fr_1.05fr]">
          <motion.section
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="space-y-6"
          >
            <Link
              to="/"
              className="ui-btn ui-btn-secondary gap-2"
            >
              <ArrowRight className="rotate-180" size={14} />
              Back to home
            </Link>

            <div className="space-y-4">
              <h2 className="max-w-xl text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                Welcome to your workspace onboarding.
              </h2>
              <p className="max-w-xl text-base leading-7 text-ink-faint">
                This one-time invitation activates your account safely, sets your password, and sends you straight back into the normal login flow.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="ui-surface p-5">
                <Clock3 className="mb-3 text-emerald-700" size={22} />
                <p className="text-xs text-ink-faint">Time-boxed</p>
                <p className="mt-2 text-sm leading-6 text-ink-soft">
                  Invite links expire after 24 hours and stop working once used.
                </p>
              </div>
              <div className="ui-surface p-5">
                <ShieldAlert className="mb-3 text-emerald-700" size={22} />
                <p className="text-xs text-ink-faint">Protected</p>
                <p className="mt-2 text-sm leading-6 text-ink-soft">
                  The backend stores only a hashed version of your token and activates your account only after password setup.
                </p>
              </div>
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
          >
            {!token ? (
              <div className="ui-glass rounded-[28px] border border-white/80 shadow-float p-6 sm:p-8">
                <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-surface bg-rose-50 text-rose-700">
                  <Link2Off size={28} />
                </div>
                <h1 className="ui-page-title">Invite link is incomplete</h1>
                <p className="mt-4 text-sm leading-6 text-ink-faint">{errorMessage}</p>
                <Link
                  to="/login"
                  className="ui-btn ui-btn-primary mt-8 gap-2"
                >
                  Go to login
                </Link>
              </div>
            ) : validationQuery.isLoading ? (
              <div className="ui-glass rounded-[28px] border border-white/80 shadow-float p-6 sm:p-10 text-center">
                <LoaderCircle className="mx-auto mb-5 animate-spin text-emerald-700" size={38} />
                <h1 className="ui-page-title">Validating your invitation</h1>
                <p className="mt-4 text-sm text-ink-faint">
                  Give me a second while I check that link and prepare the account setup form.
                </p>
              </div>
            ) : validationQuery.isError || !inviteDetails ? (
              <div className="ui-glass rounded-[28px] border border-white/80 shadow-float p-6 sm:p-8">
                <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-surface bg-amber-50 text-amber-700">
                  <ShieldAlert size={28} />
                </div>
                <h1 className="ui-page-title">This invitation can’t be used</h1>
                <p className="mt-4 text-sm leading-6 text-ink-faint">{errorMessage}</p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    to="/login"
                    className="ui-btn ui-btn-primary gap-2"
                  >
                    Go to login
                  </Link>
                  <Link
                    to="/"
                    className="ui-btn ui-btn-secondary gap-2"
                  >
                    Return home
                  </Link>
                </div>
              </div>
            ) : (
              <InviteForm
                email={inviteDetails.email}
                workspaceName={inviteDetails.workspace?.companyName}
                roleName={inviteDetails.role?.name}
                isSubmitting={acceptMutation.isPending}
                onSubmit={handleSubmit}
              />
            )}
          </motion.section>
        </div>
      </div>
    </motion.div>
  );
};

export default InvitePage;
