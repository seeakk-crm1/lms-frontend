import React from 'react';
import type { WhatsAppMessageTemplate } from '../../services/whatsappAutomation.api';

/** A template as a WhatsApp bubble */
const TemplatePreview: React.FC<{ template: WhatsAppMessageTemplate; body: string }> = ({ template, body }) => (
  <div className="max-w-sm rounded-control border border-line bg-emerald-50 p-3 text-sm text-ink" data-testid="whatsapp-template-preview">
    {template.header && <p className="mb-1 font-semibold">{template.header}</p>}
    <p className="whitespace-pre-wrap break-words">{body}</p>
    {template.footer && <p className="mt-2 text-xs text-ink-soft">{template.footer}</p>}
    {template.buttons.length > 0 && (
      <ul className="mt-2 border-t border-emerald-200 pt-2 text-center text-xs font-medium text-emerald-800">
        {template.buttons.map((label, index) => <li key={index} className="py-0.5">{label}</li>)}
      </ul>
    )}
  </div>
);

export default TemplatePreview;
