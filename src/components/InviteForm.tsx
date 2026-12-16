import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';

interface InviteFormProps {
  email: string;
  workspaceName?: string | null;
  roleName?: string | null;
  isSubmitting?: boolean;
  onSubmit: (payload: { password: string; confirmPassword: string }) => void;
}

const inputClassName =
  'w-full rounded-surface border border-line bg-gray-50 px-4 py-3 text-sm font-semibold text-ink outline-none transition-all placeholder:text-ink-faint focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/30';

const InviteForm: React.FC<InviteFormProps> = ({
  email,
  workspaceName,
  roleName,
  isSubmitting = false,
  onSubmit,
}) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState<{ password: boolean; confirmPassword: boolean }>({
    password: false,
    confirmPassword: false,
  });

  const errors = useMemo(() => {
    const nextErrors: { password?: string; confirmPassword?: string } = {};

    if (touched.password && password.trim().length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
    }

    if (touched.confirmPassword && confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    return nextErrors;
  }, [confirmPassword, password, touched.confirmPassword, touched.password]);

  const isValid = password.trim().length >= 8 && confirmPassword === password;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setTouched({ password: true, confirmPassword: true });

    if (!isValid || isSubmitting) return;

    onSubmit({ password, confirmPassword });
  };

  return (
    <div className="ui-glass rounded-[28px] border border-white/80 p-5 shadow-float sm:p-8">
      <div className="mb-8 flex items-start gap-4">
        <div className="ui-icon-tile-soft h-14 w-14">
          <ShieldCheck size={28} />
        </div>
        <div className="space-y-2">
          <h1 className="ui-page-title">Set your password</h1>
          <p className="max-w-xl text-sm leading-6 text-ink-faint sm:text-base">
            Finish your account setup for {workspaceName || 'your workspace'} and unlock your role-based dashboard.
          </p>
        </div>
      </div>

      <div className="mb-6 grid gap-3 rounded-surface border border-emerald-100 bg-emerald-50/70 p-4 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold text-emerald-700">Invited email</p>
          <p className="mt-2 text-sm font-semibold text-ink">{email}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-emerald-700">Assigned role</p>
          <p className="mt-2 text-sm font-semibold text-ink">{roleName || 'Workspace Member'}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <label className="ui-label">Password</label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-faint" size={18} />
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, password: true }))}
              className={`${inputClassName} pl-11`}
              placeholder="Create a strong password"
              autoComplete="new-password"
            />
          </div>
          {errors.password ? (
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-rose-700">
              <AlertCircle size={16} />
              {errors.password}
            </p>
          ) : (
            <p className="text-xs text-ink-faint">Use at least 8 characters.</p>
          )}
        </div>

        <div className="space-y-2">
          <label className="ui-label">Confirm password</label>
          <div className="relative">
            <CheckCircle2 className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-faint" size={18} />
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, confirmPassword: true }))}
              className={`${inputClassName} pl-11`}
              placeholder="Re-enter your password"
              autoComplete="new-password"
            />
          </div>
          {errors.confirmPassword ? (
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-rose-700">
              <AlertCircle size={16} />
              {errors.confirmPassword}
            </p>
          ) : (
            <p className="text-xs text-ink-faint">Passwords must match exactly.</p>
          )}
        </div>

        <button
          type="submit"
          disabled={!isValid || isSubmitting}
          className="ui-btn ui-btn-primary w-full"
        >
          {isSubmitting ? 'Activating account...' : 'Activate Account'}
        </button>
      </form>
    </div>
  );
};

export default InviteForm;
