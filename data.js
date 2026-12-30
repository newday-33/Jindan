/* =========================================================
   영어 진단평가 문항 데이터 (3~6학년, 학년별 18문항, 약 20분)
   듣기 L 5 · 읽기 R 5 · 쓰기 W 5 · 말하기 S 3   /   네 영역 각 25점

   std  : 근거가 되는 성취기준 (아래 STANDARDS). 이해 영역(01)은 듣기·읽기, 표현 영역(02)은 쓰기·말하기
   lv   : 1 기초  2 기본  3 도전
   type : choice 고르기 · order 조각 놓기(n 이 있으면 조각 중 n 개만 씀) · type 직접 쓰기 · speak 말하기
   opts : ★ 정답을 항상 맨 앞에 씁니다. 화면과 인쇄물에서는 섞여 나옵니다.
   ans  : order/type 의 정답 (type 은 인정 답안 여러 개). exact:true 이면 대소문자·문장 부호까지 봅니다.
   say  : 들려줄 말. "A: ..." "B: ..." 처럼 쓰면 목소리를 나누어 읽습니다.
   말하기: sec 녹음 최대 초 · model 예시 답 · rub 채점 기준(3·2·1·0점 순서)

   ※ 순서(듣기→읽기→쓰기→말하기)와 개수는 바꾸지 마세요. 문항 내용은 자유롭게 고쳐도 됩니다.
   ※ 평가를 시작한 뒤에는 고치지 마세요. 이미 낸 답과 문항이 어긋납니다.
   ========================================================= */

/* 2022 개정 영어과 교육과정(교육부 고시 제2022-33호) 초등 성취기준.
   문장은 경기도교육청 자료에서 옮겼습니다:
   3~4학년군 「2025 원어민 영어보조교사(NET) 수업도움자료」, 5~6학년군 「초등 깊이있는 수업 프레임워크 부록」 */
