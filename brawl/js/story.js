/* 잠룡전설 - 이야기(장) 데이터. 새 장은 B.defineChapter({...}) 를 하나 더 부르면 돼요. (형식 설명: README.md · 본문: STORY.md)
   장 하나 = 무대(배경 세트) + 웨이브 목록 + 보스 + 시작/끝 컷신. 엔진(game.js)은 이 데이터만 읽어요. */
(function (B) {
  "use strict";
  B.story = B.story || {};
  var chapters = B.story.chapters = [];
  /* def: { id, title, stageName, art, intro[], outro[], waves[], boss{}, clearLine } */
  B.defineChapter = function (def) {
    for (var i = 0; i < chapters.length; i++) if (chapters[i].id === def.id) { chapters[i] = def; return def; }
    chapters.push(def); chapters.sort(function (a, b) { return a.id - b.id; });
    return def;
  };
  B.story.get = function (id) {
    for (var i = 0; i < chapters.length; i++) if (chapters[i].id === id) return chapters[i];
    return chapters[0];
  };
  B.story.next = function (id) {
    for (var i = 0; i < chapters.length; i++) if (chapters[i].id === id) return chapters[i + 1] || null;
    return null;
  };

  /* ===== 1장 · 폐차장 =====
     컷신 한 칸(panel): { who: "말하는 사람", text: "대사", cap: true(자막·내레이션: 이름표 없이 가운데), show: "boss"(이 칸부터 간부가 보임), tease: true(다음 이야기 예고 칸) } */
  B.defineChapter({
    id: 1,
    title: "1장",
    stageName: "1장 · 폐차장",
    art: "yard",                                  // art/yard-*.png 배경 세트 (gfx.js ART_SETS)
    intro: [
      { cap: true, text: "새벽 두 시. 도시 끝, 폐차장." },
      { who: "훈", text: "오늘로 끝낸다. 이 바닥도, 조직도." },
      { cap: true, text: "조직을 나가는 길은 하나. 조직 보스에게 도전해 이기는 것. 그 전에 간부 둘을 꺾어야 한다. 백상어, 그리고 불곰." },
      { who: "백상어", text: "보스한테 도전하겠다고? 웃기지 마, 훈. 보스 얼굴 보기 전에 여기서 끝이다.", show: "boss" },
      { who: "훈", text: "보내 달라고 안 해. 뚫고 나가는 거야." }
    ],
    waves: [                                       // spawns: [적 종류, "L"|"R"(나오는 쪽), 나오는 시간(틱)]
      { spawns: [["thug", "R", 0], ["thug", "L", 40], ["thug", "R", 110], ["thug", "L", 170], ["thug", "R", 240], ["thug", "L", 300]] },
      { spawns: [["thug", "R", 0], ["brute", "L", 50], ["thug", "R", 120], ["thug", "L", 180], ["thug", "R", 250], ["thug", "L", 320]], drop: true },
      { spawns: [["brute", "R", 0], ["thug", "L", 40], ["thug", "R", 110], ["thug", "L", 170], ["brute", "R", 240], ["thug", "L", 300], ["thug", "R", 360]], drop: true },
      { spawns: [["thug", "R", 0], ["brute", "L", 40], ["thug", "L", 100], ["thug", "R", 160], ["brute", "R", 230], ["thug", "L", 290], ["thug", "R", 350]], drop: true },
      { spawns: [["boss", "R", 70]], boss: true }
    ],
    boss: { name: "백상어", warn: "경고! 간부 백상어", rage: "백상어가 몰아붙인다!", clear: "간부 백상어를 쓰러뜨렸어요" },
    outro: [
      { who: "훈", text: "…하나 끝났다. 남은 간부는 하나." },
      { cap: true, text: "간부 불곰. 훈이 친형처럼 따르던 사람이다." },
      { cap: true, tease: true, text: "다음 이야기 · 2장 골목길", sub: "어둠 속에서, 낯익은 발소리가 길을 막는다. 간부 불곰." }
    ]
  });
})(window.B = window.B || {});
