/** Exact date-time comparison: the "Due today" badge also covers times that have already passed. */
export const isFollowUpOverdue = (nextFollowUpAt?: string | null): boolean =>
  Boolean(nextFollowUpAt) && new Date(nextFollowUpAt as string).getTime() <= Date.now();

/** Checkbox custom fields are stored as one comma-separated string. */
export const parseMultiValue = (value?: string | null): string[] => {
  const raw = (value || '').trim();
  if (raw.startsWith('[') && raw.endsWith(']')) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {
      // Not JSON: read it as a comma-separated string.
    }
  }
  return raw.split(',').map((item) => item.trim()).filter(Boolean);
};

/** The single message to show for a failed lead request: field error first, then the server's own message. */
export const getLeadRequestErrorMessage = (error: any, fallback: string): string => {
  const { errors, message } = error?.response?.data || {};
  const firstError = Array.isArray(errors) ? errors[0]?.message : errors && Object.values(errors).flat()[0];
  if (typeof firstError === 'string' && firstError) return firstError;
  return message && message !== 'Internal Server Error' ? message : fallback;
};
