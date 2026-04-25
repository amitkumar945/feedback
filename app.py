"""
EduFeedback – app.py
Flask backend (MongoDB version)
"""

import re
from datetime import datetime
from flask import Flask, render_template, request, jsonify
from pymongo import MongoClient

# ── Flask App ────────────────────────────────────────────────────────────────
app = Flask(__name__)

# ── MongoDB Setup (Compass / Local MongoDB) ──────────────────────────────────
# Example: mongodb://localhost:27017
# Compass URI also works
MONGO_URI = "mongodb://localhost:27017"

client = MongoClient(MONGO_URI)
db = client["eduFeedbackDB"]              # Database
collection = db["feedbackEntries"]        # Collection

# ── Validation ───────────────────────────────────────────────────────────────
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")

VALID_COURSES = {
    "B.Tech – Computer Science", "B.Tech – Electronics",
    "B.Tech – Mechanical", "B.Tech – Civil",
    "BCA", "MCA", "MBA", "B.Sc – Physics/Chemistry/Math", "Other",
}
VALID_RATINGS_KEYS = {"teaching", "lab", "campus", "support"}
VALID_SYLLABUS     = {"Yes", "Somewhat", "No"}
VALID_INTERNET     = {"Excellent", "Good", "Average", "Poor", ""}
VALID_LEARNING     = {
    "Lectures", "Practical Labs", "Group Discussions",
    "Self Study", "Online Resources", "Projects",
}
VALID_IMPROVE = {
    "Better Faculty Training", "Modern Lab Equipment",
    "More Industry Exposure", "Better Canteen / Facilities",
    "Improved Wifi & Tech", "Extracurricular Activities",
    "Mental Health Support", "Placement Cell Services", "",
}


def validate_entry(data: dict) -> list:
    errors = []

    name     = (data.get("name") or "").strip()
    email    = (data.get("email") or "").strip()
    course   = (data.get("course") or "").strip()
    feedback = (data.get("feedback") or "").strip()
    syllabus = (data.get("syllabus") or "").strip()

    if not name:
        errors.append("Full name is required.")
    elif len(name) > 120:
        errors.append("Name must be 120 characters or fewer.")

    if not email:
        errors.append("Email address is required.")
    elif not EMAIL_RE.match(email):
        errors.append("Invalid email address.")

    if not course:
        errors.append("Course / Branch is required.")
    elif course not in VALID_COURSES:
        errors.append("Invalid course value.")

    if not feedback:
        errors.append("Feedback text is required.")
    elif len(feedback) < 10:
        errors.append("Feedback must be at least 10 characters.")
    elif len(feedback) > 800:
        errors.append("Feedback must be 800 characters or fewer.")

    if not syllabus:
        errors.append("Please answer the syllabus question.")
    elif syllabus not in VALID_SYLLABUS:
        errors.append("Invalid syllabus value.")

    ratings = data.get("ratings", {})
    if not isinstance(ratings, dict):
        errors.append("Ratings must be an object.")
    else:
        for key in VALID_RATINGS_KEYS:
            val = ratings.get(key, 0)
            if not isinstance(val, (int, float)) or not (0 <= val <= 5):
                errors.append(f"Rating '{key}' must be 0–5.")

    internet = (data.get("internet") or "").strip()
    if internet not in VALID_INTERNET:
        errors.append("Invalid internet value.")

    learning = data.get("learning", [])
    if not isinstance(learning, list):
        errors.append("'learning' must be an array.")
    elif not all(v in VALID_LEARNING for v in learning):
        errors.append("Invalid learning preference value.")

    improve = (data.get("improve") or "").strip()
    if improve not in VALID_IMPROVE:
        errors.append("Invalid improve value.")
# 
    positive = (data.get("positive") or "").strip()
    if len(positive) > 300:
        errors.append("'Liked most' must be 300 characters or fewer.")

    return errors


# ── Routes ───────────────────────────────────────────────────────────────────
@app.route("/")
def home():
    return render_template("index.html")


# ── POST: Add Feedback ───────────────────────────────────────────────────────
@app.route("/api/submit", methods=["POST"])
def submit_feedback():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Request body must be JSON."}), 400

    errors = validate_entry(data)
    if errors:
        return jsonify({"errors": errors}), 422

    is_anon = bool(data.get("isAnonymous"))

    entry = {
        "id":          int(datetime.utcnow().timestamp() * 1000),
        "datetime":    datetime.now().strftime("%d %b %Y, %I:%M %p"),
        "name":        "Anonymous" if is_anon else data["name"].strip(),
        "email":       "(anonymous)" if is_anon else data["email"].strip(),
        "rollNo":      (data.get("rollNo") or "").strip(),
        "course":      data["course"].strip(),
        "semester":    (data.get("semester") or "").strip(),
        "subject":     (data.get("subject") or "").strip(),
        "ratings":     {k: int(data.get("ratings", {}).get(k, 0)) for k in VALID_RATINGS_KEYS},
        "syllabus":    data["syllabus"].strip(),
        "internet":    (data.get("internet") or "").strip(),
        "learning":    [v for v in (data.get("learning") or []) if v in VALID_LEARNING],
        "improve":     (data.get("improve") or "").strip(),
        "feedback":    data["feedback"].strip(),
        "positive":    (data.get("positive") or "").strip(),
        "isAnonymous": is_anon,
    }

    collection.insert_one(entry)

    # Remove _id before returning
    entry["_id"] = None

    return jsonify({"message": "Feedback saved successfully.", "entry": entry}), 201


# ── GET: All Feedback Entries ────────────────────────────────────────────────
@app.route("/api/entries", methods=["GET"])
def get_entries():
    entries = list(collection.find({}, {"_id": 0}))
    entries_sorted = sorted(entries, key=lambda e: e.get("id", 0), reverse=True)
    return jsonify({"count": len(entries_sorted), "entries": entries_sorted})


# ── DELETE: One Entry ────────────────────────────────────────────────────────
@app.route("/api/entries/<int:entry_id>", methods=["DELETE"])
def delete_entry(entry_id):
    result = collection.delete_one({"id": entry_id})
    if result.deleted_count == 0:
        return jsonify({"error": "Entry not found."}), 404

    return jsonify({"message": "Entry deleted."})


# ── DELETE: All Entries ───────────────────────────────────────────────────────
@app.route("/api/entries", methods=["DELETE"])
def clear_all_entries():
    collection.delete_many({})
    return jsonify({"message": "All entries cleared."})


# ── Run App ──────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    print("EduFeedback running at http://127.0.0.1:5000")
    app.run(debug=True)