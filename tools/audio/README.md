# 문장 음성 파일

아이폰에서 브라우저 음성 합성(TTS)은 재생됐다고 나오는데 소리가 안 나는 경우가 있어, 문장을 mp3로 만들어 둔다.

- 파일: `audio/<화자+문장 해시>.mp3`, 목록은 `audio/index.json`. 목록에 없는 문장은 앱이 TTS로 말한다.
- 음성: Kokoro 82M v1.0 (Apache-2.0). Sarah `af_heart`, Miller `am_michael`.
- 문장을 고치거나 더하면 다시 만든다. 이미 있는 파일은 건너뛴다.

```
pip install kokoro-onnx        # ffmpeg, node + playwright도 필요
# 모델: https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
node tools/audio/list.js > lines.json
python tools/audio/make.py lines.json kokoro-v1.0.onnx voices-v1.0.bin
```
