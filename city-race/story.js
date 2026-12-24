'use strict';
// The jobs of the story, in order. Steps:
//   go: a place, optional `cargo` (breaks when shaken) and `free` (no clock)
//   race: crossings [column, row] to pass, against `rivals`
//   tail: crossings the van drives through; stay close, not too close
//   lose: shake off this many stars     decoy: seconds to keep the police busy
//   stars: the police know from the first moment of the step
(() => {
  const people = { moran: '모란', yuri: '유리', hammer: '쇠망치', zero: '제로', haru: '하루' };
  const jobs = [
    { chapter: '첫째 밤 · 비', title: '따뜻할 때 배달', who: 'moran', from: 'garage', pay: 300, text: '새로 온 배달원이 너구나. 간단한 것부터 하자. 빵집에서 봉투를 받아 언덕 병원에 가져다줘. 당직 간호사가 굶고 있거든.',
      steps: [{ go: 'bakery', free: true, say: '빵집까지는 서두르지 않아도 돼. 길에 뜬 화살표를 따라가.' }, { go: 'clinic', say: '식기 전에 부탁해! 급한 모퉁이에서는 손 브레이크로 미끄러져 봐.' }] },
    { chapter: '첫째 밤 · 비', title: '깨지면 안 되는 것', who: 'moran', from: 'clinic', pay: 420, text: '유리 공방에서 만든 등불을 호텔까지 옮겨 줘. 세게 부딪히면 금이 가. 빠른 것보다 얌전한 게 먼저야.',
      steps: [{ go: 'gallery', free: true, say: '공방은 언덕 아래야.' }, { go: 'hotel', cargo: '유리 등불', say: '벽보다 앞차를 조심해. 차 사이로 살살.' }] },
    { chapter: '첫째 밤 · 비', title: '하얀 차의 유리', who: 'yuri', from: 'hotel', pay: 600, text: '이 거리 배달은 내 몫이었거든? 신입, 방송탑까지 한 바퀴 돌자. 지면 손님 명단은 내 거야.',
      steps: [{ race: [[2, 3], [2, 1], [4, 1], [4, 2], [2, 2], [1, 2], [1, 4], [3, 4]], rivals: ['yuri'], say: '아슬아슬하게 스치면 열기가 오르고, 열기가 오르면 차가 빨라져. 이건 비밀인데 말해 버렸네.' }] },
    { chapter: '둘째 밤 · 젖은 돈', title: '한 번에 세 집', who: 'moran', from: 'arcade', pay: 700, text: '주문이 밀렸어. 국수 세 그릇, 집은 세 군데. 다리를 두 번 건너야 하니까 순서대로 쉬지 말고 달려.',
      steps: [{ go: 'noodle', say: '먼저 국숫집에서 받아.' }, { go: 'station', say: '첫 집은 옛 기차역.' }, { go: 'ferry', say: '다음은 강변 선착장!' }, { go: 'dock', say: '마지막은 강 건너 부두야. 강 밑 터널이 빨라.' }] },
    { chapter: '둘째 밤 · 젖은 돈', title: '검은 승합차', who: 'moran', from: 'dock', pay: 750, text: '요즘 부두 창고가 하나씩 비어. 저 검은 승합차가 수상해. 들키지 말고 어디로 가는지만 봐 줘.',
      steps: [{ tail: [[1, 6], [3, 6], [3, 4], [1, 4], [1, 2], [2, 2], [2, 0]], say: '너무 붙으면 들키고, 너무 멀면 놓쳐. 고리 안에서 따라가.' }] },
    { chapter: '둘째 밤 · 젖은 돈', title: '꼬리 자르기', who: 'moran', from: 'office', pay: 800, text: '승합차가 오닉스 본사로 들어갔다고? 잠깐, 누가 네 번호를 경찰에 넘겼어. 일단 달아나!',
      steps: [{ lose: 2, say: '건물 뒤, 골목, 터널. 눈에서 벗어나면 별이 식어.' }, { go: 'ferry', say: '잘했어. 선착장에 숨을 곳을 구해 뒀어. 다시 붙기 전에 서둘러!' }] },
    { chapter: '셋째 밤 · 부두', title: '녹기 전에', who: 'moran', from: 'garage', pay: 900, text: '정전된 냉동 창고에서 약을 꺼내 병원으로 옮겨야 해. 유리병이라 깨지기도 쉬워. 오닉스가 전기를 끊은 거야.',
      steps: [{ go: 'cold', say: '창고까지 먼저.' }, { go: 'clinic', cargo: '냉장 약병', say: '강을 건너. 조심히, 하지만 빨리!' }] },
    { chapter: '셋째 밤 · 부두', title: '쇠망치의 길', who: 'hammer', from: 'market', pay: 1000, text: '부두 사람들 편이라고? 말은 쉽지. 내 트럭을 앞질러 봐. 그러면 아는 걸 말해 주지.',
      steps: [{ race: [[6, 7], [7, 7], [7, 5], [5, 5], [5, 3], [7, 3], [7, 4], [9, 4], [9, 6]], rivals: ['hammer', 'yuri'], say: '트럭이 앞에 있으면 옆으로 붙지 마. 밀려나.' }] },
    { chapter: '셋째 밤 · 부두', title: '창고 열쇠', who: 'hammer', from: 'cold', pay: 1100, text: '오닉스 놈들이 부두를 통째로 비우고 호텔을 지으려 해. 열쇠를 나르는 차가 곧 지나가. 따라가서 가로채.',
      steps: [{ tail: [[2, 6], [2, 7], [3, 7], [3, 5], [4, 5], [4, 2], [6, 2], [6, 1]], say: '이번 녀석은 눈치가 빨라.' }, { go: 'dock', stars: 2, say: '열쇠를 챙겼군! 부두로 돌아와. 문을 열자.' }] },
    { chapter: '넷째 밤 · 함정', title: '너무 쉬운 배달', who: 'zero', from: 'house', pay: 1200, text: '오닉스에서 의뢰가 왔다. 상자 하나를 옛 기차역까지. 값은 세 배. 묻지 말고 옮기기만 해.',
      steps: [{ go: 'station', say: '…이상하리만큼 조용하네.' }, { lose: 3, say: '상자가 비었어. 함정이야! 하루, 달려!' }] },
    { chapter: '넷째 밤 · 함정', title: '제로', who: 'zero', from: 'station', pay: 1400, text: '함정에서 빠져나온 건 네가 처음이야. 나는 제로. 오닉스가 부르는 이름이지. 이기면 본사 문을 열어 주마.',
      steps: [{ race: [[8, 7], [9, 7], [9, 4], [7, 4], [7, 2], [5, 2], [4, 2], [4, 0], [2, 0], [2, 2]], rivals: ['zero', 'yuri'], say: '제로는 실수를 안 해. 열기를 끝까지 올려!' }] },
    { chapter: '넷째 밤 · 함정', title: '시선을 끌어라', who: 'yuri', from: 'tower', pay: 1500, text: '내가 본사에 들어가서 장부를 꺼내 올게. 그동안 경찰을 전부 네 뒤에 붙여 줘. 잡히면 안 된다, 알지?',
      steps: [{ decoy: 45, stars: 3, say: '45초만 버텨 줘. 멈추면 끝이야!' }, { lose: 3, say: '나왔어! 이제 따돌리고 사라져.' }] },
    { chapter: '마지막 밤 · 새벽', title: '세 개의 열쇠', who: 'moran', from: 'garage', pay: 1800, text: '장부를 방송으로 내보내려면 흩어진 열쇠 세 개가 필요해. 유리, 쇠망치, 그리고 제로가 하나씩 갖고 기다리고 있어.',
      steps: [{ go: 'arcade', stars: 2, say: '첫 번째는 오락실, 유리한테.' }, { go: 'dock', stars: 2, say: '두 번째는 부두, 쇠망치.' }, { go: 'ferry', stars: 3, say: '마지막은 선착장. 제로가 정말 나올까?' }] },
    { chapter: '마지막 밤 · 새벽', title: '새벽까지 달려', who: 'moran', from: 'ferry', pay: 3000, last: true, text: '온 도시의 경찰이 오닉스 말만 듣고 있어. 방송탑에 장부를 넘기고 북쪽 다리로 빠져나가. 해가 뜨면 우리가 이긴 거야.',
      steps: [{ go: 'tower', stars: 3, say: '방송탑까지! 길목마다 막혀 있을 거야.' }, { go: 'market', stars: 4, say: '잠깐, 유리가 밤시장에 갇혔어! 데리러 가 줘!' }, { go: 'north', stars: 5, say: '방송이 나가고 있어! 하루, 다리를 건너!' }] },
  ];
  // What the rain blew away on the night Onyx closed the post office
  const letters = [
    '“엄마, 부두 일은 할 만해. 겨울엔 꼭 갈게.”', '“외상값 이제야 보냅니다. 국수 맛있었어요.”', '“다음 주에 가게 문을 닫아요. 그동안 고마웠습니다.”', '“네가 이사 간 뒤로 옥상이 너무 넓어.”',
    '“합격했어요, 선생님! 제일 먼저 알려 드려요.”', '“고양이는 잘 있어요. 주인보다 더 잘 먹어요.”', '“호텔이 들어서면 우리 골목도 없어진대.”', '“7번 부두 사람들은 도장을 찍지 않기로 했습니다.”',
    '“할머니, 돋보기 새로 맞췄어요. 같이 가요.”', '“비 오는 날엔 아직도 그 노래를 틀어.”', '“편지가 닿지 않으면 직접 갈게. 기다려.”', '“장부는 본사 지하에 있습니다. 조심하세요.”',
    '“유리야, 네 자리는 비워 뒀다. 아빠가.”', '“제로에게. 넌 원래 그런 애가 아니었어.”', '“첫 월급이에요. 놀라지 마세요, 진짜예요.”', '“시장 사람들이 모은 돈입니다. 변호사님께.”',
    '“등대 불이 꺼지면 내가 켤게.”', '“네 트럭 소리가 들리면 다들 일어난다, 이 사람아.”', '“모란 씨, 우체국이 닫히면 당신이 해 줘요.”', '“하루에게. 이 편지를 찾았다면, 너는 벌써 훌륭한 배달원이야.”',
  ];
  const api = { people, jobs, letters };
  if (typeof module !== 'undefined') module.exports = api;
  else window.CityStory = api;
})();
