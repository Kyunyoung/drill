#!/usr/bin/env python3
"""raw PNG -> comics/<id>.webp (긴 변 1024px, 품질 75). 사용: python3 convert.py <in.png> <out.webp>
Pillow가 없으면 cwebp를 쓴다. 둘 다 없으면 종료 코드 3."""
import shutil
import subprocess
import sys

src, dst = sys.argv[1], sys.argv[2]
try:
    from PIL import Image
    im = Image.open(src).convert("RGB")
    im.thumbnail((1024, 1024))
    im.save(dst, "WEBP", quality=75, method=6)
except ImportError:
    if not shutil.which("cwebp"):
        sys.exit("Pillow(python3-pil)도 cwebp(webp)도 없습니다")  # exit 1
    subprocess.run(["cwebp", "-quiet", "-q", "75", "-resize", "1024", "0", src, "-o", dst], check=True)
