/**
 * Centralized Overlay Z-Index Hierarchy
 *
 * Ensures consistent stacking order across drawers, popups, modals, and tooltips.
 */
export const OVERLAY_Z_INDEX = {
  PAGE_MODAL: 900,             // Dialogs of a page; stay under every drawer and gate
  DROPDOWN: 1000,
  PAGE_DRAWER: 9990,           // Dashboard customiser
  MANDATORY_GATE: 9997,        // Overdue follow-up gate (backdrop, panel +1), next follow-up gate +2
  FOLLOWUP_PROMPT: 10100,      // "Open this lead?" after a follow-up is saved
  VIEW_DRAWER: 10200,          // LeadViewDrawer, LeadHistoryDrawer
  SETUP_MODAL: 10300,          // Export, bulk-assign review, dashboard sections
  FORM_DRAWER: 10350,          // LeadFormDrawer (Edit Lead / Create Lead)
  CHILD_MODAL_OVERLAY: 10490,  // Backdrop for child modals opened over drawers
  CHILD_MODAL: 10500,          // LOBModal, AdvancePaymentModal, StageRulesTransitionModal, LOBExitReasonModal
  CRITICAL_MODAL: 10600,       // DeleteLeadModal, Image Preview Modal
} as const;
