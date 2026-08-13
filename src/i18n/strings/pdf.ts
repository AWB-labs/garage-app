import { defineStrings } from '../define';

/**
 * The printed record. Document copy, not interface copy: it is read once, on
 * paper or in a viewer, by somebody who may not have the app in front of them.
 * Headings say what the column holds, not what to do.
 */
export const pdf = defineStrings({
  en: {
    'pdf.title': 'Garage record',
    'pdf.exportedOn': 'Exported {date}',
    'pdf.shareTitle': 'Garage record',
    'pdf.fileName': 'garage-record',

    'pdf.summary.cars': { one: '{count} car', other: '{count} cars' },
    'pdf.summary.services': { one: '{count} service', other: '{count} services' },
    'pdf.summary.spend': 'Total spend {amount}',
    'pdf.noCars': 'This garage is empty.',

    'pdf.section.details': 'Details',
    'pdf.section.service': 'Service history',
    'pdf.section.reminders': 'Service reminders',
    'pdf.section.issues': 'Issues',
    'pdf.section.notes': 'Notes',
    'pdf.section.mileage': 'Mileage log',
    'pdf.section.spend': 'Spend by service',

    'pdf.field.year': 'Year',
    'pdf.field.plate': 'Plate',
    'pdf.field.vin': 'VIN',
    'pdf.field.mileage': 'Current mileage',
    'pdf.field.role': 'Your access',
    'pdf.field.added': 'Added',

    'pdf.col.date': 'Date',
    'pdf.col.service': 'Service',
    'pdf.col.mileage': 'Mileage',
    'pdf.col.cost': 'Cost',
    'pdf.col.shop': 'Shop',
    'pdf.col.notes': 'Notes',
    'pdf.col.every': 'Every',
    'pdf.col.lastDone': 'Last done',
    'pdf.col.state': 'State',
    'pdf.col.issue': 'Issue',
    'pdf.col.severity': 'Severity',
    'pdf.col.status': 'Status',
    'pdf.col.reported': 'Reported',
    'pdf.col.reading': 'Reading',
    'pdf.col.count': 'Count',
    'pdf.col.total': 'Total',

    'pdf.days': { one: '{count} day', other: '{count} days' },
    'pdf.pinned': 'Pinned',
    'pdf.total': 'Total',

    'pdf.empty.service': 'No service logged yet.',
    'pdf.empty.reminders': 'No reminders set.',
    'pdf.empty.issues': 'No issues reported.',
    'pdf.empty.notes': 'No notes.',
    'pdf.empty.mileage': 'No mileage readings yet.',

    'pdf.photosOmitted': 'Photos stay on the phone that took them and are not included here.',
  },
  ar: {
    'pdf.title': 'سجل الجراج',
    'pdf.exportedOn': 'تم التصدير في {date}',
    'pdf.shareTitle': 'سجل الجراج',
    'pdf.fileName': 'garage-record',

    'pdf.summary.cars': {
      zero: 'لا سيارات',
      one: 'سيارة واحدة',
      two: 'سيارتان',
      few: '{count} سيارات',
      many: '{count} سيارة',
      other: '{count} سيارة',
    },
    'pdf.summary.services': {
      zero: 'لا صيانات',
      one: 'صيانة واحدة',
      two: 'صيانتان',
      few: '{count} صيانات',
      many: '{count} صيانة',
      other: '{count} صيانة',
    },
    'pdf.summary.spend': 'إجمالي الإنفاق {amount}',
    'pdf.noCars': 'هذا الجراج فارغ.',

    'pdf.section.details': 'التفاصيل',
    'pdf.section.service': 'سجل الصيانة',
    'pdf.section.reminders': 'تذكيرات الصيانة',
    'pdf.section.issues': 'المشاكل',
    'pdf.section.notes': 'الملاحظات',
    'pdf.section.mileage': 'سجل العداد',
    'pdf.section.spend': 'الإنفاق حسب الصيانة',

    'pdf.field.year': 'سنة الصنع',
    'pdf.field.plate': 'رقم اللوحة',
    'pdf.field.vin': 'رقم الهيكل',
    'pdf.field.mileage': 'قراءة العداد الحالية',
    'pdf.field.role': 'وصولك',
    'pdf.field.added': 'تاريخ الإضافة',

    'pdf.col.date': 'التاريخ',
    'pdf.col.service': 'الصيانة',
    'pdf.col.mileage': 'العداد',
    'pdf.col.cost': 'التكلفة',
    'pdf.col.shop': 'الورشة',
    'pdf.col.notes': 'ملاحظات',
    'pdf.col.every': 'كل',
    'pdf.col.lastDone': 'آخر مرة',
    'pdf.col.state': 'الحالة',
    'pdf.col.issue': 'المشكلة',
    'pdf.col.severity': 'الخطورة',
    'pdf.col.status': 'الحالة',
    'pdf.col.reported': 'تاريخ الإبلاغ',
    'pdf.col.reading': 'القراءة',
    'pdf.col.count': 'العدد',
    'pdf.col.total': 'الإجمالي',

    'pdf.days': {
      zero: 'بلا مدة',
      one: 'يوم واحد',
      two: 'يومان',
      few: '{count} أيام',
      many: '{count} يومًا',
      other: '{count} يوم',
    },
    'pdf.pinned': 'مثبتة',
    'pdf.total': 'الإجمالي',

    'pdf.empty.service': 'لا توجد صيانة مسجلة بعد.',
    'pdf.empty.reminders': 'لا توجد تذكيرات.',
    'pdf.empty.issues': 'لا توجد مشاكل مسجلة.',
    'pdf.empty.notes': 'لا توجد ملاحظات.',
    'pdf.empty.mileage': 'لا توجد قراءات عداد بعد.',

    'pdf.photosOmitted': 'الصور تبقى على الهاتف الذي التقطها ولا تظهر هنا.',
  },
});
