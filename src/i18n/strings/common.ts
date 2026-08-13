import { defineStrings } from '../define';

/**
 * Shared verbs and nouns. If a string is used on one screen only, it belongs in
 * that screen's namespace.
 *
 * Nothing unreferenced lives here. A string nobody renders is a string nobody has
 * read in context, and the next person to reach for it inherits a translation
 * that was never checked against a layout.
 */
export const common = defineStrings({
  en: {
    'common.cancel': 'Cancel',
    'common.delete': 'Delete',
    'common.remove': 'Remove',
    'common.edit': 'Edit',
    'common.close': 'Close',
    'common.back': 'Back',
    'common.optional': 'Optional',
  },
  ar: {
    'common.cancel': 'إلغاء',
    'common.delete': 'حذف',
    'common.remove': 'إزالة',
    'common.edit': 'تعديل',
    'common.close': 'إغلاق',
    'common.back': 'رجوع',
    'common.optional': 'اختياري',
  },
});
