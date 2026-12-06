import { parsePhoneNumberFromString } from 'libphonenumber-js';
import type { LeadListItem } from '../types/lead.types';

export interface ShareableLeadContact {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  companyName: string | null;
}

export interface LeadContactShareSelection {
  includeName: boolean;
  includePhone: boolean;
  includeEmail: boolean;
  includeCompany: boolean;
}

export interface NormalizedContactPhone {
  raw: string;
  isValid: boolean;
  e164: string | null;
  display: string;
  reason?: string;
}

const MAX_VCARD_LINE_OCTETS = 75;

const stripUnsafeControlChars = (value: string): string =>
  value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');

const cleanSingleLineText = (value?: string | null): string =>
  stripUnsafeControlChars(String(value || ''))
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Extracts only non-sensitive contact fields permitted for external sharing.
 * Sensitive CRM data (remarks, stage, financials, history, assignments, dynamic fields)
 * is intentionally excluded.
 */
export const extractShareableLeadContact = (
  lead?: Partial<LeadListItem> | null,
): ShareableLeadContact | null => {
  if (!lead || !lead.id) return null;

  const name = cleanSingleLineText(lead.name);
  const phone = cleanSingleLineText(lead.phone) || null;
  const email = cleanSingleLineText(lead.email) || null;
  const companyName = cleanSingleLineText(lead.companyName) || null;

  return {
    id: String(lead.id),
    name,
    phone,
    email,
    companyName,
  };
};

/**
 * Normalizes and validates a lead's phone number for contact sharing and vCard export.
 * - Preserves international country codes (+971, +44, +1, +91, etc.)
 * - Supports unprefixed 10-digit Indian mobile numbers ([6-9]xxxxxxxxx)
 * - Never blindly strips leading zeros from local numbers or forces +91 onto ambiguous numbers
 */
export const normalizeContactPhone = (
  rawPhone?: string | null,
): NormalizedContactPhone => {
  const raw = cleanSingleLineText(rawPhone);
  if (!raw) {
    return {
      raw: '',
      isValid: false,
      e164: null,
      display: '',
      reason: 'No phone number is saved for this lead.',
    };
  }

  // Reject alphabetic/invalid characters (allow standard dial punctuation only)
  if (/[a-zA-Z]/.test(raw) || !/^[+\d\s().-]+$/.test(raw)) {
    return {
      raw,
      isValid: false,
      e164: null,
      display: raw,
      reason: 'Stored phone number contains invalid characters.',
    };
  }

  const digits = raw.replace(/\D/g, '');
  if (digits.length < 6 || digits.length > 15 || /^(\d)\1+$/.test(digits)) {
    return {
      raw,
      isValid: false,
      e164: null,
      display: raw,
      reason: 'Stored phone number is incomplete or invalid.',
    };
  }

  // 1. Explicit international format (+...)
  if (raw.startsWith('+')) {
    const parsed = parsePhoneNumberFromString(raw);
    if (parsed && parsed.isValid()) {
      return {
        raw,
        isValid: true,
        e164: parsed.number,
        display: parsed.formatInternational(),
      };
    }
    return {
      raw,
      isValid: false,
      e164: null,
      display: raw,
      reason: 'Stored phone number has an invalid country code or digit count.',
    };
  }

  // 2. Local numbers starting with 0 must not have leading zeros blindly stripped or default country forced
  if (raw.startsWith('0')) {
    return {
      raw,
      isValid: false,
      e164: null,
      display: raw,
      reason: 'Local phone number is missing a country code (e.g. +91).',
    };
  }

  // 3. Unprefixed 10-digit Indian mobile number (starts with 6-9)
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    const parsedIn = parsePhoneNumberFromString(digits, 'IN');
    if (parsedIn && parsedIn.isValid() && parsedIn.country === 'IN') {
      return {
        raw,
        isValid: true,
        e164: parsedIn.number,
        display: parsedIn.formatInternational(),
      };
    }
  }

  // 4. Unprefixed full international digits (e.g. 919876543210, 447911123456)
  if (digits.length > 10) {
    const parsedFull = parsePhoneNumberFromString(`+${digits}`);
    if (parsedFull && parsedFull.isValid()) {
      return {
        raw,
        isValid: true,
        e164: parsedFull.number,
        display: parsedFull.formatInternational(),
      };
    }
  }

  return {
    raw,
    isValid: false,
    e164: null,
    display: raw,
    reason: 'Phone number is missing a valid country code.',
  };
};

export const isValidContactEmail = (email?: string | null): boolean => {
  const cleaned = cleanSingleLineText(email);
  if (!cleaned) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned);
};

