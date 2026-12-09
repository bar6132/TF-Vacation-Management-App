/** One place for status labels and colors, shared by badges, the calendar and its legend. */
export const STATUS_STYLES = {
  PENDING: {
    label: 'Pending',
    badge: 'border-amber-300 bg-amber-50 text-amber-800',
    // Dashed + light = "not confirmed yet": distinguishable even without color vision.
    chip: 'border border-dashed border-amber-500 bg-amber-50 text-amber-900 hover:bg-amber-100',
  },
  APPROVED: {
    label: 'Approved',
    badge: 'border-emerald-300 bg-emerald-50 text-emerald-800',
    chip: 'border border-emerald-800 bg-emerald-700 text-white hover:bg-emerald-800',
  },
  REJECTED: {
    label: 'Rejected',
    badge: 'border-red-300 bg-red-50 text-red-800',
    chip: 'border border-red-300 bg-red-50 text-red-800',
  },
};

// Icons are named (not imported) so this stays a plain data module; see StatusIcon.vue.
export const STATUS_ICONS = { PENDING: 'clock', APPROVED: 'check', REJECTED: 'x' };

export const STATUS_OPTIONS = ['PENDING', 'APPROVED', 'REJECTED'];
