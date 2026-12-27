from app.services.localize import localize

def test_labels_follow_the_users_script():
    assert localize("Saved tasks:", "ನಾಳೆ ವರದಿ ಮುಗಿಸಬೇಕು").startswith("ಕೆಲಸ")
    assert localize("Saved tasks:", "कल रिपोर्ट पूरी करनी है").startswith("कार्य")
    assert localize("Saved tasks:", "finish the report") == "Saved tasks:"
