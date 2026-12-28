import datetime as dt
from app.agents.agent import date_conflict, language_rule

def test_contradicting_date_is_questioned():
    today = dt.date(2026, 12, 28)
    assert "Which date" in date_conflict("Meeting tomorrow, 30th, at 9", today)
    assert date_conflict("Meeting tomorrow, 29th, at 9", today) is None
    assert date_conflict("Finish today's report for the 30th", today) is None

def test_reply_language_follows_latest_message():
    assert "English" in language_rule("Remind me") and "Kannada" in language_rule("ನಾಳೆ")
