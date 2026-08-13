import { defineStrings } from '../define';

/**
 * Sharing: who else can see a car.
 *
 * The section is المشاركة, and a person is added to a car. Nothing here says
 * "collaborator", "workspace" or "permissions" in either language, which is the
 * same rule DESIGN.md section 8 sets for the English.
 *
 * The three role names are not here. They come from domain.ts through
 * roleLabel(), because the same word has to be stamped on a Pill here and on a
 * spec row somewhere else.
 */
export const sharing = defineStrings({
  en: {
    'sharing.title': 'Sharing',
    'sharing.thisCar': 'This car',

    'sharing.section.access': 'Access',
    'sharing.section.people': 'People',
    'sharing.empty.title': 'Nobody yet',
    'sharing.empty.body': 'This car has not been shared. Add someone by email below.',
    /** The row for the signed in person, so a list of emails says which one is theirs. */
    'sharing.member.self': '{name} (you)',

    'sharing.section.waiting': 'Waiting',
    'sharing.section.invitations': 'Invitations',
    'sharing.invites.body':
      'These people have no account yet. They get access the moment they make one.',
    'sharing.invites.cancelA11y': 'Cancel the invitation for {email}',

    'sharing.section.add': 'Add',
    'sharing.section.shareCar': 'Share this car',
    'sharing.add.body':
      'An editor can log services, issues, and mileage. A viewer reads the record without changing it. Only you can share the car or delete it.',
    'sharing.add.emailA11y': 'Email address',
    'sharing.add.emailPlaceholder': 'them@example.com',
    'sharing.add.action': 'Share the car',
    'sharing.added': '{email} can see this car now.',
    'sharing.invited':
      'Invitation saved for {email}. They get access when they create an account.',

    'sharing.section.yourAccess': 'Your access',
    'sharing.access.editor': 'You can log work on this car. Only the owner can share or delete it.',
    'sharing.access.viewer': "You can read this car's record. Ask the owner for editing access.",

    'sharing.remove.title': 'Remove this person?',
    'sharing.remove.body': '{name} loses access to this car on every device.',
    'sharing.leave.title': 'Leave this car?',
    'sharing.leave.body': 'It disappears from your garage. The owner keeps it.',
    'sharing.leave.confirm': 'Leave',
    'sharing.leave.action': 'Leave this car',

    'sharing.error.load': 'Could not load the people on this car.',
    'sharing.error.share': 'Could not share the car.',
    'sharing.error.role': 'Could not change that role.',
    'sharing.error.remove': 'Could not remove them.',
    'sharing.error.leave': 'Could not leave the car.',
    'sharing.error.cancelInvite': 'Could not cancel it.',

    // Consumed by src/sync/sharing.ts, the one online-only surface in the app.
    'sharing.error.noBackend': 'Sharing needs the backend, which this build has no key for.',
    'sharing.error.offline': 'Cannot reach the server. Sharing needs a connection.',
    /** Stands in for a member whose profile row we cannot read. */
    'sharing.unknownEmail': 'Unknown',
  },
  ar: {
    'sharing.title': 'المشاركة',
    'sharing.thisCar': 'هذه السيارة',

    'sharing.section.access': 'الوصول',
    'sharing.section.people': 'الأشخاص',
    'sharing.empty.title': 'لا أحد بعد',
    'sharing.empty.body': 'لم تتم مشاركة هذه السيارة. أضف شخصًا بالبريد الإلكتروني بالأسفل.',
    'sharing.member.self': '{name} (أنت)',

    'sharing.section.waiting': 'في الانتظار',
    'sharing.section.invitations': 'الدعوات',
    'sharing.invites.body': 'هؤلاء الأشخاص ليس لديهم حساب بعد. يحصلون على الوصول لحظة إنشائه.',
    'sharing.invites.cancelA11y': 'إلغاء الدعوة الخاصة بـ{email}',

    'sharing.section.add': 'إضافة',
    'sharing.section.shareCar': 'شارك هذه السيارة',
    'sharing.add.body':
      'يمكن للمحرر تسجيل الصيانة والمشاكل وقراءات العداد. يقرأ المشاهد السجل دون أن يغيره. أنت وحدك من يمكنه مشاركة السيارة أو حذفها.',
    'sharing.add.emailA11y': 'عنوان البريد الإلكتروني',
    'sharing.add.emailPlaceholder': 'them@example.com',
    'sharing.add.action': 'شارك السيارة',
    'sharing.added': 'يمكن لـ{email} رؤية هذه السيارة الآن.',
    'sharing.invited': 'تم حفظ دعوة لـ{email}. يحصل على الوصول عند إنشاء حساب.',

    'sharing.section.yourAccess': 'وصولك',
    'sharing.access.editor': 'يمكنك تسجيل العمل على هذه السيارة. المالك وحده من يمكنه مشاركتها أو حذفها.',
    'sharing.access.viewer': 'يمكنك قراءة سجل هذه السيارة. اطلب من المالك صلاحية التعديل.',

    'sharing.remove.title': 'إزالة هذا الشخص؟',
    'sharing.remove.body': 'يفقد {name} الوصول إلى هذه السيارة على كل الأجهزة.',
    'sharing.leave.title': 'مغادرة هذه السيارة؟',
    'sharing.leave.body': 'تختفي من جراجك، ويحتفظ بها المالك.',
    'sharing.leave.confirm': 'مغادرة',
    'sharing.leave.action': 'غادر هذه السيارة',

    'sharing.error.load': 'تعذر تحميل الأشخاص على هذه السيارة.',
    'sharing.error.share': 'تعذرت مشاركة السيارة.',
    'sharing.error.role': 'تعذر تغيير هذا الدور.',
    'sharing.error.remove': 'تعذرت إزالته.',
    'sharing.error.leave': 'تعذرت مغادرة السيارة.',
    'sharing.error.cancelInvite': 'تعذر إلغاؤها.',

    'sharing.error.noBackend': 'المشاركة تحتاج إلى الخادم، وهذه النسخة ليس بها مفتاح له.',
    'sharing.error.offline': 'تعذر الوصول إلى الخادم. المشاركة تحتاج إلى اتصال.',
    'sharing.unknownEmail': 'غير معروف',
  },
});
