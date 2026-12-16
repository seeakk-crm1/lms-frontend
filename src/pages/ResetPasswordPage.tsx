import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Link2Off, LoaderCircle, Lock } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useResetPasswordMutation, useResetTokenValidation } from '../hooks/usePasswordReset';
import BrandLogo from '../components/BrandLogo';

const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();

  const validationQuery = useResetTokenValidation(token);
  const resetMutation = useResetPasswordMutation();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [completed, setCompleted] = useState(false);

  const errorMessage = useMemo(() => {
    if (!token) return 'This reset link is missing its token. Please use the latest link from your email.';
    return (
      (validationQuery.error as any)?.response?.data?.message ||
      'This password reset link is invalid or has expired. Please request a new one.'
    );
  }, [token, validationQuery.error]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    try {
      const result = await resetMutation.mutateAsync({ token, newPassword });
      setCompleted(true);
      toast.success(result.message || 'Password updated successfully.');
    } catch {
      // Error toast is shown by the mutation's onError handler.
    }
  };

  const renderCard = () => {
    if (!token || validationQuery.isError) {
      return (
        <div className="text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-surface bg-rose-50 text-rose-700">
            <Link2Off size={28} />
          </div>
          <h1 className="ui-page-title">Reset link not valid</h1>
          <p className="mt-3 text-sm leading-6 text-ink-faint">{errorMessage}</p>
          <Link
            to="/forgot-password"
            className="ui-btn ui-btn-primary mt-8 gap-2"
          >
            Request a new link
            <ArrowRight size={16} />
          </Link>
        </div>
      );
    }

    if (validationQuery.isLoading) {
      return (
        <div className="text-center">
          <LoaderCircle className="mx-auto mb-5 animate-spin text-emerald-700" size={38} />
          <h1 className="ui-page-title">Checking your reset link…</h1>
        </div>
      );
    }

    if (completed) {
      return (
        <div className="text-center">
          <div className="ui-icon-tile-soft mx-auto mb-5 h-14 w-14">
            <CheckCircle2 size={28} />
          </div>
          <h1 className="ui-page-title">Password updated</h1>
          <p className="mt-3 text-sm leading-6 text-ink-faint">
            Your password has been changed and all previous sessions were signed out. Log in with your new password.
          </p>
          <button
            onClick={() => navigate('/login', { replace: true })}
            className="ui-btn ui-btn-primary mt-8 gap-2"
          >
            Go to login
            <ArrowRight size={16} />
          </button>
        </div>
      );
    }

    return (
      <>
        <h1 className="ui-page-title">Choose a new password</h1>
        <p className="mt-2 text-sm leading-6 text-ink-faint">
          Resetting the password for <span className="text-ink">{validationQuery.data?.email}</span>.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label htmlFor="new-password" className="ui-label mb-2 block">
              New password
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                <Lock size={18} className="text-ink-faint" />
              </div>
              <input
                id="new-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoFocus
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="ui-input rounded-2xl py-3 pl-11 pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-0 flex items-center pr-4 text-ink-faint transition hover:text-gray-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="confirm-password" className="ui-label mb-2 block">
              Confirm new password
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                <Lock size={18} className="text-ink-faint" />
              </div>
              <input
                id="confirm-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat the new password"
                className="ui-input rounded-2xl py-3 pl-11"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={resetMutation.isPending}
            className="ui-btn ui-btn-primary min-h-11 w-full gap-2"
          >
            {resetMutation.isPending ? 'Updating…' : 'Update password'}
            {!resetMutation.isPending && <ArrowRight size={16} />}
          </button>
        </form>
      </>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="glass-page ui-backdrop min-h-[100dvh] px-4 py-8 sm:px-6"
    >
      <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-md flex-col items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="ui-glass w-full rounded-[28px] border border-white/80 p-5 shadow-float sm:p-9"
        >
          <div className="mb-6 flex justify-center">
            <BrandLogo />
          </div>
          {renderCard()}
        </motion.div>
      </div>
    </motion.div>
  );
};

export default ResetPasswordPage;
