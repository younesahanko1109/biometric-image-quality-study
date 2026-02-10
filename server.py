from __future__ import annotations

import os
import json
import datetime
import secrets

from flask import Flask, request, jsonify, render_template, url_for
from flask_cors import CORS

from supabase import create_client, Client


# ----------------------------
# App setup
# ----------------------------
BASE_DIR = os.path.abspath(os.path.dirname(__file__))

app = Flask(
    __name__,
    static_folder=os.path.join(BASE_DIR, "static"),
    template_folder=os.path.join(BASE_DIR, "templates"),
)
CORS(app)  # OK for dev; for production, restrict origins

# Optional local file saving (useful for local dev). On Render this storage is ephemeral.
RESULT_DIR = os.path.join(BASE_DIR, "results")
os.makedirs(RESULT_DIR, exist_ok=True)


# ----------------------------
# Supabase setup (server-side only!)
# ----------------------------
def _get_env_str(name: str) -> str:
    val = os.environ.get(name)
    return val.strip() if isinstance(val, str) else ""


SUPABASE_URL = _get_env_str("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = _get_env_str("SUPABASE_SERVICE_ROLE_KEY")  # <-- matches Render

supabase: Client | None = None
supabase_init_error: str | None = None

if SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY:
    try:
        supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    except Exception as e:
        supabase = None
        supabase_init_error = f"{type(e).__name__}: {e}"
else:
    missing = []
    if not SUPABASE_URL:
        missing.append("SUPABASE_URL")
    if not SUPABASE_SERVICE_ROLE_KEY:
        missing.append("SUPABASE_SERVICE_ROLE_KEY")
    supabase_init_error = f"Missing env var(s): {', '.join(missing)}"


# ----------------------------
# Study configuration
# ----------------------------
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
    {
        "pair_id": "demo_3",
        "original_file": "images/demo/demo3_o.png",
        "compressed_file": "images/demo/demo3_c.png",
        "compression_type": "demo_codec_a",
    },
    {
        "pair_id": "demo_4",
        "original_file": "images/demo/demo4_o.png",
        "compressed_file": "images/demo/demo4_c.png",
        "compression_type": "demo_codec_a",
    },
    {
        "pair_id": "demo_5",
        "original_file": "images/demo/demo5_o.png",
        "compressed_file": "images/demo/demo5_c.png",
        "compression_type": "demo_codec_a",
    },
    
]


def file_exists_in_static(relpath: str) -> bool:
    return os.path.exists(os.path.join(app.static_folder, relpath))


# ----------------------------
# Routes
# ----------------------------
@app.get("/")
def index():
    return render_template("index.html")


@app.get("/health")
def health():
    return jsonify(
        {
            "ok": True,
            "base_dir": BASE_DIR,
            "static_folder": app.static_folder,
            "templates_folder": app.template_folder,
            "results_folder": RESULT_DIR,
            # Supabase diagnostics (SAFE – no secrets exposed)
            "supabase_configured": bool(supabase),
            "supabase_init_error": supabase_init_error,
            # Environment sanity checks
            "supabase_url_prefix_ok": SUPABASE_URL.startswith("https://") if SUPABASE_URL else False,
            "supabase_url_present": bool(SUPABASE_URL),
            "supabase_key_present": bool(SUPABASE_SERVICE_ROLE_KEY),
            "supabase_key_prefix": (
                SUPABASE_SERVICE_ROLE_KEY[:10] + "..." if SUPABASE_SERVICE_ROLE_KEY else None
            ),
            "supabase_key_length": len(SUPABASE_SERVICE_ROLE_KEY) if SUPABASE_SERVICE_ROLE_KEY else 0,
        }
    )


@app.get("/privacy")
def privacy():
    return render_template("privacy.html")


