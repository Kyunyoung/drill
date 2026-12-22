#!/usr/bin/env bash
# 만화 그림 묶음 생성 (폰 Termux Ubuntu에서 실행, CI에서는 실행하지 않음)
#   bash tools/comic/run_batch.sh [N] [--dry-run]
# 그림이 없는 세트를 최대 N개(기본 3) 골라 폰 Codex 내장 그림 생성(gpt-image, 요금제 한도 사용, API 키 없음)으로
# 만들고, comics/<id>.webp로 줄여서 커밋·푸시한다(GitHub Pages 배포). 세트마다 한 번만 만든다.
# 한도 초과 문구가 보이거나 codex가 실패하면 즉시 멈추고 state.json에 남긴다 — 다음 실행이 이어서 한다.
set -u
N=3; DRY=0
for a in "$@"; do
  case "$a" in
    --dry-run) DRY=1 ;;
    ''|*[!0-9]*) echo "사용: run_batch.sh [N] [--dry-run]"; exit 2 ;;
    *) N="$a" ;;
  esac
done

ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel) || exit 2
cd "$ROOT" || exit 2
T=tools/comic
mkdir -p comics "$T/raw" "$T/logs"
STATE="$T/state.json"
[ -f "$STATE" ] || echo '{"done":[],"failed":{},"last_limit_hit":null}' > "$STATE"

if [ "$DRY" = 0 ]; then
  git pull --ff-only --quiet || { echo "git pull 실패 — 중단"; exit 1; }
fi

# 한도에 걸린 지 6시간이 안 됐으면 이번 실행은 건너뛴다
SKIP=$(python3 - "$STATE" <<'EOF'
import json, sys, time
s = json.load(open(sys.argv[1]))
t = s.get("last_limit_hit")
print(1 if t and time.time() - t < 6 * 3600 else 0)
EOF
)
if [ "$SKIP" = 1 ] && [ "$DRY" = 0 ]; then echo "최근 6시간 안에 한도에 걸림 — 건너뜀"; exit 0; fi

node "$T/sets.js" > "$T/logs/sets.json" || exit 1
# 그림이 없고 실패 3회 미만인 세트만, 목록 순서대로 N개
mapfile -t TODO < <(python3 - "$T/logs/sets.json" "$STATE" "$N" <<'EOF'
import json, os, sys
sets = json.load(open(sys.argv[1])); s = json.load(open(sys.argv[2])); n = int(sys.argv[3])
todo = [x["id"] for x in sets if not os.path.exists(f"comics/{x['id']}.webp") and s["failed"].get(x["id"], 0) < 3]
print("\n".join(todo[:n]))
EOF
)
TOTAL=$(python3 -c "import json;print(len(json.load(open('$T/logs/sets.json'))))")
HAVE=$(ls comics/*.webp 2>/dev/null | wc -l)
echo "세트 $TOTAL개 중 그림 $HAVE개 있음. 이번 묶음: ${TODO[*]:-(없음)}"
[ "${#TODO[@]}" = 0 ] || [ -z "${TODO[0]}" ] && exit 0

STYLE='Simple clean flat cartoon, thick outlines, soft colors, white gutters between panels. Recurring characters (draw them the same way every time): Sarah = woman in her 30s, shoulder-length brown hair, navy blazer; Miller = man in his 40s, very short dark hair, olive green shirt. Other people only as needed.'

made=()
for id in "${TODO[@]}"; do
  LINES=$(python3 - "$T/logs/sets.json" "$id" <<'EOF'
import json, sys
x = next(s for s in json.load(open(sys.argv[1])) if s["id"] == sys.argv[2])
print(" / ".join(x["lines"]))
EOF
)
  PROMPT="Use your built-in image generation tool. Do not write code. Do not use any API key. Read this English practice material and work out the real-life situation it happens in: [$LINES]. Generate ONE image: a 4 to 6 panel comic strip that shows that situation step by step, so a learner understands what is happening before reading any words. $STYLE Absolutely no text, letters, numbers, captions or speech bubbles anywhere in the image. Save the image as $T/raw/$id.png and then print only the saved path."
  if [ "$DRY" = 1 ]; then echo "--- [dry-run] $id"; echo "$PROMPT"; continue; fi

  LOG="$T/logs/$id.log"
  if [ -s "$T/raw/$id.png" ]; then
    # 지난번에 만들어 두고 올리지 못한 그림이 있으면 다시 만들지 않는다 (한도 절약)
    echo "== $id 이미 만든 원본 사용 ($T/raw/$id.png)"
    rc=0
  else
    echo "== $id 생성 중"
    codex exec --skip-git-repo-check -s workspace-write -C "$ROOT" "$PROMPT" > "$LOG" 2>&1
    rc=$?
  fi
  # 그림이 만들어졌으면 성공이다. 로그의 429 문구는 Codex가 스스로 재시도한 분당 제한일 수 있다
  # (2026-12-22 daily-05: "try again in 142ms" 뒤 생성 성공했는데 문구만 보고 멈춤).
  # 그림이 없을 때만 한도 문구를 보고 멈춘다.
  if ! { [ $rc = 0 ] && [ -s "$T/raw/$id.png" ]; } && [ -f "$LOG" ] \
     && grep -qiE 'usage limit|rate limit|too many requests|quota|status 429|error 429|try again later' "$LOG"; then
    echo "그림 없음 + 한도 문구 발견 — 중단 (로그: $LOG)"
    python3 - "$STATE" <<'EOF'
import json, sys, time
p = sys.argv[1]; s = json.load(open(p)); s["last_limit_hit"] = int(time.time())
json.dump(s, open(p, "w"), indent=1)
EOF
    break
  fi
  if [ $rc = 0 ] && [ -s "$T/raw/$id.png" ] && python3 "$T/convert.py" "$T/raw/$id.png" "comics/$id.webp"; then
    echo "   완료: comics/$id.webp ($(stat -c %s "comics/$id.webp") bytes)"
    made+=("$id")
    python3 - "$STATE" "$id" <<'EOF'
import json, sys
p, i = sys.argv[1], sys.argv[2]; s = json.load(open(p))
s["done"] = sorted(set(s["done"]) | {i}); s["failed"].pop(i, None)
json.dump(s, open(p, "w"), indent=1)
EOF
  else
    echo "   실패: $id (codex 종료 코드 $rc, 로그: $LOG) — 이번 묶음 중단"
    python3 - "$STATE" "$id" <<'EOF'
import json, sys
p, i = sys.argv[1], sys.argv[2]; s = json.load(open(p))
s["failed"][i] = s["failed"].get(i, 0) + 1
json.dump(s, open(p, "w"), indent=1)
EOF
    break
  fi
done

[ "$DRY" = 1 ] && exit 0
git add comics "$STATE"
if git diff --cached --quiet; then echo "올릴 변경 없음"; exit 0; fi
MSG="comic: add ${made[*]:-none} (state update)"
git commit -q -m "$MSG" && git push -q origin HEAD && echo "푸시 완료: $MSG"
