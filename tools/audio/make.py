"""문장 음성 파일 만들기: python tools/audio/make.py lines.json MODEL.onnx VOICES.bin
이미 있는 파일은 건너뛰고, 목록에 없는 옛 파일은 지우고, audio/index.json을 다시 쓴다."""
import json, pathlib, subprocess, sys
from kokoro_onnx import Kokoro

VOICE = {"S": ("af_heart", 1.0), "M": ("am_michael", 0.95)}
OUT = pathlib.Path(__file__).resolve().parents[2] / "audio"

lines = json.load(open(sys.argv[1], encoding="utf8"))
tts = Kokoro(sys.argv[2], sys.argv[3])
OUT.mkdir(exist_ok=True)
for n, x in enumerate(lines, 1):
    dst = OUT / f"{x['id']}.mp3"
    if dst.exists():
        continue
    voice, speed = VOICE[x["who"]]
    pcm, sr = tts.create(x["text"], voice=voice, speed=speed, lang="en-us")
    tmp = dst.with_suffix(".tmp")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-",
                    "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "24000", "-b:a", "48k", "-f", "mp3", str(tmp)],
                   input=pcm.astype("float32").tobytes(), check=True)
    tmp.rename(dst)
    if n % 100 == 0:
        print(n, "/", len(lines), flush=True)
ids = {x["id"] for x in lines}
for f in OUT.glob("*.mp3"):
    if f.stem not in ids:
        f.unlink()
(OUT / "index.json").write_text(json.dumps(sorted(ids), separators=(",", ":")) + "\n")
print("완료", len(ids))
