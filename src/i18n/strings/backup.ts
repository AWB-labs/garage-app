import { defineStrings } from '../define';

/**
 * Backing the garage up, and bringing it back.
 *
 * Two different promises, and the copy has to keep them apart or somebody will
 * trust the wrong one. iCloud is automatic and covers a phone replaced from a
 * backup; the file is something a person makes, holds and can hand to any
 * phone. Neither line oversells: iCloud is described as the phone's backup,
 * not as sync, because nothing here syncs any more.
 *
 * The restore confirmation is the one destructive dialog in the app, so it
 * states the loss before it states the gain, and it counts what is arriving in
 * real plurals. A garage of two cars is a dual in Arabic.
 *
 * "Garage" stays Latin inside the Arabic sentences: it names the app.
 */
export const backup = defineStrings({
  en: {
    'backup.overline': 'Your data',
    'backup.title': 'Backup',

    'backup.icloud':
      'Everything lives on this phone: no account, no server, nothing to sign in to. On iPhone it rides along in your iCloud backup, so setting up a new phone from that backup brings the whole garage with it.',
    'backup.file':
      'A backup file is the copy you hold. Save it to iCloud Drive or anywhere else, then restore it on any phone. Photos travel with it.',

    'backup.export.action': 'Save a backup',
    'backup.export.dialogTitle': 'Save your Garage backup',
    'backup.export.photos': 'Packing photos, {done} of {total}',
    'backup.export.failed': 'Could not write the backup',
    'backup.export.failedBody': 'Something went wrong saving the file. Try again.',

    'backup.import.action': 'Restore from a backup',
    'backup.import.reading': 'Reading the backup',
    'backup.import.restoring': 'Restoring',

    'backup.confirm.title': 'Restore this backup?',
    'backup.confirm.replace':
      'Everything now in Garage on this phone is replaced and cannot be brought back.',
    'backup.confirm.holds': 'The backup was saved {when} and holds {cars} and {records}.',
    /** Same sentence for a file with no date in it, rather than "saved unknown". */
    'backup.confirm.holdsUndated': 'The backup holds {cars} and {records}.',
    'backup.confirm.cars': { one: '1 car', other: '{count} cars' },
    'backup.confirm.records': { one: '1 record', other: '{count} records' },
    'backup.confirm.photos': { one: 'It carries 1 photo.', other: 'It carries {count} photos.' },
    'backup.confirm.noPhotos': 'It carries no photos.',
    'backup.confirm.legacy':
      'It was saved by an older Garage, so it has no photos in it. Everything else comes across.',
    'backup.confirm.action': 'Replace garage',

    'backup.done.title': 'Garage restored',
    'backup.done.body': '{cars} and {records} are back on this phone.',

    'backup.error.title': 'Could not restore',
    'backup.error.unreadable': 'That file could not be read.',
    'backup.error.notGarage': 'That is not a Garage backup.',
    'backup.error.truncated':
      'That backup is incomplete, so restoring it would lose records. If it came from iCloud Drive, let it finish downloading and try again.',
    'backup.error.empty': 'That backup has no cars in it.',
    'backup.error.failed': 'Something went wrong. Your garage was left as it was.',
  },
  ar: {
    'backup.overline': 'بياناتك',
    'backup.title': 'النسخ الاحتياطي',

    'backup.icloud':
      'كل شيء على هذا الهاتف: بلا حساب، بلا خادم، بلا تسجيل دخول. وعلى iPhone تُحفظ البيانات ضمن نسخة iCloud الاحتياطية، فإذا جهزت هاتفًا جديدًا من تلك النسخة جاء الجراج كله معها.',
    'backup.file':
      'ملف النسخة الاحتياطية هو النسخة التي تملكها. احفظه في iCloud Drive أو في أي مكان آخر، ثم استعده على أي هاتف. والصور تنتقل معه.',

    'backup.export.action': 'حفظ نسخة احتياطية',
    'backup.export.dialogTitle': 'احفظ نسخة Garage الاحتياطية',
    'backup.export.photos': 'جارٍ تجهيز الصور، {done} من {total}',
    'backup.export.failed': 'تعذر كتابة النسخة الاحتياطية',
    'backup.export.failedBody': 'حدث خطأ أثناء حفظ الملف. حاول مرة أخرى.',

    'backup.import.action': 'استعادة من نسخة احتياطية',
    'backup.import.reading': 'جارٍ قراءة النسخة',
    'backup.import.restoring': 'جارٍ الاستعادة',

    'backup.confirm.title': 'استعادة هذه النسخة؟',
    'backup.confirm.replace': 'كل ما في Garage على هذا الهاتف سيُستبدل، ولا يمكن استرجاعه.',
    'backup.confirm.holds': 'حُفظت النسخة {when} وتضم {cars} و{records}.',
    'backup.confirm.holdsUndated': 'تضم النسخة {cars} و{records}.',
    'backup.confirm.cars': {
      zero: 'لا سيارات',
      one: 'سيارة واحدة',
      two: 'سيارتين',
      few: '{count} سيارات',
      many: '{count} سيارة',
      other: '{count} سيارة',
    },
    'backup.confirm.records': {
      zero: 'لا سجلات',
      one: 'سجلًا واحدًا',
      two: 'سجلين',
      few: '{count} سجلات',
      many: '{count} سجلًا',
      other: '{count} سجل',
    },
    'backup.confirm.photos': {
      zero: 'ولا تضم صورًا.',
      one: 'وتضم صورة واحدة.',
      two: 'وتضم صورتين.',
      few: 'وتضم {count} صور.',
      many: 'وتضم {count} صورة.',
      other: 'وتضم {count} صورة.',
    },
    'backup.confirm.noPhotos': 'ولا تضم صورًا.',
    'backup.confirm.legacy': 'حُفظت بإصدار أقدم من Garage، فلا صور فيها. وما عداها ينتقل كاملًا.',
    'backup.confirm.action': 'استبدال الجراج',

    'backup.done.title': 'تمت استعادة الجراج',
    'backup.done.body': 'عاد {cars} و{records} إلى هذا الهاتف.',

    'backup.error.title': 'تعذرت الاستعادة',
    'backup.error.unreadable': 'تعذرت قراءة هذا الملف.',
    'backup.error.notGarage': 'هذا ليس ملف نسخة احتياطية من Garage.',
    'backup.error.truncated':
      'هذه النسخة ناقصة، واستعادتها تعني فقدان سجلات. إن كانت من iCloud Drive فانتظر اكتمال تنزيلها ثم حاول مرة أخرى.',
    'backup.error.empty': 'لا سيارات في هذه النسخة.',
    'backup.error.failed': 'حدث خطأ، وبقي جراجك كما كان.',
  },
});
