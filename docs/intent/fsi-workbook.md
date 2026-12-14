# 의도: 워크북 "외교관 3초 패턴 반사" 반영 (v0.4.0)

확정: 2026-12-14 (Claude 채팅 인터뷰, 사용자 "예")

## 목표 (Why)
- 영어OS EP6 워크북(FSI Pattern Drill × 3초 압박)을 drill에 넣어, 베타테스터가 실제로 써 보고 피드백을 보내게 한다.
- 성공 = 테스터가 공개 주소에서 새 주제를 써 보고, 앱 안 "💬 의견 보내기"로 메일을 보내 옴.

## 할 것
1. **새 주제 "해외 실전"** (`TOPIC_NAME`에 추가, 예: `fsi`) — 기존 4개 주제·24개 대화문 옆에 추가.
2. **4대 훈련 전용 흐름** (기존 6단계 대화문 흐름과 별개, 워크북 그대로):
   - 슬롯 교체(#01–03): 뼈대 + 끝 슬롯 4~5개 교체
   - 즉석 변형(#04–06): 긍정 → 부정 → 의문 → 완료/진행 4연타
   - 기습 응답(#07–09): 상대 질문 → 원어민 즉답
   - 눈덩이 확장(#10–12): 3단어 핵 → 4박자 장문
3. **응답 시간 자동 고정** (이 주제에서만, 홈의 제한 시간 설정 무시): 교체·변형 3초, 기습 응답 2초, 눈덩이 박자가 길어질수록 늘려 최대 6초.
4. **목소리** (전 주제 공통): Miller = 낮고 느긋한 바리톤, Sarah = 같은 결의 차분하고 따뜻한 음성. 기기에 있는 가장 자연스러운(Natural/Enhanced/Premium/Neural) 음성을 우선 고르고, 현재의 과한 pitch(0.6 / 1.35)를 자연스러운 범위로 완화.
5. **피드백 버튼** "💬 의견 보내기" — 홈 + 리포트 화면. `mailto:kykim7512@gmail.com`에 버전·주제·최근 문항 ID·기기(UA) 미리 채움. 테스터는 GitHub 계정 불필요.
6. 버전 배지 `dev v0.4.0`. `tools/check-dialogues.js`가 새 주제 때문에 깨지지 않게 조정(새 데이터용 검사 추가 권장).

## 제약
- 기존 24개 대화문·학습 기록(localStorage `drill.v1`) 그대로 유지.
- 훈련 중 영어만 사용, 한국어 뜻은 리포트·단어장에서만 (기존 원칙).
- 배포: 작업 브랜치 → PR → **사용자가 직접 병합**해야 공개(GitHub Pages 실서비스).

## 하지 않을 것 (Out of scope)
- 실제 인물(배우 등) 목소리 복제·모사 표방
- 유료/외부 TTS API, 녹음 mp3 제작
- 기존 교육과정(4개 주제 대화문) 변경
- 피드백의 Agent Hub 현황판 수집
- 6자리 접속 잠금 (별도 작업)

## 원천 데이터 (워크북 12세트)
#01 교체 `I'm calling to [ ].` — check my order / cancel my reservation / change my delivery time / ask about my bill / confirm my appointment for tomorrow
#02 교체 `Could I switch this to [ ]?` — Thursday afternoon / a window seat / a medium size / a hot latte
#03 교체 `Excuse me, I'm looking for [ ].` — plain yogurt / the return counter / something for a sore throat / the north exit
#04 변형 We sent the package yesterday. → We didn't send the package yesterday. → Did you send the package yesterday? → Have you sent the package yet?
#05 변형 She left a message this morning. → She didn't leave a message this morning. → Did she leave a message this morning? → Has she left a message yet?
#06 변형 He took the early train. → He didn't take the early train. → Did he take the early train? → Is he taking the early train tomorrow?
#07 응답 Do you have a receipt? → Sorry, I left it at home. / Actually, I paid by card. · Would you like a bag? → No thanks, I brought my own. · Debit or credit? → Credit, please. Can I tap?
#08 응답 Would you like anything else? → No, I'm good, thanks. · For here or to go? → To go, please. · How is everything tasting? → Everything's great, thanks!
#09 응답 Are you ready to go? → Give me two minutes. · Sorry, did you wait long? → Not at all, I just got here. · Mind if I take this chair? → Not at all, go right ahead.
#10 눈덩이 I missed it. → I missed the train. → I missed the last train by three minutes. → I missed the last train by three minutes, and my phone was dead!
#11 눈덩이 I locked myself out. → I locked myself out again. → I locked myself out in my slippers at seven. → I locked myself out in my slippers at seven, and my coffee was still brewing!
#12 눈덩이 I got stuck. → I got stuck in traffic. → I got stuck in traffic for forty-five minutes. → I got stuck in traffic for forty-five minutes, and my parking spot was gone!

한국어 뜻(리포트용)은 워크북 p.3–6 참고. 흔한 실수 교정 포인트: didn't sent → didn't send, Did you went → Did you go, He don't → He doesn't.
