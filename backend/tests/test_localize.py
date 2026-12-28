from app.services.localize import SUPPORTED_LANGUAGES, detect_language, localize


def test_labels_follow_the_users_script():
    assert localize("Saved tasks:", "ನಾಳೆ ವರದಿ ಮುಗಿಸಬೇಕು").startswith("ಕೆಲಸ")
    assert localize("Saved tasks:", "कल रिपोर्ट पूरी करनी है").startswith("कार्य")
    assert localize("Saved tasks:", "finish the report") == "Saved tasks:"


def test_detects_and_localizes_all_supported_languages():
    samples = {
        "en-IN": "Finish the report tomorrow",
        "hi-IN": "कल रिपोर्ट पूरी करनी है",
        "mr-IN": "उद्या बैठक आहे, मला सांगा",
        "bn-IN": "আগামীকাল রিপোর্ট শেষ করতে হবে",
        "pa-IN": "ਕੱਲ੍ਹ ਰਿਪੋਰਟ ਪੂਰੀ ਕਰਨੀ ਹੈ",
        "gu-IN": "આવતીકાલે રિપોર્ટ પૂરો કરવો છે",
        "od-IN": "ଆସନ୍ତାକାଲି ରିପୋର୍ଟ ଶେଷ କରନ୍ତୁ",
        "ta-IN": "நாளை அறிக்கையை முடிக்க வேண்டும்",
        "te-IN": "రేపు నివేదిక పూర్తి చేయాలి",
        "kn-IN": "ನಾಳೆ ವರದಿ ಮುಗಿಸಬೇಕು",
        "ml-IN": "നാളെ റിപ്പോർട്ട് പൂർത്തിയാക്കണം",
    }
    assert set(samples.keys()) == set(SUPPORTED_LANGUAGES)
    for code, text in samples.items():
        assert detect_language(text) == code
        localized = localize("Saved tasks:", text)
        if code == "en-IN":
            assert localized == "Saved tasks:"
        else:
            assert localized != "Saved tasks:"
