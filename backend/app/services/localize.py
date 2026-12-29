"""Translates the app's own fixed reply labels across all 11 supported Indian languages."""
import re

<<<<<<< HEAD
# All 11 BCP-47 Indian languages supported for speech output.
SUPPORTED_LANGUAGES = (
    "en-IN",
    "hi-IN",
    "mr-IN",
    "bn-IN",
    "pa-IN",
    "gu-IN",
    "od-IN",
    "ta-IN",
    "te-IN",
    "kn-IN",
    "ml-IN",
)

# Marathi-specific letter 'ळ' and common Marathi words to disambiguate Devanagari from Hindi.
# Avoid regex \b because Indic combining matras are not treated as \w characters.
_MARATHI_WORDS = frozenset({
    "आहे", "आहेत", "नाही", "तुम्ही", "तुला", "माझे", "माझी", "माझा", "मला",
    "करा", "करू", "उद्या", "बैठक", "कृपया", "केले", "आणि", "साठी", "झाले",
    "वेळ", "सकाळी", "दुपारी", "संध्याकाळी", "सांगा", "पाठवा", "हवे", "कामे",
    "मसुदा", "सेव्ह", "आजचे", "आजची", "ठेवा",
})
_SPLIT_RE = re.compile(r"[\s,।.!?;:\"'()\-–—/]+")

_SCRIPT_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("bn-IN", re.compile(r"[\u0980-\u09FF]")),  # Bengali
    ("pa-IN", re.compile(r"[\u0A00-\u0A7F]")),  # Gurmukhi (Punjabi)
    ("gu-IN", re.compile(r"[\u0A80-\u0AFF]")),  # Gujarati
    ("od-IN", re.compile(r"[\u0B00-\u0B7F]")),  # Odia
    ("ta-IN", re.compile(r"[\u0B80-\u0BFF]")),  # Tamil
    ("te-IN", re.compile(r"[\u0C00-\u0C7F]")),  # Telugu
    ("kn-IN", re.compile(r"[\u0C80-\u0CFF]")),  # Kannada
    ("ml-IN", re.compile(r"[\u0D00-\u0D7F]")),  # Malayalam
)

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")


def _is_marathi(text: str) -> bool:
    if "\u0933" in text:  # Marathi-specific letter ळ
        return True
    return any(tok in _MARATHI_WORDS for tok in _SPLIT_RE.split(text))

