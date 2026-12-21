import json
import os
import sys
import joblib

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "model", "spam_model.pkl")
VEC_PATH = os.path.join(BASE_DIR, "model", "vectorizer.pkl")


def main():
    raw = sys.stdin.read()
    payload = json.loads(raw or "{}")
    message = str(payload.get("message", "")).strip()
    if not message:
        print(json.dumps({"error": "Message is required"}))
        sys.exit(1)

    model = joblib.load(MODEL_PATH)
    vectorizer = joblib.load(VEC_PATH)

    vec = vectorizer.transform([message])
    pred = int(model.predict(vec)[0])
    is_spam = pred == 1

    confidence = 100.0
    if hasattr(model, "predict_proba"):
        probs = model.predict_proba(vec)[0]
        confidence = round(float(max(probs)) * 100, 1)

    print(json.dumps({
        "message": message,
        "label": "spam" if is_spam else "ham",
        "is_spam": is_spam,
        "confidence": confidence,
    }))


if __name__ == "__main__":
    main()
