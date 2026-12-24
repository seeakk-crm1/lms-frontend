export interface SignupResult {
  businessAccountId?: string;
  /** Missing after a Coexistence signup: the server looks the number up */
  phoneNumberId?: string;
  coexistence: boolean;
}

export type SignupEvent = { kind: 'finished'; result: SignupResult } | { kind: 'cancelled' } | { kind: 'failed' };

const id = (value: unknown): string | undefined => (/^\d{5,30}$/.test(String(value ?? '')) ? String(value) : undefined);

/** Reads what Meta's signup window reports to the page. Null: not a signup message, or not from Meta. */
export const readSignupEvent = (origin: string, data: unknown): SignupEvent | null => {
  let message: any;
  try {
    const { protocol, hostname } = new URL(origin);
    if (protocol !== 'https:' || !/(^|\.)facebook\.com$/.test(hostname)) return null;
    message = typeof data === 'string' ? JSON.parse(data) : data;
  } catch {
    return null;
  }
  if (message?.type !== 'WA_EMBEDDED_SIGNUP') return null;
  const event = String(message.event);
  if (event.startsWith('FINISH')) {
    return {
      kind: 'finished',
      result: {
        businessAccountId: id(message.data?.waba_id),
        phoneNumberId: id(message.data?.phone_number_id),
        coexistence: event === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
      },
    };
  }
  if (event === 'CANCEL') return { kind: 'cancelled' };
  return event === 'ERROR' ? { kind: 'failed' } : null;
};

/** Why a finished signup cannot be completed, or null when it can */
export const getSignupProblem = (result: SignupResult | null, wantsCoexistence: boolean): string | null => {
  if (!result?.businessAccountId || (!result.coexistence && !result.phoneNumberId)) {
    return 'Meta did not report which number was chosen. Start the signup again.';
  }
  if (wantsCoexistence && !result.coexistence) {
    return 'Meta did not link the WhatsApp Business app on your phone. Start again and enter the number that is in use in the app, or choose "Only in SEEAKK".';
  }
  return null;
};
