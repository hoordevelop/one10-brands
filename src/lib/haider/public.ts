export const HAIDER_LANGUAGES = ["en", "roman-urdu", "ur", "ar"] as const;

export type HaiderLanguage = (typeof HAIDER_LANGUAGES)[number];

export type HaiderChoice = HaiderLanguage | "auto";

export const DEFAULT_MODEL = "gpt-5-nano";

export const DEFAULT_WELCOME_TITLE = "Hi! I’m HAIDER 👋";

export const DEFAULT_WELCOME_BODY = "Your intelligent AI assistant. How can I help you today?";

export const DEFAULT_SUGGESTIONS = [
  "What can you help me with?",
  "Tell me about your services.",
  "I need assistance.",
  "Contact your team.",
] as const;

export const LANGUAGE_LABELS: Record<HaiderLanguage, string> = {
  en: "English",
  "roman-urdu": "Roman Urdu",
  ur: "اردو",
  ar: "العربية",
};

export type HaiderClientConfig = {
  enabled: boolean;
  welcomeTitle: string;
  welcomeBody: string;
  suggestions: string[];
  languages: HaiderLanguage[];
  configured: boolean;
  speechServer: boolean;
};

export type UiCopy = {
  permission: string;
  yes: string;
  no: string;
  name: string;
  email: string;
  whatsapp: string;
  service: string;
  message: string;
  submit: string;
  saved: string;
  emailSent: string;
  emailSkipped: string;
  emailFailed: string;
  placeholder: string;
  send: string;
  online: string;
  notConfigured: string;
  typing: string;
  newChat: string;
  clear: string;
  minimize: string;
  expand: string;
  close: string;
  open: string;
  copy: string;
  copied: string;
  regenerate: string;
  retry: string;
  speak: string;
  stop: string;
  mute: string;
  unmute: string;
  read: string;
  contactTeam: string;
  language: string;
  auto: string;
  micUnavailable: string;
  speakerUnavailable: string;
  serverSpeech: string;
  notConfiguredNotice: string;
  failed: string;
  tooMany: string;
  busy: string;
  leadInvalid: string;
};

