import { defineStrings } from '../define';

/**
 * The living timeline: one feed of every service, fuel-up, issue, note and
 * mileage update on a car.
 *
 * The screen title is `nav.timeline`, not a key here: it names the section, and
 * the section is named in one place. What lives here is the copy that only this
 * screen says.
 */
export const timeline = defineStrings({
  en: {
    'timeline.overline': 'Every event',
    'timeline.eventCount': { one: '{count} event', other: '{count} events' },

    /** Date, then the odometer reading where the row carries one. */
    'timeline.row.caption': '{date} · {mileage}',
    'timeline.mileageUpdate': 'Mileage update',

    'timeline.refreshError': "Couldn't refresh. Pull down to try again.",

    'timeline.empty.title': 'Nothing logged yet',
    'timeline.empty.body':
      "Services, fuel-ups, issues, notes, and mileage updates will build this car's story.",
    'timeline.empty.action': 'Log service',

    'timeline.a11y.service': '{label}, {date}. View service details',
    'timeline.a11y.issue': '{title}. Severity {severity}, status {status}. View issue',
    'timeline.a11y.note': 'Note, {date}. Edit note',
    'timeline.a11y.mileage': 'Mileage update, {reading}, {date}',
    'timeline.a11y.fuel': 'Fuel-up, {liters}, {date}. Edit fuel-up',
  },
  ar: {
    'timeline.overline': 'كل حدث',
    'timeline.eventCount': {
      zero: 'لا أحداث',
      one: 'حدث واحد',
      two: 'حدثان',
      few: '{count} أحداث',
      many: '{count} حدثًا',
      other: '{count} حدث',
    },

    'timeline.row.caption': '{date} · {mileage}',
    'timeline.mileageUpdate': 'تحديث العداد',

    'timeline.refreshError': 'تعذّر التحديث. اسحب للأسفل للمحاولة مرة أخرى.',

    'timeline.empty.title': 'لم يُسجَّل شيء بعد',
    'timeline.empty.body': 'الصيانة وتعبئات الوقود والمشاكل والملاحظات وتحديثات العداد ستبني قصة هذه السيارة.',
    'timeline.empty.action': 'تسجيل صيانة',

    'timeline.a11y.service': '{label}، {date}. عرض تفاصيل الصيانة',
    'timeline.a11y.issue': '{title}. الخطورة {severity}، الحالة {status}. عرض المشكلة',
    'timeline.a11y.note': 'ملاحظة، {date}. تعديل الملاحظة',
    'timeline.a11y.mileage': 'تحديث العداد، {reading}، {date}',
    'timeline.a11y.fuel': 'تعبئة وقود، {liters}، {date}. تعديل التعبئة',
  },
});
