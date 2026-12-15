import os
from pathlib import Path

TEST_DIR = Path(__file__).resolve().parent
SHOTS = TEST_DIR / "v7"
CHROME_PATH = os.getenv("CHROME_PATH") or None


def base_url(port):
    url = os.getenv("BASE_URL") or f"http://localhost:{port}"
    return url.rstrip("/") + "/"


DEV_URL = base_url(5173)
PREVIEW_URL = base_url(4173)
