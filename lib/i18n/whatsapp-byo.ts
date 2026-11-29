export type WhatsAppByoLocale = 'en' | 'hi' | 'hi-en';

export interface WhatsAppByoStrings {
  title: string;
  subtitle: string;
  badgeOfficial: string;
  badgeByo: string;
  proRequired: string;
  upgradePrompt: string;
  billingNoticeTitle: string;
  billingNoticeBody: string;
  emailFallbackNote: string;
  
  // Wizard Steps
  steps: {
    prerequisites: {
      title: string;
      description: string;
      item1: string;
      item2: string;
      item3: string;
      item4: string;
      continueBtn: string;
    };
    credentialsGuide: {
      title: string;
      description: string;
      phoneIdTip: string;
      wabaIdTip: string;
      tokenTip: string;
      scopesTip: string;
      continueBtn: string;
      backBtn: string;
    };
    formAndTest: {
      title: string;
      description: string;
      phoneIdLabel: string;
      phoneIdPlaceholder: string;
      wabaIdLabel: string;
      wabaIdPlaceholder: string;
      appIdLabel: string;
      appIdPlaceholder: string;
      appSecretLabel: string;
      appSecretPlaceholder: string;
      tokenLabel: string;
      tokenPlaceholder: string;
      testTokenBtn: string;
      testingToken: string;
      saveBtn: string;
      saving: string;
      backBtn: string;
      tokenValidTitle: string;
      tokenInvalidTitle: string;
      tokenType: string;
      scopesDetected: string;
      expiresLabel: string;
    };
    webhook: {
      title: string;
      description: string;
      callbackUrlLabel: string;
      verifyTokenLabel: string;
      copyBtn: string;
      copiedBtn: string;
      metaInstructions: string;
      stepA: string;
      stepB: string;
      stepC: string;
      continueBtn: string;
      backBtn: string;
    };
    templates: {
      title: string;
      description: string;
      createBtn: string;
      creatingBtn: string;
      syncBtn: string;
      syncingBtn: string;
      slotsNote: string;
      statusApproved: string;
      statusPending: string;
      statusRejected: string;
      continueBtn: string;
      backBtn: string;
    };
    testSend: {
      title: string;
      description: string;
      recipientLabel: string;
      recipientPlaceholder: string;
      selectTemplateLabel: string;
      sendBtn: string;
      sendingBtn: string;
      successNotice: string;
      backBtn: string;
      finishBtn: string;
    };
  };

  // Connected Dashboard
  dashboard: {
    connectedTitle: string;
    activeNumberLabel: string;
    qualityLabel: string;
    lastVerifiedLabel: string;
    lastWebhookLabel: string;
    quickActions: string;
    testSendBtn: string;
    rotateTokenBtn: string;
    syncTemplatesBtn: string;
    disconnectBtn: string;
    disconnectTitle: string;
    disconnectWarning: string;
    disconnectConfirmBtn: string;
    disconnectCancelBtn: string;
    disconnecting: string;
    rotateTitle: string;
    rotateTokenLabel: string;
    rotateSecretLabel: string;
    rotateSaveBtn: string;
    rotateCancelBtn: string;
    rotating: string;
  };
}

