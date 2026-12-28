"""Translates the app's own fixed reply labels to the language the user wrote in."""
import re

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
}

def localize(reply: str, user_text: str) -> str:
    if re.search(r"[\u0C80-\u0CFF]", user_text):
        index = 1
    elif re.search(r"[\u0900-\u097F]", user_text):
        index = 0
    else:
        return reply
    for english, translated in LABELS.items():
        reply = reply.replace(english, translated[index])
    return reply