export const UI_COPY: Record<HaiderLanguage, UiCopy> = {
  en: {
    permission: "May I pass your name, email, WhatsApp, the service you need, and a short message to the One10 team?",
    yes: "Yes",
    no: "Not now",
    name: "Name",
    email: "Email",
    whatsapp: "WhatsApp",
    service: "Service",
    message: "Message",
    submit: "Send to the team",
    saved: "Saved. The team can see this with the other inquiries.",
    emailSent: "Saved, and a notice was emailed to the team.",
    emailSkipped: "Saved in inquiries. Email notification is not connected.",
    emailFailed: "Saved in inquiries. The email notice did not send.",
    placeholder: "Message HAIDER",
    send: "Send",
    online: "Online",
    notConfigured: "Not configured",
    typing: "HAIDER is typing",
    newChat: "New chat",
    clear: "Clear",
    minimize: "Minimize",
    expand: "Expand",
    close: "Close",
    open: "Open HAIDER",
    copy: "Copy",
    copied: "Copied",
    regenerate: "Regenerate",
    retry: "Try again",
    speak: "Speak",
    stop: "Stop",
    mute: "Mute voice",
    unmute: "Turn voice on",
    read: "Read aloud",
    contactTeam: "Contact the team",
    language: "Language",
    auto: "Auto",
    micUnavailable: "Microphone speech-to-text is unavailable in this browser.",
    speakerUnavailable: "Read-aloud is unavailable in this browser.",
    serverSpeech: "Server voice is unavailable because HAIDER_SPEECH_API_KEY is not set.",
    notConfiguredNotice: "HAIDER is not configured. OPENAI_API_KEY is not set on the server, so this is not a model reply.",
    failed: "HAIDER could not reply. Try again.",
    tooMany: "Too many messages. Try again later.",
    busy: "HAIDER is busy. Wait a moment and try again.",
    leadInvalid: "Check the fields and try again.",
  },
  "roman-urdu": {
    permission: "Kya main aap ka naam, email, WhatsApp, service, aur message One10 team ko bhej dun?",
    yes: "Haan",
    no: "Abhi nahi",
    name: "Naam",
    email: "Email",
    whatsapp: "WhatsApp",
    service: "Service",
    message: "Message",
    submit: "Team ko bhejein",
    saved: "Save ho gaya. Team isay inquiries mein dekh sakti hai.",
    emailSent: "Save ho gaya, aur team ko email bhi chali gayi.",
    emailSkipped: "Inquiries mein save ho gaya. Email notification connected nahi hai.",
    emailFailed: "Inquiries mein save ho gaya. Email notice nahi gayi.",
    placeholder: "HAIDER ko message likhein",
    send: "Bhejein",
    online: "Online",
    notConfigured: "Configure nahi",
    typing: "HAIDER likh raha hai",
    newChat: "Nayi chat",
    clear: "Saaf karein",
    minimize: "Chhota karein",
    expand: "Bara karein",
    close: "Band karein",
    open: "HAIDER kholen",
    copy: "Copy",
    copied: "Copy ho gaya",
    regenerate: "Dobara",
    retry: "Phir koshish",
    speak: "Bolein",
    stop: "Rokein",
    mute: "Awaaz band",
    unmute: "Awaaz chalu",
    read: "Sunaein",
    contactTeam: "Team se rabta",
    language: "Zabaan",
    auto: "Auto",
    micUnavailable: "Is browser mein microphone speech-to-text maujood nahi.",
    speakerUnavailable: "Is browser mein awaaz mein sunana maujood nahi.",
    serverSpeech: "Server voice maujood nahi, kyunke HAIDER_SPEECH_API_KEY set nahi hai.",
    notConfiguredNotice: "HAIDER configure nahi hai. Server par OPENAI_API_KEY set nahi hai, is liye yeh model ka jawab nahi hai.",
    failed: "HAIDER jawab nahi de saka. Phir koshish karein.",
    tooMany: "Bohot zyada messages. Thori der baad koshish karein.",
    busy: "HAIDER abhi masroof hai. Thori der baad phir koshish karein.",
    leadInvalid: "Fields check karke phir bhejein.",
  },
  ur: {
    permission: "کیا میں آپ کا نام، ای میل، واٹس ایپ، سروس، اور پیغام One10 ٹیم کو بھیج دوں؟",
    yes: "ہاں",
    no: "ابھی نہیں",
    name: "نام",
    email: "ای میل",
    whatsapp: "واٹس ایپ",
    service: "سروس",
    message: "پیغام",
    submit: "ٹیم کو بھیجیں",
    saved: "محفوظ ہو گیا۔ ٹیم اسے باقی inquiries کے ساتھ دیکھ سکتی ہے۔",
    emailSent: "محفوظ ہو گیا، اور ٹیم کو ای میل بھی چلی گئی۔",
    emailSkipped: "Inquiries میں محفوظ ہو گیا۔ ای میل نوٹیفکیشن جڑی نہیں ہے۔",
    emailFailed: "Inquiries میں محفوظ ہو گیا۔ ای میل نوٹس نہیں گیا۔",
    placeholder: "HAIDER کو پیغام لکھیں",
    send: "بھیجیں",
    online: "آن لائن",
    notConfigured: "ترتیب نہیں",
    typing: "HAIDER لکھ رہا ہے",
    newChat: "نئی گفتگو",
    clear: "صاف کریں",
    minimize: "چھوٹا کریں",
    expand: "بڑا کریں",
    close: "بند کریں",
    open: "HAIDER کھولیں",
    copy: "نقل",
    copied: "نقل ہو گیا",
    regenerate: "دوبارہ",
    retry: "دوبارہ کوشش",
    speak: "بولیں",
    stop: "روکیں",
    mute: "آواز بند",
    unmute: "آواز چالو",
    read: "سنائیں",
    contactTeam: "ٹیم سے رابطہ",
    language: "زبان",
    auto: "خودکار",
    micUnavailable: "اس براؤزر میں مائیکروفون سے تحریر دستیاب نہیں۔",
    speakerUnavailable: "اس براؤزر میں بلند خوانی دستیاب نہیں۔",
    serverSpeech: "سرور کی آواز دستیاب نہیں کیونکہ HAIDER_SPEECH_API_KEY سیٹ نہیں ہے۔",
    notConfiguredNotice: "HAIDER ترتیب نہیں ہے۔ سرور پر OPENAI_API_KEY موجود نہیں، اس لیے یہ ماڈل کا جواب نہیں ہے۔",
    failed: "HAIDER جواب نہیں دے سکا۔ دوبارہ کوشش کریں۔",
    tooMany: "پیغامات بہت زیادہ ہیں۔ تھوڑی دیر بعد کوشش کریں۔",
    busy: "HAIDER ابھی مصروف ہے۔ تھوڑی دیر بعد دوبارہ کوشش کریں۔",
    leadInvalid: "خانے چیک کر کے دوبارہ بھیجیں۔",
  },
  ar: {
    permission: "هل أرسل اسمك وبريدك وواتساب والخدمة ورسالة قصيرة إلى فريق One10؟",
    yes: "نعم",
    no: "ليس الآن",
    name: "الاسم",
    email: "البريد",
    whatsapp: "واتساب",
    service: "الخدمة",
    message: "الرسالة",
    submit: "إرسال إلى الفريق",
    saved: "تم الحفظ. يمكن للفريق رؤية هذا مع طلبات التواصل.",
    emailSent: "تم الحفظ، وأُرسل إشعار بالبريد إلى الفريق.",
    emailSkipped: "حُفظ في الطلبات. إشعار البريد غير متصل.",
    emailFailed: "حُفظ في الطلبات. لم يُرسل إشعار البريد.",
    placeholder: "اكتب إلى HAIDER",
    send: "إرسال",
    online: "متصل",
    notConfigured: "غير مهيأ",
    typing: "HAIDER يكتب",
    newChat: "محادثة جديدة",
    clear: "مسح",
    minimize: "تصغير",
    expand: "تكبير",
    close: "إغلاق",
    open: "فتح HAIDER",
    copy: "نسخ",
    copied: "تم النسخ",
    regenerate: "إعادة التوليد",
    retry: "حاول مرة أخرى",
    speak: "تحدث",
    stop: "إيقاف",
    mute: "كتم الصوت",
    unmute: "تشغيل الصوت",
    read: "قراءة بصوت",
    contactTeam: "التواصل مع الفريق",
    language: "اللغة",
    auto: "تلقائي",
    micUnavailable: "تحويل الكلام إلى نص غير متاح في هذا المتصفح.",
    speakerUnavailable: "القراءة بصوت غير متاحة في هذا المتصفح.",
    serverSpeech: "صوت الخادم غير متاح لأن HAIDER_SPEECH_API_KEY غير مضبوط.",
    notConfiguredNotice: "HAIDER غير مهيأ. OPENAI_API_KEY غير موجود على الخادم، لذا هذا ليس رد النموذج.",
    failed: "تعذر على HAIDER الرد. حاول مرة أخرى.",
    tooMany: "الرسائل كثيرة. حاول لاحقًا.",
    busy: "HAIDER مشغول الآن. انتظر لحظة ثم أعد المحاولة.",
    leadInvalid: "راجع الحقول ثم أعد الإرسال.",
  },
};