export const buildLeadShareMessage = (
  contact: ShareableLeadContact,
  selection: LeadContactShareSelection,
): string | null => {
  const lines: string[] = [];

  if (selection.includeName && contact.name) {
    lines.push(`Name: ${contact.name}`);
  }

  if (selection.includePhone && contact.phone) {
    const phoneInfo = normalizeContactPhone(contact.phone);
    if (!phoneInfo.isValid) {
      return null;
    }
    lines.push(`Phone: ${phoneInfo.display}`);
  }

  if (selection.includeEmail && contact.email) {
    lines.push(`Email: ${contact.email}`);
  }

  if (selection.includeCompany && contact.companyName) {
    lines.push(`Company: ${contact.companyName}`);
  }

  if (lines.length === 0) {
    return null;
  }

  return ['Contact Details', '', ...lines].join('\n');
};

/**
 * Generates an official WhatsApp share deep link with no preselected recipient,
 * allowing the user to pick the recipient and review before sending.
 */
export const buildWhatsAppTextShareUrl = (message: string): string =>
  `https://wa.me/?text=${encodeURIComponent(message)}`;

/**
 * Escapes RFC 2426 vCard 3.0 property values.
 */
export const escapeVCardValue = (value: string): string =>
  stripUnsafeControlChars(value)
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');

const utf8ByteLength = (str: string): number => {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return unescape(encodeURIComponent(str)).length;
};

/**
 * Folds an RFC 2426 vCard line at 75 UTF-8 octets using CRLF + SPACE without splitting
 * multi-byte Unicode codepoints.
 */
export const foldVCardLine = (line: string, maxOctets = MAX_VCARD_LINE_OCTETS): string => {
  if (utf8ByteLength(line) <= maxOctets) {
    return line;
  }

  const segments: string[] = [];
  let current = '';
  let currentBytes = 0;

  for (const ch of Array.from(line)) {
    const chBytes = utf8ByteLength(ch);
    const limit = segments.length === 0 ? maxOctets : maxOctets - 1; // subsequent folded lines begin with a 1-byte space

    if (currentBytes + chBytes > limit && current.length > 0) {
      segments.push(current);
      current = ch;
      currentBytes = chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }

  if (current.length > 0) {
    segments.push(current);
  }

  return segments.map((seg, idx) => (idx === 0 ? seg : ` ${seg}`)).join('\r\n');
};

export const buildVCardFileName = (name?: string | null): string => {
  const clean = cleanSingleLineText(name)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${clean || 'lead-contact'}.vcf`;
};

export interface VCardBuildResult {
  vcfContent: string;
  fileName: string;
}

/**
 * Generates an RFC 2426 vCard 3.0 contact card.
 * Requires a valid phone number so recipients always receive a saveable, dialable contact.
 */
export const buildLeadVCard = (
  contact: ShareableLeadContact,
  selection: LeadContactShareSelection,
): VCardBuildResult | null => {
  const phoneInfo = normalizeContactPhone(contact.phone);
  if (!selection.includePhone || !phoneInfo.isValid || !phoneInfo.e164) {
    return null;
  }

  const displayName =
    (selection.includeName && contact.name) ||
    (selection.includeCompany && contact.companyName) ||
    phoneInfo.display;

  const escapedName = escapeVCardValue(displayName);
  const rawLines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapedName}`,
    `N:;${escapedName};;;`,
    `TEL;TYPE=CELL:${phoneInfo.e164}`,
  ];

  if (selection.includeEmail && isValidContactEmail(contact.email)) {
    rawLines.push(`EMAIL;TYPE=INTERNET:${escapeVCardValue(contact.email!)}`);
  }

  if (selection.includeCompany && contact.companyName) {
    rawLines.push(`ORG:${escapeVCardValue(contact.companyName)}`);
  }

  rawLines.push('END:VCARD');

  const folded = rawLines.map((line) => foldVCardLine(line)).join('\r\n') + '\r\n';
  return {
    vcfContent: folded,
    fileName: buildVCardFileName(displayName),
  };
};

export const createVCardFile = (vcard: VCardBuildResult): File | null => {
  if (typeof File === 'undefined') return null;
  return new File([vcard.vcfContent], vcard.fileName, {
    type: 'text/vcard;charset=utf-8',
  });
};

export const canDeviceShareVCardFiles = (sampleVCard?: VCardBuildResult | null): boolean => {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function'
  ) {
    return false;
  }

  const testVCard: VCardBuildResult = sampleVCard || {
    vcfContent: 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Contact\r\nN:;Contact;;;\r\nTEL;TYPE=CELL:+919876543210\r\nEND:VCARD\r\n',
    fileName: 'contact.vcf',
  };

  try {
    const file = createVCardFile(testVCard);
    if (!file) return false;
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
};

export const downloadVCardFile = (vcard: VCardBuildResult): boolean => {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
  const blob = new Blob([vcard.vcfContent], { type: 'text/vcard;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = vcard.fileName;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    return true;
  } finally {
    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 1000);
  }
};
