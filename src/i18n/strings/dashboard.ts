import { defineStrings } from '../define';

/**
 * The per-car instrument cluster: odometer label, next-up strip, issues tile,
 * and the way into Service.
 *
 * The due copy is assembled from pieces rather than written as one sentence per
 * case, because the two tracks (distance and days) are independently present.
 * "left" is a suffix in English and a prefix in Arabic, so it is its own
 * template with the joined parts dropped into it, never a concatenation.
 */
export const dashboard = defineStrings({
  en: {
    'dashboard.odometer': 'Odometer',

    'dashboard.nextUp': 'Next up',
    'dashboard.nextUp.a11y': 'Next up: {label}, {state}, {due}. Opens Service',
    'dashboard.nextUp.empty': 'No reminders yet. Add one from Service.',
    'dashboard.nextUp.emptyA11y': 'No reminders yet. Opens Service to add one',

    'dashboard.service.last': '{label} · {date}',
    'dashboard.service.none': 'No services logged yet',
    'dashboard.service.a11y': 'Service. {summary}. Opens Service',
    'dashboard.myCar.a11y': 'My car. {summary}. Opens My car',

    'dashboard.issues.openCount': { one: 'open issue', other: 'open issues' },
    'dashboard.issues.none': 'No open issues',
    'dashboard.issues.a11y': {
      one: '{count} open issue. Opens Issues',
      other: '{count} open issues. Opens Issues',
    },
    'dashboard.issues.noneA11y': 'No open issues. Opens Issues',

    'dashboard.due.days': { one: '{count} day', other: '{count} days' },
    'dashboard.due.overdueBy': 'Overdue by {amount}',
    'dashboard.due.left': '{parts} left',
    'dashboard.due.or': 'or',
    'dashboard.due.scheduled': 'Scheduled',

    'dashboard.health': 'Health',
    'dashboard.health.a11y': 'Health {score} out of 100',
    'dashboard.health.hint': 'Shows what lowered the score',
    'dashboard.health.allClear': 'All clear. No deductions.',
    'dashboard.health.deduction': {
      one: '{label}, minus {count} point',
      other: '{label}, minus {count} points',
    },
    'dashboard.health.deductionOverdue': '{label} overdue',
    'dashboard.health.deductionDueSoon': '{label} due soon',

    'dashboard.quickActions': 'Quick actions',
    'dashboard.quickActions.close': 'Close quick actions',
    'dashboard.action.logFuel': 'Log fuel-up',
    'dashboard.action.logService': 'Log service',
    'dashboard.action.updateMileage': 'Update mileage',
    'dashboard.action.reportIssue': 'Report issue',
    'dashboard.action.addNote': 'Add note',
  },
  ar: {
    'dashboard.odometer': 'عداد المسافة',

    'dashboard.nextUp': 'التالي',
    'dashboard.nextUp.a11y': 'التالي: {label}، {state}، {due}. يفتح الصيانة',
    'dashboard.nextUp.empty': 'لا تذكيرات بعد. أضف واحدًا من الصيانة.',
    'dashboard.nextUp.emptyA11y': 'لا تذكيرات بعد. يفتح الصيانة لإضافة تذكير',

    'dashboard.service.last': '{label} · {date}',
    'dashboard.service.none': 'لا صيانات مسجلة بعد',
    'dashboard.service.a11y': 'الصيانة. {summary}. يفتح الصيانة',
    'dashboard.myCar.a11y': 'سيارتي. {summary}. يفتح سيارتي',

    'dashboard.issues.openCount': {
      zero: 'مشاكل مفتوحة',
      one: 'مشكلة مفتوحة',
      two: 'مشكلتان مفتوحتان',
      few: 'مشاكل مفتوحة',
      many: 'مشكلة مفتوحة',
      other: 'مشكلة مفتوحة',
    },
    'dashboard.issues.none': 'لا مشاكل مفتوحة',
    'dashboard.issues.a11y': {
      zero: 'لا مشاكل مفتوحة. يفتح المشاكل',
      one: 'مشكلة واحدة مفتوحة. يفتح المشاكل',
      two: 'مشكلتان مفتوحتان. يفتح المشاكل',
      few: '{count} مشاكل مفتوحة. يفتح المشاكل',
      many: '{count} مشكلة مفتوحة. يفتح المشاكل',
      other: '{count} مشكلة مفتوحة. يفتح المشاكل',
    },
    'dashboard.issues.noneA11y': 'لا مشاكل مفتوحة. يفتح المشاكل',

    'dashboard.due.days': {
      zero: '{count} يوم',
      one: 'يوم واحد',
      two: 'يومان',
      few: '{count} أيام',
      many: '{count} يومًا',
      other: '{count} يوم',
    },
    'dashboard.due.overdueBy': 'متأخرة بمقدار {amount}',
    'dashboard.due.left': 'باقي {parts}',
    'dashboard.due.or': 'أو',
    'dashboard.due.scheduled': 'مجدولة',

    'dashboard.health': 'الحالة العامة',
    'dashboard.health.a11y': 'الحالة العامة {score} من 100',
    'dashboard.health.hint': 'يعرض ما الذي خفض الدرجة',
    'dashboard.health.allClear': 'كل شيء سليم. لا خصومات.',
    'dashboard.health.deduction': {
      zero: '{label}، بلا خصم',
      one: '{label}، ناقص نقطة واحدة',
      two: '{label}، ناقص نقطتين',
      few: '{label}، ناقص {count} نقاط',
      many: '{label}، ناقص {count} نقطة',
      other: '{label}، ناقص {count} نقطة',
    },
    'dashboard.health.deductionOverdue': '{label} متأخرة',
    'dashboard.health.deductionDueSoon': '{label} مستحقة قريبًا',

    'dashboard.quickActions': 'إجراءات سريعة',
    'dashboard.quickActions.close': 'إغلاق الإجراءات السريعة',
    'dashboard.action.logFuel': 'تسجيل تعبئة',
    'dashboard.action.logService': 'تسجيل صيانة',
    'dashboard.action.updateMileage': 'تحديث العداد',
    'dashboard.action.reportIssue': 'الإبلاغ عن مشكلة',
    'dashboard.action.addNote': 'إضافة ملاحظة',
  },
});
