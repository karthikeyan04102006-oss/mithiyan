"""Modular AI-Generated Image Detection interface.

Designed so a trained PyTorch, TorchScript, or HuggingFace classifier can be plugged in
via environment variables without modifying analysis endpoints. When no validated model
is configured/available, this module explicitly reports `available: False` instead of
fabricating predictions from simple image heuristics.
"""

import os
from io import BytesIO
from typing import Any, Dict

from PIL import Image


class BaseAIDetector:
    """Abstract interface for AI-generated image classifiers."""

    name: str = "unconfigured"
    backend: str = "none"

    def is_available(self) -> bool:
        return False

    def predict(self, image_bytes: bytes) -> Dict[str, Any]:
        raise NotImplementedError


class UnavailableAIDetector(BaseAIDetector):
    """Default safe fallback when no trained AI image detector weights are configured."""

    def __init__(self, reason: str):
        self.reason = reason

    def is_available(self) -> bool:
        return False

    def predict(self, image_bytes: bytes) -> Dict[str, Any]:
        return {
            "available": False,
            "status": "unavailable",
            "backend": "none",
            "model_name": None,
            "prediction": None,
            "ai_likelihood": None,
            "human_likelihood": None,
            "message": self.reason,
            "integration_ready": True,
        }


class TorchScriptAIDetector(BaseAIDetector):
    """Loads a local TorchScript binary/multiclass classifier (expects 224x224 RGB tensor)."""

    backend = "torchscript"

    def __init__(self, model_path: str):
        import torch  # noqa: PLC0415
        import torchvision.transforms as T  # noqa: PLC0415

        self.torch = torch
        self.name = os.path.basename(model_path)
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.model = torch.jit.load(model_path, map_location=self.device)
        self.model.eval()
        self.transform = T.Compose(
            [
                T.Resize((224, 224)),
                T.ToTensor(),
                T.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
            ]
        )

    def is_available(self) -> bool:
        return True

    def predict(self, image_bytes: bytes) -> Dict[str, Any]:
        with Image.open(BytesIO(image_bytes)) as img:
            tensor = self.transform(img.convert("RGB")).unsqueeze(0).to(self.device)

        with self.torch.no_grad():
            logits = self.model(tensor)
            probs = self.torch.softmax(logits, dim=-1).squeeze(0).cpu().tolist()

        # Assumes index 1 = AI-generated, index 0 = authentic/non-AI
        ai_prob = float(probs[1]) if len(probs) > 1 else float(probs[0])
        human_prob = 1.0 - ai_prob
        label = "Possible AI-generated content" if ai_prob >= 0.5 else "No strong AI-generation indicators"
        return {
            "available": True,
            "status": "evaluated",
            "backend": self.backend,
            "model_name": self.name,
            "prediction": label,
            "ai_likelihood": round(ai_prob * 100.0, 2),
            "human_likelihood": round(human_prob * 100.0, 2),
            "message": "Inference executed using configured TorchScript classifier.",
            "integration_ready": True,
        }


class HuggingFaceAIDetector(BaseAIDetector):
    """Loads a pretrained HuggingFace image-classification pipeline when configured."""

    backend = "huggingface"

    def __init__(self, model_id: str):
        from transformers import pipeline  # noqa: PLC0415

        self.name = model_id
        self.pipe = pipeline("image-classification", model=model_id)

    def is_available(self) -> bool:
        return True

    def predict(self, image_bytes: bytes) -> Dict[str, Any]:
        with Image.open(BytesIO(image_bytes)) as img:
            outputs = self.pipe(img.convert("RGB"))

        ai_prob = 0.0
        for item in outputs:
            lbl = str(item.get("label", "")).lower()
            if any(k in lbl for k in ("ai", "fake", "artificial", "generated", "synthetic")):
                ai_prob = max(ai_prob, float(item.get("score", 0.0)))

        human_prob = max(0.0, 1.0 - ai_prob)
        label = "Possible AI-generated content" if ai_prob >= 0.5 else "No strong AI-generation indicators"
        return {
            "available": True,
            "status": "evaluated",
            "backend": self.backend,
            "model_name": self.name,
            "prediction": label,
            "ai_likelihood": round(ai_prob * 100.0, 2),
            "human_likelihood": round(human_prob * 100.0, 2),
            "message": f"Inference executed via HuggingFace model '{self.name}'.",
            "integration_ready": True,
        }


def get_ai_detector() -> BaseAIDetector:
    """Instantiate the configured AI detector or return an explicit unavailable handler."""
    backend = os.getenv("AI_DETECTOR_BACKEND", "none").strip().lower()
    model_path = os.getenv("AI_MODEL_PATH", "").strip()
    hf_model_id = os.getenv("AI_HF_MODEL_ID", "").strip()

    if backend == "torchscript":
        if not model_path or not os.path.isfile(model_path):
            return UnavailableAIDetector(
                "AI_DETECTOR_BACKEND=torchscript is set, but AI_MODEL_PATH file was not found."
            )
        try:
            return TorchScriptAIDetector(model_path)
        except Exception as exc:
            return UnavailableAIDetector(f"Failed to load TorchScript model: {exc}")

    if backend == "huggingface":
        if not hf_model_id:
            return UnavailableAIDetector(
                "AI_DETECTOR_BACKEND=huggingface is set, but AI_HF_MODEL_ID is empty."
            )
        try:
            return HuggingFaceAIDetector(hf_model_id)
        except Exception as exc:
            return UnavailableAIDetector(f"Failed to load HuggingFace model '{hf_model_id}': {exc}")

    return UnavailableAIDetector(
        "No trained AI-generated image classification model is currently loaded. "
        "Configure AI_DETECTOR_BACKEND (torchscript or huggingface) in .env to enable ML predictions. "
        "Signal-based heuristics are displayed separately and are never misrepresented as AI detection."
    )
