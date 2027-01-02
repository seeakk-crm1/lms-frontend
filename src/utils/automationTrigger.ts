/** Trigger "Lead has no activity for ...". triggerConfig is { amount, unit }; the server has the same limits. */
export const INACTIVITY_TRIGGER = 'lead.inactive';
export const INACTIVITY_UNITS = ['minutes', 'hours', 'days'] as const;

const UNIT_MINUTES: Record<string, number> = { minutes: 1, hours: 60, days: 1440 };

/** What is wrong with the limit, or null */
export const getInactivityError = ({ amount, unit }: Record<string, any>): string | null => {
  if (!Number.isInteger(amount) || amount < 1) return 'Enter a whole number.';
  const minutes = amount * (UNIT_MINUTES[unit] ?? 0);
  if (minutes < 10) return 'The shortest time is 10 minutes.';
  if (minutes > 365 * 1440) return 'The longest time is 365 days.';
  return null;
};

/** "No activity for 2 hours", or null for other triggers and unreadable settings */
export const describeInactivity = (triggerType: string, triggerConfig: unknown): string | null => {
  if (triggerType !== INACTIVITY_TRIGGER) return null;
  try {
    const { amount, unit } = (typeof triggerConfig === 'string' ? JSON.parse(triggerConfig) : triggerConfig) ?? {};
    return amount && UNIT_MINUTES[unit] ? `No activity for ${amount} ${amount === 1 ? unit.slice(0, -1) : unit}` : null;
  } catch (e) {
    return null;
  }
};
