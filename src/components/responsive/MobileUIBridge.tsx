'use client';
import React from 'react';

/**
 * Global, mobile-only guardrails. Include once in the root layout.
 * Desktop (≥md) remains unchanged.
 */
export default function MobileUIBridge() {
  return (
    <style
      dangerouslySetInnerHTML={{
        __html: `
/* ---- GLOBAL ---- */
@media (max-width: 768px) {
  html, body { overflow-x: hidden; }
  .page-shell { padding-left: 1rem; padding-right: 1rem; }
  .stack-on-mobile { display:grid; grid-template-columns:1fr; gap:.75rem; }
  .stack-on-mobile > * { min-width: 0; }

  /* ---- CARDS ---- */
  .q-card { overflow:hidden; }
  .q-card-header h1, .q-card-header h2, .q-card-header h3 { 
    word-break: break-word; overflow-wrap:anywhere; line-height:1.2; 
  }
  .q-card-content, .q-card-footer { padding-left:1rem !important; padding-right:1rem !important; }
  .q-media { width:100% !important; height:auto !important; overflow:hidden; border-radius:.75rem; }
  .q-media * { width:100% !important; height:100% !important; max-width:100% !important; }

  /* ---- BUTTON / BADGE / CHIP ---- */
  .btn-group, [role="group"], .q-badge { flex-wrap:wrap; row-gap:.5rem; white-space:normal; line-height:1.2; }
  .q-badge * { min-width:0; }

  /* ---- TABS ---- */
  .q-tabs-list { display:flex; flex-wrap:wrap; gap:.5rem; width:100%; padding:.5rem; border-radius:.75rem; }
  .q-tabs-trigger { white-space:normal; min-width:0; padding:.4rem .6rem; line-height:1.2; }

  /* ---- FORMS ---- */
  .form-row { display:grid; grid-template-columns:1fr; gap:.5rem; }
  .form-row label, .form-row .description, .form-row .message { 
    white-space:normal; word-break:break-word; overflow-wrap:anywhere; 
  }

  /* ---- SCROLL AREA ---- */
  .radix-scroll-area { max-width:100%; }
  .radix-scroll-area [data-radix-scroll-area-viewport] { max-width:100%; }

  /* ---- DIALOGS / TOAST ---- */
  .dialog-content { width:92vw !important; max-width:92vw !important; max-height:90vh; overflow-y:auto; border-radius:.75rem; }
  .toast-card { max-width:92vw; word-break:break-word; overflow-wrap:anywhere; }

  /* ---- CARD GRIDS ---- */
  .grid.grid-cols-1 { justify-items:stretch; }

  /* Prevent any horizontal overflow inside complex components */
  .no-overflow, .q-card, .q-tabs-list, .radix-scroll-area { overflow-x:hidden; }
}
`,
      }}
    />
  );
}
