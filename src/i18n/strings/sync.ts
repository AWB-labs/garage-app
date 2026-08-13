import { defineStrings } from '../define';

/**
 * What the sync layer says out loud: the status line in Settings, the errors
 * the server raises on the sharing screen, the export sheet's own title.
 *
 * Sync never brags and never blames (DESIGN.md section 8), so every line here
 * states a fact and, where there is one, the next move. "Garage" stays Latin
 * inside the Arabic sentences: it names the app.
 *
 * The share errors below mirror the sentences the RPCs in supabase/migrations
 * raise. Postgres writes those in English for whoever is reading a log, and
 * they reach a person unedited, so `readable()` in src/sync/sharing.ts matches
 * the ones we know and says them here instead. The two lines that file writes
 * itself, and its stand-in for a member with no readable email, are in the
 * sharing namespace, next to the screen that shows them.
 */
export const sync = defineStrings({
  en: {
    'sync.error.offline': 'Cannot reach the server. Check your connection.',
    'sync.error.server': 'The server did not answer. Garage will try again.',
    'sync.error.notSent': 'A change did not reach the server. It stays on this phone.',
    'sync.error.notConfigured': 'Sync is not configured in this build.',

    'sync.share.signedOut': 'You are signed out. Sign in and try again.',
    'sync.share.badRole': 'Role must be Editor or Viewer.',
    'sync.share.badEmail': 'That does not look like an email address.',
    'sync.share.ownerOnly': 'Only the owner of a car can share it.',
    'sync.share.alreadyYours': 'You already have this car.',

    'sync.export.dialogTitle': 'Export garage data',
  },
  ar: {
    'sync.error.offline': 'تعذر الوصول إلى الخادم. تحقق من اتصالك.',
    'sync.error.server': 'الخادم لم يستجب. سيحاول Garage مرة أخرى.',
    'sync.error.notSent': 'أحد التغييرات لم يصل إلى الخادم. سيبقى على هذا الهاتف.',
    'sync.error.notConfigured': 'المزامنة غير مهيأة في هذه النسخة.',

    'sync.share.signedOut': 'أنت غير مسجل الدخول. سجل الدخول وحاول مرة أخرى.',
    'sync.share.badRole': 'الدور يجب أن يكون محررًا أو مشاهدًا.',
    'sync.share.badEmail': 'هذا لا يبدو عنوان بريد إلكتروني.',
    'sync.share.ownerOnly': 'مالك السيارة وحده يمكنه مشاركتها.',
    'sync.share.alreadyYours': 'هذه السيارة عندك بالفعل.',

    'sync.export.dialogTitle': 'تصدير بيانات الجراج',
  },
});
