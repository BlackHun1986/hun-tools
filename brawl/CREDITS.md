# 골목 난투 — 크레딧 / 라이선스

| 항목 | 출처 | 라이선스 |
|---|---|---|
| 배경 그림 (하늘·스카이라인·골목 파사드·바닥, `art/*.png`) | 이 프로젝트용으로 AI 이미지 생성(Grok Bot의 `generateImage`) 후 직접 후처리(크롭·팔레트 양자화·도트 격자 다운스케일·가로 이음새 처리). 외부 이미지·게임 스프라이트 사용 없음 | 이 프로젝트 자체 제작물 (BlackHun1986) |
| 캐릭터 (훈·불량배·쇠파이프·보스 등) | `js/moves.js`·`js/heroes.js`의 코드로 그리는 절차적 스켈레톤 도트 캐릭터, 직접 제작 | 자체 제작 |
| 타격 이펙트 (임팩트 버스트, 참격, 물보라, 속도선) | `js/fxart.js`·`js/main.js` 코드로 생성, 직접 제작 | 자체 제작 |
| 캐릭터 면 나누기·림라이트·코트 천 물리 (v4) | `js/gfx.js`·`js/game.js` 코드로 계산, 직접 제작 | 자체 제작 |
| 효과음·배경음 | `js/audio.js` WebAudio 합성, 직접 제작 | 자체 제작 |
| 글꼴 Jua (Sandoll) / Bricolage Grotesque | Google Fonts | SIL Open Font License 1.1 |

## 서드파티 캐릭터 스프라이트에 대해
v3 작업 중 CC0 도트 격투 캐릭터 팩을 조사했지만, 이 게임이 필요한 동작(손·발 5연타, 피격, 다운, 기상, 여러 적 종류, 보스)을 한 화풍으로 모두 갖춘 팩이 없어 **채택하지 않았습니다.** 그래서 이 저장소에는 제3자 스프라이트가 하나도 들어 있지 않습니다. 검토한 CC0 후보(참고용, 미사용):

- Universal Prototype for Scrolling Beat'em Up — Puffolotti — https://opengameart.org/content/universal-prototype-for-scrolling-beat-em-up-0 — CC0
- Beat 'em up graphics pack (Punching Queen) — Chewbatrij — https://opengameart.org/content/beat-em-up-graphics-pack — CC0
- Business of Rage character (beat'em up 2D) — DidiGameB — https://opengameart.org/content/business-of-rage-characeter-beatemup-2d — CC0
- Pixel Puncher sprites — MindChamber — https://opengameart.org/content/pixel-puncher-sprites — CC0
- Sprite sheet sidescroller cycles (SumoHulk) — Eris — https://opengameart.org/content/sprite-sheet-sidescoller-cycles — CC0

나중에 CC0 스프라이트를 쓰게 되면 이 표에 출처 URL · 작가 · 라이선스를 반드시 추가하세요.