const STANDARDS = {
  "4영01-01": "알파벳과 쉽고 간단한 단어의 소리를 듣고 식별한다.",
  "4영01-02": "알파벳 대소문자를 식별하여 읽는다.",
  "4영01-03": "쉽고 간단한 단어, 어구, 문장을 듣고 강세, 리듬, 억양을 식별한다.",
  "4영01-04": "소리와 철자의 관계를 이해하며 쉽고 간단한 단어, 어구, 문장을 소리 내어 읽는다.",
  "4영01-05": "쉽고 간단한 단어, 어구, 문장의 의미를 이해한다.",
  "4영01-06": "자기 주변 주제에 관한 담화의 주요 정보를 파악한다.",
  "4영01-07": "적절한 전략을 활용하여 담화나 문장을 듣거나 읽는다.",
  "4영01-08": "다양한 매체로 표현된 담화나 문장을 흥미를 가지고 듣거나 읽는다.",
  "4영01-09": "시, 노래, 이야기를 공감하며 듣는다.",
  "4영01-10": "자기 주변 주제나 문화에 관한 담화나 문장을 존중의 태도로 듣거나 읽는다.",
  "4영02-01": "쉽고 간단한 단어, 어구, 문장을 강세, 리듬, 억양에 맞게 따라 말한다.",
  "4영02-02": "알파벳 대소문자를 구별하여 쓴다.",
  "4영02-03": "소리와 철자의 관계를 바탕으로 쉽고 간단한 단어를 쓴다.",
  "4영02-04": "실물, 그림, 동작 등을 보고 쉽고 간단한 문장으로 말하거나 단어나 어구를 쓴다.",
  "4영02-05": "자신, 주변 사람이나 사물의 소개나 묘사를 쉽고 간단한 문장으로 말하거나 보고 쓴다.",
  "4영02-06": "행동 지시를 쉽고 간단한 문장으로 말하거나 보고 쓴다.",
  "4영02-07": "자신의 감정을 쉽고 간단한 문장으로 말하거나 보고 쓴다.",
  "4영02-08": "자기 주변 주제에 관한 담화의 주요 정보를 묻거나 답한다.",
  "4영02-09": "적절한 매체나 전략을 활용하여 창의적으로 의미를 표현한다.",
  "4영02-10": "의사소통 활동에 흥미와 자신감을 가지고 대화 예절을 지키며 참여한다.",
  "6영01-01": "간단한 단어, 어구, 문장을 듣고 강세, 리듬, 억양을 식별한다.",
  "6영01-02": "간단한 단어, 어구, 문장을 강세, 리듬, 억양에 맞게 소리 내어 읽는다.",
  "6영01-03": "간단한 단어, 어구, 문장의 의미를 이해한다.",
  "6영01-04": "일상생활 주제에 관한 담화나 글의 세부 정보를 파악한다.",
  "6영01-05": "일상생활 주제에 관한 담화나 글의 중심 내용을 파악한다.",
  "6영01-06": "일상생활 주제에 관한 담화나 글에서 일이나 사건의 순서를 파악한다.",
  "6영01-07": "적절한 전략을 활용하여 일상생활 주제에 관한 담화나 글을 듣거나 읽는다.",
  "6영01-08": "다양한 매체로 표현된 담화나 글을 흥미와 자신감을 가지고 듣거나 읽는다.",
  "6영01-09": "시, 노래, 이야기를 공감하며 듣거나 읽는다.",
  "6영01-10": "일상생활 주제나 문화에 관한 담화나 글을 포용의 태도로 듣거나 읽는다.",
  "6영02-01": "간단한 단어, 어구, 문장을 강세, 리듬, 억양에 맞게 말한다.",
  "6영02-02": "실물, 그림, 동작 등을 보고 간단한 단어, 어구, 문장으로 말하거나 쓴다.",
  "6영02-03": "알파벳 대소문자와 문장 부호를 문장에서 바르게 사용한다.",
  "6영02-04": "주변 사람이나 사물을 간단한 문장으로 소개하거나 묘사한다.",
  "6영02-05": "주변 장소나 위치, 행동 순서나 방법을 간단한 문장으로 설명한다.",
  "6영02-06": "자신의 감정이나 의견, 경험이나 계획을 간단한 문장으로 표현한다.",
  "6영02-07": "일상생활 주제에 관한 담화나 글의 세부 정보를 간단한 문장으로 묻거나 답한다.",
  "6영02-08": "예시문을 참고하여 목적에 맞는 간단한 글을 쓴다.",
  "6영02-09": "적절한 매체와 전략을 활용하여 창의적으로 의미를 생성하고 표현한다.",
  "6영02-10": "의사소통 활동에 흥미와 자신감을 가지고 참여하여 협력적으로 수행한다.",
};

const ECHO = ["끝까지 또렷하게, 강세와 억양을 살려 말함", "끝까지 말하나 한두 낱말이 빠지거나 억양이 어색함", "일부 낱말만 말함", "말하지 않거나 알아듣기 어려움"];

