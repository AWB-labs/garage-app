import { defineStrings } from '../define';

/**
 * The six section names in the car tab bar, plus Service, which is a section
 * without a tab: it opens from the dashboard. "Service" is صيانة in Arabic: see the note in domain.ts for
 * why that is the vocabulary rule being followed rather than broken.
 *
 * The chrome above the sections lives here too. It is navigation, not content:
 * the same three controls sit on all six screens and none of them belongs to
 * the screen underneath.
 */
export const nav = defineStrings({
  en: {
    'nav.dashboard': 'Dashboard',
    'nav.timeline': 'Timeline',
    'nav.fuel': 'Fuel',
    'nav.service': 'Service',
    'nav.issues': 'Issues',
    'nav.notes': 'Notes',
    'nav.stats': 'Stats',

    'nav.switchCar': '{name}. Switch car',
    'nav.settings': 'Settings',
  },
  ar: {
    'nav.dashboard': 'لوحة القيادة',
    'nav.timeline': 'السجل الزمني',
    'nav.fuel': 'الوقود',
    'nav.service': 'الصيانة',
    'nav.issues': 'المشاكل',
    'nav.notes': 'الملاحظات',
    'nav.stats': 'الإحصائيات',

    'nav.switchCar': '{name}. تبديل السيارة',
    'nav.settings': 'الإعدادات',
  },
});
