import { defineStrings } from '../define';

/**
 * The Stats section.
 *
 * "Service" is الصيانة, per the glossary in domain.ts, and it counts like an
 * ordinary feminine noun: صيانتان for two, صيانات for three to ten, صيانة again
 * from eleven up. The zero form of the costless line is a statement rather than
 * a count, because "0 services have no recorded cost" is a sentence nobody says.
 *
 * The screen reader separator is a string of its own: Arabic separates a list
 * with ، not with a Latin comma, and a screen reader pauses on the one it knows.
 */
export const stats = defineStrings({
  en: {
    'stats.overline': 'All time',
    'stats.title': 'Spend',

    'stats.serviceCount': { one: '{count} service', other: '{count} services' },

    'stats.totalSpent': 'Total spent',
    'stats.acrossSince': 'across {services} since {year}',
    'stats.a11y.total': 'Total spent {amount}, across {services} since {year}',

    'stats.costByCategory': 'Cost by category',
    'stats.a11y.category': '{label}, {services}, {amount}',

    'stats.servicesPerYear': 'Services per year',
    'stats.a11y.yearCount': '{services} in {year}',
    'stats.a11y.separator': ', ',

    'stats.costless': {
      one: '{count} service has no recorded cost.',
      other: '{count} services have no recorded cost.',
    },

    'stats.empty.title': 'Nothing to count yet',
    'stats.empty.body': 'Log services with costs and Garage will show where the money goes.',
    'stats.logService': 'Log service',

    'stats.spend.empty': 'No costs logged in the last year.',
    'stats.spend.summary': {
      one: '{total} in the last month, highest in {month}.',
      other: '{total} in the last {count} months, highest in {month}.',
    },
  },
  ar: {
    'stats.overline': 'منذ البداية',
    'stats.title': 'الإنفاق',

    'stats.serviceCount': {
      zero: 'لا صيانات',
      one: 'صيانة واحدة',
      two: 'صيانتان',
      few: '{count} صيانات',
      many: '{count} صيانة',
      other: '{count} صيانة',
    },

    'stats.totalSpent': 'إجمالي الإنفاق',
    'stats.acrossSince': 'في {services} منذ {year}',
    'stats.a11y.total': 'إجمالي الإنفاق {amount}، في {services} منذ {year}',

    'stats.costByCategory': 'التكلفة حسب الفئة',
    'stats.a11y.category': '{label}، {services}، {amount}',

    'stats.servicesPerYear': 'الصيانات لكل سنة',
    'stats.a11y.yearCount': '{services} في {year}',
    'stats.a11y.separator': '، ',

    'stats.costless': {
      zero: 'كل الصيانات لها تكلفة مسجلة.',
      one: 'صيانة واحدة بلا تكلفة مسجلة.',
      two: 'صيانتان بلا تكلفة مسجلة.',
      few: '{count} صيانات بلا تكلفة مسجلة.',
      many: '{count} صيانة بلا تكلفة مسجلة.',
      other: '{count} صيانة بلا تكلفة مسجلة.',
    },

    'stats.empty.title': 'لا شيء لحسابه بعد',
    'stats.empty.body': 'سجّل الصيانة مع تكلفتها وسيعرض Garage أين تذهب النقود.',
    'stats.logService': 'تسجيل صيانة',

    'stats.spend.empty': 'لا توجد تكاليف مسجلة خلال السنة الماضية.',
    'stats.spend.summary': {
      zero: '{total} خلال السنة الماضية، أعلاها في {month}.',
      one: '{total} خلال شهر واحد، أعلاه في {month}.',
      two: '{total} خلال شهرين، أعلاهما في {month}.',
      few: '{total} خلال آخر {count} أشهر، أعلاها في {month}.',
      many: '{total} خلال آخر {count} شهرًا، أعلاها في {month}.',
      other: '{total} خلال آخر {count} شهر، أعلاها في {month}.',
    },
  },
});
