import { defineStrings } from '../define';

/**
 * The vocabulary. DESIGN.md section 8 fixes the English words; this fixes their
 * Arabic counterparts, and everything else in src/i18n/strings has to use these
 * rather than reach for a synonym.
 *
 * Two calls worth recording, because both look like drift and neither is:
 *
 * - Service is "الصيانة", not "خدمة". The English rule exists to keep the
 *   clinical word "Maintenance" out of the interface; in Arabic صيانة IS the
 *   everyday word, the one said at the garage counter, while خدمة reads as
 *   customer service. Following the rule's letter here would break its point.
 * - Garage is "الجراج", the word people actually use, not the formal المرآب.
 *   The product name stays "Garage" wherever it names the app.
 *
 * Arabic punctuation is Arabic: ، and ؟ and ؛, never their Latin shapes. The
 * no-dashes rule from DESIGN.md holds in both languages.
 */
export const domain = defineStrings({
  en: {
    'domain.service.oil': 'Oil change',
    'domain.service.tires': 'Tires',
    'domain.service.brakes': 'Brakes',
    'domain.service.filters': 'Filters',
    'domain.service.battery': 'Battery',
    'domain.service.inspection': 'Inspection',
    'domain.service.transmission': 'Transmission oil',
    'domain.service.brakeFluid': 'Brake fluid',
    'domain.service.coolant': 'Coolant',
    'domain.service.custom': 'Custom',

    // Oil is the one fluid whose service has a name of its own.
    'domain.fluid.oil': 'Engine oil',

    'domain.fuel.grade': '{grade} octane',

    'domain.severity.low': 'Low',
    'domain.severity.medium': 'Medium',
    'domain.severity.critical': 'Critical',

    'domain.status.open': 'Open',
    'domain.status.monitoring': 'Monitoring',
    'domain.status.fixed': 'Fixed',

    'domain.reminder.upcoming': 'Upcoming',
    'domain.reminder.dueSoon': 'Due soon',
    'domain.reminder.overdue': 'Overdue',

    'domain.unit.km': 'km',
    'domain.unit.mi': 'mi',
    'domain.unit.kilometers': 'Kilometers',
    'domain.unit.miles': 'Miles',

    // English stamps the ISO code, per DESIGN.md ("EGP 1,450"). Arabic stamps
    // the symbol, which is what the same amount looks like written by hand.
    'domain.currency.EGP': 'EGP',
    'domain.currency.USD': 'USD',
    'domain.currency.EUR': 'EUR',
    'domain.currency.GBP': 'GBP',
    'domain.currency.SAR': 'SAR',
    'domain.currency.AED': 'AED',
  },
  ar: {
    'domain.service.oil': 'تغيير الزيت',
    'domain.service.tires': 'الإطارات',
    'domain.service.brakes': 'الفرامل',
    'domain.service.filters': 'الفلاتر',
    'domain.service.battery': 'البطارية',
    'domain.service.inspection': 'الفحص',
    'domain.service.transmission': 'زيت ناقل الحركة',
    'domain.service.brakeFluid': 'زيت الفرامل',
    'domain.service.coolant': 'سائل التبريد',
    'domain.service.custom': 'مخصص',

    'domain.fluid.oil': 'زيت المحرك',

    'domain.fuel.grade': 'بنزين {grade}',

    'domain.severity.low': 'منخفضة',
    'domain.severity.medium': 'متوسطة',
    'domain.severity.critical': 'حرجة',

    'domain.status.open': 'مفتوحة',
    'domain.status.monitoring': 'تحت الملاحظة',
    'domain.status.fixed': 'مُصلَحة',


    'domain.reminder.upcoming': 'قادمة',
    'domain.reminder.dueSoon': 'مستحقة قريبًا',
    'domain.reminder.overdue': 'متأخرة',

    'domain.unit.km': 'كم',
    'domain.unit.mi': 'ميل',
    'domain.unit.kilometers': 'كيلومترات',
    'domain.unit.miles': 'أميال',

    'domain.currency.EGP': 'ج.م',
    'domain.currency.USD': '$',
    'domain.currency.EUR': '€',
    'domain.currency.GBP': '£',
    'domain.currency.SAR': 'ر.س',
    'domain.currency.AED': 'د.إ',
  },
});