LABELS: dict[str, dict[str, str]] = {
    "hi-IN": {
        "Proposed tasks (not saved yet):": "प्रस्तावित कार्य (अभी सेव नहीं हुए):",
        "Already on your list:": "पहले से सूची में है:",
        "Saved tasks:": "कार्य सेव हो गए:",
        "Meeting to approve:": "आपकी मंज़ूरी के लिए मीटिंग:",
        "Completed:": "पूरा हुआ:",
        "Updated:": "बदल दिया गया:",
        "Confirm below to delete:": "हटाने के लिए नीचे पुष्टि करें:",
        "Gmail draft saved for": "Gmail ड्राफ़्ट सेव हुआ, प्राप्तकर्ता:",
        "It has not been sent.": "इसे भेजा नहीं गया है।",
    },
    "kn-IN": {
        "Proposed tasks (not saved yet):": "ಪ್ರಸ್ತಾವಿತ ಕೆಲಸಗಳು (ಇನ್ನೂ ಉಳಿಸಿಲ್ಲ):",
        "Already on your list:": "ಈಗಾಗಲೇ ಪಟ್ಟಿಯಲ್ಲಿದೆ:",
        "Saved tasks:": "ಕೆಲಸಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ:",
        "Meeting to approve:": "ನಿಮ್ಮ ಅನುಮೋದನೆಗೆ ಸಭೆ:",
        "Completed:": "ಪೂರ್ಣಗೊಂಡಿದೆ:",
        "Updated:": "ನವೀಕರಿಸಲಾಗಿದೆ:",
        "Confirm below to delete:": "ಅಳಿಸಲು ಕೆಳಗೆ ಖಚಿತಪಡಿಸಿ:",
        "Gmail draft saved for": "Gmail ಕರಡು ಉಳಿಸಲಾಗಿದೆ, ಸ್ವೀಕರಿಸುವವರು:",
        "It has not been sent.": "ಇದನ್ನು ಕಳುಹಿಸಿಲ್ಲ.",
    },
    "mr-IN": {
        "Proposed tasks (not saved yet):": "प्रस्तावित कामे (अजून सेव्ह केलेली नाहीत):",
        "Already on your list:": "आधीच तुमच्या यादीत आहे:",
        "Saved tasks:": "कामे सेव्ह केली:",
        "Meeting to approve:": "तुमच्या मंजुरीसाठी बैठक:",
        "Completed:": "पूर्ण झाले:",
        "Updated:": "अपडेट केले:",
        "Confirm below to delete:": "हटवण्यासाठी खाली खात्री करा:",
        "Gmail draft saved for": "Gmail मसुदा सेव्ह केला, प्राप्तकर्ता:",
        "It has not been sent.": "हा ईमेल पाठवलेला नाही.",
    },
    "bn-IN": {
        "Proposed tasks (not saved yet):": "প্রস্তাবিত কাজ (এখনও সেভ হয়নি):",
        "Already on your list:": "ইতিমধ্যে আপনার তালিকায় আছে:",
        "Saved tasks:": "কাজগুলো সেভ হয়েছে:",
        "Meeting to approve:": "আপনার অনুমোদনের জন্য মিটিং:",
        "Completed:": "সম্পন্ন হয়েছে:",
        "Updated:": "আপডেট করা হয়েছে:",
        "Confirm below to delete:": "মুছতে নিচে নিশ্চিত করুন:",
        "Gmail draft saved for": "Gmail খসড়া সেভ হয়েছে, প্রাপক:",
        "It has not been sent.": "এটি পাঠানো হয়নি।",
    },
    "ta-IN": {
        "Proposed tasks (not saved yet):": "பரிந்துரைக்கப்பட்ட பணிகள் (இன்னும் சேமிக்கப்படவில்லை):",
        "Already on your list:": "ஏற்கனவே உங்கள் பட்டியலில் உள்ளது:",
        "Saved tasks:": "பணிகள் சேமிக்கப்பட்டன:",
        "Meeting to approve:": "உங்கள் ஒப்புதலுக்கான சந்திப்பு:",
        "Completed:": "முடிந்தது:",
        "Updated:": "புதுப்பிக்கப்பட்டது:",
        "Confirm below to delete:": "நீக்க கீழே உறுதிப்படுத்தவும்:",
        "Gmail draft saved for": "Gmail வரைவு சேமிக்கப்பட்டது, பெறுநர்:",
        "It has not been sent.": "இது அனுப்பப்படவில்லை.",
    },
    "te-IN": {
        "Proposed tasks (not saved yet):": "ప్రతిపాదిత పనులు (ఇంకా సేవ్ కాలేదు):",
        "Already on your list:": "ఇప్పటికే మీ జాబితాలో ఉంది:",
        "Saved tasks:": "పనులు సేవ్ చేయబడ్డాయి:",
        "Meeting to approve:": "మీ ఆమోదం కోసం సమావేశం:",
        "Completed:": "పూర్తయింది:",
        "Updated:": "నవీకరించబడింది:",
        "Confirm below to delete:": "తొలగించడానికి క్రింద నిర్ధారించండి:",
        "Gmail draft saved for": "Gmail డ్రాఫ్ట్ సేవ్ చేయబడింది, స్వీకర్త:",
        "It has not been sent.": "ఇది పంపబడలేదు.",
    },
    "ml-IN": {
        "Proposed tasks (not saved yet):": "നിർദ്ദേശിച്ച ജോലികൾ (ഇതുവരെ സേവ് ചെയ്തിട്ടില്ല):",
        "Already on your list:": "ഇതിനകം നിങ്ങളുടെ പട്ടികയിലുണ്ട്:",
        "Saved tasks:": "ജോലികൾ സേവ് ചെയ്തു:",
        "Meeting to approve:": "നിങ്ങളുടെ അംഗീകാരത്തിനുള്ള മീറ്റിംഗ്:",
        "Completed:": "പൂർത്തിയായി:",
        "Updated:": "പുതുക്കി:",
        "Confirm below to delete:": "നീക്കം ചെയ്യാൻ താഴെ സ്ഥിരീകരിക്കുക:",
        "Gmail draft saved for": "Gmail ഡ്രാഫ്റ്റ് സേവ് ചെയ്തു, സ്വീകർത്താവ്:",
        "It has not been sent.": "ഇത് അയച്ചിട്ടില്ല.",
    },
    "gu-IN": {
        "Proposed tasks (not saved yet):": "સૂચવેલા કાર્યો (હજી સેવ થયા નથી):",
        "Already on your list:": "પહેલેથી તમારી યાદીમાં છે:",
        "Saved tasks:": "કાર્યો સેવ થયા:",
        "Meeting to approve:": "તમારી મંજૂરી માટે મીટિંગ:",
        "Completed:": "પૂર્ણ થયું:",
        "Updated:": "અપડેટ કર્યું:",
        "Confirm below to delete:": "કાઢી નાખવા નીચે પુષ્ટિ કરો:",
        "Gmail draft saved for": "Gmail ડ્રાફ્ટ સેવ થયો, પ્રાપ્તકર્તા:",
        "It has not been sent.": "તે મોકલવામાં આવ્યું નથી.",
    },
    "pa-IN": {
        "Proposed tasks (not saved yet):": "ਸੁਝਾਏ ਗਏ ਕੰਮ (ਅਜੇ ਸੇਵ ਨਹੀਂ ਹੋਏ):",
        "Already on your list:": "ਪਹਿਲਾਂ ਹੀ ਤੁਹਾਡੀ ਸੂਚੀ ਵਿੱਚ ਹੈ:",
        "Saved tasks:": "ਕੰਮ ਸੇਵ ਹੋ ਗਏ:",
        "Meeting to approve:": "ਤੁਹਾਡੀ ਮਨਜ਼ੂਰੀ ਲਈ ਮੀਟਿੰਗ:",
        "Completed:": "ਪੂਰਾ ਹੋਇਆ:",
        "Updated:": "ਅੱਪਡੇਟ ਕੀਤਾ ਗਿਆ:",
        "Confirm below to delete:": "ਮਿਟਾਉਣ ਲਈ ਹੇਠਾਂ ਪੁਸ਼ਟੀ ਕਰੋ:",
        "Gmail draft saved for": "Gmail ਡਰਾਫ਼ਟ ਸੇਵ ਹੋਇਆ, ਪ੍ਰਾਪਤਕਰਤਾ:",
        "It has not been sent.": "ਇਹ ਭੇਜਿਆ ਨਹੀਂ ਗਿਆ ਹੈ।",
    },
    "od-IN": {
        "Proposed tasks (not saved yet):": "ପ୍ରସ୍ତାବିତ କାର୍ଯ୍ୟ (ଏପର୍ଯ୍ୟନ୍ତ ସେଭ୍ ହୋଇନାହିଁ):",
        "Already on your list:": "ପୂର୍ବରୁ ଆପଣଙ୍କ ତାଲିକାରେ ଅଛି:",
        "Saved tasks:": "କାର୍ଯ୍ୟଗୁଡ଼ିକ ସେଭ୍ ହୋଇଛି:",
        "Meeting to approve:": "ଆପଣଙ୍କ ଅନୁମୋଦନ ପାଇଁ ବୈଠକ:",
        "Completed:": "ସମ୍ପୂର୍ଣ୍ଣ ହୋଇଛି:",
        "Updated:": "ଅପଡେଟ୍ ହୋଇଛି:",
        "Confirm below to delete:": "ଡିଲିଟ୍ କରିବାକୁ ତଳେ ନିଶ୍ଚିତ କରନ୍ତୁ:",
        "Gmail draft saved for": "Gmail ଡ୍ରାଫ୍ଟ ସେଭ୍ ହୋଇଛି, ପ୍ରାପ୍ତକର୍ତ୍ତା:",
        "It has not been sent.": "ଏହା ପଠାଯାଇ ନାହିଁ।",
    },
=======
LABELS = {
    "Proposed tasks (not saved yet):": ("प्रस्तावित कार्य (अभी सेव नहीं हुए):", "ಪ್ರಸ್ತಾವಿತ ಕೆಲಸಗಳು (ಇನ್ನೂ ಉಳಿಸಿಲ್ಲ):"),
    "Already on your list:": ("पहले से सूची में है:", "ಈಗಾಗಲೇ ಪಟ್ಟಿಯಲ್ಲಿದೆ:"),
    "That time has already passed:": ("वह समय बीत चुका है:", "ಆ ಸಮಯ ಈಗಾಗಲೇ ಕಳೆದಿದೆ:"),
    "Already waiting for your approval:": ("पहले से आपकी मंज़ूरी का इंतज़ार है:", "ಈಗಾಗಲೇ ನಿಮ್ಮ ಅನುಮೋದನೆಗೆ ಕಾಯುತ್ತಿದೆ:"),
    "Time clash:": ("समय टकरा रहा है:", "ಸಮಯ ಘರ್ಷಣೆ:"),
    "is also at this time. Approve only if you want both.": ("भी इसी समय है। दोनों चाहिए तभी मंज़ूरी दें।", "ಕೂಡ ಇದೇ ಸಮಯದಲ್ಲಿದೆ. ಎರಡೂ ಬೇಕಿದ್ದರೆ ಮಾತ್ರ ಅನುಮೋದಿಸಿ."),
    "Saved tasks:": ("कार्य सेव हो गए:", "ಕೆಲಸಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ:"),
    "Meeting to approve:": ("आपकी मंज़ूरी के लिए मीटिंग:", "ನಿಮ್ಮ ಅನುಮೋದನೆಗೆ ಸಭೆ:"),
    "Completed:": ("पूरा हुआ:", "ಪೂರ್ಣಗೊಂಡಿದೆ:"),
    "Updated:": ("बदल दिया गया:", "ನವೀಕರಿಸಲಾಗಿದೆ:"),
    "Confirm below to delete:": ("हटाने के लिए नीचे पुष्टि करें:", "ಅಳಿಸಲು ಕೆಳಗೆ ಖಚಿತಪಡಿಸಿ:"),
    "Gmail draft saved for": ("Gmail ड्राफ़्ट सेव हुआ, प्राप्तकर्ता:", "Gmail ಕರಡು ಉಳಿಸಲಾಗಿದೆ, ಸ್ವೀಕರಿಸುವವರು:"),
    "It has not been sent.": ("इसे भेजा नहीं गया है।", "ಇದನ್ನು ಕಳುಹಿಸಿಲ್ಲ."),
>>>>>>> origin/main
}


def detect_language(user_text: str) -> str:
    """Detect the BCP-47 language code from user text across all 11 supported Indian languages."""
    for code, pattern in _SCRIPT_PATTERNS:
        if pattern.search(user_text):
            return code
    if _DEVANAGARI_RE.search(user_text):
        return "mr-IN" if _is_marathi(user_text) else "hi-IN"
    return "en-IN"


def localize(reply: str, user_text: str) -> str:
    table = LABELS.get(detect_language(user_text))
    if not table:
        return reply
    for english, translated in table.items():
        reply = reply.replace(english, translated)
    return reply
