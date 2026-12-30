/* =========================================================
   영어 진단평가 문항 데이터 (3~6학년, 학년별 20문항)
   듣기 L 8 · 읽기 R 7 · 쓰기 W 5   /   문항당 5점, 100점 만점

   area : L 듣기, R 읽기, W 쓰기
   lv   : 1 기초(바탕 확인) 2 기본(지난 학년 핵심) 3 도전(상위 구분)
   type : choice 고르기 · order 조각 순서대로 놓기 · type 직접 쓰기
   opts : ★ 정답을 항상 맨 앞에 씁니다. 화면에서는 학생마다 섞여 나옵니다.
   ans  : order/type 의 정답 (type 은 인정 답안 여러 개)
   say  : 들려줄 말. "A: ..." "B: ..." 처럼 쓰면 목소리를 나누어 읽습니다.

   ※ 학년마다 정확히 20문항이어야 합니다(결과 코드가 20칸). 문항 내용은 자유롭게 고치세요.
   ※ 평가를 시작한 뒤에는 고치지 마세요. 이미 낸 답과 문항이 어긋납니다.
   ========================================================= */
const TESTS = {
  3: {
    basis: "학교 영어를 처음 배우는 학년이라 알파벳, 생활 속 낱말, 간단한 인사 경험을 확인합니다.",
    speak: ["Hello! What's your name?", "(🍎 그림을 가리키며) What's this?", "Do you like pizza?"],
    items: [
      { area:"L", lv:1, skill:"낱말 듣기", type:"choice", q:"잘 듣고, 알맞은 그림을 고르세요.", say:["apple"], opts:["🍎","🍌","🍇","🍞"] },
      { area:"L", lv:1, skill:"낱말 듣기", type:"choice", q:"잘 듣고, 알맞은 그림을 고르세요.", say:["dog"], opts:["🐶","🐱","🐰","🐷"] },
      { area:"L", lv:1, skill:"알파벳 듣기", type:"choice", q:"잘 듣고, 알맞은 알파벳을 고르세요.", say:["S"], opts:["S","A","K","T"] },
      { area:"L", lv:2, skill:"인사말 이해", type:"choice", q:"잘 듣고, 언제 하는 말인지 고르세요.", say:["Thank you!"], opts:["고마울 때","미안할 때","헤어질 때","처음 만났을 때"] },
      { area:"L", lv:2, skill:"수와 낱말 듣기", type:"choice", q:"잘 듣고, 알맞은 그림을 고르세요.", say:["three apples"], opts:["🍎🍎🍎","🍎🍎","🍌🍌🍌","🍎🍎🍎🍎🍎"] },
      { area:"L", lv:2, skill:"지시하는 말 이해", type:"choice", q:"잘 듣고, 무엇을 하라는 말인지 고르세요.", say:["Sit down, please."], opts:["앉으세요","일어서세요","문을 여세요","조용히 하세요"] },
      { area:"L", lv:3, skill:"좋아하는 것 듣기", type:"choice", q:"잘 듣고, 내용에 맞는 것을 고르세요.", say:["I like pizza. I don't like milk."], opts:["🍕 좋아요 · 🥛 싫어요","🍕 싫어요 · 🥛 좋아요","🍕 좋아요 · 🥛 좋아요","🍕 싫어요 · 🥛 싫어요"] },
      { area:"L", lv:3, skill:"대화 이해", type:"choice", q:"대화를 듣고, B가 할 수 있는 것을 고르세요.", say:["A: Can you swim?","B: No, I can't. But I can sing."], opts:["노래하기","수영하기","춤추기","달리기"] },
      { area:"R", lv:1, skill:"대문자·소문자 짝", type:"choice", q:"대문자와 짝이 되는 소문자를 고르세요.", text:"G", opts:["g","q","y","c"] },
      { area:"R", lv:1, skill:"대문자·소문자 짝", type:"choice", q:"소문자와 짝이 되는 대문자를 고르세요.", text:"b", opts:["B","D","P","R"] },
      { area:"R", lv:2, skill:"첫소리와 글자", type:"choice", q:"그림의 영어 낱말은 어떤 글자로 시작할까요?", pic:"🐱", opts:["c","m","t","s"] },
      { area:"R", lv:2, skill:"낱말 읽기", type:"choice", q:"낱말을 읽고, 알맞은 그림을 고르세요.", text:"sun", opts:["☀️","🌙","⭐","☁️"] },
      { area:"R", lv:2, skill:"낱말 읽기", type:"choice", q:"낱말을 읽고, 알맞은 그림을 고르세요.", text:"egg", opts:["🥚","🥛","🍕","🐟"] },
      { area:"R", lv:3, skill:"문장 읽기", type:"choice", q:"문장을 읽고, 알맞은 그림을 고르세요.", text:"I am happy.", opts:["😀","😢","😡","😴"] },
      { area:"R", lv:3, skill:"문장 읽기", type:"choice", q:"문장을 읽고, 알맞은 그림을 고르세요.", text:"I have two cats.", opts:["🐱🐱","🐱","🐶🐶","🐱🐱🐱"] },
      { area:"W", lv:1, skill:"알파벳 순서", type:"order", q:"알파벳 순서대로 놓으세요.", tiles:["C","A","D","B"], ans:"ABCD" },
      { area:"W", lv:1, skill:"알파벳 순서", type:"choice", q:"빈칸에 들어갈 알파벳을 고르세요.", text:"E  F  __  H", opts:["G","C","J","I"] },
      { area:"W", lv:2, skill:"낱말 완성", type:"choice", q:"그림에 맞게 빈칸에 들어갈 글자를 고르세요.", pic:"🐷", text:"p __ g", opts:["i","a","o","e"] },
      { area:"W", lv:2, skill:"낱말 쓰기", type:"order", q:"그림에 맞는 낱말이 되도록 글자를 놓으세요.", pic:"🐶", tiles:["g","d","o"], ans:"dog" },
      { area:"W", lv:3, skill:"문장 만들기", type:"order", q:"‘나는 사과를 좋아해요.’가 되도록 놓으세요.", tiles:["apples.","I","like"], ans:"I like apples." }
    ]
  },
  4: {
    basis: "3학년에서 배운 인사, 물건 이름, 색깔, 수, 나이, 좋아하는 것, 할 수 있는 것을 확인합니다.",
    speak: ["How old are you?", "(연필을 들고) What's this? What color is it?", "Can you swim? What can you do?"],
    items: [
      { area:"L", lv:1, skill:"물건 이름 듣기", type:"choice", q:"잘 듣고, 알맞은 그림을 고르세요.", say:["It's a pencil."], opts:["✏️","📖","✂️","🪑"] },
      { area:"L", lv:1, skill:"지시하는 말 이해", type:"choice", q:"잘 듣고, 무엇을 하라는 말인지 고르세요.", say:["Open the door, please."], opts:["문을 여세요","문을 닫으세요","책을 펴세요","손을 씻으세요"] },
      { area:"L", lv:2, skill:"수 묻고 답하기", type:"choice", q:"대화를 듣고, 알맞은 그림을 고르세요.", say:["A: How many cows?","B: Four cows."], opts:["🐮🐮🐮🐮","🐮🐮🐮🐮🐮","🐷🐷🐷🐷","🐮🐮"] },
      { area:"L", lv:2, skill:"색깔 묻고 답하기", type:"choice", q:"대화를 듣고, 무슨 색인지 고르세요.", say:["A: What color is it?","B: It's yellow."], opts:["노란색","파란색","초록색","빨간색"] },
      { area:"L", lv:2, skill:"좋아하는 것 듣기", type:"choice", q:"대화를 듣고, B가 좋아하는 것을 고르세요.", say:["A: Do you like carrots?","B: No, I don't. I like grapes."], opts:["🍇","🥕","🍎","🍌"] },
      { area:"L", lv:2, skill:"나이 묻고 답하기", type:"choice", q:"대화를 듣고, B의 나이를 고르세요.", say:["A: How old are you?","B: I'm nine years old."], opts:["아홉 살","여덟 살","열 살","다섯 살"] },
      { area:"L", lv:3, skill:"알맞게 대답하기", type:"choice", q:"질문을 듣고, 알맞은 대답을 고르세요.", say:["Can you skate?"], opts:["Yes, I can.","Yes, it is.","I'm fine.","It's a dog."] },
      { area:"L", lv:3, skill:"대화 이해", type:"choice", q:"대화를 듣고, 알맞은 것을 고르세요.", say:["A: Is this your bag?","B: No, it isn't. My bag is red."], opts:["B의 가방은 빨간색이다.","이 가방은 B의 것이다.","B의 가방은 파란색이다.","B는 가방이 없다."] },
      { area:"R", lv:1, skill:"대문자·소문자 짝", type:"choice", q:"대문자와 짝이 되는 소문자를 고르세요.", text:"Q", opts:["q","p","g","d"] },
      { area:"R", lv:1, skill:"낱말 읽기", type:"choice", q:"낱말을 읽고, 알맞은 그림을 고르세요.", text:"fish", opts:["🐟","🐦","🐸","🐝"] },
      { area:"R", lv:2, skill:"첫소리와 글자", type:"choice", q:"이 낱말과 첫소리가 같은 낱말을 고르세요.", text:"book", opts:["ball","dog","pig","cup"] },
      { area:"R", lv:2, skill:"문장 읽기", type:"choice", q:"문장을 읽고, 알맞은 그림을 고르세요.", text:"I can swim.", opts:["🏊","🏃","🚴","⛷️"] },
      { area:"R", lv:2, skill:"문장 읽기", type:"choice", q:"글을 읽고, 알맞은 그림을 고르세요.", text:"It is not a cat.\nIt is a rabbit.", opts:["🐰","🐱","🐶","🐻"] },
      { area:"R", lv:3, skill:"문장 읽기", type:"choice", q:"문장을 읽고, 알맞은 그림을 고르세요.", text:"I have three pencils and one book.", opts:["✏️✏️✏️📕","✏️📕📕📕","✏️✏️📕","✏️✏️✏️📕📕"] },
      { area:"R", lv:3, skill:"짧은 글 이해", type:"choice", q:"글을 읽고, 알맞은 것을 고르세요.", text:"Hi, I'm Mina.\nI'm ten years old.\nI like dogs. I can dance.", opts:["미나는 춤을 출 수 있다.","미나는 아홉 살이다.","미나는 개를 싫어한다.","미나는 고양이를 키운다."] },
      { area:"W", lv:1, skill:"알파벳 순서", type:"order", q:"알파벳 순서대로 놓으세요.", tiles:["j","h","k","i"], ans:"hijk" },
      { area:"W", lv:1, skill:"낱말 완성", type:"choice", q:"그림에 맞게 빈칸에 들어갈 글자를 고르세요.", pic:"🐱", text:"c __ t", opts:["a","i","o","u"] },
      { area:"W", lv:2, skill:"낱말 쓰기", type:"order", q:"그림에 맞는 낱말이 되도록 글자를 놓으세요.", pic:"🥛", tiles:["l","m","k","i"], ans:"milk" },
      { area:"W", lv:2, skill:"문장 만들기", type:"order", q:"‘나는 바나나를 좋아해요.’가 되도록 놓으세요.", tiles:["like","bananas.","I"], ans:"I like bananas." },
      { area:"W", lv:3, skill:"묻는 문장 만들기", type:"order", q:"‘너는 점프할 수 있니?’가 되도록 놓으세요.", tiles:["you","jump?","Can"], ans:"Can you jump?" }
    ]
  },
  5: {
    basis: "4학년에서 배운 시각, 요일, 위치, 가격, 지금 하고 있는 일, 제안하기를 확인합니다.",
    speak: ["What time is it now?", "(책상 위의 책을 가리키며) Where is the book?", "What do you do on Sunday? / Tell me about your friend."],
    items: [
      { area:"L", lv:1, skill:"가격 듣기", type:"choice", q:"대화를 듣고, 가격을 고르세요.", say:["A: How much is it?","B: It's two thousand won."], opts:["2,000원","3,000원","200원","20,000원"] },
      { area:"L", lv:1, skill:"위치 듣기", type:"choice", q:"대화를 듣고, 모자가 있는 곳을 고르세요.", say:["A: Where is my cap?","B: It's on the chair."], opts:["의자 위","의자 아래","상자 안","책상 위"] },
      { area:"L", lv:2, skill:"시각 듣기", type:"choice", q:"대화를 듣고, 지금 몇 시인지 고르세요.", say:["A: What time is it?","B: It's seven thirty."], opts:["7:30","7:13","6:30","11:30"] },
      { area:"L", lv:2, skill:"하고 있는 일 듣기", type:"choice", q:"대화를 듣고, B가 지금 하는 일을 고르세요.", say:["A: What are you doing?","B: I'm cooking."], opts:["요리하기","청소하기","책 읽기","노래하기"] },
      { area:"L", lv:2, skill:"요일 듣기", type:"choice", q:"대화를 듣고, 오늘이 무슨 요일인지 고르세요.", say:["A: What day is it today?","B: It's Thursday."], opts:["목요일","화요일","토요일","수요일"] },
      { area:"L", lv:2, skill:"알맞게 대답하기", type:"choice", q:"말을 듣고, 알맞은 대답을 고르세요.", say:["Let's play soccer."], opts:["Sounds good.","It's on the desk.","I'm eleven years old.","It's Monday."] },
      { area:"L", lv:3, skill:"대화 이해", type:"choice", q:"대화를 듣고, 이 우산이 누구의 것인지 고르세요.", say:["A: Anna, is this your umbrella?","B: No, it isn't. It's Tom's. My umbrella is blue."], opts:["Tom","Anna","Anna의 동생","선생님"] },
      { area:"L", lv:3, skill:"까닭 파악하기", type:"choice", q:"대화를 듣고, B가 함께 갈 수 없는 까닭을 고르세요.", say:["A: Let's go swimming today.","B: Sorry, I can't. I have a cold.","A: Oh, that's too bad."], opts:["감기에 걸려서","숙제가 많아서","수영을 못 해서","날씨가 추워서"] },
      { area:"R", lv:1, skill:"낱말과 문장 읽기", type:"choice", q:"문장을 읽고, 알맞은 그림을 고르세요.", text:"She is my grandmother.", opts:["👵","👴","👧","👨"] },
      { area:"R", lv:1, skill:"금지하는 말 읽기", type:"choice", q:"문장을 읽고, 알맞은 뜻을 고르세요.", text:"Don't run.", opts:["뛰지 마세요.","먹지 마세요.","만지지 마세요.","빨리 뛰세요."] },
      { area:"R", lv:2, skill:"위치 읽기", type:"choice", q:"문장을 읽고, 공이 있는 곳을 고르세요.", text:"The ball is under the table.", opts:["탁자 아래","탁자 위","탁자 옆 상자 안","의자 아래"] },
      { area:"R", lv:2, skill:"알맞게 대답하기", type:"choice", q:"빈칸에 알맞은 대답을 고르세요.", text:"A: What time is it?\nB: ____________", opts:["It's ten o'clock.","It's ten dollars.","It's Sunday.","It's my watch."] },
      { area:"R", lv:2, skill:"세부 내용 읽기", type:"choice", q:"글을 읽고, 학교에 가는 시각을 고르세요.", text:"I get up at seven.\nI go to school at eight.\nI go home at three.", opts:["8시","7시","3시","9시"] },
      { area:"R", lv:3, skill:"짧은 글 이해", type:"choice", q:"글을 읽고, 진수가 지금 하는 일을 고르세요.", text:"This is my friend, Jinsu.\nHe likes soccer and music.\nHe is in the music room now.\nHe is playing the piano.", opts:["피아노 치기","축구하기","음악실 청소하기","노래 듣기"] },
      { area:"R", lv:3, skill:"정보 찾아 읽기", type:"choice", q:"안내문을 읽고, 모자 1개와 책 1권의 값을 더한 금액을 고르세요.", text:"Flea Market\nSaturday, 2:00\nCap: 3,000 won\nBook: 1,000 won\nBall: 2,000 won", opts:["4,000원","3,000원","5,000원","6,000원"] },
      { area:"W", lv:1, skill:"낱말 쓰기", type:"order", q:"그림에 맞는 낱말이 되도록 글자를 놓으세요.", pic:"📖", tiles:["o","k","b","o"], ans:"book" },
      { area:"W", lv:2, skill:"듣고 낱말 쓰기", type:"type", q:"잘 듣고, 낱말을 쓰세요.", hint:"뜻: 책상", say:["desk"], ans:["desk"] },
      { area:"W", lv:2, skill:"묻는 문장 만들기", type:"order", q:"‘내 가방은 어디에 있나요?’가 되도록 놓으세요.", tiles:["my","is","bag?","Where"], ans:"Where is my bag?" },
      { area:"W", lv:2, skill:"문장 만들기", type:"order", q:"‘나는 책을 읽고 있어요.’가 되도록 놓으세요.", tiles:["reading","I","a book.","am"], ans:"I am reading a book." },
      { area:"W", lv:3, skill:"문장 쓰기", type:"type", q:"친구의 질문에 ‘월요일이야.’라고 영어 문장으로 쓰세요.", text:"What day is it today?", ans:["it is monday","today is monday","it is monday today"] }
    ]
  },
  6: {
    basis: "5학년에서 배운 출신 나라, 좋아하는 과목, 하루 일과, 허락 구하기, 지난 일 말하기를 확인합니다.",
    speak: ["What's your favorite subject? Why?", "What time do you get up?", "What did you do last weekend?"],
    items: [
      { area:"L", lv:1, skill:"출신 나라 듣기", type:"choice", q:"대화를 듣고, B가 어느 나라에서 왔는지 고르세요.", say:["A: Where are you from?","B: I'm from Canada."], opts:["캐나다","미국","중국","프랑스"] },
      { area:"L", lv:1, skill:"좋아하는 과목 듣기", type:"choice", q:"대화를 듣고, B가 가장 좋아하는 과목을 고르세요.", say:["A: What's your favorite subject?","B: My favorite subject is science."], opts:["과학","수학","음악","체육"] },
      { area:"L", lv:2, skill:"일과와 시각 듣기", type:"choice", q:"대화를 듣고, B가 일어나는 시각을 고르세요.", say:["A: What time do you get up?","B: I get up at six forty."], opts:["6:40","6:14","7:40","6:30"] },
      { area:"L", lv:2, skill:"지난 일 듣기", type:"choice", q:"대화를 듣고, B가 어제 한 일을 고르세요.", say:["A: What did you do yesterday?","B: I went fishing with my dad."], opts:["낚시하기","캠핑하기","수영하기","등산하기"] },
      { area:"L", lv:2, skill:"허락 구하는 말 듣기", type:"choice", q:"대화를 듣고, 이곳에서 하면 안 되는 일을 고르세요.", say:["A: May I drink water here?","B: Yes, you can.","A: May I take pictures?","B: No, you can't."], opts:["사진 찍기","물 마시기","그림 그리기","의자에 앉기"] },
      { area:"L", lv:2, skill:"알맞게 대답하기", type:"choice", q:"질문을 듣고, 알맞은 대답을 고르세요.", say:["What would you like?"], opts:["I'd like noodles, please.","It's next to the bank.","I'm from Korea.","Yes, I did."] },
      { area:"L", lv:3, skill:"길 안내 듣기", type:"choice", q:"대화를 듣고, 박물관에 가는 길을 고르세요.", say:["A: Excuse me. Where is the museum?","B: Go straight two blocks and turn left. It's next to the park."], opts:["두 블록 직진 → 왼쪽","두 블록 직진 → 오른쪽","한 블록 직진 → 왼쪽","한 블록 직진 → 오른쪽"] },
      { area:"L", lv:3, skill:"긴 대화 이해", type:"choice", q:"대화를 듣고, B가 일요일에 한 일을 고르세요.", say:["A: How was your weekend?","B: It was great. I went to the zoo on Saturday.","A: Did you go out on Sunday, too?","B: No. I stayed home and made cookies."], opts:["집에서 쿠키 만들기","동물원 가기","과자 사러 가기","집에서 청소하기"] },
      { area:"R", lv:1, skill:"낱말 읽기", type:"choice", q:"낱말을 읽고, 알맞은 뜻을 고르세요.", text:"library", opts:["도서관","병원","박물관","은행"] },
      { area:"R", lv:1, skill:"문장 읽기", type:"choice", q:"문장을 읽고, 알맞은 뜻을 고르세요.", text:"I have a headache.", opts:["머리가 아파요.","배가 아파요.","배가 고파요.","모자가 있어요."] },
      { area:"R", lv:2, skill:"지난 일 표현", type:"choice", q:"빈칸에 알맞은 낱말을 고르세요.", text:"I ______ to the beach last summer.", opts:["went","go","going","goes"] },
      { area:"R", lv:2, skill:"일과 읽기", type:"choice", q:"글을 읽고, 민지가 다섯 시에 하는 일을 고르세요.", text:"Minji's Day\n7:00  I get up.\n7:30  I have breakfast.\n5:00  I walk my dog.\n10:00  I go to bed.", opts:["개 산책시키기","아침 먹기","일어나기","잠자리에 들기"] },
      { area:"R", lv:2, skill:"알맞게 대답하기", type:"choice", q:"빈칸에 알맞은 대답을 고르세요.", text:"A: Whose glove is this?\nB: ____________", opts:["It's Kate's.","Yes, it is.","She is Kate.","It's five dollars."] },
      { area:"R", lv:3, skill:"글의 세부 내용", type:"choice", q:"글을 읽고, 알맞은 것을 고르세요.", text:"I'm Leo. I'm from Brazil.\nMy favorite subject is P.E.\nI play soccer after school every Wednesday.\nI want to be a soccer player.", opts:["수요일 방과 후에 축구를 한다.","날마다 축구를 한다.","체육 선생님이 되고 싶어 한다.","스페인에서 왔다."] },
      { area:"R", lv:3, skill:"글의 흐름 이해", type:"choice", q:"일기를 읽고, 글쓴이가 실제로 한 일을 고르세요.", text:"Sunday, Rainy\nMy family wanted to go hiking.\nBut it rained all day.\nSo we stayed home and watched a movie.\nIt was fun.", opts:["집에서 영화 보기","가족과 등산하기","영화관에 가기","비 맞으며 산책하기"] },
      { area:"W", lv:1, skill:"낱말 쓰기", type:"order", q:"그림에 맞는 낱말이 되도록 글자를 놓으세요.", pic:"🏫", tiles:["o","s","l","c","o","h"], ans:"school" },
      { area:"W", lv:2, skill:"듣고 낱말 쓰기", type:"type", q:"잘 듣고, 낱말을 쓰세요.", hint:"뜻: 음악", say:["music"], ans:["music"] },
      { area:"W", lv:2, skill:"묻는 문장 만들기", type:"order", q:"‘네가 가장 좋아하는 색은 무엇이니?’가 되도록 놓으세요.", tiles:["your","color?","What","favorite","is"], ans:"What is your favorite color?" },
      { area:"W", lv:2, skill:"문장 만들기", type:"order", q:"‘나는 친구와 테니스를 쳤어요.’가 되도록 놓으세요.", tiles:["with","tennis","my friend.","I","played"], ans:"I played tennis with my friend." },
      { area:"W", lv:3, skill:"문장 쓰기", type:"type", q:"‘나는 어제 축구를 했어요.’를 영어 문장으로 쓰세요.", ans:["i played soccer yesterday","yesterday i played soccer","i played football yesterday","yesterday i played football"] }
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
const AREAS = { L:"듣기", R:"읽기", W:"쓰기" };
const TIERS = { 1:"기초", 2:"기본", 3:"도전" };

if (typeof module !== "undefined") module.exports = { TESTS, SURVEY, SURVEY_OPTS, AREAS, TIERS };
