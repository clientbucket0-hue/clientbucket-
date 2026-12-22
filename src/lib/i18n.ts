import type { Language } from '../types';

export interface Translations {
  brand: string;
  streetHeadline: string;
  streetSubtitle: string;
  searchPlaceholder: string;
  allCategories: string;
  allCountries: string;
  saveFilter: string;
  settings: string;
  manageStore: string;
  addStore: string;
  stepInside: string;
  backToStreet: string;
  copyLink: string;
  linkCopied: string;
  locationBtn: string;
  navigationBtn: string;
  offlineLocation: string;
  openNavigation: string;
  featuredItems: string;
  directContact: string;
  reviews: string;
  writeReview: string;
  submitReview: string;
  reportListing: string;
  submitReport: string;
  interiorTheme: string;
  surfaceSand: string;
  surfacePaper: string;
  surfaceLilac: string;
  surfaceMix: string;
  languageLabel: string;
  ageSettings: string;
  ageRuleText: string;
  over12Confirmed: string;
  signInGoogle: string;
  signOut: string;
  account: string;
  myFiles: string;
  aiStudio: string;
  policiesTitle: string;
  disclaimerTitle: string;
  disclaimerBody: string;
  guidelinesTitle: string;
  guidelinesBody: string;
  termsTitle: string;
  termsBody: string;
  crossBorderTitle: string;
  crossBorderBody: string;
  noStoresMatch: string;
  resetFilters: string;
  holdBadge: string;
  approvedBadge: string;
  showcaseNote: string;
  close: string;
  cancel: string;
  save: string;
  delete: string;
  uploadFile: string;
  emptyFiles: string;
  loginRequired: string;
  aiHoldNotice: string;
  enterPrompt: string;
  countryFilter: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    brand: 'ClientBucket',
    streetHeadline: 'Walk the global shop street',
    streetSubtitle: 'Discover independent makers and local storefronts from every corner of the world. Step through any sliding door to browse items, contact sellers directly, or find offline directions.',
    searchPlaceholder: 'Search shops or items...',
    allCategories: 'All Categories',
    allCountries: 'All Countries',
    saveFilter: 'Save filter',
    settings: 'Settings',
    manageStore: 'Manage Store',
    addStore: 'Add Store',
    stepInside: 'Step inside',
    backToStreet: 'Back to street',
    copyLink: 'Copy link',
    linkCopied: 'Link copied',
    locationBtn: 'Location',
    navigationBtn: 'Navigation',
    offlineLocation: 'Store location',
    openNavigation: 'Open navigation',
    featuredItems: 'Featured items',
    directContact: 'Direct contact',
    reviews: 'Reviews',
    writeReview: 'Share an honest review of this shop...',
    submitReview: 'Submit review',
    reportListing: 'Report listing',
    submitReport: 'Submit report',
    interiorTheme: 'Interior surface',
    surfaceSand: 'Sand Surface',
    surfacePaper: 'Crisp Paper',
    surfaceLilac: 'Soft Lilac Tint',
    surfaceMix: 'Blended Mix',
    languageLabel: 'Language',
    ageSettings: 'Age eligibility',
    ageRuleText: 'Only creators above 12 years old can create a store on ClientBucket.',
    over12Confirmed: 'I confirm I am above 12 years old',
    signInGoogle: 'Sign in with Google',
    signOut: 'Sign out',
    account: 'Account',
    myFiles: 'My Files & Filters',
    aiStudio: 'AI Safety & Playbook',
    policiesTitle: 'Disclaimer & Policies',
    disclaimerTitle: 'Platform Disclaimer',
    disclaimerBody: 'We are only a discovery platform. Transactions, payment, and delivery happen outside of the site. International listings or country-based hiding filters are not a 100% legal guarantee; following a country’s laws is the responsibility of both the shop owner and the customer.',
    guidelinesTitle: 'Community & Review Guidelines',
    guidelinesBody: 'Abusive words, personal details, unverified allegations, and spam are not allowed.',
    termsTitle: 'Terms & Policy',
    termsBody: 'This platform has the authority to hold, hide, or remove violating listings and reviews, and ban accounts.',
    crossBorderTitle: 'Cross-Border & Age Rules',
    crossBorderBody: 'Blocked items include drugs, weapons, exploitative or hazardous goods, and fake or scam listings. Only users above 12 years old can create a store.',
    noStoresMatch: 'No storefronts match your current search and filters.',
    resetFilters: 'Reset filters',
    holdBadge: 'On Hold',
    approvedBadge: 'Approved',
    showcaseNote: 'Curated global storefronts',
    close: 'Close',
    cancel: 'Cancel',
    save: 'Save',
    delete: 'Delete',
    uploadFile: 'Upload file',
    emptyFiles: 'No saved files or filters yet.',
    loginRequired: 'Sign in with Google to continue.',
    aiHoldNotice: 'Checked by ClientBucket AI Safety filter and placed in Hold Queue for review.',
    enterPrompt: 'Open door',
    countryFilter: 'Country',
  },
  ml: {
    brand: 'ClientBucket',
    streetHeadline: 'ലോകമെമ്പാടുമുള്ള കടത്തെരുവിലൂടെ നടക്കൂ',
    streetSubtitle: 'ലോകത്തിന്റെ എല്ലാ ഭാഗങ്ങളിൽ നിന്നുമുള്ള സ്വതന്ത്ര കടകളും നിർമ്മാതാക്കളെയും കണ്ടെത്തൂ. വാതിലുകൾ തുറന്ന് ഉൽപ്പന്നങ്ങൾ കാണൂ, വിൽപ്പനക്കാരുമായി ബന്ധപ്പെടൂ, സ്ഥലം കണ്ടെത്തൂ.',
    searchPlaceholder: 'കടയോ ഉൽപ്പന്നമോ തിരയൂ...',
    allCategories: 'എല്ലാ വിഭാഗങ്ങളും',
    allCountries: 'എല്ലാ രാജ്യങ്ങളും',
    saveFilter: 'ഫിൽറ്റർ സൂക്ഷിക്കുക',
    settings: 'ക്രമീകരണങ്ങൾ',
    manageStore: 'കട കൈകാര്യം ചെയ്യുക',
    addStore: 'കട ചേർക്കുക',
    stepInside: 'അകത്തേക്ക് വരൂ',
    backToStreet: 'തെരുവിലേക്ക് മടങ്ങുക',
    copyLink: 'ലിങ്ക് പകർത്തുക',
    linkCopied: 'ലിങ്ക് പകർത്തി',
    locationBtn: 'സ്ഥലം',
    navigationBtn: 'നാവിഗേഷൻ',
    offlineLocation: 'കടയുടെ സ്ഥലം',
    openNavigation: 'നാവിഗേഷൻ തുറക്കുക',
    featuredItems: 'പ്രധാന ഉൽപ്പന്നങ്ങൾ',
    directContact: 'നേരിട്ടുള്ള ബന്ധം',
    reviews: 'അഭിപ്രായങ്ങൾ',
    writeReview: 'ഈ കടയെക്കുറിച്ച് സത്യസന്ധമായ അഭിപ്രായം എഴുതൂ...',
    submitReview: 'അഭിപ്രായം അയക്കുക',
    reportListing: 'റിപ്പോർട്ട് ചെയ്യുക',
    submitReport: 'റിപ്പോർട്ട് അയക്കുക',
    interiorTheme: 'അകത്തള നിറം',
    surfaceSand: 'സാൻഡ് സർഫസ്',
    surfacePaper: 'ക്രിസ്പ് പേപ്പർ',
    surfaceLilac: 'സോഫ്റ്റ് ലൈലാക്ക്',
    surfaceMix: 'ബ്ലെൻഡഡ് മിക്സ്',
    languageLabel: 'ഭാഷ',
    ageSettings: 'പ്രായ പരിധി',
    ageRuleText: '12 വയസ്സിന് മുകളിലുള്ളവർക്ക് മാത്രമേ ClientBucket-ൽ കട തുടങ്ങാൻ കഴിയൂ.',
    over12Confirmed: 'എനിക്ക് 12 വയസ്സിന് മുകളിലാണെന്ന് സ്ഥിരീകരിക്കുന്നു',
    signInGoogle: 'Google ഉപയോഗിച്ച് ലോഗിൻ ചെയ്യുക',
    signOut: 'ലോഗ് ഔട്ട്',
    account: 'അക്കൗണ്ട്',
    myFiles: 'എന്റെ ഫയലുകളും ഫിൽറ്ററുകളും',
    aiStudio: 'AI സുരക്ഷ & പ്ലേബുക്ക്',
    policiesTitle: 'നിരാകരണവും നയങ്ങളും',
    disclaimerTitle: 'പ്ലാറ്റ്ഫോം നിരാകരണം',
    disclaimerBody: 'ഞങ്ങൾ ഒരു കണ്ടെത്തൽ പ്ലാറ്റ്ഫോം മാത്രമാണ്. ഇടപാടുകളും പണമടയ്ക്കലും ഡെലിവറിയും സൈറ്റിന് പുറത്താണ് നടക്കുന്നത്. അന്താരാഷ്ട്ര ലിസ്റ്റിംഗുകളോ രാജ്യ-അധിഷ്ഠിത ഫിൽറ്ററുകളോ 100% നിയമപരമായ ഉറപ്പല്ല; അതത് രാജ്യത്തെ നിയമങ്ങൾ പാലിക്കേണ്ടത് കടയുടമയുടെയും ഉപഭോക്താവിന്റെയും ഉത്തരവാദിത്തമാണ്.',
    guidelinesTitle: 'കമ്മ്യൂണിറ്റി & അവലോകന മാർഗ്ഗനിർദ്ദേശങ്ങൾ',
    guidelinesBody: 'അസഭ്യ വാക്കുകൾ, വ്യക്തിഗത വിവരങ്ങൾ, സ്ഥിരീകരിക്കാത്ത ആരോപണങ്ങൾ, സ്പാം എന്നിവ അനുവദനീയമല്ല.',
    termsTitle: 'നിബന്ധനകളും നയങ്ങളും',
    termsBody: 'നിയമലംഘനം നടത്തുന്ന ലിസ്റ്റിംഗുകളും അവലോകനങ്ങളും തടഞ്ഞുവയ്ക്കാനും മറയ്ക്കാനും നീക്കം ചെയ്യാനും അക്കൗണ്ടുകൾ നിരോധിക്കാനും ഈ പ്ലാറ്റ്ഫോമിന് അധികാരമുണ്ട്.',
    crossBorderTitle: 'അതിർത്തി കടന്നുള്ള & പ്രായ നിയമങ്ങൾ',
    crossBorderBody: 'മയക്കുമരുന്നുകൾ, ആയുധങ്ങൾ, അപകടകരമായ വസ്തുക്കൾ, വ്യാജ അല്ലെങ്കിൽ തട്ടിപ്പ് ലിസ്റ്റിംഗുകൾ എന്നിവ നിരോധിച്ചിരിക്കുന്നു. 12 വയസ്സിന് മുകളിലുള്ളവർക്ക് മാത്രമേ കട ഉണ്ടാക്കാൻ കഴിയൂ.',
    noStoresMatch: 'നിലവിലെ തിരയലിന് അനുയോജ്യമായ കടകൾ ഒന്നുമില്ല.',
    resetFilters: 'ഫിൽറ്ററുകൾ പുനഃസജ്ജമാക്കുക',
    holdBadge: 'തടഞ്ഞുവച്ചത്',
    approvedBadge: 'അംഗീകരിച്ചു',
    showcaseNote: 'തിരഞ്ഞെടുത്ത ആഗോള കടകൾ',
    close: 'അടയ്ക്കുക',
    cancel: 'റദ്ദാക്കുക',
    save: 'സൂക്ഷിക്കുക',
    delete: 'നീക്കം ചെയ്യുക',
    uploadFile: 'ഫയൽ അപ്‌ലോഡ് ചെയ്യുക',
    emptyFiles: 'ഇതുവരെ ഫയലുകളോ ഫിൽറ്ററുകളോ സൂക്ഷിച്ചിട്ടില്ല.',
    loginRequired: 'തുടരാൻ Google ഉപയോഗിച്ച് ലോഗിൻ ചെയ്യുക.',
    aiHoldNotice: 'AI സുരക്ഷാ പരിശോധനയ്ക്ക് ശേഷം അവലോകനത്തിനായി ഹോൾഡ് ക്യൂവിൽ വച്ചിരിക്കുന്നു.',
    enterPrompt: 'വാതിൽ തുറക്കൂ',
    countryFilter: 'രാജ്യം',
  },
  hi: {
    brand: 'ClientBucket',
    streetHeadline: 'वैश्विक दुकान गली की सैर करें',
    streetSubtitle: 'दुनिया भर के स्वतंत्र विक्रेताओं और स्थानीय दुकानों की खोज करें। किसी भी स्लाइडिंग दरवाज़े को खोलें, सामान देखें, सीधे संपर्क करें और ऑफलाइन रास्ता पाएं।',
    searchPlaceholder: 'दुकान या सामान खोजें...',
    allCategories: 'सभी श्रेणियां',
    allCountries: 'सभी देश',
    saveFilter: 'फ़िल्टर सहेजें',
    settings: 'सेटिंग्स',
    manageStore: 'दुकान प्रबंधित करें',
    addStore: 'दुकान जोड़ें',
    stepInside: 'अंदर जाएं',
    backToStreet: 'गली पर वापस जाएं',
    copyLink: 'लिंक कॉपी करें',
    linkCopied: 'लिंक कॉपी हो गया',
    locationBtn: 'लोकेशन',
    navigationBtn: 'नेविगेशन',
    offlineLocation: 'दुकान का स्थान',
    openNavigation: 'नेविगेशन खोलें',
    featuredItems: 'प्रमुख उत्पाद',
    directContact: 'सीधा संपर्क',
    reviews: 'समीक्षाएं',
    writeReview: 'इस दुकान के बारे में अपनी ईमानदार समीक्षा लिखें...',
    submitReview: 'समीक्षा भेजें',
    reportListing: 'रिपोर्ट करें',
    submitReport: 'रिपोर्ट भेजें',
    interiorTheme: 'आंतरिक सतह',
    surfaceSand: 'सैंड सरफ़ेस',
    surfacePaper: 'क्रिस्प पेपर',
    surfaceLilac: 'सॉफ्ट लिलाक टिंट',
    surfaceMix: 'ब्लेंडेड मिक्स',
    languageLabel: 'भाषा',
    ageSettings: 'आयु पात्रता',
    ageRuleText: 'केवल 12 वर्ष से अधिक आयु के उपयोगकर्ता ही ClientBucket पर दुकान बना सकते हैं।',
    over12Confirmed: 'मैं पुष्टि करता/करती हूं कि मेरी आयु 12 वर्ष से अधिक है',
    signInGoogle: 'Google से साइन इन करें',
    signOut: 'साइन आउट',
    account: 'खाता',
    myFiles: 'मेरी फ़ाइलें और फ़िल्टर',
    aiStudio: 'AI सुरक्षा और प्लेबुक',
    policiesTitle: 'अस्वीकरण और नीतियां',
    disclaimerTitle: 'प्लेटफ़ॉर्म अस्वीकरण',
    disclaimerBody: 'हम केवल एक खोज प्लेटफ़ॉर्म हैं। लेन-देन, भुगतान और डिलीवरी साइट के बाहर होते हैं। अंतर्राष्ट्रीय लिस्टिंग या देश-आधारित फ़िल्टर 100% कानूनी गारंटी नहीं हैं; किसी देश के कानूनों का पालन करना दुकान मालिक और ग्राहक दोनों की ज़िम्मेदारी है।',
    guidelinesTitle: 'समुदाय और समीक्षा दिशानिर्देश',
    guidelinesBody: 'अपमानजनक शब्द, व्यक्तिगत जानकारी, असत्यापित आरोप और स्पैम की अनुमति नहीं है।',
    termsTitle: 'नियम और नीति',
    termsBody: 'इस प्लेटफ़ॉर्म को उल्लंघन करने वाली लिस्टिंग और समीक्षाओं को रोकने, छिपाने या हटाने और खातों पर प्रतिबंध लगाने का अधिकार है।',
    crossBorderTitle: 'सीमा-पार और आयु नियम',
    crossBorderBody: 'प्रतिबंधित वस्तुएं: ड्रग्स, हथियार, शोषणकारी या खतरनाक सामान और नकली या घोटाले वाली लिस्टिंग। केवल 12 वर्ष से अधिक उम्र के लोग दुकान बना सकते हैं।',
    noStoresMatch: 'आपकी खोज और फ़िल्टर से कोई दुकान मेल नहीं खाती।',
    resetFilters: 'फ़िल्टर रीसेट करें',
    holdBadge: 'होल्ड पर',
    approvedBadge: 'स्वीकृत',
    showcaseNote: 'चुनी गई वैश्विक दुकानें',
    close: 'बंद करें',
    cancel: 'रद्द करें',
    save: 'सहेजें',
    delete: 'हटाएं',
    uploadFile: 'फ़ाइल अपलोड करें',
    emptyFiles: 'अभी तक कोई सहेजी गई फ़ाइल या फ़िल्टर नहीं है।',
    loginRequired: 'आगे बढ़ने के लिए Google से साइन इन करें।',
    aiHoldNotice: 'AI सुरक्षा फ़िल्टर द्वारा जांच कर समीक्षा के लिए होल्ड क्यू में रखा गया है।',
    enterPrompt: 'दरवाज़ा खोलें',
    countryFilter: 'देश',
  },
};
