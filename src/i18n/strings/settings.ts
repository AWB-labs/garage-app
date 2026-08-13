import { defineStrings } from '../define';

/**
 * Settings, including the language picker itself.
 *
 * The three language options are the one place in the app where a label is not
 * translated: somebody hunting for Arabic is hunting for the word العربية, and
 * translating it into "Arabic" hides it from exactly the person who needs it.
 * Only 'System' is copy, because it names a behaviour rather than a language.
 *
 * The counts in the sign out and delete dialogs are real plurals. A garage with
 * two shared cars is a dual in Arabic ("السيارتين"), not "2 cars", and pending
 * changes cross the 3-10 and 11-99 boundaries in ordinary use.
 */
export const settings = defineStrings({
  en: {
    'settings.title': 'Settings',

    'settings.appearance.overline': 'Appearance',
    'settings.appearance.title': 'Theme',
    'settings.theme.system': 'System',
    'settings.theme.dark': 'Dark',
    'settings.theme.light': 'Light',

    'settings.language.overline': 'Language',
    'settings.language.title': 'Language',
    'settings.language.system': 'System',
    'settings.language.en': 'English',
    'settings.language.ar': 'العربية',

    'settings.units.overline': 'Measurement',
    'settings.units.title': 'Units',

    'settings.currency.overline': 'Spend',
    'settings.currency.title': 'Currency',

    'settings.imagery.title': 'Car imagery',
    'settings.imagery.blurb':
      "Garage can fetch a studio render of a car from its make, model, and year. Drawn keeps the hand-drawn silhouette and stays fully offline. Demo uses imagin.studio's public key, so renders arrive watermarked. Your own key renders them clean.",
    'settings.imagery.drawn': 'Drawn',
    'settings.imagery.demo': 'Demo',
    'settings.imagery.myKey': 'My key',
    'settings.imagery.keyLabel': 'imagin.studio customer key',
    'settings.imagery.keyPlaceholder': 'customer-key',

    'settings.export.overline': 'Your data',
    'settings.export.title': 'Export',
    'settings.export.blurbAccount':
      'The garage lives on this phone and in your account. Export the whole thing as JSON any time.',
    'settings.export.blurbLocal':
      'Everything lives on this phone. Export the full garage as JSON any time.',
    'settings.export.action': 'Export data as JSON',
    'settings.export.pdf': 'Export a PDF record',
    'settings.export.pdfBlurb': 'The PDF is the readable one: every car, its service history, reminders, issues, notes and spend, laid out to print. Photos are not included.',
    'settings.export.pdfFailed': 'Could not make the PDF',
    'settings.export.pdfFailedBody': 'Something went wrong building the document. Try again.',

    'settings.version.account': 'Garage 1.1.0 · works offline, syncs when it can',
    'settings.version.local': 'Garage 1.1.0 · local-first, no accounts, no cloud',

    'settings.account.overline': 'Account',
    'settings.account.title': 'Sync',
    'settings.account.signedIn': 'Signed in',
    'settings.sync.syncing': 'Syncing now',
    'settings.sync.pending': {
      one: '{count} change waiting to upload',
      other: '{count} changes waiting to upload',
    },
    'settings.sync.syncedAgo': 'Synced {when}',
    'settings.sync.never': 'Not synced yet',
    'settings.sync.action': 'Sync now',

    'settings.signOut.action': 'Sign out',
    'settings.signOut.title': 'Sign out?',
    'settings.signOut.pending': {
      one: '{count} change has not reached the server yet. Garage will try to upload it first, and it is lost if it cannot.',
      other:
        '{count} changes have not reached the server yet. Garage will try to upload them first, and they are lost if it cannot.',
    },
    'settings.signOut.safe': 'Your cars stay in your account. They come back the next time you sign in.',
    'settings.signOut.body': '{warning} This phone is left with an empty garage.',

    'settings.delete.action': 'Delete account',
    'settings.delete.title': 'Delete your account?',
    'settings.delete.lead': 'Your account goes, and you cannot undo it.',
    'settings.delete.owned': {
      one: 'The car you own, and everything logged against it, goes too, on every device.',
      other:
        'The {count} cars you own, and everything logged against them, go too, on every device.',
    },
    'settings.delete.shared': {
      one: 'You lose access to the shared car. What you logged there stays.',
      other: 'You lose access to all {count} shared cars. What you logged there stays.',
    },
    'settings.delete.pending': {
      one: '{count} change has not reached the server yet and is lost if it cannot upload first.',
      other:
        '{count} changes have not reached the server yet and are lost if it cannot upload first.',
    },
    'settings.delete.failedTitle': 'Could not delete your account',
    'settings.delete.failedBody': 'Check your connection and try again.',
  },
  ar: {
    'settings.title': 'الإعدادات',

    'settings.appearance.overline': 'المظهر',
    'settings.appearance.title': 'السمة',
    'settings.theme.system': 'النظام',
    'settings.theme.dark': 'داكن',
    'settings.theme.light': 'فاتح',

    'settings.language.overline': 'اللغة',
    'settings.language.title': 'اللغة',
    'settings.language.system': 'النظام',
    'settings.language.en': 'English',
    'settings.language.ar': 'العربية',

    'settings.units.overline': 'القياس',
    'settings.units.title': 'الوحدات',

    'settings.currency.overline': 'الإنفاق',
    'settings.currency.title': 'العملة',

    'settings.imagery.title': 'صور السيارات',
    'settings.imagery.blurb':
      'يستطيع Garage جلب صورة استوديو للسيارة من ماركتها وموديلها وسنة صنعها. «رسم» يبقي الصورة الظلية المرسومة باليد ويعمل دون إنترنت تمامًا. «تجريبي» يستخدم المفتاح العام لـimagin.studio، فتصل الصور بعلامة مائية. مفتاحك الخاص يعرضها نظيفة.',
    'settings.imagery.drawn': 'رسم',
    'settings.imagery.demo': 'تجريبي',
    'settings.imagery.myKey': 'مفتاحي',
    'settings.imagery.keyLabel': 'مفتاح عميل imagin.studio',
    'settings.imagery.keyPlaceholder': 'customer-key',

    'settings.export.overline': 'بياناتك',
    'settings.export.title': 'التصدير',
    'settings.export.blurbAccount':
      'الجراج موجود على هذا الهاتف وفي حسابك. صدّر كل شيء بصيغة JSON في أي وقت.',
    'settings.export.blurbLocal':
      'كل شيء موجود على هذا الهاتف. صدّر الجراج كاملًا بصيغة JSON في أي وقت.',
    'settings.export.action': 'تصدير البيانات بصيغة JSON',
    'settings.export.pdf': 'تصدير سجل PDF',
    'settings.export.pdfBlurb': 'ملف PDF هو النسخة التي تُقرأ: كل سيارة وسجل صيانتها وتذكيراتها ومشاكلها وملاحظاتها وإنفاقها، مرتبة للطباعة. الصور غير مضمنة.',
    'settings.export.pdfFailed': 'تعذر إنشاء ملف PDF',
    'settings.export.pdfFailedBody': 'حدث خطأ أثناء بناء المستند. حاول مرة أخرى.',

    'settings.version.account': 'Garage 1.1.0 · يعمل دون إنترنت، ويزامن حين يستطيع',
    'settings.version.local': 'Garage 1.1.0 · محلي أولًا، بلا حسابات، بلا سحابة',

    'settings.account.overline': 'الحساب',
    'settings.account.title': 'المزامنة',
    'settings.account.signedIn': 'مسجل الدخول',
    'settings.sync.syncing': 'تجري المزامنة الآن',
    'settings.sync.pending': {
      zero: 'لا تغييرات تنتظر الرفع',
      one: 'تغيير واحد ينتظر الرفع',
      two: 'تغييران ينتظران الرفع',
      few: '{count} تغييرات تنتظر الرفع',
      many: '{count} تغييرًا ينتظر الرفع',
      other: '{count} تغيير ينتظر الرفع',
    },
    'settings.sync.syncedAgo': 'تمت المزامنة {when}',
    'settings.sync.never': 'لم تتم المزامنة بعد',
    'settings.sync.action': 'زامن الآن',

    'settings.signOut.action': 'تسجيل الخروج',
    'settings.signOut.title': 'تسجيل الخروج؟',
    'settings.signOut.pending': {
      zero: 'لا تغييرات تنتظر الرفع.',
      one: 'تغيير واحد لم يصل إلى الخادم بعد. سيحاول Garage رفعه أولًا، ويضيع إن لم يستطع.',
      two: 'تغييران لم يصلا إلى الخادم بعد. سيحاول Garage رفعهما أولًا، ويضيعان إن لم يستطع.',
      few: '{count} تغييرات لم تصل إلى الخادم بعد. سيحاول Garage رفعها أولًا، وتضيع إن لم يستطع.',
      many: '{count} تغييرًا لم تصل إلى الخادم بعد. سيحاول Garage رفعها أولًا، وتضيع إن لم يستطع.',
      other: '{count} تغيير لم يصل إلى الخادم بعد. سيحاول Garage رفعه أولًا، ويضيع إن لم يستطع.',
    },
    'settings.signOut.safe': 'تبقى سياراتك في حسابك، وتعود في المرة القادمة التي تسجل فيها الدخول.',
    'settings.signOut.body': '{warning} ويبقى هذا الهاتف بجراج فارغ.',

    'settings.delete.action': 'حذف الحساب',
    'settings.delete.title': 'حذف حسابك؟',
    'settings.delete.lead': 'يُحذف حسابك، ولا يمكنك التراجع.',
    'settings.delete.owned': {
      zero: 'لا توجد سيارة تملكها.',
      one: 'السيارة التي تملكها، وكل ما سُجّل عليها، تُحذف أيضًا من كل جهاز.',
      two: 'السيارتان اللتان تملكهما، وكل ما سُجّل عليهما، تُحذفان أيضًا من كل جهاز.',
      few: '{count} سيارات تملكها، وكل ما سُجّل عليها، تُحذف أيضًا من كل جهاز.',
      many: '{count} سيارة تملكها، وكل ما سُجّل عليها، تُحذف أيضًا من كل جهاز.',
      other: '{count} سيارة تملكها، وكل ما سُجّل عليها، تُحذف أيضًا من كل جهاز.',
    },
    'settings.delete.shared': {
      zero: 'لا توجد سيارة مشتركة معك.',
      one: 'تفقد الوصول إلى السيارة المشتركة، ويبقى ما سجّلته عليها.',
      two: 'تفقد الوصول إلى السيارتين المشتركتين، ويبقى ما سجّلته عليهما.',
      few: 'تفقد الوصول إلى {count} سيارات مشتركة، ويبقى ما سجّلته عليها.',
      many: 'تفقد الوصول إلى {count} سيارة مشتركة، ويبقى ما سجّلته عليها.',
      other: 'تفقد الوصول إلى {count} سيارة مشتركة، ويبقى ما سجّلته عليها.',
    },
    'settings.delete.pending': {
      zero: 'لا تغييرات تنتظر الرفع.',
      one: 'تغيير واحد لم يصل إلى الخادم بعد، ويضيع إن لم يُرفع أولًا.',
      two: 'تغييران لم يصلا إلى الخادم بعد، ويضيعان إن لم يُرفعا أولًا.',
      few: '{count} تغييرات لم تصل إلى الخادم بعد، وتضيع إن لم تُرفع أولًا.',
      many: '{count} تغييرًا لم تصل إلى الخادم بعد، وتضيع إن لم تُرفع أولًا.',
      other: '{count} تغيير لم يصل إلى الخادم بعد، وتضيع إن لم يُرفع أولًا.',
    },
    'settings.delete.failedTitle': 'تعذّر حذف حسابك',
    'settings.delete.failedBody': 'تحقق من اتصالك وحاول مرة أخرى.',
  },
});
