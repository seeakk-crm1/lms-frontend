import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLeadShareMessage,
  buildLeadVCard,
  buildWhatsAppTextShareUrl,
  canDeviceShareVCardFiles,
  escapeVCardValue,
  extractShareableLeadContact,
  foldVCardLine,
  normalizeContactPhone,
} from '../src/utils/leadContactShare.ts';

test('extractShareableLeadContact excludes sensitive CRM fields and isolates distinct leads', () => {
  const leadA: any = {
    id: 'lead-1',
    name: 'Malabar Academy',
    phone: '+91 98765 43210',
    email: 'contact@malabar.example.com',
    companyName: 'Malabar Group',
    remarks: 'VIP discount approved internally',
    lastRemark: 'Private note',
    expectedRevenue: 250000,
    totalAmount: 180000,
    advanceAmount: 50000,
    stage: { id: 'st-1', name: 'Negotiation' },
    assignedTo: { id: 'u-1', name: 'Sales Exec' },
    dynamicValues: [{ fieldId: 'df-1', value: 'Sensitive internal value' }],
  };

  const leadB: any = {
    id: 'lead-2',
    name: 'Malabar Academy',
    phone: '+91 91234 56789',
    email: 'branch2@malabar.example.com',
    companyName: 'Malabar North',
  };

  const extractedA = extractShareableLeadContact(leadA);
  const extractedB = extractShareableLeadContact(leadB);

  assert.deepEqual(extractedA, {
    id: 'lead-1',
    name: 'Malabar Academy',
    phone: '+91 98765 43210',
    email: 'contact@malabar.example.com',
    companyName: 'Malabar Group',
  });
  assert.notEqual(extractedA?.id, extractedB?.id);
  assert.notEqual(extractedA?.phone, extractedB?.phone);
  assert.equal((extractedA as any).remarks, undefined);
  assert.equal((extractedA as any).expectedRevenue, undefined);
  assert.equal((extractedA as any).dynamicValues, undefined);
});

test('normalizeContactPhone handles Indian, international, leading-zero, and invalid numbers accurately', () => {
  const inIntl = normalizeContactPhone('+91 98765 43210');
  assert.equal(inIntl.isValid, true);
  assert.equal(inIntl.e164, '+919876543210');
  assert.equal(inIntl.display, '+91 98765 43210');

  const inLocal = normalizeContactPhone('9876543210');
  assert.equal(inLocal.isValid, true);
  assert.equal(inLocal.e164, '+919876543210');

  const uae = normalizeContactPhone('+971 50 123 4567');
  assert.equal(uae.isValid, true);
  assert.equal(uae.e164, '+971501234567');

  const uk = normalizeContactPhone('+44 7911 123456');
  assert.equal(uk.isValid, true);
  assert.equal(uk.e164, '+447911123456');

  const us = normalizeContactPhone('+1 415 555 2671');
  assert.equal(us.isValid, true);
  assert.equal(us.e164, '+14155552671');

  // Leading zero local number must NOT blindly drop 0 or force +91
  const localZero = normalizeContactPhone('07911123456');
  assert.equal(localZero.isValid, false);
  assert.equal(localZero.display, '07911123456');
  assert.match(localZero.reason || '', /country code/i);

  // Ambiguous unprefixed non-Indian number must NOT silently get +91
  const ambiguousUs = normalizeContactPhone('4155552671');
  assert.equal(ambiguousUs.isValid, false);
  assert.equal(ambiguousUs.e164, null);

  // Invalid / missing numbers
  assert.equal(normalizeContactPhone(null).isValid, false);
  assert.equal(normalizeContactPhone('123').isValid, false);
  assert.equal(normalizeContactPhone('0000000000').isValid, false);
  assert.equal(normalizeContactPhone('abc-call-me').isValid, false);
});

