# 잠룡전설 — 크레딧 / 라이선스

| 항목 | 출처 | 라이선스 |
|---|---|---|
| 배경 그림 (하늘·스카이라인·골목 파사드·바닥, `art/*.png`) | 이 프로젝트용으로 AI 이미지 생성(Grok Bot의 `generateImage`) 후 직접 후처리(크롭·팔레트 양자화·도트 격자 다운스케일·가로 이음새 처리). 외부 이미지·게임 스프라이트 사용 없음 | 이 프로젝트 자체 제작물 (BlackHun1986) |
| 캐릭터 스프라이트 (훈, 똘마니, 덩치, 간부 백상어: `assets/hero·thug·brute·boss.png`) | **PixelLab**(pixellab.ai)으로 이 프로젝트용으로 생성한 도트 스프라이트(유료 구독으로 생성). 훈의 안감 색은 픽셀 단위로 직접 보정, 덩치·간부 프레임에 구워진 불꽃·속도선은 직접 제거. 외부 저작물 사용 없음 | 이 프로젝트 자체 제작물 (BlackHun1986) |
| 2장 캐릭터 스프라이트 (간부 불곰 `assets/bulgom.png`, 새 똘마니 4종 `assets/thug11~14.png`: 유도 선수 2·레슬러 2) | **PixelLab**(pixellab.ai)으로 이 프로젝트용으로 생성한 도트 스프라이트(구독에 포함된 생성량으로 생성, 추가 결제 없음). 피격 프레임에 구워진 흰색 회전 효과와 주먹 프레임의 속도선은 직접 제거했고, 등을 보이며 돌아서는 프레임(불곰 주먹, thug12 주먹, thug11 피격)은 옆모습 프레임으로 바꿔 구성 | 이 프로젝트 자체 제작물 (BlackHun1986) |
| 1·2장 보스 고해상도 스프라이트 (간부 백상어 `assets/boss.png` 84×84 칸, 간부 불곰 `assets/bulgom.png` 92×92 칸) | **PixelLab**(pixellab.ai)으로 이 프로젝트용으로 훈과 비율을 맞춰 다시 생성(백상어 84×84 본체·112×112 동작, 불곰 92×92 본체·132×132 동작). 확대 없이 원래 픽셀 그대로(1배) 이어 붙여 훈과 같은 도트 밀도로 그려요. 백상어 대기 프레임의 입김과 불곰의 떨어진 점 2개는 직접 지웠고, 주먹을 뻗은 채로 끝나는 불곰 주먹 8번(거두기) 프레임은 팔을 거둔 준비 자세 프레임으로 바꿔 구성 | 이 프로젝트 자체 제작물 (BlackHun1986) |
| 3장 보스 비서실장 (`assets/secretary.png`, 92×92 칸) | **PixelLab**(pixellab.ai)으로 이 프로젝트용으로 생성한 도트 스프라이트(추가 결제 없이 생성). 원래 픽셀 그대로(1배) 이어 붙였고, 피격 동작은 쓰러지는 뒤쪽 프레임 대신 뒤로 움찔하는 앞쪽 프레임(0~4번)으로 구성 | 이 프로젝트 자체 제작물 (BlackHun1986) |
| 3장 회사 건물 배경 (`art/office-wall.png`, `art/office-ground.png`) | 벽: **PixelLab**으로 이 프로젝트용으로 생성한 밤 로비 그림에서 벽 부분을 잘라 좌우 반전으로 이어 붙임. 바닥: 같은 그림의 대리석 색을 써서 코드(Python)로 그린 광택 대리석 바닥 | 이 프로젝트 자체 제작물 (BlackHun1986) |
| 3장 배경음악 (`assets/audio/bgm/office.ogg/.mp3`) | 직접 합성한 원곡 (Python/numpy) | 자체 제작 |
| 폐차장 배경 (`art/yard-*.png`) | 이 프로젝트용으로 AI 이미지 생성(Grok Bot의 `generateImage`) 후 크로마키·팔레트 양자화·도트 다운스케일·가로 이음 처리 | 자체 제작물 |
| 예전 코드 캐릭터 리그 (`js/moves.js`·`js/gfx.js`) | 절차적 스켈레톤 도트, 직접 제작 (지금은 위치 계산용, `spr` 없는 적 대비용) | 자체 제작 |
| 타격 이펙트 그림 (`assets/fx-*.png`: 손 충격 고리, 발 충격, 큰 타격 별, 마무리 방사, KO 폭발, 먼지) | **PixelLab**으로 생성한 정지 그림(발·KO 그림은 배경 제거 후 사용)을 `game.js`·`main.js` 에서 코드로 키우고 돌리고 흐리게 연출 | 이 프로젝트 자체 제작물 |
| 화면 조작 버튼 그림 (`assets/btn-punch·kick·dodge·dpad·pause.png`) | **PixelLab**으로 생성한 정지 그림(배경 투명). 손/발/회피 글자는 그림 위에 코드(HTML/CSS)로 얹고, 누름 표시(어둡게·0.94배, 십자키 팔 호박색 덧칠)도 CSS로 처리 | 이 프로젝트 자체 제작물 |
| 파편·충격 고리·속도선 | `js/main.js` 코드로 생성 | 자체 제작 |
| 효과음·배경음악 (`assets/audio/`) | OpenGameArt.org 의 CC0 작품(qubodup, artisticdude, rubberduck, wobbleboxx, Listener, Kenney, tricksntraps) — 파일별 출처 URL·작가는 `assets/audio/CREDITS.md` | CC0 (퍼블릭 도메인) |
| 보스 포효·"GO!" 소리, 파일 로딩 실패 시 대체음 | `js/audio.js` WebAudio 합성, 직접 제작 | 자체 제작 |
| 글꼴 Jua (Sandoll) / Bricolage Grotesque | Google Fonts | SIL Open Font License 1.1 |

## 서드파티 캐릭터 스프라이트에 대해
v3 작업 중 CC0 도트 격투 캐릭터 팩을 조사했지만, 이 게임이 필요한 동작(손·발 5연타, 피격, 다운, 기상, 여러 적 종류, 보스)을 한 화풍으로 모두 갖춘 팩이 없어 **채택하지 않았습니다.** 그래서 이 저장소에는 제3자 스프라이트가 하나도 들어 있지 않습니다. 검토한 CC0 후보(참고용, 미사용):

- Universal Prototype for Scrolling Beat'em Up — Puffolotti — https://opengameart.org/content/universal-prototype-for-scrolling-beat-em-up-0 — CC0
- Beat 'em up graphics pack (Punching Queen) — Chewbatrij — https://opengameart.org/content/beat-em-up-graphics-pack — CC0
- Business of Rage character (beat'em up 2D) — DidiGameB — https://opengameart.org/content/business-of-rage-characeter-beatemup-2d — CC0
- Pixel Puncher sprites — MindChamber — https://opengameart.org/content/pixel-puncher-sprites — CC0
- Sprite sheet sidescroller cycles (SumoHulk) — Eris — https://opengameart.org/content/sprite-sheet-sidescoller-cycles — CC0

나중에 CC0 스프라이트를 쓰게 되면 이 표에 출처 URL · 작가 · 라이선스를 반드시 추가하세요.

## 타격감·적 AI 참고
- 타격감(히트스톱·번쩍임·흔들림)과 적 AI(공격 토큰·예고·쉬는 시간) 설계는 MengTo/Skills (MIT 라이선스)의 pixel-game, tune-enemy-ai, design-action-combat, design-game-encounters 지침의 아이디어를 참고했어요. 코드는 복사하지 않고 이 게임에 맞게 새로 썼어요.
