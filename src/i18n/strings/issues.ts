import { defineStrings } from '../define';

/**
 * The issues list and the issue detail.
 *
 * Severities and statuses are not here: they are glossary terms and come from
 * domain.ts through severityLabel / statusLabel, so the pill, the spec row, the
 * segmented control and the screen reader all say the same word.
 */
export const issues = defineStrings({
  en: {
    'issues.overline': 'Problems',
    'issues.report': 'Report issue',
    'issues.edit': 'Edit issue',
    'issues.delete': 'Delete issue',

    'issues.openCount': { one: '{count} open', other: '{count} open' },
    'issues.photoCount': { one: '{count} photo', other: '{count} photos' },
    'issues.cardA11y': '{title}. {severity} severity, {status}.',

    'issues.empty.title': 'No issues',
    'issues.empty.body':
      'When something feels off, report it here so it does not get forgotten.',

    'issues.backA11y': 'Back to issues',
    'issues.photoA11y': 'Photo {index} of {total}',

    'issues.field.reported': 'Reported',
    'issues.field.severity': 'Severity',
    'issues.field.status': 'Status',
    'issues.field.photos': 'Photos',
    /** Only present on a shared car, where the answer is not always the reader. */
    'issues.field.reportedBy': 'Reported by',
    'issues.field.fixed': 'Fixed',
    'issues.field.fixedBy': 'Fixed by',
    'issues.markedByHand': 'Marked by hand',

    'issues.fixWithService': 'Fix with a service',
    'issues.logNewService': 'Log new service',
    'issues.orLinkExisting': 'Or link one you logged',
    'issues.noServices': 'No services logged yet. Log one and it links here.',
    'issues.linkA11y': 'Link {label}, {date}, {mileage}',
    'issues.fixedByA11y': 'Fixed by {label}. View service',

    'issues.deleteTitle': 'Delete issue?',
    'issues.deleteBody': 'This removes the issue and its photos from the record.',
  },
  ar: {
    'issues.overline': 'الأعطال',
    'issues.report': 'الإبلاغ عن مشكلة',
    'issues.edit': 'تعديل المشكلة',
    'issues.delete': 'حذف المشكلة',

    'issues.openCount': {
      zero: 'لا مشاكل مفتوحة',
      one: 'مشكلة واحدة مفتوحة',
      two: 'مشكلتان مفتوحتان',
      few: '{count} مشاكل مفتوحة',
      many: '{count} مشكلة مفتوحة',
      other: '{count} مشكلة مفتوحة',
    },
    'issues.photoCount': {
      zero: 'لا صور',
      one: 'صورة واحدة',
      two: 'صورتان',
      few: '{count} صور',
      many: '{count} صورة',
      other: '{count} صورة',
    },
    'issues.cardA11y': '{title}. خطورة {severity}، {status}.',

    'issues.empty.title': 'لا توجد مشاكل',
    'issues.empty.body': 'عندما تلاحظ شيئًا غير طبيعي، أبلغ عنه هنا حتى لا يُنسى.',

    'issues.backA11y': 'العودة إلى المشاكل',
    'issues.photoA11y': 'الصورة {index} من {total}',

    'issues.field.reported': 'تاريخ الإبلاغ',
    'issues.field.severity': 'الخطورة',
    'issues.field.status': 'الحالة',
    'issues.field.photos': 'الصور',
    // بواسطة rather than a verb: the value can be a name or "أنت", and Arabic
    // would make the verb agree with a gender the app does not know.
    'issues.field.reportedBy': 'بواسطة',
    'issues.field.fixed': 'تاريخ الإصلاح',
    'issues.field.fixedBy': 'تم الإصلاح بواسطة',
    'issues.markedByHand': 'تم التحديد يدويًا',

    'issues.fixWithService': 'الإصلاح عبر صيانة',
    'issues.logNewService': 'تسجيل صيانة جديدة',
    'issues.orLinkExisting': 'أو اربطها بصيانة سجّلتها',
    'issues.noServices': 'لا توجد صيانات مسجلة بعد. سجّل واحدة وستُربط هنا.',
    'issues.linkA11y': 'ربط {label}، {date}، {mileage}',
    'issues.fixedByA11y': 'تم الإصلاح بواسطة {label}. عرض الصيانة',

    'issues.deleteTitle': 'حذف المشكلة؟',
    'issues.deleteBody': 'تُحذف المشكلة وصورها من السجل.',
  },
});
