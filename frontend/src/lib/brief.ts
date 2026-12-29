import { isSameDayIST, parseDateTimeIST, todayIsoIST } from "./format";
import {
  detectDominantLanguage,
  type LanguagePreference,
  type SpeechLanguageCode,
} from "./languages";
import type { CalendarEvent, Task } from "./types";

export const MAX_BRIEF_CHARS = 490; // Strictly under /api/speech's 500-char limit.

export type DailyBrief = {
  text: string;
  language: SpeechLanguageCode;
  autoDetected: boolean;
  meetingCount: number;
  overdueCount: number;
  dueTodayCount: number;
  shownCount: number;
  remainingCount: number;
  isEmpty: boolean;
};

type DayPart = "morning" | "afternoon" | "evening";

type BriefCopy = {
  greetings: Record<DayPart, string>;
  empty: string;
  conjunction: string;
  laterToday: string;
  atTime: (title: string, time: string) => string;
  oneMeeting: (title: string, time: string) => string;
  nextMeeting: (title: string, time: string) => string;
  manyMeetings: (total: number, list: string) => string;
  oneOverdue: (title: string) => string;
  firstOverdue: (title: string) => string;
  manyOverdue: (list: string) => string;
  oneDueToday: (title: string, hasEarlier: boolean) => string;
  manyDueToday: (list: string, hasEarlier: boolean) => string;
  remaining: (count: number) => string;
};

