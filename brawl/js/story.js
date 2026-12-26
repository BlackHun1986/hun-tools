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
    bgm: "stage",                                 // 전투 배경음악 (js/audio.js TRACKS): 1장은 기존 곡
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

  /* ===== 2장 · 골목길 ===== */
  B.defineChapter({
    id: 2,
    title: "2장",
    stageName: "2장 · 골목길",
    art: "alley",                                 // art/sky·skyline·facade·ground.png 골목길 배경 세트
    bgm: "alley",                                 // 2장 전용 배경음악: 밤 골목 느낌의 단조 신스 (assets/audio/bgm/alley.*)
    thugs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],   // 기존 똘마니 10종 + 새 똘마니 4종(thug11~14: 삐뚤어진 유도·레슬러 선수)
    intro: [
      { cap: true, text: "밤의 골목길. 폐차장을 빠져나온 훈의 앞을, 좁고 어두운 길이 가로막는다." },
      { who: "훈", text: "…이 발소리. 설마." },
      { who: "불곰", text: "오랜만이구나, 훈아. 여기서부터는 한 발짝도 못 간다.", show: "boss" },
      { who: "훈", text: "형… 형까지 나를 막는 거야?" },
      { who: "불곰", text: "보스한테 가면 넌 끝장이야. 내가 악당이 돼서라도, 여기서 돌려보내마." },
      { who: "훈", text: "미안해, 형. 그래도 난 끝까지 갈 거야." }
    ],
    waves: [
      { spawns: [["thug", "R", 0], ["thug", "L", 40], ["thug", "R", 110], ["thug", "L", 170], ["thug", "R", 240], ["thug", "L", 300]] },
      { spawns: [["thug", "R", 0], ["thug", "L", 50], ["brute", "R", 120], ["thug", "L", 180], ["thug", "R", 250], ["thug", "L", 320]], drop: true },
      { spawns: [["brute", "R", 0], ["thug", "L", 40], ["thug", "R", 110], ["thug", "L", 170], ["thug", "R", 240], ["brute", "L", 300], ["thug", "R", 360]], drop: true },
      { spawns: [["thug", "R", 0], ["thug", "L", 40], ["brute", "R", 100], ["thug", "L", 160], ["thug", "R", 230], ["thug", "L", 290], ["brute", "R", 350]], drop: true },
      { spawns: [["boss", "R", 70]], boss: true }
    ],
    boss: { type: "bulgom", name: "간부 불곰", warn: "경고! 간부 불곰", rage: "불곰이 몰아붙인다!", clear: "간부 불곰을 쓰러뜨렸어요" },
    outro: [
      { who: "불곰", text: "…많이 컸구나, 훈아. 형이 졌다." },
      { who: "훈", text: "형, 왜 이렇게까지 막았어." },
      { who: "불곰", text: "걱정돼서 그랬다. 보스는… 우리랑 달라. 그래도 네가 정한 길이라면, 끝까지 가 봐." },
      { cap: true, text: "골목 끝, 높이 솟은 회사 건물에 불이 하나 켜진다." },
      { cap: true, tease: true, text: "다음 이야기 · 3장 회사 건물", sub: "조직 보스에게 가는 길. 닫힌 문 뒤에서, 누군가 훈을 기다리고 있다." }
    ]
  });
  /* ===== 3장 · 회사 건물 ===== */
  B.defineChapter({
    id: 3,
    title: "3장",
    stageName: "3장 · 회사 건물",
    art: "office",                                // art/office-wall·office-ground.png 밤의 회사 로비 배경 세트
    bgm: "office",                                // 3장 전용 배경음악: 빠르고 차가운 밤 사무실 신스 (assets/audio/bgm/office.*)
    thugs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    intro: [
      { cap: true, text: "밤의 회사 건물. 유리문 너머, 불 켜진 로비가 조용히 훈을 맞는다." },
      { who: "훈", text: "여기까지 왔으면, 돌아갈 길은 없어." },
      { who: "비서실장", text: "거기까지입니다, 훈 씨. 보스께서는 아무나 뵐 수 있는 분이 아닙니다.", show: "boss" },
      { who: "훈", text: "비켜. 난 보스한테 직접 볼일이 있어." },
      { who: "비서실장", text: "보스께 가는 길은 제가 지킵니다. 도전은 여기서 끝내지요." },
      { who: "훈", text: "그럼, 직접 길을 열겠어." }
    ],
    waves: [
      { spawns: [["thug", "R", 0], ["thug", "L", 36], ["thug", "R", 100], ["thug", "L", 150], ["thug", "R", 210], ["thug", "L", 260], ["thug", "R", 310]] },
      { spawns: [["thug", "R", 0], ["thug", "L", 40], ["brute", "R", 100], ["thug", "L", 150], ["thug", "R", 210], ["thug", "L", 260], ["thug", "R", 320]], drop: true },
      { spawns: [["brute", "R", 0], ["thug", "L", 36], ["thug", "R", 90], ["thug", "L", 140], ["brute", "L", 200], ["thug", "R", 250], ["thug", "L", 300], ["thug", "R", 350]], drop: true },
      { spawns: [["thug", "R", 0], ["brute", "L", 36], ["thug", "L", 90], ["thug", "R", 140], ["brute", "R", 190], ["thug", "L", 240], ["brute", "L", 290], ["thug", "R", 340]], drop: true },
      { spawns: [["boss", "R", 70]], boss: true }
    ],
    boss: { type: "secretary", name: "비서실장", warn: "경고! 비서실장", rage: "비서실장이 몰아붙인다!", clear: "비서실장을 쓰러뜨렸어요" },
    outro: [
      { who: "비서실장", text: "…제법이군요. 하지만 보스께서는, 저와는 다릅니다." },
      { who: "훈", text: "그래도 끝까지 간다." },
      { who: "비서실장", text: "올라가 보십시오. 맨 위층에서… 기다리고 계실 겁니다." },
      { cap: true, text: "로비 끝, 엘리베이터 문이 소리 없이 열린다." },
      { cap: true, tease: true, text: "다음 이야기 · 4장", sub: "조직의 꼭대기. 마지막 문 뒤에서, 조직 보스가 훈을 기다리고 있다." }
    ]
  });

})(window.B = window.B || {});