export const WHATSAPP_BYO_STRINGS: Record<WhatsAppByoLocale, WhatsAppByoStrings> = {
  en: {
    title: 'WhatsApp Business Integration',
    subtitle: 'Send payment reminders from your own Meta WhatsApp Business number directly to brand partners.',
    badgeOfficial: 'Official Cloud API',
    badgeByo: 'Bring Your Own Credentials',
    proRequired: 'WhatsApp Business reminders are available on Pro and Agency plans.',
    upgradePrompt: 'Upgrade to Pro',
    billingNoticeTitle: 'Direct Meta Billing Transparency',
    billingNoticeBody: 'Meta bills you directly for WhatsApp conversation charges based on their standard regional rates. PayTrail does not add any markup or platform fees for messages.',
    emailFallbackNote: 'Email reminders remain the permanent default. If your WhatsApp connection is disconnected or paused, all payment reminders seamlessly deliver via email.',
    
    steps: {
      prerequisites: {
        title: 'Step 1: Before You Start',
        description: 'Ensure you have the required Meta Business setup before connecting.',
        item1: 'A verified Meta Business Portfolio (business.facebook.com).',
        item2: 'A phone number not currently registered on a personal WhatsApp app (or delete the account to port).',
        item3: 'A valid payment method added to your Meta WhatsApp Business billing account.',
        item4: 'Administrator access to your Meta App in developers.facebook.com.',
        continueBtn: 'I Have These Ready',
      },
      credentialsGuide: {
        title: 'Step 2: Get Your Meta Credentials',
        description: 'Locate your credentials in the Meta for Developers portal.',
        phoneIdTip: 'Find Phone Number ID and WABA ID under WhatsApp > API Setup.',
        wabaIdTip: 'WABA ID is the unique identifier for your WhatsApp Business Account.',
        tokenTip: 'Generate a Permanent System User token in Business Settings > System Users.',
        scopesTip: 'Assign permissions: whatsapp_business_messaging and whatsapp_business_management.',
        continueBtn: 'Next: Enter Credentials',
        backBtn: 'Back',
      },
      formAndTest: {
        title: 'Step 3: Enter Details & Verify Token',
        description: 'Credentials are encrypted with AES-256-GCM and stored in a segregated secrets table.',
        phoneIdLabel: 'Phone Number ID',
        phoneIdPlaceholder: 'e.g. 109876543210987',
        wabaIdLabel: 'WhatsApp Business Account (WABA) ID',
        wabaIdPlaceholder: 'e.g. 209876543210987',
        appIdLabel: 'Meta App ID (Optional)',
        appIdPlaceholder: 'e.g. 309876543210987',
        appSecretLabel: 'Meta App Secret (Optional for Webhook HMAC)',
        appSecretPlaceholder: '••••••••••••••••••••••••••••••••',
        tokenLabel: 'System User Permanent Access Token',
        tokenPlaceholder: 'EAAB... (paste your permanent token)',
        testTokenBtn: 'Test & Inspect Token',
        testingToken: 'Testing Token with Meta...',
        saveBtn: 'Save & Connect WhatsApp',
        saving: 'Verifying & Encrypting...',
        backBtn: 'Back',
        tokenValidTitle: 'Token Verified Successfully',
        tokenInvalidTitle: 'Token Verification Failed',
        tokenType: 'Token Type',
        scopesDetected: 'Granted Permissions',
        expiresLabel: 'Expires',
      },
      webhook: {
        title: 'Step 4: Configure Webhook in Meta',
        description: 'Receive real-time message delivery receipts and automatic opt-out notifications.',
        callbackUrlLabel: 'Your Personal Webhook Callback URL',
        verifyTokenLabel: 'Personal Verify Token',
        copyBtn: 'Copy',
        copiedBtn: 'Copied!',
        metaInstructions: 'Paste these in Meta Developers > WhatsApp > Configuration > Edit Webhook.',
        stepA: 'Click "Edit" under Webhook in your Meta App.',
        stepB: 'Paste the Callback URL and Verify Token shown above.',
        stepC: 'Click "Verify and save", then subscribe to the "messages" field.',
        continueBtn: 'Next: Setup Templates',
        backBtn: 'Back',
      },
      templates: {
        title: 'Step 5: Message Templates',
        description: 'PayTrail uses 5 pre-approved UTILITY templates with mandatory STOP opt-outs.',
        createBtn: '1-Click Create 5 Recommended Templates',
        creatingBtn: 'Submitting Templates to Meta...',
        syncBtn: 'Sync Approval Statuses',
        syncingBtn: 'Checking with Meta...',
        slotsNote: 'Variables like brand name, amount, due date, and invoice number fill automatically.',
        statusApproved: 'Approved',
        statusPending: 'In Review',
        statusRejected: 'Rejected',
        continueBtn: 'Next: Test Dispatch',
        backBtn: 'Back',
      },
      testSend: {
        title: 'Step 6: Send Live Test Message',
        description: 'Confirm end-to-end delivery by sending a sample reminder to your own phone number.',
        recipientLabel: 'Your Mobile Phone Number (with Country Code)',
        recipientPlaceholder: '+919876543210',
        selectTemplateLabel: 'Select Template to Test',
        sendBtn: 'Send Live Test WhatsApp',
        sendingBtn: 'Dispatching via Meta...',
        successNotice: 'Test message dispatched! Check your WhatsApp.',
        backBtn: 'Back',
        finishBtn: 'Finish & Go to Dashboard',
      },
    },

    dashboard: {
      connectedTitle: 'Connected WhatsApp Business Account',
      activeNumberLabel: 'Active Sender Number',
      qualityLabel: 'Quality Rating',
      lastVerifiedLabel: 'Last Verified',
      lastWebhookLabel: 'Last Webhook Event',
      quickActions: 'Management Actions',
      testSendBtn: 'Send Test Ping',
      rotateTokenBtn: 'Rotate Token / Secret',
      syncTemplatesBtn: 'Sync Templates',
      disconnectBtn: 'Disconnect WABA',
      disconnectTitle: 'Disconnect WhatsApp Business Account?',
      disconnectWarning: 'All connection secrets and access tokens will be immediately destroyed. Scheduled milestone reminders will automatically fall back to email without any downtime or data loss.',
      disconnectConfirmBtn: 'Yes, Disconnect Immediately',
      disconnectCancelBtn: 'Cancel',
      disconnecting: 'Disconnecting & Destroying Secrets...',
      rotateTitle: 'Rotate Credentials',
      rotateTokenLabel: 'New System User Access Token',
      rotateSecretLabel: 'New Meta App Secret (Optional)',
      rotateSaveBtn: 'Update Credentials',
      rotateCancelBtn: 'Cancel',
      rotating: 'Encrypting & Updating...',
    },
  },

  hi: {
    title: 'व्हाट्सएप बिजनेस इंटीग्रेशन',
    subtitle: 'अपने आधिकारिक मेटा व्हाट्सएप बिजनेस नंबर से ब्रांड पार्टनर्स को सीधे भुगतान रिमाइंडर भेजें।',
    badgeOfficial: 'आधिकारिक क्लाउड एपीआई',
    badgeByo: 'अपने स्वयं के क्रेडेंशियल्स जोड़ें',
    proRequired: 'व्हाट्सएप बिजनेस रिमाइंडर प्रो और एजेंसी प्लान पर उपलब्ध हैं।',
    upgradePrompt: 'प्रो में अपग्रेड करें',
    billingNoticeTitle: 'मेटा द्वारा सीधी बिलिंग',
    billingNoticeBody: 'मेटा व्हाट्सएप बातचीत के लिए सीधे आपसे बिल लेता है। PayTrail संदेशों पर कोई अतिरिक्त शुल्क नहीं लेता है।',
    emailFallbackNote: 'ईमेल रिमाइंडर हमेशा डिफ़ॉल्ट रूप से काम करते हैं। यदि व्हाट्सएप डिस्कनेक्ट होता है, तो रिमाइंडर ईमेल द्वारा भेजे जाते हैं।',
    
    steps: {
      prerequisites: {
        title: 'चरण 1: शुरू करने से पहले',
        description: 'कनेक्ट करने से पहले सुनिश्चित करें कि आपके पास आवश्यक मेटा बिजनेस सेटअप है।',
        item1: 'सत्यापित मेटा बिजनेस पोर्टफोलियो (business.facebook.com)।',
        item2: 'वह फोन नंबर जो वर्तमान में व्यक्तिगत व्हाट्सएप पर सक्रिय नहीं है।',
        item3: 'मेटा व्हाट्सएप बिजनेस बिलिंग खाते में मान्य भुगतान विधि।',
        item4: 'मेटा डेवलपर्स पोर्टल में एडमिन एक्सेस।',
        continueBtn: 'मेरे पास यह सब तैयार है',
      },
      credentialsGuide: {
        title: 'चरण 2: अपने क्रेडेंशियल्स प्राप्त करें',
        description: 'मेटा डेवलपर्स पोर्टल में अपने क्रेडेंशियल्स खोजें।',
        phoneIdTip: 'व्हाट्सएप > एपीआई सेटअप के तहत फोन नंबर आईडी और WABA आईडी खोजें।',
        wabaIdTip: 'WABA ID आपके व्हाट्सएप बिजनेस अकाउंट का विशिष्ट पहचानकर्ता है।',
        tokenTip: 'बिजनेस सेटिंग्स > सिस्टम यूजर्स में परमानेंट सिस्टम यूजर टोकन बनाएं।',
        scopesTip: 'अनुमतियां दें: whatsapp_business_messaging और whatsapp_business_management।',
        continueBtn: 'अगला: क्रेडेंशियल्स दर्ज करें',
        backBtn: 'पीछे जाएं',
      },
      formAndTest: {
        title: 'चरण 3: विवरण दर्ज करें और टोकन सत्यापित करें',
        description: 'क्रेडेंशियल्स AES-256-GCM से एन्क्रिप्ट होकर सुरक्षित रूप से सहेजे जाते हैं।',
        phoneIdLabel: 'फोन नंबर आईडी (Phone Number ID)',
        phoneIdPlaceholder: 'जैसे 109876543210987',
        wabaIdLabel: 'WABA आईडी',
        wabaIdPlaceholder: 'जैसे 209876543210987',
        appIdLabel: 'मेटा ऐप आईडी (वैकल्पिक)',
        appIdPlaceholder: 'जैसे 309876543210987',
        appSecretLabel: 'मेटा ऐप सीक्रेट (वैकल्पिक)',
        appSecretPlaceholder: '••••••••••••••••••••••••••••••••',
        tokenLabel: 'सिस्टम यूजर स्थायी एक्सेस टोकन',
        tokenPlaceholder: 'EAAB... (अपना टोकन पेस्ट करें)',
        testTokenBtn: 'टोकन का परीक्षण करें',
        testingToken: 'मेटा के साथ टोकन की जांच हो रही है...',
        saveBtn: 'सुरक्षित सहेजें और कनेक्ट करें',
        saving: 'सत्यापित और एन्क्रिप्ट हो रहा है...',
        backBtn: 'पीछे जाएं',
        tokenValidTitle: 'टोकन सफलतापूर्वक सत्यापित हुआ',
        tokenInvalidTitle: 'टोकन सत्यापन विफल',
        tokenType: 'टोकन प्रकार',
        scopesDetected: 'उपलब्ध अनुमतियां',
        expiresLabel: 'समाप्ति',
      },
      webhook: {
        title: 'चरण 4: मेटा में वेबहुक कॉन्फ़िगर करें',
        description: 'डिलीवरी रसीदें और स्वचालित अनसब्सक्राइब संदेश प्राप्त करें।',
        callbackUrlLabel: 'आपका व्यक्तिगत वेबहुक कॉलबैक यूआरएल',
        verifyTokenLabel: 'वेरिफाई टोकन',
        copyBtn: 'कॉपी करें',
        copiedBtn: 'कॉपी हो गया!',
        metaInstructions: 'मेटा डेवलपर्स > व्हाट्सएप > कॉन्फ़िगरेशन में यह जानकारी पेस्ट करें।',
        stepA: 'मेटा ऐप में वेबहुक के नीचे "एडिट" पर क्लिक करें।',
        stepB: 'ऊपर दिया गया कॉलबैक यूआरएल और वेरिफाई टोकन पेस्ट करें।',
        stepC: '"वेरिफाई और सेव" पर क्लिक करें और "messages" फ़ील्ड को सब्सक्राइब करें।',
        continueBtn: 'अगला: टेम्प्लेट सेटअप',
        backBtn: 'पीछे जाएं',
      },
      templates: {
        title: 'चरण 5: संदेश टेम्प्लेट',
        description: 'PayTrail 5 पूर्व-स्वीकृत UTILITY टेम्प्लेट का उपयोग करता है जिसमें STOP विकल्प अनिवार्य है।',
        createBtn: '1-क्लिक में 5 अनुशंसित टेम्प्लेट बनाएं',
        creatingBtn: 'मेटा को टेम्प्लेट भेजे जा रहे हैं...',
        syncBtn: 'स्वीकृति स्थिति सिंक करें',
        syncingBtn: 'मेटा से जांच हो रही है...',
        slotsNote: 'ब्रांड का नाम, राशि, देय तिथि और चालान संख्या स्वचालित रूप से भर जाती है।',
        statusApproved: 'स्वीकृत (Approved)',
        statusPending: 'समीक्षा में (In Review)',
        statusRejected: 'अस्वीकृत (Rejected)',
        continueBtn: 'अगला: टेस्ट संदेश भेजें',
        backBtn: 'पीछे जाएं',
      },
      testSend: {
        title: 'चरण 6: लाइव टेस्ट संदेश भेजें',
        description: 'अपने मोबाइल नंबर पर एक नमूना भुगतान रिमाइंडर भेजकर पुष्टि करें।',
        recipientLabel: 'आपका मोबाइल नंबर (देश कोड के साथ)',
        recipientPlaceholder: '+919876543210',
        selectTemplateLabel: 'परीक्षण के लिए टेम्प्लेट चुनें',
        sendBtn: 'लाइव टेस्ट व्हाट्सएप भेजें',
        sendingBtn: 'मेटा के माध्यम से भेजा जा रहा है...',
        successNotice: 'टेस्ट संदेश भेज दिया गया है! अपना व्हाट्सएप चेक करें।',
        backBtn: 'पीछे जाएं',
        finishBtn: 'पूरा करें और डैशबोर्ड पर जाएं',
      },
    },

    dashboard: {
      connectedTitle: 'कनेक्टेड व्हाट्सएप बिजनेस अकाउंट',
      activeNumberLabel: 'सक्रिय प्रेषक नंबर',
      qualityLabel: 'गुणवत्ता रेटिंग (Quality)',
      lastVerifiedLabel: 'अंतिम बार सत्यापित',
      lastWebhookLabel: 'अंतिम वेबहुक इवेंट',
      quickActions: 'त्वरित क्रियाएं',
      testSendBtn: 'टेस्ट संदेश भेजें',
      rotateTokenBtn: 'टोकन / सीक्रेट बदलें',
      syncTemplatesBtn: 'टेम्प्लेट सिंक करें',
      disconnectBtn: 'WABA डिस्कनेक्ट करें',
      disconnectTitle: 'क्या आप व्हाट्सएप बिजनेस अकाउंट डिस्कनेक्ट करना चाहते हैं?',
      disconnectWarning: 'सभी टोकन और सीक्रेट तुरंत नष्ट कर दिए जाएंगे। रिमाइंडर बिना किसी रुकावट के ईमेल पर स्वतः स्थानांतरित हो जाएंगे।',
      disconnectConfirmBtn: 'हां, तुरंत डिस्कनेक्ट करें',
      disconnectCancelBtn: 'रद्द करें',
      disconnecting: 'डिस्कनेक्ट हो रहा है...',
      rotateTitle: 'क्रेडेंशियल्स अपडेट करें',
      rotateTokenLabel: 'नया सिस्टम यूजर एक्सेस टोकन',
      rotateSecretLabel: 'नया मेटा ऐप सीक्रेट (वैकल्पिक)',
      rotateSaveBtn: 'अपडेट करें',
      rotateCancelBtn: 'रद्द करें',
      rotating: 'अपडेट हो रहा है...',
    },
  },

  'hi-en': {
    title: 'WhatsApp Business Integration',
    subtitle: 'Apne official Meta WhatsApp Business number se brand partners ko directly payment reminders bhejein.',
    badgeOfficial: 'Official Cloud API',
    badgeByo: 'Bring Your Own Credentials',
    proRequired: 'WhatsApp Business reminders Pro aur Agency plans par available hain.',
    upgradePrompt: 'Pro me Upgrade Karein',
    billingNoticeTitle: 'Direct Meta Billing Transparency',
    billingNoticeBody: 'Meta aapse direct conversation charges leta hai. PayTrail koi extra platform fee ya margin nahi charge karta.',
    emailFallbackNote: 'Email reminders hamesha backup ke roop me active rahenge. Agar WhatsApp disconnect hota hai, toh reminders automatically email se chale jayenge.',
    
    steps: {
      prerequisites: {
        title: 'Step 1: Shuru Karne Se Pehle',
        description: 'Connect karne se pehle Meta Business setup complete karein.',
        item1: 'Verified Meta Business Portfolio (business.facebook.com).',
        item2: 'Ek phone number jo personal WhatsApp par active na ho.',
        item3: 'Meta WhatsApp Business billing account me active payment method.',
        item4: 'Meta Developers portal me Admin access.',
        continueBtn: 'Mere Paas Ye Sab Ready Hai',
      },
      credentialsGuide: {
        title: 'Step 2: Apne Meta Credentials Prapt Karein',
        description: 'Meta for Developers portal me credentials locate karein.',
        phoneIdTip: 'WhatsApp > API Setup ke andar Phone Number ID aur WABA ID milegi.',
        wabaIdTip: 'WABA ID aapke business account ki unique ID hai.',
        tokenTip: 'Business Settings > System Users me jaakar Permanent Access Token generate karein.',
        scopesTip: 'Permissions select karein: whatsapp_business_messaging aur whatsapp_business_management.',
        continueBtn: 'Next: Enter Credentials',
        backBtn: 'Back',
      },
      formAndTest: {
        title: 'Step 3: Details Enter Karein & Token Test Karein',
        description: 'Aapke secrets AES-256-GCM se secure encrypt hokar isolated table me save honge.',
        phoneIdLabel: 'Phone Number ID',
        phoneIdPlaceholder: 'e.g. 109876543210987',
        wabaIdLabel: 'WhatsApp Business Account (WABA) ID',
        wabaIdPlaceholder: 'e.g. 209876543210987',
        appIdLabel: 'Meta App ID (Optional)',
        appIdPlaceholder: 'e.g. 309876543210987',
        appSecretLabel: 'Meta App Secret (Optional for Webhook HMAC)',
        appSecretPlaceholder: '••••••••••••••••••••••••••••••••',
        tokenLabel: 'System User Permanent Access Token',
        tokenPlaceholder: 'EAAB... (permanent token paste karein)',
        testTokenBtn: 'Test & Inspect Token',
        testingToken: 'Meta se verify ho raha hai...',
        saveBtn: 'Save & Connect WhatsApp',
        saving: 'Verifying & Encrypting...',
        backBtn: 'Back',
        tokenValidTitle: 'Token Successfully Verify Ho Gaya',
        tokenInvalidTitle: 'Token Verification Fail Hua',
        tokenType: 'Token Type',
        scopesDetected: 'Granted Scopes',
        expiresLabel: 'Expires',
      },
      webhook: {
        title: 'Step 4: Meta Me Webhook Setup Karein',
        description: 'Delivery receipts aur auto opt-outs receive karne ke liye webhook configure karein.',
        callbackUrlLabel: 'Aapka Personal Webhook Callback URL',
        verifyTokenLabel: 'Personal Verify Token',
        copyBtn: 'Copy',
        copiedBtn: 'Copied!',
        metaInstructions: 'Inhe Meta Developers > WhatsApp > Configuration me paste karein.',
        stepA: 'Meta App me Webhook ke neeche "Edit" click karein.',
        stepB: 'Upar diya gaya Callback URL aur Verify Token paste karein.',
        stepC: '"Verify and save" click karein aur "messages" field ko subscribe karein.',
        continueBtn: 'Next: Setup Templates',
        backBtn: 'Back',
      },
      templates: {
        title: 'Step 5: Message Templates',
        description: 'PayTrail 5 pre-approved UTILITY templates use karta hai jisme STOP opt-out mandatory hai.',
        createBtn: '1-Click Create 5 Recommended Templates',
        creatingBtn: 'Templates Meta ko submit ho rahe hain...',
        syncBtn: 'Sync Approval Statuses',
        syncingBtn: 'Checking with Meta...',
        slotsNote: 'Brand name, amount, due date, aur invoice number automatically insert hote hain.',
        statusApproved: 'Approved',
        statusPending: 'In Review',
        statusRejected: 'Rejected',
        continueBtn: 'Next: Test Dispatch',
        backBtn: 'Back',
      },
      testSend: {
        title: 'Step 6: Live Test Message Bhejein',
        description: 'Apne number par ek sample reminder bhejkar check karein.',
        recipientLabel: 'Aapka Mobile Number (Country code ke saath)',
        recipientPlaceholder: '+919876543210',
        selectTemplateLabel: 'Select Template to Test',
        sendBtn: 'Send Live Test WhatsApp',
        sendingBtn: 'Meta ke through send ho raha hai...',
        successNotice: 'Test message bhej diya gaya hai! WhatsApp check karein.',
        backBtn: 'Back',
        finishBtn: 'Finish & Go to Dashboard',
      },
    },

    dashboard: {
      connectedTitle: 'Connected WhatsApp Business Account',
      activeNumberLabel: 'Active Sender Number',
      qualityLabel: 'Quality Rating',
      lastVerifiedLabel: 'Last Verified',
      lastWebhookLabel: 'Last Webhook Event',
      quickActions: 'Management Actions',
      testSendBtn: 'Send Test Ping',
      rotateTokenBtn: 'Rotate Token / Secret',
      syncTemplatesBtn: 'Sync Templates',
      disconnectBtn: 'Disconnect WABA',
      disconnectTitle: 'Kya aap WhatsApp Business disconnect karna chahte hain?',
      disconnectWarning: 'Aapke connection secrets aur tokens immediately delete ho jayenge. Reminders automatically email par seamlessly shift ho jayenge.',
      disconnectConfirmBtn: 'Yes, Disconnect Immediately',
      disconnectCancelBtn: 'Cancel',
      disconnecting: 'Disconnect ho raha hai...',
      rotateTitle: 'Credentials Rotate Karein',
      rotateTokenLabel: 'New Permanent Access Token',
      rotateSecretLabel: 'New Meta App Secret (Optional)',
      rotateSaveBtn: 'Update Credentials',
      rotateCancelBtn: 'Cancel',
      rotating: 'Updating...',
    },
  },
};

export function getWhatsAppByoStrings(locale: WhatsAppByoLocale = 'en'): WhatsAppByoStrings {
  return WHATSAPP_BYO_STRINGS[locale] || WHATSAPP_BYO_STRINGS.en;
}
