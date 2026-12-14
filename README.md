# ProofLens — AI-Powered Digital Evidence Verifier

ProofLens is a full-stack digital image forensics and verification web application built with **React + Vite + Tailwind CSS** on the frontend and **Python + Flask + OpenCV + Pillow + Scikit-learn + ReportLab** on the backend.

It helps investigators, students, and analysts inspect uploaded images (`JPG`, `JPEG`, `PNG`, `WEBP`) for Error Level Analysis (ELA) anomalies, localized compression/noise outliers, EXIF/container metadata inconsistencies, SHA-256 integrity, two-image visual similarity, and optional modular AI-generated image detection.

---

## Key Capabilities

1. **Error Level Analysis (ELA) & Suspicious Region Localization**
   - Recompresses the image at a configurable JPEG quality (50–98, default 90) and computes absolute error maps and colorized heatmaps.
   - Applies OpenCV Laplacian noise-residual extraction, robust MAD Z-scores, and Scikit-learn `IsolationForest` across spatial grid blocks to highlight localized outlier regions.
2. **Metadata & EXIF Auditing**
   - Extracts EXIF camera hardware tags, timestamps, GPS fields, ICC profile presence, and PNG/container software tags.
   - Flags editing software mentions (e.g., Photoshop, GIMP, Lightroom) or timestamp ordering anomalies.
3. **Cryptographic & Perceptual Integrity**
   - Computes **SHA-256** digests and checks local case history for exact prior file matches.
   - Computes 64-bit **dHash** perceptual fingerprints.
4. **Modular AI-Generated Image Detection**
   - `backend/models/ai_detector.py` provides a clean plug-in interface for **TorchScript** or **HuggingFace** vision classifiers via `.env`.
   - When no trained weights are configured, ProofLens explicitly reports the AI classifier as **Unavailable** rather than fabricating predictions or misrepresenting heuristic metrics as ML output.
5. **Two-Image Similarity Comparison**
   - Compares image pairs via SHA-256 identity, Structural Similarity Index (**SSIM**), perceptual dHash Hamming distance, HSV color histogram correlation, and pixelwise difference heatmaps.
6. **Downloadable PDF Forensic Reports**
   - Generates multi-section PDF reports embedding the uploaded thumbnail, ELA map, suspicious region overlay, SHA-256 hash, metadata table, and forensic disclaimers.
7. **Clearly Marked Demo Samples**
   - Includes 3 synthetic demonstration images (`demo_clean_camera.jpg`, `demo_spliced_composite.jpg`, `demo_edited_metadata.png`) generated on startup so all features can be tested immediately.

---

## Project Structure

```text
.
├── backend/
│   ├── app.py                     # Flask application entrypoint
│   ├── requirements.txt           # Python dependencies
│   ├── models/
│   │   └── ai_detector.py         # Modular AI detector (TorchScript / HuggingFace / Unavailable)
│   ├── routes/
│   │   └── forensic_routes.py     # REST API endpoints (/api/*)
│   ├── services/
│   │   ├── analyzer_service.py    # Full analysis pipeline orchestration
│   │   ├── comparison_service.py  # Two-image SSIM, histogram, dHash & diff heatmap
│   │   ├── ela_service.py         # ELA, OpenCV Laplacian + IsolationForest + FFT heuristics
│   │   ├── metadata_service.py    # EXIF, GPS, container & timestamp checks
│   │   ├── report_service.py      # ReportLab PDF generator
│   │   ├── sample_service.py      # Synthetic demo sample generator
│   │   └── storage_service.py     # SQLite persistence (+ optional Supabase sync)
│   ├── tests/
│   │   └── test_api.py            # Pytest API test suite
│   └── utils/
│       ├── file_validation.py     # File type, size, and PIL decode validation
│       └── hashing.py             # SHA-256 and dHash helpers
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── src/
│       ├── assets/
│       ├── components/            # Navbar, Footer, AssessmentBadge, ForensicTooltip
│       ├── pages/                 # Landing, Dashboard, Upload, Results, Compare, History
│       ├── services/api.js        # Backend REST client
│       ├── App.jsx
│       └── main.jsx
├── .env.example
└── README.md
```

---

## Backend Setup & Run (Windows PowerShell)

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

The Flask API starts on `http://localhost:5000`.

### Run Backend Tests

```powershell
.\venv\Scripts\python.exe -m pytest tests/test_api.py -v
```

---

## Frontend Setup & Run

```powershell
cd frontend
npm install
npm run dev
```

The React + Vite development server starts on `http://localhost:5173` and proxies `/api/*` requests to `http://127.0.0.1:5000`.

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service status, library versions, AI detector status |
| `POST` | `/api/analyze` | Full forensic verification pipeline (`multipart/form-data`: `image`, optional `ela_quality`) |
| `POST` | `/api/metadata` | Standalone metadata & SHA-256 extraction |
| `POST` | `/api/ela` | Standalone Error Level Analysis (`image`, optional `quality`) |
| `POST` | `/api/compare` | Two-image similarity comparison (`image_a`, `image_b`) |
| `GET` | `/api/history` | Dashboard statistics and list of analyzed cases |
| `GET` | `/api/history/<id>` | Detailed forensic record for a case |
| `DELETE` | `/api/history/<id>` | Delete a case record and stored artifacts |
| `GET` | `/api/report/<id>` | Downloadable PDF forensic report |
| `GET` | `/api/samples` | List synthetic demonstration sample images |

---

## Optional Integrations

- **AI-Generated Image Classifier**: Copy `.env.example` to `.env`, install `torch`, `torchvision`, and/or `transformers`, and configure `AI_DETECTOR_BACKEND=torchscript` (with `AI_MODEL_PATH`) or `AI_DETECTOR_BACKEND=huggingface` (with `AI_HF_MODEL_ID`).
- **Supabase Cloud Persistence**: Set `SUPABASE_URL` and `SUPABASE_KEY` in `.env` and install `supabase` to mirror analysis summaries alongside local SQLite.

---

## Forensic Disclaimer

ProofLens provides automated digital forensic indicators, statistical residual maps, and metadata inspections for investigative triage and educational demonstration. Indicators such as Error Level Analysis (ELA) residuals or missing EXIF tags do **not** constitute definitive proof of authenticity or tampering.