test('buildLeadShareMessage and buildWhatsAppTextShareUrl respect field selection and never preselect a recipient', () => {
  const contact = extractShareableLeadContact({
    id: 'lead-1',
    name: 'Malabar Academy',
    phone: '+91 98765 43210',
    email: 'contact@example.com',
    companyName: 'Malabar Group',
  })!;

  const msgDefault = buildLeadShareMessage(contact, {
    includeName: true,
    includePhone: true,
    includeEmail: false,
    includeCompany: false,
  });
  assert.equal(
    msgDefault,
    'Contact Details\n\nName: Malabar Academy\nPhone: +91 98765 43210',
  );

  const shareUrl = buildWhatsAppTextShareUrl(msgDefault!);
  assert.equal(shareUrl.startsWith('https://wa.me/?text='), true);
  assert.equal(decodeURIComponent(shareUrl.split('?text=')[1]), msgDefault);

  const msgAll = buildLeadShareMessage(contact, {
    includeName: true,
    includePhone: true,
    includeEmail: true,
    includeCompany: true,
  });
  assert.equal(
    msgAll,
    'Contact Details\n\nName: Malabar Academy\nPhone: +91 98765 43210\nEmail: contact@example.com\nCompany: Malabar Group',
  );

  // Lead with no phone can still share Name + Email when Phone is unchecked
  const noPhoneContact = extractShareableLeadContact({
    id: 'lead-no-phone',
    name: 'Zara Traders',
    phone: null,
    email: 'info@zaratraders.example',
  })!;
  assert.equal(
    buildLeadShareMessage(noPhoneContact, {
      includeName: true,
      includePhone: false,
      includeEmail: true,
      includeCompany: false,
    }),
    'Contact Details\n\nName: Zara Traders\nEmail: info@zaratraders.example',
  );
  // Lead with invalid phone refuses to include bad phone in message; missing phone with no other fields returns null
  const invalidPhoneContact = extractShareableLeadContact({
    id: 'lead-bad-phone',
    name: 'Zara Traders',
    phone: '123',
    email: 'info@zaratraders.example',
  })!;
  assert.equal(
    buildLeadShareMessage(invalidPhoneContact, {
      includeName: true,
      includePhone: true,
      includeEmail: false,
      includeCompany: false,
    }),
    null,
  );
  assert.equal(
    buildLeadShareMessage(noPhoneContact, {
      includeName: false,
      includePhone: true,
      includeEmail: false,
      includeCompany: false,
    }),
    null,
  );
});

test('buildLeadVCard generates standards-compliant RFC 2426 vCard 3.0 with escaping, Unicode, and UTF-8 line folding', () => {
  const contact = extractShareableLeadContact({
    id: 'lead-uni',
    name: 'Malabar, Academy; മലബാർ\\Test Name That Is Very Long For Folding Verification',
    phone: '+91 98765 43210',
    email: 'hello@malabar.example',
    companyName: 'Malabar, Co; Division\\A',
  })!;

  const vcard = buildLeadVCard(contact, {
    includeName: true,
    includePhone: true,
    includeEmail: true,
    includeCompany: true,
  });
  assert.ok(vcard);
  assert.equal(vcard.fileName.endsWith('.vcf'), true);
  assert.ok(vcard.vcfContent.startsWith('BEGIN:VCARD\r\nVERSION:3.0\r\n'));
  assert.ok(vcard.vcfContent.endsWith('END:VCARD\r\n'));
  assert.ok(vcard.vcfContent.includes('TEL;TYPE=CELL:+919876543210\r\n'));
  assert.ok(vcard.vcfContent.includes('EMAIL;TYPE=INTERNET:hello@malabar.example\r\n'));
  assert.ok(vcard.vcfContent.includes('ORG:Malabar\\, Co\\; Division\\\\A\r\n'));

  // Escaping check
  assert.equal(escapeVCardValue('A;B,C\\D\nE'), 'A\\;B\\,C\\\\D\\nE');

  // Every folded physical line must stay <= 75 UTF-8 octets
  const physicalLines = vcard.vcfContent.split('\r\n').filter(Boolean);
  for (const line of physicalLines) {
    const octets = Buffer.byteLength(line, 'utf8');
    assert.ok(octets <= 75, `Line exceeded 75 octets (${octets}): ${line}`);
  }

  // Ensure folded continuation uses single leading space and Unicode survived intact
  const unfolded = vcard.vcfContent.replace(/\r\n /g, '');
  assert.ok(unfolded.includes('മലബാർ'));

  // Missing or invalid phone refuses vCard generation
  const noPhoneVCard = buildLeadVCard(
    { id: 'lead-x', name: 'No Phone', phone: null, email: 'a@b.com', companyName: null },
    { includeName: true, includePhone: true, includeEmail: true, includeCompany: false },
  );
  assert.equal(noPhoneVCard, null);

  // Works cleanly when email is missing
  const noEmailVCard = buildLeadVCard(
    { id: 'lead-y', name: 'Valid Lead', phone: '+971 50 123 4567', email: null, companyName: null },
    { includeName: true, includePhone: true, includeEmail: false, includeCompany: false },
  );
  assert.ok(noEmailVCard);
  assert.ok(noEmailVCard.vcfContent.includes('TEL;TYPE=CELL:+971501234567\r\n'));
  assert.equal(noEmailVCard.vcfContent.includes('EMAIL'), false);
});

test('foldVCardLine never splits multi-byte Unicode codepoints', () => {
  const sample = 'FN:' + 'അ'.repeat(30); // Each Malayalam letter is 3 UTF-8 bytes
  const folded = foldVCardLine(sample, 75);
  const segments = folded.split('\r\n');
  assert.ok(segments.length >= 2);
  for (const seg of segments) {
    assert.equal(Buffer.from(seg, 'utf8').toString('utf8'), seg);
    assert.ok(Buffer.byteLength(seg, 'utf8') <= 75);
  }
});

test('canDeviceShareVCardFiles checks navigator.canShare safely', () => {
  assert.equal(canDeviceShareVCardFiles(), false);
});
