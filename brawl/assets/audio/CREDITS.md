# 잠룡전설 — 소리 출처 / 라이선스

모든 소리는 **CC0 (퍼블릭 도메인 헌정)** 입니다. OpenGameArt.org 각 작품 페이지의 "License(s)" 칸이 **CC0 하나뿐**임을 확인하고 받았어요(CC-BY·GPL·OGA-BY 같은 다른 라이선스가 섞인 작품은 쓰지 않았습니다). CC0라서 출처 표시 의무는 없지만 기록을 남깁니다.
"작가"는 해당 OpenGameArt 작품 페이지의 Author(올린 사람)입니다.
소리는 모두 이 프로젝트용으로 앞뒤 무음 잘라내기 · 음량 맞추기 · 짧게 자르기를 했고, 효과음은 mp3(모노 64kbps), 배경음악은 ogg(Opus 64kbps)와 mp3(80kbps) 두 가지로 변환했습니다. 배경음악은 루프 이음새가 들리지 않게 끝부분을 앞부분에 겹쳐 놓았어요.

## 배경음악 (assets/audio/bgm/)

| 파일 | 쓰는 곳 | 곡 (원본 파일) | 작가 | 라이선스 | 출처 |
|---|---|---|---|---|---|
| title.ogg / title.mp3 | 타이틀·이야기(컷신)·결과 화면 | "Strange Experiments" (`strange_experiments_80bpm.ogg`, 0:00~1:30 구간) | tricksntraps (T & T) | CC0 | https://opengameart.org/content/t-t-free-cyberpunk-pack-2 |
| stage.ogg / stage.mp3 | 일반 전투 | "AI Fight" (`ai_fight_120bpm.ogg`, 0:02~1:32 구간) | tricksntraps (T & T) | CC0 | https://opengameart.org/content/t-t-free-cyberpunk-pack-2 |
| boss.ogg / boss.mp3 | 보스전 | "System Overload" (`system_overload_154bpm.ogg`, 0:09~1:40 구간) | tricksntraps (T & T) | CC0 | https://opengameart.org/content/t-t-free-cyberpunk-pack-2 |
| alley.ogg / alley.mp3 | 2장 골목길 일반 전투 | 음원 파일 없이 코드(파이썬 합성)로 직접 만든 곡. 96 BPM, 가단조 계열 진행(Am–F–C–G / Am–F–Dm–E), 신스 베이스·패드·아르페지오·리드 선율 | 자체 제작 (BlackHun1986) | — | — |

## 효과음 (assets/audio/sfx/)

| 파일 | 쓰는 곳 | 원본 (작품 · 파일) | 작가 | 라이선스 | 출처 |
|---|---|---|---|---|---|
| punch1~3.mp3 | 손 타격(가벼운 펀치) | "Punch" · qubodupPunch01, 04, 05 | qubodup | CC0 | https://opengameart.org/content/punch |
| kick1~2.mp3 | 발 타격 | "Punch" · qubodupPunch02, 03 | qubodup | CC0 | https://opengameart.org/content/punch |
| kick3.mp3 | 발 타격 | "37 hits/punches" · hit26 | qubodup | CC0 | https://opengameart.org/content/37-hitspunches |
| heavy1~3.mp3 | 무거운 타격·피니셔·쾅 하는 쓰러짐 | "37 hits/punches" · hit33, hit34, hit35 | qubodup | CC0 | https://opengameart.org/content/37-hitspunches |
| hurt1~2.mp3 | 주인공이 맞는 소리 | "37 hits/punches" · hit29, hit36 | qubodup | CC0 | https://opengameart.org/content/37-hitspunches |
| ko.mp3 | 적 KO·쓰러짐 | "37 hits/punches" · hit21 + hit27 (겹쳐 만듦) | qubodup | CC0 | https://opengameart.org/content/37-hitspunches |
| whoosh1~3.mp3 | 휘두르는 소리·구르기·돌진 | "Swishes Sound Pack" · swish-3, swish-7, swish-9 | artisticdude | CC0 | https://opengameart.org/content/swishes-sound-pack |
| heal.mp3 | 회복 아이템 | "50 CC0 retro / synth SFX" · retro_coin_01 | rubberduck | CC0 | https://opengameart.org/content/50-cc0-retro-synth-sfx |
| powerup.mp3 | 콤보 게이지 가득·공격 UP | "Level up, power up, Coin get (13 Sounds)" · Upper01 + "50 CC0 retro / synth SFX" · power_up_04 (겹쳐 만듦) | wobbleboxx / rubberduck | CC0 | https://opengameart.org/content/level-up-power-up-coin-get-13-sounds , https://opengameart.org/content/50-cc0-retro-synth-sfx |
| clear.mp3 | 스테이지 클리어 | "Win sound effect" · Win sound.wav | Listener | CC0 | https://opengameart.org/content/win-sound-effect |
| over.mp3 | 게임 오버 | "Level up, power up, Coin get (13 Sounds)" · Downer01 | wobbleboxx | CC0 | https://opengameart.org/content/level-up-power-up-coin-get-13-sounds |
| click.mp3 | 버튼 클릭 | "51 UI sound effects (buttons, switches and clicks)" · click3 | Kenney (kenney.nl) | CC0 | https://opengameart.org/content/51-ui-sound-effects-buttons-switches-and-clicks |
| start.mp3 | 시작하기 버튼 | "50 CC0 retro / synth SFX" · power_up_05 | rubberduck | CC0 | https://opengameart.org/content/50-cc0-retro-synth-sfx |

참고: "37 hits/punches"는 올린 사람이 qubodup이고, 원본 파일 이름에 `independent_nu_ljudbank`(independent.nu 효과음 은행)가 들어 있습니다. 페이지의 라이선스 표기는 CC0 하나입니다.

## 코드로 만든 소리 (파일 아님)
- 보스 포효(`roar`), 웨이브 "GO!"(`go`) 는 `js/audio.js` 의 WebAudio 합성음 그대로입니다(자체 제작). 음원 파일이 아직 안 불러와졌을 때는 나머지 소리도 같은 합성음으로 대신 나와요.
