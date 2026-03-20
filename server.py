from __future__ import annotations

import os
import json
import datetime
import secrets
from typing import List, Dict, Any, Set

from flask import Flask, request, jsonify, render_template, url_for
from flask_cors import CORS

try:
    from supabase import create_client, Client
except ModuleNotFoundError:
    create_client = None
    Client = None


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
SUPABASE_SERVICE_ROLE_KEY = _get_env_str("SUPABASE_SERVICE_ROLE_KEY")

supabase: Client | None = None
supabase_init_error: str | None = None

# Only try to init supabase if the library is available AND env vars exist
if create_client is None:
    supabase_init_error = "Supabase library not installed (local dev mode)."
elif SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY:
    try:
        supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    except Exception as e:
        supabase = None
        supabase_init_error = f"{type(e).__name__}: {e}"
else:
    supabase_init_error = "Supabase not configured (missing env vars)."

# ----------------------------
# Study configuration
# ----------------------------
# You said you moved/flattened the dataset here:
# C:\biometrics_survey\dscqs-survey\static\images\dataset
#
# So the static-relative dataset root is:
DATASET_ROOT = "images/dataset"

COLOR_ORIG_DIR = "Color-Uncompressed"
COLOR_CODECS = ["Color-JPEG-AI", "Color-JPEG-XL", "Color-AVIF"]

# Only these IDs are kept
INCLUDED_IDS = ["00002", "00003", "00005", "00006", "00013", "00019", "00020"]

# How many base images to pick per ID for now.
# If you set this to 1 -> each ID contributes 3 rounds (one per codec).
BASE_IMAGES_PER_ID = 1


def _static_path_exists(relpath: str) -> bool:
    return os.path.exists(os.path.join(app.static_folder, relpath))


def _list_files(rel_dir: str) -> List[str]:
    """List files inside a static-relative folder, return filenames only (not full paths)."""
    abs_dir = os.path.join(app.static_folder, rel_dir)
    if not os.path.isdir(abs_dir):
        return []
    out = []
    for name in os.listdir(abs_dir):
        # Only keep png files (dataset appears to be PNG)
        if name.lower().endswith(".png") and os.path.isfile(os.path.join(abs_dir, name)):
            out.append(name)
    out.sort()
    return out


def build_study_pairs() -> tuple[list[dict[str, Any]], list[str]]:
    """
    Build DSCQS pairs automatically:
      - For each included ID
      - Pick N base filenames that exist in ALL folders:
          Color-Uncompressed/<ID>/<file>
          Color-JPEG-AI/<ID>/<file>
          Color-JPEG-XL/<ID>/<file>
          Color-AVIF/<ID>/<file>
      - For each base filename, create 3 pairs (original vs each codec).
    Returns: (pairs, missing_paths)
    """
    pairs: list[dict[str, Any]] = []
    missing: list[str] = []

    # Validate root folders exist
    required_top = [COLOR_ORIG_DIR] + COLOR_CODECS
    for top in required_top:
        p = f"{DATASET_ROOT}/{top}"
        if not _static_path_exists(p):
            missing.append(p)

    for id_ in INCLUDED_IDS:
        orig_dir = f"{DATASET_ROOT}/{COLOR_ORIG_DIR}/{id_}"
        codec_dirs = [f"{DATASET_ROOT}/{c}/{id_}" for c in COLOR_CODECS]

        if not _static_path_exists(orig_dir):
            missing.append(orig_dir)
            continue
        for d in codec_dirs:
            if not _static_path_exists(d):
                missing.append(d)

        orig_files = set(_list_files(orig_dir))
        if not orig_files:
            # Folder exists but empty or no pngs
            continue

        common: Set[str] = set(orig_files)
        for d in codec_dirs:
            common &= set(_list_files(d))

        common_list = sorted(common)
        if not common_list:
            # No matching filenames across all codecs for this ID
            continue

        # Pick first N base images deterministically
        chosen = common_list[:BASE_IMAGES_PER_ID]

        for base_file in chosen:
            original_rel = f"{DATASET_ROOT}/{COLOR_ORIG_DIR}/{id_}/{base_file}"
            # Create one pair per codec
            for codec in COLOR_CODECS:
                compressed_rel = f"{DATASET_ROOT}/{codec}/{id_}/{base_file}"
                pair_id = f"{id_}_{base_file}_vs_{codec.replace('Color-', '').lower()}"
                pairs.append(
                    {
                        "pair_id": pair_id,
                        "original_file": original_rel,
                        "compressed_file": compressed_rel,
                        "compression_type": codec.replace("Color-", ""),  # "JPEG-AI", "JPEG-XL", "AVIF"
                        "subject_id": id_,
                        "base_file": base_file,
                    }
                )

    return pairs, missing


# Build pairs once at startup (deterministic)
STUDY_PAIRS, DATASET_MISSING = build_study_pairs()


# ----------------------------
# Routes
# ----------------------------
@app.get("/")
def index():
    return render_template("index.html")


@app.get("/privacy")
def privacy():
    return render_template("privacy.html")


@app.get("/health")
def health():
    return jsonify(
        {
            "ok": True,
            "base_dir": BASE_DIR,
            "static_folder": app.static_folder,
            "results_folder": RESULT_DIR,
            "supabase_configured": bool(supabase),
            "supabase_init_error": supabase_init_error,
            "dataset_root": DATASET_ROOT,
            "included_ids": INCLUDED_IDS,
            "base_images_per_id": BASE_IMAGES_PER_ID,
            "pairs_count": len(STUDY_PAIRS),
            "dataset_missing_paths": DATASET_MISSING,
        }
    )


@app.get("/config")
def config():
    pairs_out = []
    missing_files = list(DATASET_MISSING)

    for p in STUDY_PAIRS:
        o = p["original_file"]
        c = p["compressed_file"]

        if not _static_path_exists(o):
            missing_files.append(o)
        if not _static_path_exists(c):
            missing_files.append(c)

        pairs_out.append(
            {
                "pair_id": p["pair_id"],
                "original": url_for("static", filename=o),
                "compressed": url_for("static", filename=c),
                "compression_type": p.get("compression_type", ""),
                "subject_id": p.get("subject_id", ""),
                "base_file": p.get("base_file", ""),
            }
        )

    return jsonify(
        {
            "study_id": "dscqs_sfc_v1",
            "pairs": pairs_out,
            "scale": {"min": 0, "max": 100, "default": 50},
            "time_limit_minutes_hint": 15,
            "missing_static_files": sorted(set(missing_files)),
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

    # ---------------------------------------
    # LOCAL MODE: If Supabase isn't available,
    # save JSON to /results and return OK.
    # ---------------------------------------
    if supabase is None:
        filename = f"{participant_id}_{ts}.json"
        path = os.path.join(RESULT_DIR, filename)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

        return jsonify(
            {
                "ok": True,
                "mode": "local",
                "saved_as": filename,
                "supabase_used": False,
                "supabase_init_error": supabase_init_error,
            }
        )

    # ----------------------------
    # Supabase MODE (Render/Prod)
    # ----------------------------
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

    # Insert participant (fallback to select if unique constraint blocks)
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

    # Optional local saving (turn off on Render with SAVE_LOCAL_RESULTS=0)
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

    return jsonify({"ok": True, "mode": "supabase", "participant_pk": participant_pk, "saved_as": saved_as})

# ----------------------------
# Local dev entrypoint
# ----------------------------
if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=True)