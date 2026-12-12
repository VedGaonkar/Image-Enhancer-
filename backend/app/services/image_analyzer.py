from __future__ import annotations

from dataclasses import dataclass
import cv2
import numpy as np


@dataclass(frozen=True)
class ImageAnalysis:
    width: int
    height: int
    sharpness: float
    noise_level: float
    mean_luminance: float
    dark_ratio: float
    color_entropy: float
    edge_density: float
    face_count: int
    is_illustration_like: bool
    suggested_preset: str
    suggested_model_id: str
    suggested_noise_reduction: int
    suggested_jpeg_removal: int
    suggested_low_light: int
    suggested_sharpening: int
    suggested_face_restoration: bool

    def to_dict(self) -> dict:
        return {
            "width": self.width,
            "height": self.height,
            "sharpness": round(self.sharpness, 2),
            "noise_level": round(self.noise_level, 2),
            "mean_luminance": round(self.mean_luminance, 2),
            "dark_ratio": round(self.dark_ratio, 3),
            "edge_density": round(self.edge_density, 3),
            "face_count": self.face_count,
            "is_illustration_like": self.is_illustration_like,
            "suggested_preset": self.suggested_preset,
            "suggested_model_id": self.suggested_model_id,
            "suggested_noise_reduction": self.suggested_noise_reduction,
            "suggested_jpeg_removal": self.suggested_jpeg_removal,
            "suggested_low_light": self.suggested_low_light,
            "suggested_sharpening": self.suggested_sharpening,
            "suggested_face_restoration": self.suggested_face_restoration,
        }


_FACE_CASCADE: cv2.CascadeClassifier | None = None


def _get_face_cascade():
    global _FACE_CASCADE
    if _FACE_CASCADE is None:
        cascade_cls = getattr(cv2, "CascadeClassifier", None)
        data_mod = getattr(cv2, "data", None)
        if cascade_cls is not None and data_mod is not None and hasattr(data_mod, "haarcascades"):
            cascade_path = data_mod.haarcascades + "haarcascade_frontalface_default.xml"
            clf = cascade_cls(cascade_path)
            if not clf.empty():
                _FACE_CASCADE = clf
    return _FACE_CASCADE


def detect_faces_bgr(img_bgr: np.ndarray) -> list[tuple[int, int, int, int]]:
    cascade = _get_face_cascade()
    if cascade is None:
        return []
    h, w = img_bgr.shape[:2]
    scale = 1.0
    max_dim = max(h, w)
    if max_dim > 1200:
        scale = 1200.0 / max_dim
        small = cv2.resize(img_bgr, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    else:
        small = img_bgr
    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    faces = cascade.detectMultiScale(
        gray,
        scaleFactor=1.12,
        minNeighbors=5,
        minSize=(32, 32),
    )
    if len(faces) == 0:
        return []
    inv = 1.0 / scale
    return [
        (int(x * inv), int(y * inv), int(fw * inv), int(fh * inv))
        for (x, y, fw, fh) in faces
    ]


def analyze_image_bgr(img_bgr: np.ndarray, target_scale: float = 4.0) -> ImageAnalysis:
    h, w = img_bgr.shape[:2]
    # Downsample large images for fast analysis
    max_dim = max(h, w)
    if max_dim > 960:
        s = 960.0 / max_dim
        sample = cv2.resize(img_bgr, (max(16, int(w * s)), max(16, int(h * s))), interpolation=cv2.INTER_AREA)
    else:
        sample = img_bgr

    gray = cv2.cvtColor(sample, cv2.COLOR_BGR2GRAY)
    gray_f = gray.astype(np.float32)

    # Laplacian variance for sharpness
    lap = cv2.Laplacian(gray_f, cv2.CV_32F)
    sharpness = float(lap.var())

    # Noise estimate via Immerkaer-style 3x3 high-pass MAD
    kernel = np.array([[1, -2, 1], [-2, 4, -2], [1, -2, 1]], dtype=np.float32)
    hp = cv2.filter2D(gray_f, -1, kernel)
    noise_level = float(np.median(np.abs(hp)) / 0.6745 * np.sqrt(np.pi / 2.0) / 6.0)

    # Luminance & dark ratio
    lab = cv2.cvtColor(sample, cv2.COLOR_BGR2LAB)
    l_chan = lab[:, :, 0].astype(np.float32) * (100.0 / 255.0)
    mean_luminance = float(np.mean(l_chan))
    dark_ratio = float(np.mean(l_chan < 24.0))

    # Flat-region vs edge profile to detect anime/illustration/documents
    edges = cv2.Canny(gray, 80, 180)
    edge_density = float(np.mean(edges > 0))

    # Color quantization / flat gradient check
    hsv = cv2.cvtColor(sample, cv2.COLOR_BGR2HSV)
    sat_mean = float(np.mean(hsv[:, :, 1]))
    grad_x = np.abs(np.diff(gray_f, axis=1))
    near_flat_ratio = float(np.mean(grad_x < 2.0))
    hist = cv2.calcHist([gray], [0], None, [64], [0, 256]).flatten()
    hist_prob = hist / (hist.sum() + 1e-8)
    color_entropy = float(-np.sum(hist_prob[hist_prob > 0] * np.log2(hist_prob[hist_prob > 0])))

    faces = detect_faces_bgr(sample)
    face_count = len(faces)

    is_illustration = near_flat_ratio > 0.72 and edge_density > 0.04 and sat_mean > 65.0 and face_count == 0
    is_document = near_flat_ratio > 0.78 and sat_mean < 35.0 and edge_density > 0.05

    if is_document:
        suggested_preset = "text_doc"
        suggested_model = "realesr_general_x4v3"
    elif is_illustration:
        suggested_preset = "anime"
        suggested_model = "realesrgan_anime_6b"
    elif face_count > 0:
        suggested_preset = "portrait"
        suggested_model = "realesrgan_x4plus" if target_scale > 2.2 else "realesrgan_x2plus"
    elif noise_level > 6.5 and sharpness < 180:
        suggested_preset = "old_photo"
        suggested_model = "realesrgan_x4plus"
    else:
        suggested_preset = "general"
        suggested_model = "realesrgan_x2plus" if target_scale <= 2.15 else "realesrgan_x4plus"

    suggested_nr = int(np.clip(noise_level * 4.5, 5, 55))
    suggested_jpeg = 30 if noise_level > 5.0 else 10
    suggested_low_light = int(np.clip((38.0 - mean_luminance) * 2.2, 0, 55)) if dark_ratio > 0.35 else 0
    suggested_sharp = 12 if face_count > 0 else (28 if sharpness < 140 else 16)

    return ImageAnalysis(
        width=w,
        height=h,
        sharpness=sharpness,
        noise_level=noise_level,
        mean_luminance=mean_luminance,
        dark_ratio=dark_ratio,
        color_entropy=color_entropy,
        edge_density=edge_density,
        face_count=face_count,
        is_illustration_like=is_illustration,
        suggested_preset=suggested_preset,
        suggested_model_id=suggested_model,
        suggested_noise_reduction=suggested_nr,
        suggested_jpeg_removal=suggested_jpeg,
        suggested_low_light=suggested_low_light,
        suggested_sharpening=suggested_sharp,
        suggested_face_restoration=face_count > 0,
    )