const BRIEF_COPY: Record<SpeechLanguageCode, BriefCopy> = {
  "en-IN": {
    greetings: {
      morning: "Good morning.",
      afternoon: "Good afternoon.",
      evening: "Good evening.",
    },
    empty: "Your desk is clear today — no meetings or tasks due.",
    conjunction: "and",
    laterToday: "later today",
    atTime: (title, time) => `${title} at ${time}`,
    oneMeeting: (title, time) => `You have one meeting today, ${title} at ${time}.`,
    nextMeeting: (title, time) => `Your next meeting is ${title} at ${time}.`,
    manyMeetings: (total, list) => `You have ${total} meetings today: ${list}.`,
    oneOverdue: (title) => `Quick nudge, ${title} is overdue.`,
    firstOverdue: (title) => `Starting with overdue items, ${title} is waiting.`,
    manyOverdue: (list) => `A quick nudge on overdue tasks: ${list}.`,
    oneDueToday: (title, hasEarlier) => `${hasEarlier ? "And due today" : "Due today"}, remember ${title}.`,
    manyDueToday: (list, hasEarlier) => `${hasEarlier ? "And due today" : "Due today"}, you have ${list}.`,
    remaining: (count) =>
      count === 1
        ? " You also have 1 more item waiting on your desk."
        : ` You also have ${count} more items waiting on your desk.`,
  },
  "hi-IN": {
    greetings: {
      morning: "सुप्रभात।",
      afternoon: "नमस्कार।",
      evening: "शुभ संध्या।",
    },
    empty: "आज आपका डेस्क बिल्कुल खाली है — कोई मीटिंग या कार्य बाकी नहीं है।",
    conjunction: "और",
    laterToday: "आज बाद में",
    atTime: (title, time) => `${time} बजे ${title}`,
    oneMeeting: (title, time) => `आज आपकी एक मीटिंग है, ${time} बजे ${title}।`,
    nextMeeting: (title, time) => `आपकी अगली मीटिंग ${time} बजे ${title} है।`,
    manyMeetings: (total, list) => `आज आपकी ${total} मीटिंग हैं: ${list}।`,
    oneOverdue: (title) => `याद दिला दूँ, ${title} की समय-सीमा निकल चुकी है।`,
    firstOverdue: (title) => `सबसे पहले बकाया कामों में ${title} बाकी है।`,
    manyOverdue: (list) => `समय-सीमा निकल चुके कार्य: ${list}।`,
    oneDueToday: (title, hasEarlier) => `${hasEarlier ? "और आज के लिए" : "आज के लिए"}, ${title} याद रखें।`,
    manyDueToday: (list, hasEarlier) => `${hasEarlier ? "और आज के कार्य हैं" : "आज के कार्य हैं"}: ${list}।`,
    remaining: (count) =>
      count === 1
        ? " आपके डेस्क पर 1 और काम बाकी है।"
        : ` आपके डेस्क पर ${count} और काम बाकी हैं।`,
  },
  "mr-IN": {
    greetings: {
      morning: "शुभ सकाळ.",
      afternoon: "नमस्कार.",
      evening: "शुभ संध्याकाळ.",
    },
    empty: "आज तुमचे डेस्क मोकळे आहे — कोणतीही बैठक किंवा काम बाकी नाही.",
    conjunction: "आणि",
    laterToday: "आज नंतर",
    atTime: (title, time) => `${time} वाजता ${title}`,
    oneMeeting: (title, time) => `आज तुमची एक बैठक आहे, ${time} वाजता ${title}.`,
    nextMeeting: (title, time) => `तुमची पुढची बैठक ${time} वाजता ${title} आहे.`,
    manyMeetings: (total, list) => `आज तुमच्या ${total} बैठका आहेत: ${list}.`,
    oneOverdue: (title) => `लक्षात ठेवा, ${title} ची मुदत उलटून गेली आहे.`,
    firstOverdue: (title) => `थकीत कामांमध्ये आधी ${title} बाकी आहे.`,
    manyOverdue: (list) => `मुदत उलटलेली कामे: ${list}.`,
    oneDueToday: (title, hasEarlier) => `${hasEarlier ? "आणि आजसाठी" : "आजसाठी"}, ${title} लक्षात ठेवा.`,
    manyDueToday: (list, hasEarlier) => `${hasEarlier ? "आणि आजची कामे आहेत" : "आजची कामे आहेत"}: ${list}.`,
    remaining: (count) =>
      count === 1
        ? " तुमच्या डेस्कवर अजून 1 काम बाकी आहे."
        : ` तुमच्या डेस्कवर अजून ${count} कामे बाकी आहेत.`,
  },
  "bn-IN": {
    greetings: {
      morning: "সুপ্রভাত।",
      afternoon: "শুভ দুপুর।",
      evening: "শুভ সন্ধ্যা।",
    },
    empty: "আজ আপনার ডেস্ক ফাঁকা — কোনো মিটিং বা কাজ বাকি নেই।",
    conjunction: "এবং",
    laterToday: "আজ পরে",
    atTime: (title, time) => `${time}-এ ${title}`,
    oneMeeting: (title, time) => `আজ আপনার একটি মিটিং আছে, ${time}-এ ${title}।`,
    nextMeeting: (title, time) => `আপনার পরের মিটিং ${time}-এ ${title}।`,
    manyMeetings: (total, list) => `আজ আপনার ${total}টি মিটিং আছে: ${list}।`,
    oneOverdue: (title) => `মনে করিয়ে দিই, ${title} কাজটির সময় পেরিয়ে গেছে।`,
    firstOverdue: (title) => `বাকি থাকা কাজগুলোর মধ্যে ${title} অপেক্ষায় আছে।`,
    manyOverdue: (list) => `সময় পেরিয়ে যাওয়া কাজ: ${list}।`,
    oneDueToday: (title, hasEarlier) => `${hasEarlier ? "আর আজকের জন্য" : "আজকের জন্য"}, ${title} মনে রাখবেন।`,
    manyDueToday: (list, hasEarlier) => `${hasEarlier ? "আর আজকের কাজগুলো হলো" : "আজকের কাজগুলো হলো"}: ${list}।`,
    remaining: (count) =>
      count === 1
        ? " আপনার ডেস্কে আরও 1টি কাজ অপেক্ষায় আছে।"
        : ` আপনার ডেস্কে আরও ${count}টি কাজ অপেক্ষায় আছে।`,
  },
  "ta-IN": {
    greetings: {
      morning: "காலை வணக்கம்.",
      afternoon: "மதிய வணக்கம்.",
      evening: "மாலை வணக்கம்.",
    },
    empty: "இன்று உங்கள் டெஸ்க் காலியாக உள்ளது — சந்திப்புகளோ பணிகளோ இல்லை.",
    conjunction: "மற்றும்",
    laterToday: "இன்று பின்னர்",
    atTime: (title, time) => `${time} மணிக்கு ${title}`,
    oneMeeting: (title, time) => `இன்று உங்களுக்கு ஒரு சந்திப்பு உள்ளது, ${time} மணிக்கு ${title}.`,
    nextMeeting: (title, time) => `உங்கள் அடுத்த சந்திப்பு ${time} மணிக்கு ${title}.`,
    manyMeetings: (total, list) => `இன்று உங்களுக்கு ${total} சந்திப்புகள் உள்ளன: ${list}.`,
    oneOverdue: (title) => `சிறு நினைவூட்டல், ${title} காலாவதியாகிவிட்டது.`,
    firstOverdue: (title) => `நிலுவைப் பணிகளில் முதலில் ${title} காத்திருக்கிறது.`,
    manyOverdue: (list) => `காலாவதியான பணிகள்: ${list}.`,
    oneDueToday: (title, hasEarlier) => `${hasEarlier ? "இன்று முடிக்க வேண்டியது" : "இன்று"}, ${title} நினைவில் கொள்ளுங்கள்.`,
    manyDueToday: (list, hasEarlier) => `${hasEarlier ? "இன்று முடிக்க வேண்டிய பணிகள்" : "இன்றைய பணிகள்"}: ${list}.`,
    remaining: (count) =>
      count === 1
        ? " மேலும் 1 உருப்படி உங்கள் டெஸ்கில் காத்திருக்கிறது."
        : ` மேலும் ${count} உருப்படிகள் உங்கள் டெஸ்கில் காத்திருக்கின்றன.`,
  },
  "te-IN": {
    greetings: {
      morning: "శుభోదయం.",
      afternoon: "శుభ మధ్యాహ్నం.",
      evening: "శుభ సాయంత్రం.",
    },
    empty: "ఈరోజు మీ డెస్క్ ఖాళీగా ఉంది — సమావేశాలు లేదా పనులు ఏవీ లేవు.",
    conjunction: "మరియు",
    laterToday: "ఈరోజు తర్వాత",
    atTime: (title, time) => `${time}కి ${title}`,
    oneMeeting: (title, time) => `ఈరోజు మీకు ఒక సమావేశం ఉంది, ${time}కి ${title}.`,
    nextMeeting: (title, time) => `మీ తదుపరి సమావేశం ${time}కి ${title}.`,
    manyMeetings: (total, list) => `ఈరోజు మీకు ${total} సమావేశాలు ఉన్నాయి: ${list}.`,
    oneOverdue: (title) => `చిన్న గుర్తు, ${title} గడువు దాటిపోయింది.`,
    firstOverdue: (title) => `మిగిలిన పనులలో ముందుగా ${title} ఉంది.`,
    manyOverdue: (list) => `గడువు దాటిన పనులు: ${list}.`,
    oneDueToday: (title, hasEarlier) => `${hasEarlier ? "అలాగే ఈరోజు" : "ఈరోజు"}, ${title} గుర్తుంచుకోండి.`,
    manyDueToday: (list, hasEarlier) => `${hasEarlier ? "అలాగే ఈరోజు పనులు" : "ఈరోజు పనులు"}: ${list}.`,
    remaining: (count) =>
      count === 1
        ? " మీ డెస్క్‌లో మరో 1 అంశం ఉంది."
        : ` మీ డెస్క్‌లో మరో ${count} అంశాలు ఉన్నాయి.`,
  },
  "kn-IN": {
    greetings: {
      morning: "ಶುಭೋದಯ.",
      afternoon: "ಶುಭ ಮಧ್ಯಾಹ್ನ.",
      evening: "ಶುಭ ಸಂಜೆ.",
    },
    empty: "ಇಂದು ನಿಮ್ಮ ಡೆಸ್ಕ್ ಖಾಲಿಯಾಗಿದೆ — ಯಾವುದೇ ಸಭೆಗಳು ಅಥವಾ ಕೆಲಸಗಳು ಬಾಕಿ ಇಲ್ಲ.",
    conjunction: "ಮತ್ತು",
    laterToday: "ಇಂದು ನಂತರ",
    atTime: (title, time) => `${time} ಕ್ಕೆ ${title}`,
    oneMeeting: (title, time) => `ಇಂದು ನಿಮಗೆ ಒಂದು ಸಭೆ ಇದೆ, ${time} ಕ್ಕೆ ${title}.`,
    nextMeeting: (title, time) => `ನಿಮ್ಮ ಮುಂದಿನ ಸಭೆ ${time} ಕ್ಕೆ ${title}.`,
    manyMeetings: (total, list) => `ಇಂದು ನಿಮಗೆ ${total} ಸಭೆಗಳಿವೆ: ${list}.`,
    oneOverdue: (title) => `ಚಿಕ್ಕ ನೆನಪು, ${title} ಗಡುವು ಮೀರಿದೆ.`,
    firstOverdue: (title) => `ಬಾಕಿ ಕೆಲಸಗಳಲ್ಲಿ ಮೊದಲು ${title} ಕಾಯುತ್ತಿದೆ.`,
    manyOverdue: (list) => `ಗಡುವು ಮೀರಿದ ಕೆಲಸಗಳು: ${list}.`,
    oneDueToday: (title, hasEarlier) => `${hasEarlier ? "ಮತ್ತು ಇಂದು" : "ಇಂದು"}, ${title} ನೆನಪಿಡಿ.`,
    manyDueToday: (list, hasEarlier) => `${hasEarlier ? "ಮತ್ತು ಇಂದಿನ ಕೆಲಸಗಳು" : "ಇಂದಿನ ಕೆಲಸಗಳು"}: ${list}.`,
    remaining: (count) =>
      count === 1
        ? " ನಿಮ್ಮ ಡೆಸ್ಕ್‌ನಲ್ಲಿ ಇನ್ನೂ 1 ಕೆಲಸ ಬಾಕಿ ಇದೆ."
        : ` ನಿಮ್ಮ ಡೆಸ್ಕ್‌ನಲ್ಲಿ ಇನ್ನೂ ${count} ಕೆಲಸಗಳು ಬಾಕಿ ಇವೆ.`,
  },
  "ml-IN": {
    greetings: {
      morning: "സുപ്രഭാതം.",
      afternoon: "ശുഭ മധ്യാഹ്നം.",
      evening: "ശുഭ സായാഹ്നം.",
    },
    empty: "ഇന്ന് നിങ്ങളുടെ ഡെസ്ക് ശാന്തമാണ് — മീറ്റിംഗുകളോ ജോലികളോ ബാക്കിയില്ല.",
    conjunction: "ഒപ്പം",
    laterToday: "ഇന്ന് പിന്നീട്",
    atTime: (title, time) => `${time}-ന് ${title}`,
    oneMeeting: (title, time) => `ഇന്ന് നിങ്ങൾക്ക് ഒരു മീറ്റിംഗുണ്ട്, ${time}-ന് ${title}.`,
    nextMeeting: (title, time) => `നിങ്ങളുടെ അടുത്ത മീറ്റിംഗ് ${time}-ന് ${title} ആണ്.`,
    manyMeetings: (total, list) => `ഇന്ന് നിങ്ങൾക്ക് ${total} മീറ്റിംഗുകളുണ്ട്: ${list}.`,
    oneOverdue: (title) => `ഒരു ഓർമ്മപ്പെടുത്തൽ, ${title} സമയപരിധി കഴിഞ്ഞു.`,
    firstOverdue: (title) => `ബാക്കിയുള്ള ജോലികളിൽ ആദ്യം ${title} കാത്തിരിക്കുന്നു.`,
    manyOverdue: (list) => `സമയപരിധി കഴിഞ്ഞ ജോലികൾ: ${list}.`,
    oneDueToday: (title, hasEarlier) => `${hasEarlier ? "കൂടാതെ ഇന്ന്" : "ഇന്ന്"}, ${title} ഓർക്കുക.`,
    manyDueToday: (list, hasEarlier) => `${hasEarlier ? "കൂടാതെ ഇന്നത്തെ ജോലികൾ" : "ഇന്നത്തെ ജോലികൾ"}: ${list}.`,
    remaining: (count) =>
      count === 1
        ? " നിങ്ങളുടെ ഡെസ്കിൽ 1 ഇനം കൂടി ബാക്കിയുണ്ട്."
        : ` നിങ്ങളുടെ ഡെസ്കിൽ ${count} ഇനങ്ങൾ കൂടി ബാക്കിയുണ്ട്.`,
  },
  "gu-IN": {
    greetings: {
      morning: "સુપ્રભાત.",
      afternoon: "નમસ્તે.",
      evening: "શુભ સાંજ.",
    },
    empty: "આજે તમારું ડેસ્ક ખાલી છે — કોઈ મીટિંગ કે કામ બાકી નથી.",
    conjunction: "અને",
    laterToday: "આજે પછી",
    atTime: (title, time) => `${time} વાગ્યે ${title}`,
    oneMeeting: (title, time) => `આજે તમારી એક મીટિંગ છે, ${time} વાગ્યે ${title}.`,
    nextMeeting: (title, time) => `તમારી આગામી મીટિંગ ${time} વાગ્યે ${title} છે.`,
    manyMeetings: (total, list) => `આજે તમારી ${total} મીટિંગો છે: ${list}.`,
    oneOverdue: (title) => `એક યાદ અપાવું, ${title} ની સમયમર્યાદા વીતી ગઈ છે.`,
    firstOverdue: (title) => `બાકી કામોમાં પહેલા ${title} રાહ જોઈ રહ્યું છે.`,
    manyOverdue: (list) => `સમયમર્યાદા વીતી ગયેલા કામો: ${list}.`,
    oneDueToday: (title, hasEarlier) => `${hasEarlier ? "અને આજે" : "આજે"}, ${title} યાદ રાખજો.`,
    manyDueToday: (list, hasEarlier) => `${hasEarlier ? "અને આજના કામો છે" : "આજના કામો છે"}: ${list}.`,
    remaining: (count) =>
      count === 1
        ? " તમારા ડેસ્ક પર વધુ 1 કામ બાકી છે."
        : ` તમારા ડેસ્ક પર વધુ ${count} કામો બાકી છે.`,
  },
  "pa-IN": {
    greetings: {
      morning: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ।",
      afternoon: "ਨਮਸਕਾਰ।",
      evening: "ਸ਼ੁਭ ਸ਼ਾਮ।",
    },
    empty: "ਅੱਜ ਤੁਹਾਡਾ ਡੈਸਕ ਖਾਲੀ ਹੈ — ਕੋਈ ਮੀਟਿੰਗ ਜਾਂ ਕੰਮ ਬਾਕੀ ਨਹੀਂ।",
    conjunction: "ਅਤੇ",
    laterToday: "ਅੱਜ ਬਾਅਦ ਵਿੱਚ",
    atTime: (title, time) => `${time} ਵਜੇ ${title}`,
    oneMeeting: (title, time) => `ਅੱਜ ਤੁਹਾਡੀ ਇੱਕ ਮੀਟਿੰਗ ਹੈ, ${time} ਵਜੇ ${title}।`,
    nextMeeting: (title, time) => `ਤੁਹਾਡੀ ਅਗਲੀ ਮੀਟਿੰਗ ${time} ਵਜੇ ${title} ਹੈ।`,
    manyMeetings: (total, list) => `ਅੱਜ ਤੁਹਾਡੀਆਂ ${total} ਮੀਟਿੰਗਾਂ ਹਨ: ${list}।`,
    oneOverdue: (title) => `ਇੱਕ ਛੋਟੀ ਯਾਦ, ${title} ਦੀ ਮਿਤੀ ਲੰਘ ਚੁੱਕੀ ਹੈ।`,
    firstOverdue: (title) => `ਬਾਕੀ ਕੰਮਾਂ ਵਿੱਚੋਂ ਪਹਿਲਾਂ ${title} ਉਡੀਕ ਵਿੱਚ ਹੈ।`,
    manyOverdue: (list) => `ਮਿਤੀ ਲੰਘ ਚੁੱਕੇ ਕੰਮ: ${list}।`,
    oneDueToday: (title, hasEarlier) => `${hasEarlier ? "ਅਤੇ ਅੱਜ ਲਈ" : "ਅੱਜ ਲਈ"}, ${title} ਯਾਦ ਰੱਖਣਾ।`,
    manyDueToday: (list, hasEarlier) => `${hasEarlier ? "ਅਤੇ ਅੱਜ ਦੇ ਕੰਮ ਹਨ" : "ਅੱਜ ਦੇ ਕੰਮ ਹਨ"}: ${list}।`,
    remaining: (count) =>
      count === 1
        ? " ਤੁਹਾਡੇ ਡੈਸਕ ਉੱਤੇ 1 ਹੋਰ ਕੰਮ ਬਾਕੀ ਹੈ।"
        : ` ਤੁਹਾਡੇ ਡੈਸਕ ਉੱਤੇ ${count} ਹੋਰ ਕੰਮ ਬਾਕੀ ਹਨ।`,
  },
  "od-IN": {
    greetings: {
      morning: "ସୁପ୍ରଭାତ।",
      afternoon: "ନମସ୍କାର।",
      evening: "ଶୁଭ ସନ୍ଧ୍ୟା।",
    },
    empty: "ଆଜି ଆପଣଙ୍କ ଡେସ୍କ ଖାଲି ଅଛି — କୌଣସି ବୈଠକ କିମ୍ବା କାର୍ଯ୍ୟ ବାକି ନାହିଁ।",
    conjunction: "ଏବଂ",
    laterToday: "ଆଜି ପରେ",
    atTime: (title, time) => `${time} ଟାରେ ${title}`,
    oneMeeting: (title, time) => `ଆଜି ଆପଣଙ୍କର ଗୋଟିଏ ବୈଠକ ଅଛି, ${time} ଟାରେ ${title}।`,
    nextMeeting: (title, time) => `ଆପଣଙ୍କ ପରବର୍ତ୍ତୀ ବୈଠକ ${time} ଟାରେ ${title}।`,
    manyMeetings: (total, list) => `ଆଜି ଆପଣଙ୍କର ${total}ଟି ବୈଠକ ଅଛି: ${list}।`,
    oneOverdue: (title) => `ଛୋଟ ସ୍ମରଣ, ${title} ର ସମୟ ସୀମା ସରିଯାଇଛି।`,
    firstOverdue: (title) => `ବାକି କାମ ମଧ୍ୟରୁ ପ୍ରଥମେ ${title} ଅପେକ୍ଷାରେ ଅଛି।`,
    manyOverdue: (list) => `ସମୟ ସରିଯାଇଥିବା କାମଗୁଡ଼ିକ: ${list}।`,
    oneDueToday: (title, hasEarlier) => `${hasEarlier ? "ଏବଂ ଆଜି ପାଇଁ" : "ଆଜି ପାଇଁ"}, ${title} ମନେରଖନ୍ତୁ।`,
    manyDueToday: (list, hasEarlier) => `${hasEarlier ? "ଏବଂ ଆଜିର କାମଗୁଡ଼ିକ ହେଲା" : "ଆଜିର କାମଗୁଡ଼ିକ ହେଲା"}: ${list}।`,
    remaining: (count) =>
      count === 1
        ? " ଆପଣଙ୍କ ଡେସ୍କରେ ଆଉ 1ଟି କାମ ବାକି ଅଛି।"
        : ` ଆପଣଙ୍କ ଡେସ୍କରେ ଆଉ ${count}ଟି କାମ ବାକି ଅଛି।`,
  },
};

