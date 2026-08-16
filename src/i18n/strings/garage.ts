import { defineStrings } from '../define';

/**
 * The car switcher: the count above the title, the empty state, the add-car
 * entry point, and the card a person hears when they cannot see it.
 *
 * The big title is the place, not the wordmark, so it translates: it sits over
 * a count of what the place holds, and the empty state one screen state away
 * already says "جراجك فارغ". The wordmark on the sign in screen is the one that
 * stays "Garage".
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

    'garage.addCar': 'Add car',
    'garage.active': 'Active',

    /**
     * The chooser says which cars have other people on them. Somebody else's
     * car is stamped from the reader's side rather than named after its owner:
     * the name is one tap away on the sharing screen, and a pill is no place
     * for an email address.
     */
    'garage.shared.withYou': 'Shared with you',
    'garage.shared.withOthers': { one: 'Shared with 1 person', other: 'Shared with {count} people' },

    'garage.card.a11y': '{name}, {spec}, {mileage}. Open dashboard. Long press to edit.',
    /** Same line with the sharing stamp spoken as its own sentence. */
    'garage.card.a11yShared':
      '{name}, {spec}, {mileage}. {sharing}. Open dashboard. Long press to edit.',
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

    'garage.addCar': 'إضافة سيارة',
    'garage.active': 'الحالية',

    'garage.shared.withYou': 'مشاركة معك',
    'garage.shared.withOthers': {
      zero: 'غير مشاركة',
      one: 'مشاركة مع شخص واحد',
      two: 'مشاركة مع شخصين',
      few: 'مشاركة مع {count} أشخاص',
      many: 'مشاركة مع {count} شخصًا',
      other: 'مشاركة مع {count} شخص',
    },

    'garage.card.a11y': '{name}، {spec}، {mileage}. افتح لوحة القيادة. اضغط مطولًا للتعديل.',
    'garage.card.a11yShared':
      '{name}، {spec}، {mileage}. {sharing}. افتح لوحة القيادة. اضغط مطولًا للتعديل.',
  },
});
