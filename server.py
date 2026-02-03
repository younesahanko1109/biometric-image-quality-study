from flask import Flask, request, jsonify, render_template, url_for
from flask_cors import CORS
import json, os, datetime, secrets

# Explicitly set static/template folders (helps if you run from weird working dirs)
BASE_DIR = os.path.abspath(os.path.dirname(__file__))

app = Flask(
    __name__,
    static_folder=os.path.join(BASE_DIR, "static"),
    template_folder=os.path.join(BASE_DIR, "templates"),
)
CORS(app)  # OK for dev; for production, restrict origins

RESULT_DIR = os.path.join(BASE_DIR, "results")
os.makedirs(RESULT_DIR, exist_ok=True)

# --- Study configuration (filenames ONLY; URLs will be generated via url_for) ---
STUDY_PAIRS = [
    {
        "pair_id": "demo_1",
        "original_file": "images/demo/demo1_o.png",
        "compressed_file": "images/demo/demo1_c.png",
        "compression_type": "demo_codec_a",
    },
    {
        "pair_id": "demo_2",
        "original_file": "images/demo/demo2_o.png",
        "compressed_file": "images/demo/demo2_c.png",
        "compression_type": "demo_codec_a",
    },
]

def file_exists_in_static(relpath: str) -> bool:
    return os.path.exists(os.path.join(app.static_folder, relpath))

@app.get("/")
def index():
    return render_template("index.html")

@app.get("/health")
def health():
    # Quick sanity info you can open in browser
    return jsonify({
        "ok": True,
        "base_dir": BASE_DIR,
        "static_folder": app.static_folder,
        "templates_folder": app.template_folder,
        "results_folder": RESULT_DIR
    })

@app.get("/config")
def config():
    # Build proper /static/... URLs and report missing files (super useful)
    pairs_out = []
    missing = []

    for p in STUDY_PAIRS:
        o = p["original_file"]
        c = p["compressed_file"]

        if not file_exists_in_static(o):
            missing.append(o)
        if not file_exists_in_static(c):
            missing.append(c)

        pairs_out.append({
            "pair_id": p["pair_id"],
            "original": url_for("static", filename=o),
            "compressed": url_for("static", filename=c),
            "compression_type": p.get("compression_type", ""),
        })

    return jsonify({
        "study_id": "dscqs_demo_v1",
        "pairs": pairs_out,
        "scale": {"min": 0, "max": 100, "default": 50},
        "time_limit_minutes_hint": 15,
        "missing_static_files": missing,  # <-- look here if images don’t load
    })

@app.post("/submit")
def submit():
    data = request.get_json(force=True) or {}

    pid = data.get("participant_id") or f"p_{secrets.token_urlsafe(8)}"
    ts = datetime.datetime.utcnow().strftime("%Y%m%dT%H%M%SZ")
    filename = f"{pid}_{ts}.json"
    path = os.path.join(RESULT_DIR, filename)

    responses = data.get("responses")
    if not isinstance(responses, list) or len(responses) == 0:
        return jsonify({"ok": False, "error": "Missing/invalid responses"}), 400

    data["server_received_utc"] = ts

    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    return jsonify({"ok": True, "saved_as": filename})

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=True)