function cleanTitle(raw: string, maxLen = 64): string {
  const oneLine = raw.replace(/\s+/g, " ").trim().replace(/[.!?।]+$/, "");
  if (oneLine.length <= maxLen) return oneLine;
  return `${oneLine.slice(0, maxLen - 1).trimEnd()}…`;
}

function getISTHour(now: Date): number {
  const hourStr = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    hour12: false,
  }).format(now);
  const h = Number(hourStr);
  return Number.isNaN(h) ? 12 : h % 24;
}

function getDayPartIST(now: Date): DayPart {
  const h = getISTHour(now);
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  return "evening";
}

function formatSpokenTimeIST(value: string | null | undefined, fallback: string): string {
  const d = parseDateTimeIST(value);
  if (!d) return fallback;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(d)
    .replace(/\bam\b/i, "AM")
    .replace(/\bpm\b/i, "PM");
}

function joinNatural(items: string[], conjunction: string): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} ${conjunction} ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, ${conjunction} ${items[items.length - 1]}`;
}

/**
 * Picks the language most used across tasks (falling back to meetings when there
 * are no tasks), so "Brief me" speaks in the user's dominant task language.
 */
function resolveBriefLanguage(
  tasks: Task[],
  meetings: CalendarEvent[],
  preference: LanguagePreference
): { language: SpeechLanguageCode; autoDetected: boolean } {
  if (preference !== "auto") {
    return { language: preference, autoDetected: false };
  }

  const today = todayIsoIST();
  const priorityOrderedTasks = [...tasks].sort((a, b) => {
    const rank = (t: Task) => {
      if (t.status === "completed") return 3;
      const due = t.due_date?.slice(0, 10);
      if (due && due < today) return 0; // overdue first on ties
      if (due === today) return 1; // due today next on ties
      return 2; // other open tasks
    };
    return rank(a) - rank(b);
  });

  if (priorityOrderedTasks.some((t) => t.title.trim().length > 0)) {
    return {
      language: detectDominantLanguage(
        priorityOrderedTasks.map((t) => ({
          text: t.title,
          active: t.status !== "completed",
        }))
      ),
      autoDetected: true,
    };
  }

  return {
    language: detectDominantLanguage(meetings.map((m) => ({ text: m.title, active: true }))),
    autoDetected: true,
  };
}

/**
 * Builds a warm, conversational spoken reminder purely in code (no model call).
 * Automatically matches the language most used in the user's tasks across all
 * 11 supported Indian languages unless overridden by the language picker.
 * Uses IST (Asia/Kolkata). Order: today's meetings, overdue tasks, due-today tasks.
 */
export function buildDailyBrief(
  tasks: Task[],
  meetings: CalendarEvent[],
  now: Date = new Date(),
  preference: LanguagePreference = "auto"
): DailyBrief {
  const { language, autoDetected } = resolveBriefLanguage(tasks, meetings, preference);
  const copy = BRIEF_COPY[language];
  const today = todayIsoIST();
  const greet = copy.greetings[getDayPartIST(now)];

  const todaysMeetings = meetings
    .filter((m) => isSameDayIST(m.starts_at, today))
    .sort((a, b) => {
      const ta = parseDateTimeIST(a.starts_at)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const tb = parseDateTimeIST(b.starts_at)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });

  const openTasks = tasks.filter((t) => t.status !== "completed");

  const overdueTasks = openTasks
    .filter((t) => {
      const due = t.due_date?.slice(0, 10);
      return Boolean(due && due < today);
    })
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""));

  const dueTodayTasks = openTasks.filter((t) => t.due_date?.slice(0, 10) === today);

  const meetingCount = todaysMeetings.length;
  const overdueCount = overdueTasks.length;
  const dueTodayCount = dueTodayTasks.length;
  const totalCount = meetingCount + overdueCount + dueTodayCount;

  if (totalCount === 0) {
    return {
      text: `${greet} ${copy.empty}`,
      language,
      autoDetected,
      meetingCount: 0,
      overdueCount: 0,
      dueTodayCount: 0,
      shownCount: 0,
      remainingCount: 0,
      isEmpty: true,
    };
  }

  const allMeetings = todaysMeetings.map((m) => ({
    title: cleanTitle(m.title),
    time: formatSpokenTimeIST(m.starts_at, copy.laterToday),
  }));
  const allOverdue = overdueTasks.map((t) => cleanTitle(t.title));
  const allDueToday = dueTodayTasks.map((t) => cleanTitle(t.title));

  // Add items in priority order: meetings -> overdue -> due today, always staying under 500 chars.
  const pickedMeetings: { title: string; time: string }[] = [];
  const pickedOverdue: string[] = [];
  const pickedDueToday: string[] = [];

  const compose = (
    m: { title: string; time: string }[],
    o: string[],
    d: string[]
  ): string => {
    const sentences: string[] = [greet];
    if (m.length > 0) {
      if (m.length === 1 && meetingCount === 1) {
        sentences.push(copy.oneMeeting(m[0].title, m[0].time));
      } else if (m.length === 1) {
        sentences.push(copy.nextMeeting(m[0].title, m[0].time));
      } else {
        const phrases = m.map((item) => copy.atTime(item.title, item.time));
        sentences.push(copy.manyMeetings(meetingCount, joinNatural(phrases, copy.conjunction)));
      }
    }
    if (o.length > 0) {
      if (o.length === 1 && overdueCount === 1) {
        sentences.push(copy.oneOverdue(o[0]));
      } else if (o.length === 1) {
        sentences.push(copy.firstOverdue(o[0]));
      } else {
        sentences.push(copy.manyOverdue(joinNatural(o, copy.conjunction)));
      }
    }
    if (d.length > 0) {
      const hasEarlier = m.length > 0 || o.length > 0;
      if (d.length === 1) {
        sentences.push(copy.oneDueToday(d[0], hasEarlier));
      } else {
        sentences.push(copy.manyDueToday(joinNatural(d, copy.conjunction), hasEarlier));
      }
    }
    const shown = m.length + o.length + d.length;
    const left = totalCount - shown;
    return `${sentences.join(" ")}${left > 0 ? copy.remaining(left) : ""}`;
  };

  for (const item of allMeetings) {
    const candidate = compose([...pickedMeetings, item], pickedOverdue, pickedDueToday);
    if (candidate.length <= MAX_BRIEF_CHARS) {
      pickedMeetings.push(item);
    } else if (pickedMeetings.length === 0) {
      const shortened = { ...item, title: cleanTitle(item.title, 36) };
      if (compose([shortened], pickedOverdue, pickedDueToday).length <= MAX_BRIEF_CHARS) {
        pickedMeetings.push(shortened);
      }
      break;
    } else {
      break;
    }
  }

  if (pickedMeetings.length === allMeetings.length) {
    for (const item of allOverdue) {
      const candidate = compose(pickedMeetings, [...pickedOverdue, item], pickedDueToday);
      if (candidate.length <= MAX_BRIEF_CHARS) {
        pickedOverdue.push(item);
      } else if (pickedMeetings.length === 0 && pickedOverdue.length === 0) {
        const shortened = cleanTitle(item, 40);
        if (compose([], [shortened], []).length <= MAX_BRIEF_CHARS) {
          pickedOverdue.push(shortened);
        }
        break;
      } else {
        break;
      }
    }
  }

  if (pickedMeetings.length === allMeetings.length && pickedOverdue.length === allOverdue.length) {
    for (const item of allDueToday) {
      const candidate = compose(pickedMeetings, pickedOverdue, [...pickedDueToday, item]);
      if (candidate.length <= MAX_BRIEF_CHARS) {
        pickedDueToday.push(item);
      } else if (
        pickedMeetings.length === 0 &&
        pickedOverdue.length === 0 &&
        pickedDueToday.length === 0
      ) {
        const shortened = cleanTitle(item, 40);
        if (compose([], [], [shortened]).length <= MAX_BRIEF_CHARS) {
          pickedDueToday.push(shortened);
        }
        break;
      } else {
        break;
      }
    }
  }

  const shownCount = pickedMeetings.length + pickedOverdue.length + pickedDueToday.length;
  const remainingCount = totalCount - shownCount;
  const text = compose(pickedMeetings, pickedOverdue, pickedDueToday).slice(0, MAX_BRIEF_CHARS);

  return {
    text,
    language,
    autoDetected,
    meetingCount,
    overdueCount,
    dueTodayCount,
    shownCount,
    remainingCount,
    isEmpty: false,
  };
}
