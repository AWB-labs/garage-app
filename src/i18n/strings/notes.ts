import { defineStrings } from '../define';

/**
 * The Notes section.
 *
 * "Note" is ملاحظة, feminine, which is why the captions read أضيفت and عُدّلت
 * rather than the masculine forms, and why the dual is ملاحظتان: Arabic counts
 * two of a thing with its own word ending, not with the number 2.
 */
export const notes = defineStrings({
  en: {
    'notes.overline': 'Worth remembering',
    'notes.count': { one: '{count} note', other: '{count} notes' },

    'notes.search': 'Search notes',
    'notes.clearSearch': 'Clear search',
    'notes.resultCount': { one: '{count} result', other: '{count} results' },

    'notes.pinnedStamp': 'Pinned',
    'notes.pin': 'Pin note',
    'notes.unpin': 'Unpin note',

    'notes.added': 'Added {date}',
    'notes.edited': 'Edited {date}',

    'notes.add': 'Add note',
    'notes.delete': 'Delete note',
    'notes.deleteBody': 'This removes the note for good.',

    'notes.a11y.row': 'Note: {body}. {caption}. Long press to delete.',
    'notes.a11y.rowPinned': 'Pinned note: {body}. {caption}. Long press to delete.',
    'notes.a11y.openHint': 'Opens the note editor.',

    'notes.noMatch': 'No notes match',
    'notes.noMatchBody': 'Try fewer words.',

    'notes.empty.title': 'No notes yet',
    'notes.empty.body':
      'Parking spots, part numbers, that noise you keep forgetting to mention.',
  },
  ar: {
    'notes.overline': 'يستحق التذكّر',
    'notes.count': {
      zero: 'لا ملاحظات',
      one: 'ملاحظة واحدة',
      two: 'ملاحظتان',
      few: '{count} ملاحظات',
      many: '{count} ملاحظة',
      other: '{count} ملاحظة',
    },

    'notes.search': 'ابحث في الملاحظات',
    'notes.clearSearch': 'مسح البحث',
    'notes.resultCount': {
      zero: 'لا نتائج',
      one: 'نتيجة واحدة',
      two: 'نتيجتان',
      few: '{count} نتائج',
      many: '{count} نتيجة',
      other: '{count} نتيجة',
    },

    'notes.pinnedStamp': 'مثبتة',
    'notes.pin': 'تثبيت الملاحظة',
    'notes.unpin': 'إلغاء تثبيت الملاحظة',

    'notes.added': 'أُضيفت في {date}',
    'notes.edited': 'عُدّلت في {date}',

    'notes.add': 'إضافة ملاحظة',
    'notes.delete': 'حذف الملاحظة',
    'notes.deleteBody': 'تُحذف الملاحظة نهائيًا.',

    'notes.a11y.row': 'ملاحظة: {body}. {caption}. اضغط مطولًا للحذف.',
    'notes.a11y.rowPinned': 'ملاحظة مثبتة: {body}. {caption}. اضغط مطولًا للحذف.',
    'notes.a11y.openHint': 'يفتح محرر الملاحظة.',

    'notes.noMatch': 'لا ملاحظات مطابقة',
    'notes.noMatchBody': 'جرّب كلمات أقل.',

    'notes.empty.title': 'لا ملاحظات بعد',
    'notes.empty.body': 'أماكن الوقوف، أرقام القطع، ذلك الصوت الذي تنسى ذكره دائمًا.',
  },
});
