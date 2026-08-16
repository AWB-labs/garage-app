import { defineStrings } from '../define';

/**
 * The Service section: reminder rules, the service log, one service record.
 *
 * The section is Service in both languages, الصيانة in Arabic, never a synonym
 * and never "maintenance" even though the route is /maintenance.
 *
 * The urgency lines are whole sentences per case rather than fragments joined
 * at the call site. English tolerates "Overdue by " + list; Arabic does not,
 * because the preposition and the number agree with each other, so the joining
 * has to happen inside the translated string or not at all.
 */
export const service = defineStrings({
  en: {
    'service.reminders.overline': 'Reminders',
    'service.reminders.title': 'Coming up',
    'service.reminders.add': 'Add reminder',
    'service.reminders.emptyTitle': 'No reminders yet',
    'service.reminders.emptyBody': 'Set one and Garage will nag you at the right mileage or date.',

    'service.history.overline': 'History',
    'service.history.title': 'Service log',
    'service.history.log': 'Log service',
    'service.history.emptyTitle': 'No services logged',
    'service.history.emptyBody': "Log the first service to start this car's record.",

    'service.reminder.days': { one: '{count} day', other: '{count} days' },
    'service.reminder.overdueBy': 'Overdue by {amount}',
    'service.reminder.overdueByBoth': 'Overdue by {distance} and {days}',
    'service.reminder.dueToday': 'Due today',
    'service.reminder.dueTodayLeft': 'Due today · {distance} left',
    'service.reminder.leftBoth': '{distance} or {days} left',
    'service.reminder.leftDistance': '{distance} left · due at {mileage}',
    'service.reminder.leftDays': '{days} left · due {date}',
    'service.reminder.noAnchor': 'Counts from the next matching service',
    'service.reminder.markDone': 'Mark done',
    'service.reminder.markDoneA11y': 'Mark {label} done',
    'service.reminder.editA11y': 'Edit {label} reminder',
    'service.reminder.cardA11y': '{label}. {state}. {copy}. Opens the reminder editor',

    'service.row.a11y': '{label}, {date}, {mileage}. Opens service details',
    'service.row.a11yCost': '{label}, {date}, {mileage}, {cost}. Opens service details',

    'service.detail.overline': 'Service record',
    'service.detail.date': 'Date',
    'service.detail.mileage': 'Mileage',
    'service.detail.shop': 'Shop',
    'service.detail.cost': 'Cost',
    /** Only present on a shared car, where the answer is not always the reader. */
    'service.detail.loggedBy': 'Logged by',
    'service.detail.notes': 'Notes',
    'service.detail.receipts': 'Receipts',
    'service.detail.receiptA11y': 'Receipt photo {index} of {total}',
    'service.detail.fixed': 'Fixed: {title}',
    'service.detail.fixedA11y': 'Fixed issue: {title}',
    'service.detail.deleteTitle': 'Delete this service?',
    'service.detail.deleteBody': 'This removes it from the timeline. There is no undo.',
    'service.detail.deleteError': "Couldn't delete. Try again.",
  },
  ar: {
    'service.reminders.overline': 'التذكيرات',
    'service.reminders.title': 'القادم',
    'service.reminders.add': 'إضافة تذكير',
    'service.reminders.emptyTitle': 'لا توجد تذكيرات بعد',
    'service.reminders.emptyBody': 'اضبط واحدًا وسيذكّرك Garage عند العداد أو التاريخ المناسب.',

    'service.history.overline': 'السجل',
    'service.history.title': 'سجل الصيانة',
    'service.history.log': 'تسجيل صيانة',
    'service.history.emptyTitle': 'لا توجد صيانات مسجلة',
    'service.history.emptyBody': 'سجّل أول صيانة لتبدأ سجل هذه السيارة.',

    // The dual (يومان) and the 3 to 10 ending (أيام) are separate words, not a
    // suffix on the digit, which is why the small counts drop {count} entirely.
    // Zero is the one form not phrased as a negation: this is a quantity dropped
    // into "Overdue by ..." and "... left", where "no days" would read as noise.
    'service.reminder.days': {
      zero: '{count} يوم',
      one: 'يوم واحد',
      two: 'يومان',
      few: '{count} أيام',
      many: '{count} يومًا',
      other: '{count} يوم',
    },
    'service.reminder.overdueBy': 'متأخرة بمقدار {amount}',
    'service.reminder.overdueByBoth': 'متأخرة بمقدار {distance} و{days}',
    'service.reminder.dueToday': 'مستحقة اليوم',
    'service.reminder.dueTodayLeft': 'مستحقة اليوم · باقي {distance}',
    'service.reminder.leftBoth': 'باقي {distance} أو {days}',
    'service.reminder.leftDistance': 'باقي {distance} · تستحق عند {mileage}',
    'service.reminder.leftDays': 'باقي {days} · تستحق في {date}',
    'service.reminder.noAnchor': 'يبدأ العد من الصيانة المطابقة التالية',
    'service.reminder.markDone': 'تسجيل الإتمام',
    'service.reminder.markDoneA11y': 'تسجيل إتمام {label}',
    'service.reminder.editA11y': 'تعديل تذكير {label}',
    'service.reminder.cardA11y': '{label}. {state}. {copy}. يفتح محرر التذكير',

    'service.row.a11y': '{label}، {date}، {mileage}. يفتح تفاصيل الصيانة',
    'service.row.a11yCost': '{label}، {date}، {mileage}، {cost}. يفتح تفاصيل الصيانة',

    'service.detail.overline': 'بطاقة صيانة',
    'service.detail.date': 'التاريخ',
    'service.detail.mileage': 'العداد',
    'service.detail.shop': 'الورشة',
    'service.detail.cost': 'التكلفة',
    // بواسطة, not سجّلها: the value in this row can be a name or "أنت", and a
    // verb would have to agree with a gender the app does not know. Same
    // reasoning as the attribution captions in sharing.ts.
    'service.detail.loggedBy': 'بواسطة',
    'service.detail.notes': 'الملاحظات',
    'service.detail.receipts': 'الإيصالات',
    'service.detail.receiptA11y': 'صورة إيصال {index} من {total}',
    'service.detail.fixed': 'تم الإصلاح: {title}',
    'service.detail.fixedA11y': 'مشكلة تم إصلاحها: {title}',
    'service.detail.deleteTitle': 'حذف هذه الصيانة؟',
    'service.detail.deleteBody': 'ستُحذف من السجل الزمني. لا يمكن التراجع.',
    'service.detail.deleteError': 'تعذّر الحذف. حاول مرة أخرى.',
  },
});
