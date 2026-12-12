# Subjective Quality Study for Face Image Compression (SFC)

A research-oriented web application for evaluating perceived visual quality in compressed face images and analysing subjective image quality scores.

**Academic context:** IMT4126 – Biometrics, Norwegian University of Science and Technology (NTNU).

## Project overview

This project supports the term paper *Subjective Quality Study for Face Image Compression*. It combines a web-based survey, response collection and statistical analysis to compare the perceived visual quality of face images compressed using JPEG-AI, JPEG-XL and AVIF.

Participants compare original and compressed images and rate the visual quality of the compressed image on a scale from 0 to 100. The survey includes practice examples, progress tracking and balanced ordering of image pairs.

The repository preserves the original academic project, including its application source code, research materials and analysis scripts.

## Key features

- Reference-based subjective image quality assessment
- Interactive comparison of original and compressed face images
- Comparison of JPEG-AI, JPEG-XL and AVIF
- Practice examples and balanced presentation of image pairs
- Pseudonymous participant identifiers and a consent step
- Flask API for survey configuration and response submission
- Supabase integration and local JSON response storage
- Statistical analysis of quality scores, including participant-level min–max normalization, mean scores and standard deviations

## Technologies

| Area | Technologies |
| --- | --- |
| Backend | Python, Flask |
| Frontend | HTML, CSS, JavaScript |
| Data storage | Supabase, JSON |
| Statistical analysis | Python, pandas, Excel |
| Deployment | Gunicorn, Procfile |
| Version control | Git, GitHub |

## Research workflow

1. Present an original face image alongside its compressed version.
2. Collect the participant's perceived quality rating and timing information.
3. Store responses using a pseudonymous participant identifier.
4. Organise and normalise scores by compression method.
5. Calculate descriptive statistics to support comparison of the compression methods.

## Repository structure

| Path | Purpose |
| --- | --- |
| `server.py` | Flask backend, API endpoints and response storage |
| `templates/index.html` | Survey interface |
| `templates/privacy.html` | Participant privacy information |
| `static/app.js` | Survey flow and client-side interaction |
| `static/styles.css` | Survey styling |
| `static/images/` | Research image dataset |
| `analysis/Meanscore.py` | Mean scores and standard deviations |
| `analysis/finalscores.py` | Organisation of scores by compression method |
| `analysis/normalized_scores.py` | Participant-level min–max normalization |
| `analysis/final_scores.xlsx` | Organised quality scores |
| `analysis/normalized_scores.xlsx` | Normalised quality scores |
| `requirements.txt` | Web application dependencies |
| `Procfile` | Deployment configuration |

## Running the survey locally

From the repository root, create and activate a Python virtual environment (Windows PowerShell):

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python server.py
```

Open the local URL shown in the terminal (normally `http://localhost:5000`).

The original application can store responses locally when Supabase is not configured. Supabase-backed storage requires the server-side environment variables `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Never commit real credentials to source control.

Use a local, controlled environment for demonstrations. The original development server is not intended for public production deployment.

## Statistical analysis

The analysis scripts use pandas and Excel-compatible files to organise the survey scores, calculate descriptive statistics and apply min–max normalization. Running these scripts requires pandas, an Excel engine such as openpyxl, the appropriate input files and adjustment of the original machine-specific file paths.

The original analysis scripts and results are preserved without modification.

## Privacy and research data

The survey includes consent and participant privacy information. The repository contains research dataset images and study materials. Access and redistribution must respect the applicable dataset terms, participant consent and institutional requirements. The original research repository is private.

## Project status

Completed academic course project. Preserved as a record of work in biometric image quality assessment, web application development and quantitative data analysis.