const URDU_MARK = /[ٹڈڑںھہکگچڑ]/;

export function isRtlText(value: string) {
  const arabic = value.match(/[\u0600-\u06FF]/g)?.length ?? 0;
  if (arabic < 4) return false;
  const latin = value.match(/[A-Za-z]/g)?.length ?? 0;
  return arabic >= latin;
}

export function looksLikeUrdu(value: string) {
  return URDU_MARK.test(value);
}

export function chromeLanguage(choice: HaiderChoice, sample: string): HaiderLanguage {
  if (choice !== "auto") return choice;
  if (!isRtlText(sample)) return "en";
  return looksLikeUrdu(sample) ? "ur" : "ar";
}

export function textDirection(choice: HaiderChoice, sample = ""): "rtl" | "ltr" {
  const language = chromeLanguage(choice, sample);
  if (language === "ar" || language === "ur") return "rtl";
  if (isRtlText(sample)) return "rtl";
  return "ltr";
}

export function isContactPrompt(value: string) {
  return /^contact your team\.?$/i.test(value.trim());
}

export function speechLocale(choice: HaiderChoice, sample = "") {
  const language = chromeLanguage(choice, sample);
  if (language === "ar") return "ar-SA";
  if (language === "ur" || language === "roman-urdu") return "ur-PK";
  return "en-US";
}

export function isHaiderLanguage(value: string): value is HaiderLanguage {
  return (HAIDER_LANGUAGES as readonly string[]).includes(value);
}