@app.get("/config")
def config():
    pairs_out = []
    missing = []

    for p in STUDY_PAIRS:
        o = p["original_file"]
        c = p["compressed_file"]

        if not file_exists_in_static(o):
            missing.append(o)
        if not file_exists_in_static(c):
            missing.append(c)

        pairs_out.append(
            {
                "pair_id": p["pair_id"],
                "original": url_for("static", filename=o),
                "compressed": url_for("static", filename=c),
                "compression_type": p.get("compression_type", ""),
            }
        )

    return jsonify(
        {
            "study_id": "dscqs_demo_v1",
            "pairs": pairs_out,
            "scale": {"min": 0, "max": 100, "default": 50},
            "time_limit_minutes_hint": 15,
            "missing_static_files": missing,
        }
    )


@app.post("/submit")
def submit():
    data = request.get_json(force=True) or {}

    responses = data.get("responses")
    if not isinstance(responses, list) or len(responses) == 0:
        return jsonify({"ok": False, "error": "Missing/invalid responses"}), 400

    study_id = data.get("study_id", "unknown_study")
    participant_id = data.get("participant_id") or f"p_{secrets.token_urlsafe(8)}"
    demographics = data.get("demographics") or {}
    device = data.get("device") or {}

    ts = datetime.datetime.utcnow().strftime("%Y%m%dT%H%M%SZ")
    data["server_received_utc"] = ts

    # ----------------------------
    # Save to Supabase
    # ----------------------------
    if supabase is None:
        return jsonify(
            {
                "ok": False,
                "error": "Supabase not configured/failed to init.",
                "details": supabase_init_error,
            }
        ), 500

    participant_row = {
        "study_id": study_id,
        "participant_id": participant_id,
        "age_range": demographics.get("age_range"),
        "gender": demographics.get("gender"),
        "background": demographics.get("background"),
        "user_agent": device.get("user_agent"),
        "viewport_w": device.get("viewport_w"),
        "viewport_h": device.get("viewport_h"),
    }

    # Insert participant. If you added a unique constraint (study_id, participant_id),
    # this handles duplicates by selecting the existing row.
    try:
        ins = supabase.table("participants").insert(participant_row).execute()
        participant_pk = ins.data[0]["id"]
    except Exception:
        sel = (
            supabase.table("participants")
            .select("id")
            .eq("study_id", study_id)
            .eq("participant_id", participant_id)
            .limit(1)
            .execute()
        )
        if not sel.data:
            return jsonify({"ok": False, "error": "Failed to upsert participant"}), 500
        participant_pk = sel.data[0]["id"]

    # Build response rows (insert once, after loop)
    response_rows = []
    for r in responses:
        response_rows.append(
            {
                "participant_pk": participant_pk,
                "pair_id": r.get("pair_id"),
                "compression_type": r.get("compression_type"),
                "left_score_0_100": r.get("left_score_0_100"),
                "right_score_0_100": r.get("right_score_0_100"),
                "left_kind": r.get("left_kind"),
                "right_kind": r.get("right_kind"),
                "left_image": r.get("left_image"),
                "right_image": r.get("right_image"),
                "duration_ms": r.get("duration_ms"),
            }
        )

    try:
        supabase.table("responses").insert(response_rows).execute()
    except Exception as e:
        return (
            jsonify(
                {
                    "ok": False,
                    "error": f"Failed to insert responses: {type(e).__name__}: {e}",
                }
            ),
            500,
        )

    # ----------------------------
    # Optional local saving (turn off on Render with SAVE_LOCAL_RESULTS=0)
    # ----------------------------
    save_local = os.environ.get("SAVE_LOCAL_RESULTS", "1") == "1"
    saved_as = None
    if save_local:
        filename = f"{participant_id}_{ts}.json"
        path = os.path.join(RESULT_DIR, filename)
        try:
            with open(path, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            saved_as = filename
        except Exception:
            saved_as = None

    return jsonify({"ok": True, "participant_pk": participant_pk, "saved_as": saved_as})


# ----------------------------
# Local dev entrypoint
# ----------------------------
if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=True)
