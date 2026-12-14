"""Cryptographic and perceptual hashing utilities for image integrity."""

import hashlib
from io import BytesIO

import numpy as np
from PIL import Image


def compute_sha256(data: bytes) -> str:
    """Return lowercase hexadecimal SHA-256 digest of raw image bytes."""
    return hashlib.sha256(data).hexdigest()


def compute_dhash(image: Image.Image, hash_size: int = 8) -> str:
    """Compute a 64-bit difference hash (dHash) for near-duplicate comparison."""
    gray = image.convert("L").resize((hash_size + 1, hash_size), Image.Resampling.LANCZOS)
    pixels = np.asarray(gray, dtype=np.int16)
    diff = pixels[:, 1:] > pixels[:, :-1]
    bits = 0
    for bit in diff.flatten():
        bits = (bits << 1) | int(bool(bit))
    hex_len = (hash_size * hash_size) // 4
    return f"{bits:0{hex_len}x}"


def hamming_distance_hex(hex_a: str, hex_b: str) -> int:
    """Compute Hamming distance between two equal-length hex hash strings."""
    if len(hex_a) != len(hex_b):
        raise ValueError("Hashes must have equal length.")
    return (int(hex_a, 16) ^ int(hex_b, 16)).bit_count()
