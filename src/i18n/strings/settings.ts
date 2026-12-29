import { defineStrings } from '../define';

/**
 * Settings, including the language picker itself.
 *
 * The three language options are the one place in the app where a label is not
 * translated: somebody hunting for Arabic is hunting for the word العربية, and
 * translating it into "Arabic" hides it from exactly the person who needs it.
 * Only 'System' is copy, because it names a behaviour rather than a language.
 *
 * Backup copy lives in its own namespace, next to the code that writes the
 * file. What is left here is the settings themselves.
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

    'settings.export.overline': 'Records',
    'settings.export.title': 'Print',
    'settings.export.pdf': 'Export a PDF record',
    'settings.export.pdfBlurb':
      'The PDF is the readable one: every car, its service history, reminders, issues, notes and spend, laid out to print. Photos are not included, and it cannot be restored from. Use a backup for that.',
    'settings.export.pdfFailed': 'Could not make the PDF',
    'settings.export.pdfFailedBody': 'Something went wrong building the document. Try again.',

    'settings.update.title': 'An update is ready',
    'settings.update.body': 'Garage restarts for a moment. Nothing you logged changes.',
    'settings.update.action': 'Restart Garage',
    'settings.update.failed': 'Could not restart',
    'settings.update.failedBody': 'Close Garage and open it again to finish the update.',

    'settings.version': 'Garage 2.1.0 · on your phone, and nowhere else',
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

    'settings.export.overline': 'السجلات',
    'settings.export.title': 'الطباعة',
    'settings.export.pdf': 'تصدير سجل PDF',
    'settings.export.pdfBlurb':
      'ملف PDF هو النسخة التي تُقرأ: كل سيارة وسجل صيانتها وتذكيراتها ومشاكلها وملاحظاتها وإنفاقها، مرتبة للطباعة. الصور غير مضمنة، ولا يمكن الاستعادة منه. استخدم النسخة الاحتياطية لذلك.',
    'settings.export.pdfFailed': 'تعذر إنشاء ملف PDF',
    'settings.export.pdfFailedBody': 'حدث خطأ أثناء بناء المستند. حاول مرة أخرى.',

    'settings.update.title': 'يوجد تحديث جاهز',
    'settings.update.body': 'يُعاد تشغيل Garage للحظة، ولا يتغير شيء مما سجلته.',
    'settings.update.action': 'إعادة تشغيل Garage',
    'settings.update.failed': 'تعذرت إعادة التشغيل',
    'settings.update.failedBody': 'أغلق Garage وافتحه مرة أخرى لإكمال التحديث.',

    'settings.version': 'Garage 2.1.0 · على هاتفك، ولا مكان سواه',
  },
});
