import type { Locale } from './types';

export interface AuthStrings {
  header: {
    createAccount: string;
    logIn: string;
  };
  brandPanel: {
    headline: string;
    subline: string;
    exampleDataLabel: string;
    dealCardTitle: string;
    dealStatus: string;
    milestone1: string;
    milestone2: string;
    milestone3: string;
    invoiceTitle: string;
    invoiceTag: string;
    invoiceMeta: string;
    invoiceUpiReady: string;
    timelineStep1: string;
    timelineStep2: string;
    timelineStep3: string;
    paidStamp: string;
    benefit1: string;
    benefit2: string;
    benefit3: string;
    quietFooter: string;
  };
  login: {
    title: string;
    subtitle: string;
    googleButton: string;
    dividerOr: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    showPassword: string;
    hidePassword: string;
    forgotPassword: string;
    submitButton: string;
    submittingButton: string;
    successButton: string;
    helperProtected: string;
    newToPayTrail: string;
    createFreeAccount: string;
    errors: {
      rateLimited: string;
      oauthFailed: string;
      invalidCallback: string;
      accessDenied: string;
      unexpected: string;
    };
  };
  signup: {
    title: string;
    subtitle: string;
    googleButton: string;
    dividerOr: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    adultLabel: string;
    termsPrefix: string;
    termsLink: string;
    termsMiddle: string;
    privacyLink: string;
    dataNoticeTrigger: string;
    optionalHeading: string;
    whatsappOptIn: string;
    marketingOptIn: string;
    optionalNote: string;
    submitFree: string;
    submittingButton: string;
    successTitle: string;
    successBody: string;
    alreadyHaveAccount: string;
    logInLink: string;
  };
  forgotPassword: {
    leftHeadline: string;
    leftSubline: string;
    leftSentHeadline: string;
    leftSentSubline: string;
    title: string;
    subtitle: string;
    emailLabel: string;
    emailPlaceholder: string;
    submitButton: string;
    submittingButton: string;
    sentTitle: string;
    sentBody: string;
    backToLogin: string;
  };
  updatePassword: {
    leftHeadline: string;
    leftSubline: string;
    title: string;
    subtitle: string;
    newPasswordLabel: string;
    newPasswordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    submitButton: string;
    submittingButton: string;
    backToLogin: string;
  };
  confirmEmail: {
    leftHeadline: string;
    leftSubline: string;
    title: string;
    subtitle: string;
    securityNoteTitle: string;
    securityNoteBody: string;
    primaryButton: string;
    secondaryLink: string;
  };
  mfa: {
    leftHeadline: string;
    leftSubline: string;
    title: string;
    subtitle: string;
    enrollPrompt: string;
    enrollButton: string;
    codeLabel: string;
    verifyButton: string;
    verifyingButton: string;
    backToLogin: string;
  };
}