const TESTS = {
  3: {
    basis: "학교 영어를 처음 배우는 학년입니다. 3~4학년군 성취기준의 출발점(알파벳, 소리, 쉬운 낱말)을 어디까지 할 수 있는지 봅니다. 아직 배우지 않은 내용이므로 점수가 낮은 것은 자연스럽습니다.",
    items: [
      { area:"L", lv:1, std:"4영01-01", skill:"알파벳 소리 듣기", type:"choice", q:"잘 듣고, 알맞은 알파벳을 고르세요.", say:["S"], opts:["S", "A", "K", "T"] },
      { area:"L", lv:1, std:"4영01-05", skill:"낱말 듣기", type:"choice", q:"잘 듣고, 알맞은 그림을 고르세요.", say:["apple"], opts:["🍎", "🍌", "🍇", "🍞"] },
      { area:"L", lv:2, std:"4영01-01", skill:"낱말의 첫소리 듣기", type:"choice", q:"잘 듣고, 낱말의 첫소리에 맞는 알파벳을 고르세요.", say:["moon"], opts:["m", "s", "t", "k"] },
      { area:"L", lv:2, std:"4영01-05", skill:"지시하는 말 듣기", type:"choice", q:"잘 듣고, 무엇을 하라는 말인지 고르세요.", say:["Sit down, please."], opts:["앉으세요", "일어서세요", "문을 여세요", "조용히 하세요"] },
      { area:"L", lv:3, std:"4영01-06", skill:"대화의 정보 파악", type:"choice", q:"대화를 듣고, B가 좋아하는 것을 고르세요.", say:["A: Do you like milk?", "B: No, I don't. I like pizza."], opts:["🍕", "🥛", "🍌", "🥕"] },
      { area:"R", lv:1, std:"4영01-02", skill:"대소문자 식별", type:"choice", q:"대문자와 짝이 되는 소문자를 고르세요.", text:"G", opts:["g", "q", "y", "c"] },
      { area:"R", lv:1, std:"4영01-02", skill:"대소문자 식별", type:"choice", q:"소문자와 짝이 되는 대문자를 고르세요.", text:"b", opts:["B", "D", "P", "R"] },
      { area:"R", lv:2, std:"4영01-04", skill:"소리와 철자의 관계", type:"choice", q:"그림의 영어 낱말은 어떤 글자로 시작할까요?", pic:"🐱", opts:["c", "m", "t", "s"] },
      { area:"R", lv:2, std:"4영01-05", skill:"낱말 읽기", type:"choice", q:"낱말을 읽고, 알맞은 그림을 고르세요.", text:"sun", opts:["☀️", "🌙", "⭐", "☁️"] },
      { area:"R", lv:3, std:"4영01-05", skill:"문장 읽기", type:"choice", q:"문장을 읽고, 알맞은 그림을 고르세요.", text:"I am happy.", opts:["😀", "😢", "😡", "😴"] },
      { area:"W", lv:1, std:"4영02-02", skill:"소문자로 쓰기", type:"order", q:"아래 글자를 모두 소문자로 바꾸어 놓으세요.", text:"CAT", n:3, tiles:["T", "a", "c", "A", "t", "C"], ans:"cat" },
      { area:"W", lv:1, std:"4영02-02", skill:"대문자로 쓰기", type:"order", q:"아래 글자를 모두 대문자로 바꾸어 놓으세요.", text:"bed", n:3, tiles:["e", "D", "B", "d", "E", "b"], ans:"BED" },
      { area:"W", lv:2, std:"4영02-03", skill:"낱말 완성하기", type:"choice", q:"그림에 맞게 빈칸에 들어갈 글자를 고르세요.", pic:"🐷", text:"p __ g", opts:["i", "a", "o", "e"] },
      { area:"W", lv:2, std:"4영02-03", skill:"낱말 쓰기", type:"order", q:"그림에 맞는 낱말이 되도록 글자 3개를 골라 놓으세요.", pic:"🐶", n:3, tiles:["g", "b", "o", "d"], ans:"dog" },
      { area:"W", lv:3, std:"4영02-05", skill:"문장 보고 쓰기", type:"order", q:"보기를 보고, 그림에 맞는 문장을 만드세요.", pic:"🍎", text:"보기: I like pizza.", n:3, tiles:["apples.", "I", "bananas.", "like"], ans:"I like apples." },
      { area:"S", lv:1, std:"4영02-01", skill:"듣고 따라 말하기", type:"speak", q:"잘 듣고, 똑같이 따라 말하세요.", say:["Good morning!"], sec:8, model:"Good morning!", rub:ECHO },
      { area:"S", lv:2, std:"4영02-04", skill:"그림 보고 말하기", type:"speak", q:"질문을 듣고, 그림을 보며 영어로 답하세요.", say:["What's this?"], pic:"🐶", sec:12, model:"It's a dog.", rub:["문장으로 알맞게 답함 (It's a dog.)", "낱말로 알맞게 답함 (dog)", "관련 있는 말을 하거나 우리말로 답함", "답하지 않음"] },
      { area:"S", lv:3, std:"4영02-05", skill:"자기 소개하기", type:"speak", q:"인사와 질문을 듣고, 내 이름을 넣어 영어로 답하세요.", say:["Hello! What's your name?"], sec:15, model:"Hello! My name is Minho. / I'm Minho.", rub:["인사나 문장을 써서 이름을 말함", "이름만 말함", "인사만 하거나 우리말로 답함", "답하지 않음"] }
    ]
  },
  4: {
    basis: "3학년에서 배운 내용을 중심으로 3~4학년군 성취기준의 중간 도달 정도를 봅니다.",
    items: [
      { area:"L", lv:1, std:"4영01-01", skill:"낱말의 첫소리 듣기", type:"choice", q:"잘 듣고, 낱말의 첫소리에 맞는 알파벳을 고르세요.", say:["desk"], opts:["d", "s", "m", "t"] },
      { area:"L", lv:1, std:"4영01-05", skill:"문장 듣기", type:"choice", q:"잘 듣고, 알맞은 그림을 고르세요.", say:["It's a pencil."], opts:["✏️", "📖", "✂️", "🪑"] },
      { area:"L", lv:2, std:"4영01-05", skill:"지시하는 말 듣기", type:"choice", q:"잘 듣고, 무엇을 하라는 말인지 고르세요.", say:["Open the door, please."], opts:["문을 여세요", "문을 닫으세요", "책을 펴세요", "손을 씻으세요"] },
      { area:"L", lv:2, std:"4영01-06", skill:"대화의 정보 파악 (수)", type:"choice", q:"대화를 듣고, 알맞은 그림을 고르세요.", say:["A: How many cows?", "B: Four cows."], opts:["🐮🐮🐮🐮", "🐮🐮🐮🐮🐮", "🐷🐷🐷🐷", "🐮🐮"] },
      { area:"L", lv:3, std:"4영01-06", skill:"대화의 정보 파악", type:"choice", q:"대화를 듣고, 알맞은 것을 고르세요.", say:["A: Is this your bag?", "B: No, it isn't. My bag is red."], opts:["B의 가방은 빨간색이다.", "이 가방은 B의 것이다.", "B의 가방은 파란색이다.", "B는 가방이 없다."] },
      { area:"R", lv:1, std:"4영01-02", skill:"대소문자 식별", type:"choice", q:"대문자와 짝이 되는 소문자를 고르세요.", text:"Q", opts:["q", "p", "g", "d"] },
      { area:"R", lv:1, std:"4영01-05", skill:"낱말 읽기", type:"choice", q:"낱말을 읽고, 알맞은 그림을 고르세요.", text:"milk", opts:["🥛", "🍞", "🥚", "🍎"] },
      { area:"R", lv:2, std:"4영01-04", skill:"소리와 철자의 관계", type:"choice", q:"이 낱말과 첫소리가 같은 낱말을 고르세요.", text:"book", opts:["ball", "dog", "pig", "cup"] },
      { area:"R", lv:2, std:"4영01-05", skill:"문장 읽기", type:"choice", q:"글을 읽고, 알맞은 그림을 고르세요.", text:"It is not a cat.\nIt is a rabbit.", opts:["🐰", "🐱", "🐶", "🐻"] },
      { area:"R", lv:3, std:"4영01-05", skill:"문장 읽기", type:"choice", q:"문장을 읽고, 알맞은 그림을 고르세요.", text:"I have three pencils and one book.", opts:["✏️✏️✏️📕", "✏️📕📕📕", "✏️✏️📕", "✏️✏️✏️📕📕"] },
      { area:"W", lv:1, std:"4영02-02", skill:"소문자로 쓰기", type:"order", q:"아래 글자를 모두 소문자로 바꾸어 놓으세요.", text:"FROG", n:4, tiles:["R", "g", "f", "o", "G", "r", "F"], ans:"frog" },
      { area:"W", lv:2, std:"4영02-03", skill:"낱말 완성하기", type:"choice", q:"그림에 맞게 빈칸에 들어갈 글자를 고르세요.", pic:"🐱", text:"c __ t", opts:["a", "i", "o", "u"] },
      { area:"W", lv:2, std:"4영02-03", skill:"낱말 쓰기", type:"order", q:"그림에 맞는 낱말이 되도록 글자 3개를 골라 놓으세요.", pic:"🐷", n:3, tiles:["g", "q", "i", "p"], ans:"pig" },
      { area:"W", lv:2, std:"4영02-04", skill:"그림 보고 어구 쓰기", type:"order", q:"그림에 맞는 말이 되도록 조각 2개를 골라 놓으세요.", pic:"🍎🍎", n:2, tiles:["dogs", "apples", "two", "three"], ans:"two apples" },
      { area:"W", lv:3, std:"4영02-06", skill:"행동 지시 보고 쓰기", type:"order", q:"보기를 보고, ‘문을 닫으세요.’가 되도록 조각 3개를 골라 놓으세요.", text:"보기: Open the window.", n:3, tiles:["door.", "Open", "the", "Close"], ans:"Close the door." },
      { area:"S", lv:1, std:"4영02-01", skill:"듣고 따라 말하기", type:"speak", q:"잘 듣고, 똑같이 따라 말하세요.", say:["I like ice cream."], sec:10, model:"I like ice cream.", rub:ECHO },
      { area:"S", lv:2, std:"4영02-04", skill:"그림 보고 말하기", type:"speak", q:"질문을 듣고, 그림을 보며 영어로 답하세요.", say:["What's this? What color is it?"], pic:"🍌", sec:15, model:"It's a banana. It's yellow.", rub:["이름과 색깔을 모두 알맞게 말함", "둘 중 하나를 알맞게 말함", "관련 있는 낱말을 말하거나 우리말로 답함", "답하지 않음"] },
      { area:"S", lv:3, std:"4영02-08", skill:"묻는 말에 답하기", type:"speak", q:"질문 두 개를 듣고, 나에 대해 영어로 답하세요.", say:["How old are you? What do you like?"], sec:20, model:"I'm ten years old. I like soccer.", rub:["두 질문에 모두 알맞게 답함", "한 질문에 알맞게 답함", "관련 있는 낱말을 말하거나 우리말로 답함", "답하지 않음"] }
    ]
  },
  5: {
    basis: "3~4학년군을 마친 학년이므로 3~4학년군 성취기준에 얼마나 도달했는지를 봅니다. 듣기·읽기·쓰기의 도전 문항 3개는 5~6학년군 성취기준에서 냈습니다.",
    items: [
      { area:"L", lv:1, std:"4영01-05", skill:"금지하는 말 듣기", type:"choice", q:"잘 듣고, 알맞은 뜻을 고르세요.", say:["Don't run."], opts:["뛰지 마세요.", "먹지 마세요.", "만지지 마세요.", "빨리 뛰세요."] },
      { area:"L", lv:1, std:"4영01-06", skill:"대화의 정보 파악 (가격)", type:"choice", q:"대화를 듣고, 가격을 고르세요.", say:["A: How much is it?", "B: It's two thousand won."], opts:["2,000원", "3,000원", "200원", "20,000원"] },
      { area:"L", lv:2, std:"4영01-06", skill:"대화의 정보 파악 (시각)", type:"choice", q:"대화를 듣고, 지금 몇 시인지 고르세요.", say:["A: What time is it?", "B: It's seven thirty."], opts:["7:30", "7:13", "6:30", "11:30"] },
      { area:"L", lv:2, std:"4영01-06", skill:"대화의 정보 파악", type:"choice", q:"대화를 듣고, 이 우산이 누구의 것인지 고르세요.", say:["A: Anna, is this your umbrella?", "B: No, it isn't. It's Tom's. My umbrella is blue."], opts:["Tom", "Anna", "Anna의 동생", "선생님"] },
      { area:"L", lv:3, std:"6영01-04", skill:"세부 정보 파악 (까닭)", type:"choice", q:"대화를 듣고, B가 함께 갈 수 없는 까닭을 고르세요.", say:["A: Let's go swimming today.", "B: Sorry, I can't. I have a cold.", "A: Oh, that's too bad."], opts:["감기에 걸려서", "숙제가 많아서", "수영을 못 해서", "날씨가 추워서"] },
      { area:"R", lv:1, std:"4영01-05", skill:"문장 읽기", type:"choice", q:"문장을 읽고, 알맞은 그림을 고르세요.", text:"She is my grandmother.", opts:["👵", "👴", "👧", "👨"] },
      { area:"R", lv:2, std:"4영01-04", skill:"소리와 철자의 관계", type:"choice", q:"이 낱말의 a와 같은 소리가 나는 a가 있는 낱말을 고르세요.", text:"cake", opts:["name", "cat", "car", "map"] },
      { area:"R", lv:2, std:"4영01-05", skill:"문장 읽기 (위치)", type:"choice", q:"문장을 읽고, 공이 있는 곳을 고르세요.", text:"The ball is under the table.", opts:["탁자 아래", "탁자 위", "탁자 옆 상자 안", "의자 아래"] },
      { area:"R", lv:2, std:"4영01-05", skill:"묻고 답하는 문장 읽기", type:"choice", q:"빈칸에 알맞은 대답을 고르세요.", text:"A: What time is it?\nB: ____________", opts:["It's ten o'clock.", "It's ten dollars.", "It's Sunday.", "It's my watch."] },
      { area:"R", lv:3, std:"6영01-04", skill:"글의 세부 정보 파악", type:"choice", q:"글을 읽고, 진수가 지금 하는 일을 고르세요.", text:"This is my friend, Jinsu.\nHe likes soccer and music.\nHe is in the music room now.\nHe is playing the piano.", opts:["피아노 치기", "축구하기", "음악실 청소하기", "노래 듣기"] },
      { area:"W", lv:1, std:"4영02-02", skill:"소문자로 쓰기", type:"order", q:"아래 글자를 모두 소문자로 바꾸어 놓으세요.", text:"BIRD", n:4, tiles:["D", "r", "b", "i", "B", "d", "R"], ans:"bird" },
      { area:"W", lv:2, std:"4영02-03", skill:"소리 듣고 낱말 쓰기", type:"type", q:"잘 듣고, 낱말을 쓰세요.", hint:"뜻: 책상", say:["desk"], ans:["desk"] },
      { area:"W", lv:2, std:"4영02-04", skill:"그림 보고 어구 쓰기", type:"order", q:"그림에 맞는 말이 되도록 조각 2개를 골라 놓으세요.", pic:"📕📕📕", n:2, tiles:["book", "books", "two", "three"], ans:"three books" },
      { area:"W", lv:2, std:"4영02-05", skill:"사람 소개 보고 쓰기", type:"order", q:"보기를 보고, ‘그는 내 친구예요.’가 되도록 조각 4개를 골라 놓으세요.", text:"보기: She is my sister.", n:4, tiles:["my", "She", "is", "friend.", "He"], ans:"He is my friend." },
      { area:"W", lv:3, std:"6영02-03", skill:"대소문자와 문장 부호", type:"type", q:"대문자와 문장 부호를 넣어 문장을 바르게 고쳐 쓰세요.", text:"where is my bag", exact:true, ans:["Where is my bag?"] },
      { area:"S", lv:1, std:"4영02-01", skill:"듣고 따라 말하기", type:"speak", q:"잘 듣고, 묻는 느낌을 살려 똑같이 따라 말하세요.", say:["Is this your umbrella?"], sec:10, model:"Is this your umbrella?", rub:ECHO },
      { area:"S", lv:2, std:"4영02-04", skill:"그림 보고 말하기", type:"speak", q:"질문을 듣고, 그림을 보며 영어로 답하세요.", say:["What is she doing?"], pic:"🏊‍♀️", sec:15, model:"She is swimming.", rub:["문장으로 알맞게 답함 (She is swimming.)", "낱말이나 어구로 답함 (swimming)", "관련 있는 낱말을 말하거나 우리말로 답함", "답하지 않음"] },
      { area:"S", lv:3, std:"4영02-05", skill:"주변 사람 소개하기", type:"speak", q:"가족이나 친구 한 사람을 영어로 소개하세요. (이름, 생김새, 좋아하는 것 등)", say:["Tell me about your friend or family."], sec:20, model:"This is my friend, Jisu. She is tall. She likes music.", rub:["두 문장 이상으로 알맞게 소개함", "한 문장으로 소개함", "관련 있는 낱말만 말함", "말하지 않음"] }
    ]
  },
  6: {
    basis: "5학년에서 배운 내용을 중심으로 5~6학년군 성취기준의 중간 도달 정도를 봅니다.",
    items: [
      { area:"L", lv:1, std:"6영01-03", skill:"문장의 의미 이해", type:"choice", q:"잘 듣고, 알맞은 뜻을 고르세요.", say:["I have a headache."], opts:["머리가 아파요.", "배가 아파요.", "배가 고파요.", "모자가 있어요."] },
      { area:"L", lv:1, std:"6영01-04", skill:"세부 정보 파악 (과목)", type:"choice", q:"대화를 듣고, B가 가장 좋아하는 과목을 고르세요.", say:["A: What's your favorite subject?", "B: My favorite subject is science."], opts:["과학", "수학", "음악", "체육"] },
      { area:"L", lv:2, std:"6영01-04", skill:"세부 정보 파악 (시각)", type:"choice", q:"대화를 듣고, B가 일어나는 시각을 고르세요.", say:["A: What time do you get up?", "B: I get up at six forty."], opts:["6:40", "6:14", "7:40", "6:30"] },
      { area:"L", lv:2, std:"6영01-05", skill:"대화의 중심 내용 파악", type:"choice", q:"대화를 듣고, 무엇에 관해 이야기하는지 고르세요.", say:["A: What do you do on weekends?", "B: I play badminton with my dad. How about you?", "A: I read books at home."], opts:["주말에 하는 일", "좋아하는 음식", "도서관에 가는 길", "가족의 생김새"] },
      { area:"L", lv:3, std:"6영01-06", skill:"일의 순서 파악", type:"choice", q:"잘 듣고, 한 일을 순서대로 나타낸 것을 고르세요.", say:["On Saturday, I cleaned my room first.", "Then I went to the park.", "After that, I had dinner with my uncle."], opts:["방 청소 → 공원 → 저녁 식사", "공원 → 방 청소 → 저녁 식사", "저녁 식사 → 공원 → 방 청소", "방 청소 → 저녁 식사 → 공원"] },
      { area:"R", lv:1, std:"6영01-03", skill:"낱말의 의미 이해", type:"choice", q:"낱말을 읽고, 알맞은 뜻을 고르세요.", text:"library", opts:["도서관", "병원", "박물관", "은행"] },
      { area:"R", lv:2, std:"6영01-04", skill:"글의 세부 정보 파악", type:"choice", q:"글을 읽고, 민지가 다섯 시에 하는 일을 고르세요.", text:"Minji's Day\n7:00  I get up.\n7:30  I have breakfast.\n5:00  I walk my dog.\n10:00  I go to bed.", opts:["개 산책시키기", "아침 먹기", "일어나기", "잠자리에 들기"] },
      { area:"R", lv:2, std:"6영01-05", skill:"글의 중심 내용 파악", type:"choice", q:"글을 읽고, 이 글을 쓴 까닭을 고르세요.", text:"Join Our Music Club!\nWe sing and play the guitar.\nWe meet every Friday.\nCome and have fun with us!", opts:["동아리에 들어올 친구를 찾으려고", "음악회 날짜를 바꾸려고", "기타를 팔려고", "음악 숙제를 알려 주려고"] },
      { area:"R", lv:2, std:"6영01-04", skill:"글의 세부 정보 파악", type:"choice", q:"글을 읽고, 알맞은 것을 고르세요.", text:"I'm Leo. I'm from Brazil.\nMy favorite subject is P.E.\nI play soccer after school every Wednesday.\nI want to be a soccer player.", opts:["수요일 방과 후에 축구를 한다.", "날마다 축구를 한다.", "체육 선생님이 되고 싶어 한다.", "스페인에서 왔다."] },
      { area:"R", lv:3, std:"6영01-06", skill:"일의 순서 파악", type:"choice", q:"일기를 읽고, 글쓴이가 한 일을 순서대로 나타낸 것을 고르세요.", text:"Sunday, Rainy\nI made sandwiches with my mom.\nWe wanted to eat them in the park, but it rained.\nSo we ate them at home.\nThen we watched a movie.", opts:["샌드위치 만들기 → 집에서 먹기 → 영화 보기", "샌드위치 만들기 → 공원에서 먹기 → 영화 보기", "영화 보기 → 샌드위치 만들기 → 집에서 먹기", "공원에 가기 → 샌드위치 만들기 → 영화 보기"] },
      { area:"W", lv:1, std:"6영02-02", skill:"그림 보고 낱말 쓰기", type:"order", q:"그림에 맞는 낱말이 되도록 글자를 놓으세요.", pic:"🏫", tiles:["o", "s", "l", "c", "o", "h"], ans:"school" },
      { area:"W", lv:2, std:"6영02-02", skill:"그림 보고 낱말 쓰기", type:"type", q:"그림에 맞는 낱말을 영어로 쓰세요.", pic:"🚲", hint:"뜻: 자전거", ans:["bike", "bicycle", "a bike", "a bicycle"] },
      { area:"W", lv:2, std:"6영02-03", skill:"대소문자와 문장 부호", type:"type", q:"대문자와 문장 부호를 넣어 문장을 바르게 고쳐 쓰세요.", text:"what is your name", exact:true, ans:["What is your name?"] },
      { area:"W", lv:2, std:"6영02-06", skill:"경험을 문장으로 쓰기", type:"order", q:"‘나는 친구와 테니스를 쳤어요.’가 되도록 조각 5개를 골라 놓으세요.", n:5, tiles:["with", "tennis", "play", "my friend.", "I", "played"], ans:"I played tennis with my friend." },
      { area:"W", lv:3, std:"6영02-08", skill:"예시문 참고하여 쓰기", type:"type", q:"지수의 일기를 참고하여, ‘나는 동물원에 갔다.’를 영어 문장으로 써서 내 일기를 완성하세요.", text:"[지수의 일기]  Saturday, Sunny\nI went to the park. It was fun.\n\n[내 일기]  Sunday, Sunny\n____________ It was great.", ans:["i went to the zoo", "we went to the zoo", "i went to a zoo"] },
      { area:"S", lv:1, std:"6영02-01", skill:"강세·억양에 맞게 말하기", type:"speak", q:"잘 듣고, 강세와 억양을 살려 말하세요.", say:["What's your favorite subject?"], sec:10, model:"What's your favorite subject?", rub:ECHO },
      { area:"S", lv:2, std:"6영02-07", skill:"세부 정보 답하기", type:"speak", q:"질문 두 개를 듣고, 나에 대해 영어 문장으로 답하세요.", say:["What time do you get up? What do you do after school?"], sec:20, model:"I get up at seven. I play soccer after school.", rub:["두 질문에 모두 문장으로 알맞게 답함", "한 질문에 문장으로 답하거나 두 질문에 낱말로 답함", "관련 있는 낱말 하나만 말함", "답하지 않음"] },
      { area:"S", lv:3, std:"6영02-06", skill:"경험과 느낌 말하기", type:"speak", q:"지난 주말에 한 일과 느낌을 영어로 말하세요.", say:["What did you do last weekend? How was it?"], sec:25, model:"I went to the park with my family. It was fun.", rub:["한 일과 느낌을 모두 문장으로 말함", "한 일을 문장으로 말함 (시제가 조금 틀려도 됨)", "관련 있는 낱말만 말함", "말하지 않음"] }
    ]
  }
};

/* 점수에 들어가지 않는 마음 설문. 0~3 (왼쪽부터) */
const SURVEY = [
  { key:"흥미",   q:"나는 영어 시간이 기대돼요." },
  { key:"자신감", q:"나는 영어로 말할 때 틀려도 괜찮아요." },
  { key:"협력",   q:"나는 모둠에서 친구와 서로 돕는 것이 좋아요." }
];
const SURVEY_OPTS = ["아니에요", "별로예요", "그래요", "아주 그래요"];
const AREAS = { L:"듣기", R:"읽기", W:"쓰기", S:"말하기" };
const TIERS = { 1:"기초", 2:"기본", 3:"도전" };

if (typeof module !== "undefined") module.exports = { TESTS, STANDARDS, SURVEY, SURVEY_OPTS, AREAS, TIERS };
