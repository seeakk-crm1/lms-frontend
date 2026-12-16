import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail, MailCheck } from 'lucide-react';
import { useForgotPasswordMutation } from '../hooks/usePasswordReset';
import BrandLogo from '../components/BrandLogo';

const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const forgotMutation = useForgotPasswordMutation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    try {
      await forgotMutation.mutateAsync(trimmed);
      setSubmittedEmail(trimmed);
    } catch {
      // Error toast is shown by the mutation's onError handler.
    }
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

          {submittedEmail ? (
            <div className="text-center">
              <div className="ui-icon-tile-soft mx-auto mb-5 h-14 w-14">
                <MailCheck size={28} />
              </div>
              <h1 className="ui-page-title">Check your email</h1>
              <p className="mt-3 text-sm leading-6 text-ink-faint">
                If an account exists for <span className="text-ink">{submittedEmail}</span>, we sent a password
                reset link. The link expires in 30 minutes and can only be used once.
              </p>
              <p className="mt-3 text-sm leading-6 text-ink-faint">
                Didn&apos;t get it? Check your spam folder, or try again in a few minutes.
              </p>
              <Link
                to="/login"
                className="ui-btn ui-btn-primary mt-8 gap-2"
              >
                Back to login
                <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <>
              <h1 className="ui-page-title">Forgot your password?</h1>
              <p className="mt-2 text-sm leading-6 text-ink-faint">
                Enter the email linked to your account and we&apos;ll send you a secure link to reset your password.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                <div>
                  <label htmlFor="forgot-email" className="ui-label mb-2 block">
                    Email
                  </label>
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                      <Mail size={18} className="text-ink-faint" />
                    </div>
                    <input
                      id="forgot-email"
                      type="email"
                      required
                      autoFocus
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alex@example.com"
                      className="ui-input rounded-2xl py-3 pl-11"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={forgotMutation.isPending}
                  className="ui-btn ui-btn-primary min-h-11 w-full gap-2"
                >
                  {forgotMutation.isPending ? 'Sending…' : 'Send reset link'}
                  {!forgotMutation.isPending && <ArrowRight size={16} />}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-ink-faint">
                Remembered it?{' '}
                <Link to="/login" className="font-semibold text-emerald-700 hover:text-emerald-800">
                  Back to login
                </Link>
              </p>
            </>
          )}
        </motion.div>
      </div>
    </motion.div>
  );
};

export default ForgotPasswordPage;
