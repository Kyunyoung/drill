# 만화 드릴 그림 자동 생성 (tools/comic)

의도: 대화문·워크북 세트마다 상황 만화를 붙여, 영어만으로도 무슨 상황인지 알고 따라 말하게 한다
(의도 확정 2026-12-20, Comic_Drill_Level1_v4 기준).

## 흐름
1. `node tools/comic/sets.js` — index.html의 DIALOGUES·WORKBOOK에서 세트 목록(id + 영어 문장)을 뽑는다. 한글 문자열은 버린다.
2. `bash tools/comic/run_batch.sh [N]` — 그림이 없는 세트를 최대 N개(기본 3) 골라, 세트마다 폰 Codex에
   그림 요청문 작성 + 생성을 한 번에 시킨다(`codex exec ... -s workspace-write`, codex-cli 0.177.3에서 확인.
   `--full-auto`는 이 버전에 없음).
3. `convert.py`가 `tools/comic/raw/<id>.png`(약 2MB)를 `comics/<id>.webp`(긴 변 1024px, 품질 75)로 줄인다.
   Pillow(`python3-pil`) 또는 `cwebp`(`webp` 패키지)가 필요하다.
4. 묶음이 끝나면 `comics/`와 `state.json`을 커밋하고 현재 브랜치로 푸시한다 → main이면 GitHub Pages에 바로 배포.

앱(index.html)은 `comics/<id>.webp`를 읽고, 그림이 없으면 영어 안내("Comic coming soon")를 보여 준다.

## 한도 관리
- 그림 생성은 ChatGPT 요금제 한도를 일반 작업보다 3~5배 빨리 쓴다(시험 1장: 86초, 토큰 약 11,500).
- 그래서 한 번에 조금씩(N=3) 나눠 돌린다. 그림이 만들어지지 않았고 출력에 한도 문구가 보이면 즉시 멈추고
  `state.json`의 `last_limit_hit`에 기록하며, 그 뒤 6시간 동안은 실행해도 건너뛴다.
  그림이 만들어졌으면 로그에 429 문구가 있어도 성공으로 본다(Codex가 스스로 재시도하는 분당 제한).
- `raw/<id>.png`가 이미 있으면 다시 만들지 않고 그 원본을 변환해 올린다.
- 실패한 세트는 `failed`에 횟수를 쌓고 3회 실패하면 건너뛴다(사람 확인 대상).
- 그림은 세트마다 한 번만 만들어 저장소에 넣는다. 학습자 기기에서는 생성하지 않는다.

## 실행 위치
폰 Termux Ubuntu의 drill 전용 클론(Codex 로그인된 계정, push 권한)에서 돌린다.
먼저 `bash tools/comic/run_batch.sh 3 --dry-run`으로 요청문만 확인할 수 있다.

## 하지 않는 것
이미지 유료 API·OPENAI_API_KEY, Gemini 그림, SVG 대체 그림, 구글 드라이브 경유 수작업, 학습자 기기 생성.
