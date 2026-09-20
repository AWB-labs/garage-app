import { defineStrings } from '../define';

/**
 * The car switcher: the count above the title, the empty state, the add-car
 * entry point, and the card a person hears when they cannot see it.
 *
 * The big title is the place, not the wordmark, so it translates: it sits over
 * a count of what the place holds, and the empty state one screen state away
 * already says "جراجك فارغ". "Garage" stays Latin only where it names
 * the app, which on this screen it does not.
 *
 * The empty garage is also the first thing a new install shows, so it carries
 * both openings: start a car from scratch, or bring a backup across from the
 * phone this one replaces.
 *
 * `garage.carCount` is why the six Arabic forms exist. One car is سيارة واحدة,
 * two is the dual سيارتان with no numeral at all, three to ten take the broken
 * plural سيارات, and eleven upwards go back to the singular سيارة after the
 * number. An English one/other pair would get most of a real garage wrong.
 */
export const garage = defineStrings({
  en: {
    'garage.title': 'Garage',
    'garage.carCount': { one: '1 car', other: '{count} cars' },
    'garage.settings': 'Settings',

    'garage.empty.title': 'Your garage is empty',
    'garage.empty.body': 'Add your first car to start tracking services, issues, and mileage.',
    'garage.empty.action': 'Add your first car',
    'garage.empty.restore': 'Restore from a backup',
    'garage.empty.restoreHint': 'Coming from another phone? Bring your garage across.',

    'garage.addCar': 'Add car',
    'garage.active': 'Active',

    'garage.card.a11y': '{name}, {spec}, {mileage}. Open dashboard. Long press to edit.',
  },
  ar: {
    'garage.title': 'الجراج',
    'garage.carCount': {
      zero: 'لا سيارات',
      one: 'سيارة واحدة',
      two: 'سيارتان',
      few: '{count} سيارات',
      many: '{count} سيارة',
      other: '{count} سيارة',
    },
    'garage.settings': 'الإعدادات',

    'garage.empty.title': 'جراجك فارغ',
    'garage.empty.body': 'أضف سيارتك الأولى لتتابع الصيانة والمشاكل وقراءة العداد.',
    'garage.empty.action': 'إضافة سيارتك الأولى',
    'garage.empty.restore': 'استعادة من نسخة احتياطية',
    'garage.empty.restoreHint': 'قادم من هاتف آخر؟ انقل جراجك إلى هنا.',

    'garage.addCar': 'إضافة سيارة',
    'garage.active': 'الحالية',

    'garage.card.a11y': '{name}، {spec}، {mileage}. افتح لوحة القيادة. اضغط مطولًا للتعديل.',
  },
});
