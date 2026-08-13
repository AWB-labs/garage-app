import { defineStrings } from '../define';

/**
 * The sign in screen and the errors the auth store hands it.
 *
 * The store's `readableError` already rewrites Supabase's wording into plain
 * English before a screen ever sees it, so its cases live here rather than in
 * `sync`: they are the only strings on this surface a person reads more than
 * once, and they have to say what happened and how to fix it in both languages.
 *
 * "Garage" is not in this table. It names the product on the overline and stays
 * the product's name in every language.
 */
export const auth = defineStrings({
  en: {
    'auth.signIn': 'Sign in',
    'auth.createAccount': 'Create account',
    'auth.tagline':
      'Your cars, their service history, and anyone you share them with, on every phone you sign in on.',

    'auth.field.email': 'Email',
    'auth.field.emailPlaceholder': 'you@example.com',
    'auth.field.password': 'Password',
    'auth.field.passwordPlaceholder': 'Your password',
    'auth.field.passwordNewPlaceholder': 'At least 6 characters',

    'auth.swap.toSignUp': 'New here? Create an account',
    'auth.swap.toSignUpA11y': 'Create an account instead',
    'auth.swap.toSignIn': 'Already have an account? Sign in',
    'auth.swap.toSignInA11y': 'Sign in instead',

    'auth.confirm.title': 'Confirm your email',
    'auth.confirm.body':
      'We sent a code to {email}. Enter it here to finish setting up your account.',
    'auth.confirm.codeLabel': 'Code',
    'auth.confirm.codeA11y': 'Confirmation code',
    'auth.confirm.action': 'Confirm',
    'auth.confirm.resend': 'Send another code',
    'auth.confirm.resent': 'New code sent.',
    'auth.confirm.differentEmail': 'Use a different email',

    'auth.error.missingFields': 'Enter your email and a password.',
    'auth.error.generic': 'Something went wrong.',
    'auth.error.verifyFailed': 'Could not confirm that code.',
    'auth.error.resendFailed': 'Could not send another code.',

    // Consumed by readableError in src/stores/auth.ts.
    'auth.error.notConfigured': 'Sync is not configured in this build.',
    'auth.error.credentials': 'That email and password do not match.',
    'auth.error.notConfirmed': 'Confirm your email address first, then sign in.',
    'auth.error.alreadyRegistered': 'That email already has an account. Sign in instead.',
    'auth.error.weakPassword': 'Use a password of at least 6 characters.',
    'auth.error.invalidEmail': 'That does not look like an email address.',
    'auth.error.offline': 'Cannot reach the server. Check your connection.',
    'auth.error.rateLimited': 'Too many attempts. Wait a minute and try again.',
    'auth.error.codeExpired': 'That code has expired. Ask for a new one.',
    'auth.error.codeWrong': 'That code is not right. Check it and try again.',
  },
  ar: {
    'auth.signIn': 'تسجيل الدخول',
    'auth.createAccount': 'إنشاء حساب',
    'auth.tagline': 'سياراتك، وسجل صيانتها، وكل من تشاركها معه، على كل هاتف تسجل الدخول عليه.',

    'auth.field.email': 'البريد الإلكتروني',
    'auth.field.emailPlaceholder': 'you@example.com',
    'auth.field.password': 'كلمة المرور',
    'auth.field.passwordPlaceholder': 'كلمة مرورك',
    'auth.field.passwordNewPlaceholder': '6 أحرف على الأقل',

    'auth.swap.toSignUp': 'جديد هنا؟ أنشئ حسابًا',
    'auth.swap.toSignUpA11y': 'إنشاء حساب بدلًا من ذلك',
    'auth.swap.toSignIn': 'لديك حساب بالفعل؟ سجل الدخول',
    'auth.swap.toSignInA11y': 'تسجيل الدخول بدلًا من ذلك',

    'auth.confirm.title': 'أكد بريدك الإلكتروني',
    'auth.confirm.body': 'أرسلنا رمزًا إلى {email}. أدخله هنا لإكمال إعداد حسابك.',
    'auth.confirm.codeLabel': 'الرمز',
    'auth.confirm.codeA11y': 'رمز التأكيد',
    'auth.confirm.action': 'تأكيد',
    'auth.confirm.resend': 'أرسل رمزًا آخر',
    'auth.confirm.resent': 'تم إرسال رمز جديد.',
    'auth.confirm.differentEmail': 'استخدم بريدًا إلكترونيًا آخر',

    'auth.error.missingFields': 'أدخل بريدك الإلكتروني وكلمة مرور.',
    'auth.error.generic': 'حدث خطأ ما.',
    'auth.error.verifyFailed': 'تعذر تأكيد هذا الرمز.',
    'auth.error.resendFailed': 'تعذر إرسال رمز آخر.',

    'auth.error.notConfigured': 'المزامنة غير مهيأة في هذه النسخة.',
    'auth.error.credentials': 'البريد الإلكتروني وكلمة المرور غير متطابقين.',
    'auth.error.notConfirmed': 'أكد بريدك الإلكتروني أولًا، ثم سجل الدخول.',
    'auth.error.alreadyRegistered': 'هذا البريد الإلكتروني له حساب بالفعل. سجل الدخول بدلًا من ذلك.',
    'auth.error.weakPassword': 'استخدم كلمة مرور من 6 أحرف على الأقل.',
    'auth.error.invalidEmail': 'هذا لا يبدو عنوان بريد إلكتروني.',
    'auth.error.offline': 'تعذر الوصول إلى الخادم. تحقق من اتصالك.',
    'auth.error.rateLimited': 'محاولات كثيرة. انتظر دقيقة وحاول مرة أخرى.',
    'auth.error.codeExpired': 'انتهت صلاحية هذا الرمز. اطلب رمزًا جديدًا.',
    'auth.error.codeWrong': 'هذا الرمز غير صحيح. تحقق منه وحاول مرة أخرى.',
  },
});