export const AUTH_STRINGS: Record<Locale, AuthStrings> = {
  en: {
    header: {
      createAccount: 'Create account',
      logIn: 'Log in',
    },
    brandPanel: {
      headline: 'Stop chasing brands for payments.',
      subline: 'Track deals, send GST-ready invoices, and automate polite WhatsApp and email reminders.',
      exampleDataLabel: 'Example data',
      dealCardTitle: 'Kaya Skincare Reel',
      dealStatus: 'Active deal',
      milestone1: '1. Script approved',
      milestone2: '2. Reel published',
      milestone3: '3. 30-day usage',
      invoiceTitle: 'Invoice #PT-104',
      invoiceTag: 'GST-ready',
      invoiceMeta: 'Incl. 18% GST • Net 15',
      invoiceUpiReady: 'UPI link ready',
      timelineStep1: 'Email reminder sent',
      timelineStep2: 'Chat follow-up',
      timelineStep3: 'Payment received',
      paidStamp: 'PAID',
      benefit1: 'Deals and milestones in one place',
      benefit2: 'GST-ready invoices with UPI links',
      benefit3: 'Automatic reminders by email, and by WhatsApp when you connect your account',
      quietFooter: 'Free plan. No card needed.',
    },
    login: {
      title: 'Welcome back',
      subtitle: "Log in to see what you're owed.",
      googleButton: 'Continue with Google',
      dividerOr: 'or',
      emailLabel: 'Email address',
      emailPlaceholder: 'you@studio.in',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Enter your password',
      showPassword: 'Show',
      hidePassword: 'Hide',
      forgotPassword: 'Forgot password?',
      submitButton: 'Log in',
      submittingButton: 'Logging in...',
      successButton: 'Logged in',
      helperProtected: 'Protected login. We never ask for your password by email.',
      newToPayTrail: 'New to PayTrail?',
      createFreeAccount: 'Create a free account',
      errors: {
        rateLimited: 'Too many sign-in attempts. Please wait a minute before trying again.',
        oauthFailed: 'Could not verify your Google sign-in. Please try again or use your email.',
        invalidCallback: 'Invalid authentication response received. Please try again.',
        accessDenied: 'Sign-in was cancelled. You can try again whenever you are ready.',
        unexpected: 'An unexpected error occurred during sign-in. Please try again.',
      },
    },
    signup: {
      title: 'Create your account',
      subtitle: 'Free plan. No card needed.',
      googleButton: 'Continue with Google',
      dividerOr: 'or',
      fullNameLabel: 'Full name',
      fullNamePlaceholder: 'Rohan Sharma',
      emailLabel: 'Email address',
      emailPlaceholder: 'you@studio.in',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Create a secure password',
      adultLabel: "I'm 18 or older.",
      termsPrefix: 'I agree to the',
      termsLink: 'Terms of Service',
      termsMiddle: 'and have read the',
      privacyLink: 'Privacy Notice',
      dataNoticeTrigger: 'What data we collect and why →',
      optionalHeading: 'Optional preferences',
      whatsappOptIn: 'Send me WhatsApp alerts about deal milestones',
      marketingOptIn: 'Product updates by email',
      optionalNote: 'Optional — you can change these anytime in account settings.',
      submitFree: 'Create free account',
      submittingButton: 'Creating account...',
      successTitle: 'Check your inbox',
      successBody:
        'We sent a verification email to your address. Click the confirmation link to finish setting up your account.',
      alreadyHaveAccount: 'Already have an account?',
      logInLink: 'Log in',
    },
    forgotPassword: {
      leftHeadline: 'Back to your creator desk in seconds.',
      leftSubline: 'Request a one-time recovery link to reset your password safely.',
      leftSentHeadline: 'Check your inbox',
      leftSentSubline: 'If a matching account exists, a single-use recovery link is on its way.',
      title: 'Reset your password',
      subtitle: 'Enter your email address and we will send a recovery link if an account exists.',
      emailLabel: 'Email address',
      emailPlaceholder: 'you@studio.in',
      submitButton: 'Send reset link',
      submittingButton: 'Sending reset link...',
      sentTitle: 'Check your inbox',
      sentBody:
        'If a matching account is registered, a password recovery link has been sent. The link expires shortly and can only be used once.',
      backToLogin: 'Back to log in',
    },
    updatePassword: {
      leftHeadline: 'Set a fresh password.',
      leftSubline: 'Use at least 8 characters with an uppercase letter and a number.',
      title: 'Set a new password',
      subtitle: 'Choose a strong password for your PayTrail account.',
      newPasswordLabel: 'New password',
      newPasswordPlaceholder: 'Create a strong password',
      confirmPasswordLabel: 'Confirm new password',
      confirmPasswordPlaceholder: 'Re-type your password',
      submitButton: 'Update password',
      submittingButton: 'Updating password...',
      backToLogin: 'Back to log in',
    },
    confirmEmail: {
      leftHeadline: 'Check your inbox',
      leftSubline: 'Confirm your email address so your invoices and payout coordinates stay protected.',
      title: 'Verify your email',
      subtitle: 'We sent a verification link to your email address. Click it to open your dashboard.',
      securityNoteTitle: 'Account protection',
      securityNoteBody: 'Creator accounts require verified email ownership before managing bank or UPI details.',
      primaryButton: 'I have confirmed my email',
      secondaryLink: 'Log in with another account',
    },
    mfa: {
      leftHeadline: 'Two-step verification',
      leftSubline: 'Extra protection for your account settings and payout records.',
      title: 'Verify your identity',
      subtitle: 'Enter the 6-digit code from your authenticator app to continue.',
      enrollPrompt: 'Pair your authenticator app to enable two-step verification.',
      enrollButton: 'Set up authenticator',
      codeLabel: '6-digit verification code',
      verifyButton: 'Verify and continue',
      verifyingButton: 'Verifying...',
      backToLogin: 'Back to log in',
    },
  },
  // needs native review
  hi: {
    header: {
      createAccount: 'खाता बनाएं',
      logIn: 'लॉग इन करें',
    },
    brandPanel: {
      headline: 'हर ब्रांड डील का भुगतान समय पर पाएं।',
      subline: 'डील्स ट्रैक करें, GST-रेडी इनवॉइस भेजें और रिमाइंडर से फॉलो-अप आसान बनाएं।',
      exampleDataLabel: 'उदाहरण डेटा',
      dealCardTitle: 'काया स्किनकेयर रील',
      dealStatus: 'सक्रिय डील',
      milestone1: '1. स्क्रिप्ट स्वीकृत',
      milestone2: '2. रील प्रकाशित',
      milestone3: '3. 30-दिन उपयोग',
      invoiceTitle: 'इनवॉइस #PT-104',
      invoiceTag: 'GST-रेडी',
      invoiceMeta: '18% GST सहित • Net 15',
      invoiceUpiReady: 'UPI लिंक तैयार',
      timelineStep1: 'ईमेल रिमाइंडर भेजा गया',
      timelineStep2: 'चैट फॉलो-अप',
      timelineStep3: 'भुगतान प्राप्त',
      paidStamp: 'PAID',
      benefit1: 'सभी डील्स और माइलस्टोन एक जगह',
      benefit2: 'UPI लिंक के साथ GST-रेडी इनवॉइस',
      benefit3: 'ईमेल से ऑटो रिमाइंडर, और खाता जोड़ने पर WhatsApp से भी',
      quietFooter: 'फ्री प्लान। कार्ड की ज़रूरत नहीं।',
    },
    login: {
      title: 'वापसी पर स्वागत है',
      subtitle: 'अपनी बकाया राशि देखने के लिए लॉग इन करें।',
      googleButton: 'Google के साथ जारी रखें',
      dividerOr: 'या',
      emailLabel: 'ईमेल पता',
      emailPlaceholder: 'you@studio.in',
      passwordLabel: 'पासवर्ड',
      passwordPlaceholder: 'अपना पासवर्ड दर्ज करें',
      showPassword: 'दिखाएं',
      hidePassword: 'छिपाएं',
      forgotPassword: 'पासवर्ड भूल गए?',
      submitButton: 'लॉग इन करें',
      submittingButton: 'लॉग इन हो रहा है...',
      successButton: 'लॉग इन सफल',
      helperProtected: 'सुरक्षित लॉगिन। हम कभी भी ईमेल से आपका पासवर्ड नहीं पूछते।',
      newToPayTrail: 'PayTrail पर नए हैं?',
      createFreeAccount: 'मुफ्त खाता बनाएं',
      errors: {
        rateLimited: 'बहुत अधिक प्रयास हुए हैं। कृपया एक मिनट बाद फिर कोशिश करें।',
        oauthFailed: 'Google साइन-इन सत्यापित नहीं हो सका। कृपया फिर से प्रयास करें।',
        invalidCallback: 'अमान्य प्रमाणीकरण प्रतिक्रिया। कृपया फिर से लॉग इन करें।',
        accessDenied: 'साइन-इन रद्द किया गया। जब आप तैयार हों तब फिर प्रयास करें।',
        unexpected: 'साइन-इन के दौरान एक त्रुटि हुई। कृपया फिर से प्रयास करें।',
      },
    },
    signup: {
      title: 'अपना खाता बनाएं',
      subtitle: 'फ्री प्लान। कार्ड की ज़रूरत नहीं।',
      googleButton: 'Google के साथ जारी रखें',
      dividerOr: 'या',
      fullNameLabel: 'पूरा नाम',
      fullNamePlaceholder: 'रोहन शर्मा',
      emailLabel: 'ईमेल पता',
      emailPlaceholder: 'you@studio.in',
      passwordLabel: 'पासवर्ड',
      passwordPlaceholder: 'एक सुरक्षित पासवर्ड बनाएं',
      adultLabel: 'मेरी उम्र 18 वर्ष या उससे अधिक है।',
      termsPrefix: 'मैं',
      termsLink: 'सेवा की शर्तों',
      termsMiddle: 'से सहमत हूं और मैंने',
      privacyLink: 'गोपनीयता सूचना',
      dataNoticeTrigger: 'हम कौन सा डेटा एकत्र करते हैं और क्यों →',
      optionalHeading: 'वैकल्पिक प्राथमिकताएं',
      whatsappOptIn: 'मुझे डील माइलस्टोन के लिए WhatsApp अलर्ट भेजें',
      marketingOptIn: 'ईमेल द्वारा प्रोडक्ट अपडेट',
      optionalNote: 'वैकल्पिक — आप इन्हें कभी भी सेटिंग्स में बदल सकते हैं।',
      submitFree: 'मुफ्त खाता बनाएं',
      submittingButton: 'खाता बन रहा है...',
      successTitle: 'अपना इनबॉक्स जांचें',
      successBody: 'हमने आपके ईमेल पर एक सत्यापन लिंक भेजा है। खाता शुरू करने के लिए लिंक पर क्लिक करें।',
      alreadyHaveAccount: 'क्या आपका पहले से खाता है?',
      logInLink: 'लॉग इन करें',
    },
    forgotPassword: {
      leftHeadline: 'कुछ सेकंड में अपने खाते में वापस आएं।',
      leftSubline: 'अपना पासवर्ड सुरक्षित रूप से रीसेट करने के लिए रिकवरी लिंक मंगाएं।',
      leftSentHeadline: 'अपना इनबॉक्स जांचें',
      leftSentSubline: 'यदि संबंधित खाता मौजूद है, तो एकल-उपयोग रिकवरी लिंक भेज दिया गया है।',
      title: 'पासवर्ड रीसेट करें',
      subtitle: 'अपना ईमेल पता दर्ज करें और यदि खाता मौजूद है तो हम रिकवरी लिंक भेजेंगे।',
      emailLabel: 'ईमेल पता',
      emailPlaceholder: 'you@studio.in',
      submitButton: 'रीसेट लिंक भेजें',
      submittingButton: 'लिंक भेजा जा रहा है...',
      sentTitle: 'अपना इनबॉक्स जांचें',
      sentBody: 'यदि खाता पंजीकृत है, तो पासवर्ड रिकवरी लिंक भेज दिया गया है।',
      backToLogin: 'लॉग इन पर वापस जाएं',
    },
    updatePassword: {
      leftHeadline: 'नया पासवर्ड सेट करें।',
      leftSubline: 'कम से कम 8 अक्षर, 1 बड़ा अक्षर और 1 संख्या का उपयोग करें।',
      title: 'नया पासवर्ड चुनें',
      subtitle: 'अपने PayTrail खाते के लिए एक मजबूत पासवर्ड चुनें।',
      newPasswordLabel: 'नया पासवर्ड',
      newPasswordPlaceholder: 'मजबूत पासवर्ड बनाएं',
      confirmPasswordLabel: 'नए पासवर्ड की पुष्टि करें',
      confirmPasswordPlaceholder: 'पासवर्ड दोबारा लिखें',
      submitButton: 'पासवर्ड अपडेट करें',
      submittingButton: 'अपडेट हो रहा है...',
      backToLogin: 'लॉग इन पर वापस जाएं',
    },
    confirmEmail: {
      leftHeadline: 'अपना इनबॉक्स जांचें',
      leftSubline: 'अपना ईमेल सत्यापित करें ताकि आपके इनवॉइस और भुगतान विवरण सुरक्षित रहें।',
      title: 'अपना ईमेल सत्यापित करें',
      subtitle: 'हमने आपके ईमेल पर एक सत्यापन लिंक भेजा है। डैशबोर्ड खोलने के लिए उस पर क्लिक करें।',
      securityNoteTitle: 'खाता सुरक्षा',
      securityNoteBody: 'बैंक या UPI विवरण जोड़ने से पहले सत्यापित ईमेल आवश्यक है।',
      primaryButton: 'मैंने ईमेल सत्यापित कर दिया है',
      secondaryLink: 'दूसरे खाते से लॉग इन करें',
    },
    mfa: {
      leftHeadline: 'टू-स्टेप वेरिफिकेशन',
      leftSubline: 'आपके खाते और भुगतान रिकॉर्ड की अतिरिक्त सुरक्षा।',
      title: 'अपनी पहचान सत्यापित करें',
      subtitle: 'आगे बढ़ने के लिए अपने ऑथेंटिकेटर ऐप से 6 अंकों का कोड दर्ज करें।',
      enrollPrompt: 'टू-स्टेप वेरिफिकेशन चालू करने के लिए ऑथेंटिकेटर ऐप जोड़ें।',
      enrollButton: 'ऑथेंटिकेटर सेट अप करें',
      codeLabel: '6-अंकीय सत्यापन कोड',
      verifyButton: 'सत्यापित करें और आगे बढ़ें',
      verifyingButton: 'सत्यापन हो रहा है...',
      backToLogin: 'लॉग इन पर वापस जाएं',
    },
  },
  // needs native review
  'hi-en': {
    header: {
      createAccount: 'Account banayein',
      logIn: 'Log in karein',
    },
    brandPanel: {
      headline: 'Har brand deal ka payment time par paayein.',
      subline: 'Deals track karein, GST-ready invoices bhejein, aur reminders ko follow-up karne dein.',
      exampleDataLabel: 'Example data',
      dealCardTitle: 'Kaya Skincare Reel',
      dealStatus: 'Active deal',
      milestone1: '1. Script approved',
      milestone2: '2. Reel published',
      milestone3: '3. 30-day usage',
      invoiceTitle: 'Invoice #PT-104',
      invoiceTag: 'GST-ready',
      invoiceMeta: '18% GST incl. • Net 15',
      invoiceUpiReady: 'UPI link ready',
      timelineStep1: 'Email reminder bheja',
      timelineStep2: 'Chat follow-up',
      timelineStep3: 'Payment mil gaya',
      paidStamp: 'PAID',
      benefit1: 'Deals aur milestones ek hi jagah',
      benefit2: 'UPI links ke saath GST-ready invoices',
      benefit3: 'Email se auto reminders, aur account connect karne par WhatsApp se bhi',
      quietFooter: 'Free plan. Card ki zaroorat nahi.',
    },
    login: {
      title: 'Welcome back',
      subtitle: 'Apna pending payout dekhne ke liye log in karein.',
      googleButton: 'Google ke saath continue karein',
      dividerOr: 'ya',
      emailLabel: 'Email address',
      emailPlaceholder: 'you@studio.in',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Apna password daalein',
      showPassword: 'Show',
      hidePassword: 'Hide',
      forgotPassword: 'Password bhool gaye?',
      submitButton: 'Log in',
      submittingButton: 'Log in ho raha hai...',
      successButton: 'Log in ho gaya',
      helperProtected: 'Protected login. Hum kabhi bhi email par password nahi maangte.',
      newToPayTrail: 'PayTrail par naye hain?',
      createFreeAccount: 'Free account banayein',
      errors: {
        rateLimited: 'Bahut zyada attempts ho gaye. Ek minute baad try karein.',
        oauthFailed: 'Google sign-in verify nahi ho paya. Dobara try karein ya email use karein.',
        invalidCallback: 'Invalid auth response mila. Dobara sign in karein.',
        accessDenied: 'Sign-in cancel ho gaya. Jab ready hon tab try karein.',
        unexpected: 'Sign-in mein kuch error aaya. Please dobara try karein.',
      },
    },
    signup: {
      title: 'Apna account banayein',
      subtitle: 'Free plan. Card ki zaroorat nahi.',
      googleButton: 'Google ke saath continue karein',
      dividerOr: 'ya',
      fullNameLabel: 'Full name',
      fullNamePlaceholder: 'Rohan Sharma',
      emailLabel: 'Email address',
      emailPlaceholder: 'you@studio.in',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Secure password banayein',
      adultLabel: "I'm 18 or older.",
      termsPrefix: 'Main agree karta hoon',
      termsLink: 'Terms of Service',
      termsMiddle: 'se aur maine padha hai',
      privacyLink: 'Privacy Notice',
      dataNoticeTrigger: 'Hum kaun sa data collect karte hain aur kyun →',
      optionalHeading: 'Optional preferences',
      whatsappOptIn: 'Deal milestones ke liye WhatsApp alerts bhejein',
      marketingOptIn: 'Email par product updates',
      optionalNote: 'Optional — aap settings mein kabhi bhi badal sakte hain.',
      submitFree: 'Free account banayein',
      submittingButton: 'Account ban raha hai...',
      successTitle: 'Apna inbox check karein',
      successBody: 'Humne aapke email par verification link bheja hai. Setup poora karne ke liye click karein.',
      alreadyHaveAccount: 'Pehle se account hai?',
      logInLink: 'Log in',
    },
    forgotPassword: {
      leftHeadline: 'Seconds mein wapas login karein.',
      leftSubline: 'Password safely reset karne ke liye one-time recovery link mangwayein.',
      leftSentHeadline: 'Apna inbox check karein',
      leftSentSubline: 'Agar account registered hai, toh recovery link bhej diya gaya hai.',
      title: 'Password reset karein',
      subtitle: 'Apna email daalein aur agar account exist karta hai toh hum link bhejenge.',
      emailLabel: 'Email address',
      emailPlaceholder: 'you@studio.in',
      submitButton: 'Reset link bhejein',
      submittingButton: 'Link bheja ja raha hai...',
      sentTitle: 'Apna inbox check karein',
      sentBody: 'Agar matching account hai, toh password recovery link bhej diya gaya hai.',
      backToLogin: 'Log in par wapas jaayein',
    },
    updatePassword: {
      leftHeadline: 'Naya password set karein.',
      leftSubline: 'Kam se kam 8 characters, 1 uppercase letter aur 1 number use karein.',
      title: 'Naya password chunein',
      subtitle: 'Apne PayTrail account ke liye strong password set karein.',
      newPasswordLabel: 'Naya password',
      newPasswordPlaceholder: 'Strong password banayein',
      confirmPasswordLabel: 'Password confirm karein',
      confirmPasswordPlaceholder: 'Password dobara likhein',
      submitButton: 'Password update karein',
      submittingButton: 'Update ho raha hai...',
      backToLogin: 'Log in par wapas jaayein',
    },
    confirmEmail: {
      leftHeadline: 'Apna inbox check karein',
      leftSubline: 'Apna email verify karein taaki aapke invoices aur payout details safe rahein.',
      title: 'Email verify karein',
      subtitle: 'Humne aapke email par verification link bheja hai. Dashboard kholne ke liye click karein.',
      securityNoteTitle: 'Account protection',
      securityNoteBody: 'Bank ya UPI details manage karne se pehle email verify hona zaroori hai.',
      primaryButton: 'Maine email confirm kar diya hai',
      secondaryLink: 'Doosre account se log in karein',
    },
    mfa: {
      leftHeadline: 'Two-step verification',
      leftSubline: 'Aapke account aur payout records ke liye extra security.',
      title: 'Apni identity verify karein',
      subtitle: 'Continue karne ke liye authenticator app se 6-digit code daalein.',
      enrollPrompt: 'Two-step verification enable karne ke liye authenticator app pair karein.',
      enrollButton: 'Authenticator set up karein',
      codeLabel: '6-digit verification code',
      verifyButton: 'Verify aur continue karein',
      verifyingButton: 'Verify ho raha hai...',
      backToLogin: 'Log in par wapas jaayein',
    },
  },
};

export function getAuthStrings(locale: Locale = 'en'): AuthStrings {
  return AUTH_STRINGS[locale] || AUTH_STRINGS.en;
}
