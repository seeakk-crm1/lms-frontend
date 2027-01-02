import React from 'react';

export const Alert: React.FC<{ tone: 'warning' | 'error'; children: React.ReactNode }> = ({ tone, children }) => (
  <p
    role="alert"
    className={`rounded-control border px-4 py-3 text-sm ${
      tone === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-900'
    }`}
  >
    {children}
  </p>
);

export const Switch: React.FC<{ checked: boolean; disabled?: boolean; onClick: () => void; labelledBy: string; describedBy: string; testId: string }> = ({ checked, disabled, onClick, labelledBy, describedBy, testId }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-labelledby={labelledBy}
    aria-describedby={describedBy}
    data-testid={testId}
    disabled={disabled}
    onClick={onClick}
    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'bg-brand' : 'bg-gray-400'}`}
  >
    <span aria-hidden="true" className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
  </button>
);
