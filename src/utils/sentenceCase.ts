/** Display text for a stored code: `REAUTH_REQUIRED` becomes `Reauth required`. Never use it for a value that is sent or compared. */
export const sentenceCase = (code?: string | null): string => {
  const text = (code || '').replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};
