"""ProofLens Flask application entrypoint."""

import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from dotenv import load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS

from routes.forensic_routes import api_bp
from services.sample_service import ensure_sample_images
from services.storage_service import init_db


def create_app() -> Flask:
    load_dotenv()

    app = Flask(__name__)
    max_mb = float(os.getenv("MAX_UPLOAD_MB", "15"))
    app.config["MAX_CONTENT_LENGTH"] = int((max_mb + 2) * 1024 * 1024)

    CORS(app, resources={r"/api/*": {"origins": "*"}})

    init_db()
    ensure_sample_images()

    app.register_blueprint(api_bp)

    @app.errorhandler(413)
    def file_too_large(_err):
        return jsonify({"error": f"Request payload exceeds upload limit ({max_mb} MB)."}), 413

    @app.get("/")
    def root():
        return jsonify(
            {
                "name": "ProofLens API",
                "health": "/api/health",
                "docs": "Use /api/analyze, /api/metadata, /api/ela, /api/compare, /api/history, /api/report/<id>",
            }
        )

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.getenv("FLASK_PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=True)
