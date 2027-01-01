/* 첫 3일 — 알바 온보딩 퀴즈
 * 100% 브라우저 로컬: 외부 LLM·서버 호출 없음.
 * 매뉴얼 텍스트 → 규칙 문장 추출 → 빈칸 객관식 / O·X 5문항 자동 생성 → 링크(#quiz=base64url) / A4 인쇄 / localStorage
 */
(function () {
  'use strict';

  /* ============================================================
   * 0. 작은 도우미들
   * ============================================================ */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  function hashStr(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function b64urlEncode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  function b64urlDecode(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    const bin = atob(s);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function formatDateKR(iso) {
    const d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.';
  }
  const LETTERS = ['가', '나', '다', '라', '마', '바'];
  const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥'];

  /* ============================================================
   * 1. 카테고리·프리셋
   * ============================================================ */
  const CATEGORIES = {
    '오픈': { cls: 'cat-open', why: '오픈 준비가 늦어지면 첫 손님 응대와 위생에 바로 영향이 가요.' },
    '마감': { cls: 'cat-close', why: '마감 점검은 다음 날 오픈과 매장 안전에 그대로 이어져요.' },
    'POS·결제': { cls: 'cat-pos', why: '결제와 정산은 나중에 되돌리기 어려워서 그 자리에서 확인해야 해요.' },
    '위생': { cls: 'cat-hygiene', why: '위생 규칙은 손님 건강과 매장 신뢰가 걸린 최소 기준이에요.' },
    '안전': { cls: 'cat-safety', why: '안전 규칙은 사고가 나면 되돌릴 수 없어서 꼭 지켜야 해요.' },
    '조리': { cls: 'cat-cook', why: '조리 기준은 음식의 맛과 안전을 일정하게 지키기 위한 약속이에요.' },
    '클레임·응대': { cls: 'cat-claim', why: '클레임은 첫 응대 한마디에 손님 기분과 리뷰가 갈려요.' },
    '기타': { cls: 'cat-etc', why: '현장에서 헷갈리기 쉬운 규칙이에요. 매뉴얼 원문을 그대로 기억해 두세요.' }
  };
  const categoryWhy = (cat) => (CATEGORIES[cat] && CATEGORIES[cat].why) || CATEGORIES['기타'].why;
  const categoryCls = (cat) => (CATEGORIES[cat] && CATEGORIES[cat].cls) || 'cat-etc';

  const PRESETS = {
    cafe: {
      emoji: '☕', label: '카페', storeName: '달빛 커피',
      manual: [
        '[오픈]',
        '1. 오픈 30분 전에 매장에 도착해 에어컨과 조명을 먼저 켠다.',
        '2. 에스프레소 머신은 전원을 켜고 15분 이상 예열한 뒤 사용한다.',
        '3. 첫 추출 전에 샷을 2번 버려 머신 온도를 맞춘다.',
        '4. 오픈 전에 원두 재고와 우유 유통기한을 확인한다.',
        '',
        '[마감]',
        '5. 마감 시에는 가스 밸브를 반드시 잠그고 머신 청소를 한다.',
        '6. 행주는 소독액에 담가 두었다가 세탁망에 넣어 둔다.',
        '7. 시재는 포스기 마감 정산 후 현금과 화면 금액이 다르면 사장님께 바로 연락한다.',
        '8. 마감 후 남은 우유는 뚜껑을 닫아 냉장고 위쪽에 보관한다.',
        '',
        '[POS·결제]',
        '9. 카드 결제가 취소되면 영수증을 버리지 말고 포스기에 보관한다.',
        '10. 현금 결제 시 거스름돈은 반드시 손님 손에 직접 올려드린다.',
        '11. 영수증은 요청하면 드리고 기본은 친환경 영수증을 발급한다.',
        '',
        '[위생]',
        '12. 음식을 만지기 전과 화장실을 다녀온 뒤에는 비누로 30초 이상 손을 씻는다.',
        '13. 앞치마를 입지 않은 채 음료를 만들지 않는다.',
        '14. 식재료는 바닥에서 15cm 이상 떨어져 냉장고에 보관한다.',
        '',
        '[클레임·응대]',
        '15. 음료가 잘못 나왔다는 연락이 오면 주문 번호와 사진을 먼저 요청한다.',
        '16. 클레임이 들어오면 사과 후 재제조 또는 환불 중 손님 선택을 받는다.',
        '17. 손님이 화가 났을 때는 변명하지 말고 일단 끝까지 듣는다.'
      ].join('\n')
    },
    cvs: {
      emoji: '🏪', label: '편의점', storeName: '한밤 편의점',
      manual: [
        '[오픈]',
        '1. 오픈 전에 시재금 30만 원이 있는지 확인하고 시재장에 기록한다.',
        '2. 담배 진열대와 냉장고 온도를 확인한다. 냉장고는 5도 이하로 유지한다.',
        '3. 오픈 전에 쓰레기통을 비우고 매장 입구를 쓴다.',
        '4. 신상품이 들어오면 진열 전에 유통기한을 확인한다.',
        '',
        '[마감]',
        '5. 야간 마감 시에는 유제품 유통기한을 점검하고 임박 상품은 할인 스티커를 붙인다.',
        '6. 마감 후 시재와 포스 정산 금액이 맞지 않으면 차액을 시재 확인서에 적고 점주에게 보고한다.',
        '7. 가스레인지와 온열기를 끄고 매장 문단속을 한다.',
        '8. 폐기 상품은 폐기 대장에 수량을 적은 뒤 지정 봉투에 넣는다.',
        '',
        '[POS·결제]',
        '9. 5만 원 이상 현금 결제 시에는 신분증을 확인한다.',
        '10. 술과 담배 판매 시에는 반드시 성인 여부를 확인한다.',
        '11. 영수증 요청이 없어도 현금영수증 안내 문구를 말로 안내한다.',
        '12. 카드 결제 취소는 점주 승인 후에만 처리한다.',
        '',
        '[위생]',
        '13. 냉장고 온도는 하루 3번 점검하고 점검표에 기록한다.',
        '14. 행주와 청소 도구는 구역별로 구분해 사용한다.',
        '15. 바닥에 물이 떨어지면 즉시 닦고 미끄럼 주의 표지를 세운다.',
        '',
        '[클레임·응대]',
        '16. 유통기한이 지난 상품이 발견되면 즉시 진열대에서 빼고 점주에게 알린다.',
        '17. 손님 클레임은 영수증과 상품을 확인한 뒤 본사 규정에 따라 처리한다.',
        '18. 택배 접수는 접수증이 출력되는지 확인하고 손님께 전달한다.'
      ].join('\n')
    },
    restaurant: {
      emoji: '🍽️', label: '음식점', storeName: '온기 식당',
      manual: [
        '[오픈]',
        '1. 오픈 1시간 전에 냉장고 온도를 확인하고 조리대를 소독한다.',
        '2. 식재료를 먼저 검수해 유통기한이 지난 것은 반품 처리한다.',
        '3. 출근하면 조리복과 위생모를 착용하고 손톱을 확인한다.',
        '4. 오픈 전에 홀 테이블과 화장실 청소 상태를 점검한다.',
        '',
        '[조리]',
        '5. 조리된 음식은 2시간 이상 상온에 두지 않는다.',
        '6. 도마는 육류용과 채소용을 구분해서 사용한다.',
        '7. 튀김 기름의 온도는 180도로 유지한다.',
        '8. 맛을 볼 때는 새 숟가락을 사용하고 절대 조리 중인 국자로 맛을 보지 않는다.',
        '',
        '[마감]',
        '9. 마감 시에는 가스 밸브를 잠그고 전기 코드를 뽑은 뒤 점주에게 마감 사진을 보낸다.',
        '10. 냉장고는 문을 닫고 온도 기록표에 최종 온도를 적는다.',
        '11. 남은 반찬은 2일 이상 보관하지 않고 폐기한다.',
        '',
        '[위생]',
        '12. 화장실 청소는 2시간마다 점검표에 표시한다.',
        '13. 행주는 삶아서 말린 뒤 사용한다.',
        '14. 음식을 만지기 전에는 반드시 손을 씻는다.',
        '',
        '[클레임·응대]',
        '15. 이물이 나왔다는 클레임이 들어오면 해당 음식 사진을 찍고 음식을 치우지 말고 보관한다.',
        '16. 음식이 늦게 나왔을 때는 먼저 사과하고 예상 시간을 안내한다.',
        '17. 예약 손님이 도착하면 예약자 성함과 인원을 확인한다.',
        '18. 환불 요청이 들어오면 점장에게 먼저 보고한다.'
      ].join('\n')
    }
  };
  const MANUAL_PLACEHOLDER = '매장 매뉴얼을 그대로 붙여넣어 주세요.\n예)\n[오픈]\n1. 오픈 30분 전에 도착해 에어컨과 조명을 먼저 켠다.\n2. 첫 추출 전에 샷을 2번 버려 머신 온도를 맞춘다.\n[마감]\n3. 마감 시에는 가스 밸브를 잠그고 머신 청소를 한다.';

  /* ============================================================
   * 2. 매뉴얼 파서 (규칙 기반, 100% 로컬)
   * ============================================================ */
  function stripBullet(line) {
    return line.replace(/^\s*(?:[-•*·▪◦▶▸➤→>]+|\d+\s*[.)．]|[①-⑳]|[가-하]\s*[.)])\s*/, '').trim();
  }
  function isHeaderLine(line) {
    const t = line.trim();
    if (!t || t.length > 24) return false;
    if (/^\[.{1,20}\]$/.test(t)) return true;
    if (/^#{1,4}\s+\S/.test(t)) return true;
    if (/^[■●◆▶★☆◇○□▣]/.test(t) && t.length <= 18) return true;
    if (/[:：]$/.test(t) && t.length <= 20) return true;
    if (t.length <= 12 && !/[.!?]$/.test(t) && !/\d/.test(t) &&
        !/(한다|합니다|해요|된다|이다|있다|없다|말 것|말것|할 것|하라|해라|세요|주세요|않는다|않아요|습니다)$/.test(t)) return true;
    return false;
  }
  function headerCategory(raw) {
    const t = String(raw).replace(/^[#■●◆▶★☆◇○□▣\s\[]+|[\]]+\s*$/g, '').replace(/[:：]$/, '').trim();
    if (/클레임|응대|CS|민원/i.test(t)) return '클레임·응대';
    if (/POS|포스|결제|정산/i.test(t)) return 'POS·결제';
    if (/위생|청소/.test(t)) return '위생';
    if (/안전/.test(t)) return '안전';
    if (/조리|주방|레시피/.test(t)) return '조리';
    if (/마감|폐점|영업\s*종료/.test(t)) return '마감';
    if (/오픈|개점|출근|영업\s*준비/.test(t)) return '오픈';
    return '기타';
  }
  function guessCategory(sentence) {
    const tests = [
      ['클레임·응대', /클레임|컴플레인|손님|고객|민원|사과|이물|불만|예약|리뷰|환불|택배/],
      ['POS·결제', /포스|POS|결제|카드|영수증|거스름|현금|시재|성인|신분증|정산/],
      ['안전', /가스|밸브|전기|화재|미끄럼|온열기|난방|전원\s*코드|안전/],
      ['위생', /위생|소독|씻|세척|행주|청소|유통기한|냉장|냉동|보관|쓰레기|폐기|앞치마|위생모|조리복|손톱|화장실/],
      ['조리', /조리|도마|기름|튀김|숟가락|국자|양념|레시피|추출|샷|에스프레소|예열/],
      ['마감', /마감|폐점|퇴근|문단속/],
      ['오픈', /오픈|개점|출근|첫\s*손님/]
    ];
    for (const [cat, re] of tests) if (re.test(sentence)) return cat;
    return '기타';
  }
  function parseManual(text) {
    const out = [];
    const seen = new Set();
    let section = null;
    const rawLines = String(text || '').replace(/\r/g, '').split('\n');
    for (const raw of rawLines) {
      const line = raw.trim();
      if (!line) continue;
      if (isHeaderLine(line)) { section = headerCategory(line); continue; }
      const cleaned = stripBullet(line);
      if (!cleaned) continue;
      const sentences = cleaned.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
      for (const sent of sentences) {
        const s = sent.replace(/\s+/g, ' ').trim();
        if (s.length < 8) continue;
        if (!/[가-힣]/.test(s)) continue;
        const looksLikeRule = /(다|요|것|라|마|까|죠|함|음|기|지|게|야|도록)[.!?]?$/.test(s) || /금지|필수|주의|절대/.test(s);
        if (!looksLikeRule) continue;
        const key = s.replace(/[.!?\s]/g, '');
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ text: s, category: section || guessCategory(s) });
      }
    }
    return out.slice(0, 80);
  }

  /* ---------- 숫자 추출 ---------- */
  const NUM_RE = /(\d+(?:\.\d+)?)\s*(만\s?원|시간|개월|분|초|도|℃|%|cm|mm|개|번|잔|샷|명|일|시|회|층|주|가지)/g;
  const KOR_NUM = { '한두': 2, '두세': 3, '서너': 4, '너덧': 5, '다섯': 5, '여섯': 6, '일곱': 7, '여덟': 8, '아홉': 9, '열': 10, '한': 1, '두': 2, '세': 3, '네': 4 };
  const KOR_NUM_RE = /(?<![가-힣])(한두|두세|서너|너덧|다섯|여섯|일곱|여덟|아홉|열|한|두|세|네)\s*(번|잔|개|명|시|일|주|가지|샷)/g;

  function findNumbers(text) {
    const res = [];
    let m;
    NUM_RE.lastIndex = 0;
    while ((m = NUM_RE.exec(text))) {
      res.push({ start: m.index, end: m.index + m[0].length, raw: m[0], num: parseFloat(m[1]), unit: m[2].replace(/\s/g, ''), kind: 'digit' });
    }
    KOR_NUM_RE.lastIndex = 0;
    while ((m = KOR_NUM_RE.exec(text))) {
      const start = m.index, end = start + m[0].length;
      if (res.some((r) => start < r.end && end > r.start)) continue;
      res.push({ start: start, end: end, raw: m[0], num: KOR_NUM[m[1]], unit: m[2], kind: 'kor' });
    }
    res.sort((a, b) => a.start - b.start);
    return res;
  }
  function pickNumber(nums) {
    if (!nums || !nums.length) return null;
    const weakUnits = ['번', '개', '잔', '샷', '명', '회', '가지', '주', '일', '층'];
    const strong = nums.find((x) => weakUnits.indexOf(x.unit) === -1);
    return strong || nums[0];
  }
  function unitLabel(u) {
    if (u === '만원' || u === '만 원') return '만 원';
    return u;
  }
  function formatNumLabel(num, unit) {
    const n = Number.isInteger(num) ? String(num) : String(Math.round(num * 10) / 10);
    return n + unitLabel(unit);
  }
  function niceVal(v, unit, base) {
    v = Math.max(1, Math.round(v * 10) / 10);
    if (base >= 10 && (unit === '분' || unit === '초')) v = Math.max(5, Math.round(v / 5) * 5);
    if (base >= 100 && (unit === '원' || unit === '만원' || unit === '만 원')) v = Math.round(v / 10) * 10;
    return v;
  }
  function numericDistractors(n, unit) {
    const raw = [];
    const push = (v) => { v = niceVal(v, unit, n); if (v > 0 && v !== n && raw.indexOf(v) === -1) raw.push(v); };
    if (n <= 6) { push(n + 1); push(n + 2); push(n + 3); push(n * 2); push(n - 1); }
    else if (n <= 20) { push(n / 3); push(n / 2); push(n * 2); push(n + 5); push(n * 3); }
    else if (n <= 60) { push(n * 2); push(n / 2); push(n + 10); push(n + 15); push(n - 10); }
    else if (n <= 100) { push(n + 10); push(n - 10); push(n * 1.5); push(n / 2); push(n + 20); }
    else { push(n / 2); push(n + 30); push(n * 1.5); push(n - 30); push(n + 60); }
    return raw;
  }
  function numericDistractorLabels(n, unit, k) {
    return numericDistractors(n, unit).slice(0, k).map((v) => formatNumLabel(v, unit));
  }

  /* ---------- 명사(빈칸 대상) 추출 ---------- */
  const JOSAS = ['에서는', '에서도', '에서만', '에게는', '에게서', '한테는', '으로는', '으로', '까지는', '까지', '부터', '처럼', '보다', '이랑', '에게', '한테', '에서는', '에서', '에는', '와', '과', '을', '를', '은', '는', '이', '가', '에', '의', '로', '도', '만', '께', '랑'];
  const STOPWORDS = new Set(['매뉴얼', '규칙', '경우', '때문', '그리고', '하지만', '그러나', '그래서', '그러면', '또는', '그래도', '만약', '만일', '모두', '항상', '오늘', '내일', '당일', '정도', '가량', '가장', '제일', '아주', '매우', '너무', '정말', '진짜', '특히', '예를', '들어', '예시', '내용', '사항', '부분', '작업', '처리', '진행', '실시', '점검', '확인', '기록', '보관', '사용', '관리', '청소', '정리', '준비', '상태', '여부', '문제', '상황', '이상', '이하', '미만', '초과', '이후', '이전', '때에', '경우에', '반드시', '절대', '먼저', '바로', '즉시', '다시', '함께', '모든', '각각', '하루', '매번', '자주', '항시', '손님', '사장님', '점주', '점장', '알바', '직원', '사람', '누구', '무엇', '어디', '언제']);
  function splitJosa(token) {
    const clean = token.replace(/[.,!?;:)\]"'”’]+$/g, '');
    const punct = token.slice(clean.length);
    for (const j of JOSAS) {
      if (clean.length - j.length >= 2 && clean.endsWith(j)) {
        return { stem: clean.slice(0, clean.length - j.length), josa: j, punct: punct };
      }
    }
    return null;
  }
  function nounCandidates(text) {
    const tokens = text.split(/\s+/);
    const res = [];
    tokens.forEach((tok, idx) => {
      const sp = splitJosa(tok);
      if (!sp) return;
      if (!/^[가-힣]{2,}$/.test(sp.stem)) return;
      if (STOPWORDS.has(sp.stem)) return;
      if (idx === tokens.length - 1) return;
      res.push({ idx: idx, stem: sp.stem, josa: sp.josa, punct: sp.punct, token: tok });
    });
    return res;
  }
  function bestBlank(text) {
    const cands = nounCandidates(text).filter((c) => {
      if (c.idx === 0 && ['에', '에서', '에는', '으로', '로', '도'].indexOf(c.josa) !== -1) return false;
      if (['이', '가', '은', '는'].indexOf(c.josa) !== -1 && c.idx <= 1) return false;
      return true;
    });
    if (!cands.length) return null;
    cands.sort((a, b) => (b.stem.length - a.stem.length) || (a.idx - b.idx));
    return cands[0];
  }

  /* ---------- O/X 변형 ---------- */
  const NEG_RE = /(?:하지|지)\s*(?:않는다|않아요|않습니다|않아|마라|마|말고|말\s*것)|안\s*(?:된다|돼요|되요|돼)|금지|절대|없이|않은\s*채|않도록|말\s*것|금지한다/;
  const END_NEG_RE = /(?:지|하지)\s*(?:않는다|않아요|않습니다|않아|말고|마라|마)\s*[.!?]?$|말\s*것\s*[.!?]?$/;

  function toNegativeSentence(s) {
    if (END_NEG_RE.test(s)) return null; // 이미 부정형으로 끝나면 건드리지 않음
    let m;
    if ((m = s.match(/^([\s\S]*?)([가-힣]+?)합니다([.!?]?)$/))) return m[1] + m[2] + '하지 않습니다' + m[3];
    if ((m = s.match(/^([\s\S]*?)([가-힣]+?)해요([.!?]?)$/))) return m[1] + m[2] + '하지 않아요' + m[3];
    if ((m = s.match(/^([\s\S]*?)([가-힣]+?)(?:습니다)([.!?]?)$/))) return m[1] + m[2] + '지 않습니다' + m[3];
    if ((m = s.match(/^([\s\S]*?)([가-힣]+?)(?:아|어|여)요([.!?]?)$/))) return m[1] + m[2] + '지 않아요' + m[4];
    if ((m = s.match(/^([\s\S]*?)([가-힣]+)다([.!?]?)$/))) {
      const prefix = m[1], word = m[2], punct = m[3];
      if (!word) return null;
      let base = word;
      const last = word[word.length - 1];
      if (last === '는') {
        base = word.slice(0, -1);
      } else {
        const code = last.charCodeAt(0);
        if (code >= 0xAC00 && code <= 0xD7A3 && (code - 0xAC00) % 28 === 4) {
          base = word.slice(0, -1) + String.fromCharCode(code - 4);
        }
      }
      if (!base) return null;
      return prefix + base + '지 않는다' + punct;
    }
    return null;
  }
  function toPositiveWord(stem) {
    if (!stem) return null;
    const last = stem[stem.length - 1];
    const code = last.charCodeAt(0) - 0xAC00;
    if (code < 0 || code > 11171) return null;
    const jong = code % 28;
    if (jong === 8) return stem.slice(0, -1) + String.fromCharCode(last.charCodeAt(0) - 4) + '다';
    if (jong === 0) return stem.slice(0, -1) + String.fromCharCode(last.charCodeAt(0) + 4) + '다';
    return stem + '는다';
  }
  function makeFalseStatement(rule) {
    const s = rule.text;
    // 1) 숫자 바꾸기
    const num = pickNumber(rule.nums);
    if (num) {
      const cands = numericDistractors(num.num, num.unit);
      if (cands.length) {
        const swapped = s.slice(0, num.start) + formatNumLabel(cands[0], num.unit) + s.slice(num.end);
        if (swapped !== s) return { text: swapped };
      }
    }
    // 2) 부정 → 긍정 (문장 끝)
    let m = s.match(/([가-힣]+?)지\s*(?:않는다|않아요|않습니다|않아)([.!?]?)$/);
    if (m) { const pos = toPositiveWord(m[1]); if (pos) return { text: s.slice(0, m.index) + pos + m[2] }; }
    m = s.match(/([가-힣]+?)하지\s*않습니다([.!?]?)$/);
    if (m) return { text: s.slice(0, m.index) + m[1] + '합니다' + m[2] };
    m = s.match(/([가-힣]+?)하지\s*않아요([.!?]?)$/);
    if (m) return { text: s.slice(0, m.index) + m[1] + '해요' + m[2] };
    m = s.match(/([가-힣]+?)지\s*말고\s/);
    if (m) return { text: s.slice(0, m.index) + m[1] + '고 ' + s.slice(m.index + m[0].length) };
    m = s.match(/([가-힣]+?)지\s*않도록\s/);
    if (m) return { text: s.slice(0, m.index) + m[1] + '도록 ' + s.slice(m.index + m[0].length) };
    // 3) 긍정 → 부정 (문장 끝)
    const neg = toNegativeSentence(s);
    if (neg && neg !== s) return { text: neg };
    return null;
  }

  /* ---------- 5문항 생성 ---------- */
  const TARGET_N = 5;
  const FALLBACK_DISTRACTORS = ['정수기', '에어컨', '출입문', '달력', '메모지', '스티커', '우산꽂이', '전등', '의자', '매트', '거울', '시계'];

  function pickDistractors(answer, sentence, catPool, poolAll, rng) {
    const seen = new Set([answer]);
    const usable = [];
    const test = (w) => w && !seen.has(w) && Math.abs(w.length - answer.length) <= 2 && sentence.indexOf(w) === -1 && w.indexOf(answer) === -1 && answer.indexOf(w) === -1;
    for (const w of shuffled(catPool || [], rng)) {
      if (test(w)) { seen.add(w); usable.push(w); if (usable.length >= 8) break; }
    }
    if (usable.length < 3) {
      for (const w of shuffled(poolAll || [], rng)) {
        if (test(w)) { seen.add(w); usable.push(w); if (usable.length >= 8) break; }
      }
    }
    const out = usable.slice(0, 3);
    if (out.length < 3) {
      for (const w of FALLBACK_DISTRACTORS) {
        if (out.length >= 3) break;
        if (test(w)) { seen.add(w); out.push(w); }
      }
    }
    return out;
  }

  function buildMcqQuestion(rule, poolAll, poolByCat, rng, i) {
    const cat = rule.category;
    const catPool = poolByCat[cat] || [];
    const num = pickNumber(rule.nums);
    if (num) {
      const body = rule.text.slice(0, num.start) + '___' + rule.text.slice(num.end);
      const correct = formatNumLabel(num.num, num.unit);
      const d = numericDistractorLabels(num.num, num.unit, 3).filter((l) => l !== correct);
      if (d.length >= 2) {
        while (d.length < 3) d.push(formatNumLabel(num.num + d.length + 7, num.unit));
        const opts = shuffled([correct].concat(d.slice(0, 3)), rng);
        return {
          id: 'q' + (i + 1), type: 'mcq', category: cat,
          prompt: '빈칸에 들어갈 숫자로 알맞은 것은?',
          body: body, options: opts, answer: opts.indexOf(correct),
          reason: categoryWhy(cat), source: rule.text
        };
      }
    }
    const target = bestBlank(rule.text);
    if (target) {
      const tokens = rule.text.split(/\s+/);
      tokens[target.idx] = '___' + target.josa + target.punct;
      const body = tokens.join(' ');
      const d = pickDistractors(target.stem, rule.text, catPool, poolAll, rng);
      if (d.length >= 3) {
        const opts = shuffled([target.stem].concat(d), rng);
        return {
          id: 'q' + (i + 1), type: 'mcq', category: cat,
          prompt: '빈칸에 들어갈 말로 알맞은 것은?',
          body: body, options: opts, answer: opts.indexOf(target.stem),
          reason: categoryWhy(cat), source: rule.text
        };
      }
    }
    return null;
  }
  function buildOxQuestion(rule, wantFalse, i) {
    let statement = rule.text;
    let isFalse = false;
    if (wantFalse) {
      const f = makeFalseStatement(rule);
      if (f && f.text && f.text !== rule.text) { statement = f.text; isFalse = true; }
    }
    return {
      id: 'q' + (i + 1), type: 'ox', category: rule.category,
      prompt: '이 규칙, 매뉴얼에 맞을까요?',
      body: statement, options: ['O', 'X'], answer: isFalse ? 1 : 0,
      reason: (isFalse ? '매뉴얼 원문과 바뀐 부분이 있어요. ' : '') + categoryWhy(rule.category),
      source: rule.text
    };
  }

  function generateQuestions(manualText) {
    const text = String(manualText || '').trim();
    const rules = parseManual(text);
    if (!rules.length) {
      return { error: '매뉴얼에서 규칙을 찾지 못했어요. “~한다”, “~하지 않는다”처럼 규칙 문장을 넣어 주세요.' };
    }
    const rng = mulberry32(hashStr(text));
    const poolAll = [];
    const poolByCat = {};
    for (const r of rules) {
      const stems = nounCandidates(r.text).map((c) => c.stem);
      if (!poolByCat[r.category]) poolByCat[r.category] = [];
      for (const s of stems) { poolByCat[r.category].push(s); poolAll.push(s); }
    }
    const analysed = rules.map((r, i) => ({ text: r.text, category: r.category, i: i, nums: findNumbers(r.text) }));
    const groups = new Map();
    for (const a of analysed) {
      if (!groups.has(a.category)) groups.set(a.category, []);
      groups.get(a.category).push(a);
    }
    const scoreOf = (a) => (a.nums.length ? 3 : 0) + (NEG_RE.test(a.text) ? 2 : 0) + (bestBlank(a.text) ? 1 : 0);
    for (const entry of groups) {
      const sh = shuffled(entry[1], rng);
      sh.sort((x, y) => scoreOf(y) - scoreOf(x));
      groups.set(entry[0], sh);
    }
    const cats = Array.from(groups.keys());
    const picked = [];
    let guard = 0;
    while (picked.length < TARGET_N && guard < 100) {
      guard++;
      let progressed = false;
      for (const cat of cats) {
        const arr = groups.get(cat);
        if (arr && arr.length) { picked.push(arr.shift()); progressed = true; if (picked.length >= TARGET_N) break; }
      }
      if (!progressed) break;
    }
    const n = picked.length;
    const pattern = n === 5 ? ['mcq', 'ox', 'mcq', 'mcq', 'ox'] : Array.from({ length: n }, function (_, i) { return i % 3 === 1 ? 'ox' : 'mcq'; });
    const canMcq = (rule) => !!(pickNumber(rule.nums) || bestBlank(rule.text));
    const types = picked.map(function (rule, i) {
      if (pattern[i] === 'mcq' && !canMcq(rule)) return 'ox';
      return pattern[i];
    });
    const countType = (t) => types.filter(function (x) { return x === t; }).length;
    if (n >= 4 && countType('ox') < 2) {
      for (let i = n - 1; i >= 0 && countType('ox') < 2; i--) if (types[i] === 'mcq' && picked[i].nums.length) types[i] = 'ox';
      for (let i = n - 1; i >= 0 && countType('ox') < 2; i--) if (types[i] === 'mcq' && NEG_RE.test(picked[i].text)) types[i] = 'ox';
      for (let i = n - 1; i >= 0 && countType('ox') < 2; i--) if (types[i] === 'mcq') types[i] = 'ox';
    }
    if (n >= 4 && countType('mcq') < 2) {
      for (let i = 0; i < n && countType('mcq') < 2; i++) if (types[i] === 'ox' && canMcq(picked[i])) types[i] = 'mcq';
    }
    if (countType('ox') === 0 && n >= 3) {
      for (let i = n - 1; i >= 0; i--) if (picked[i].nums.length || NEG_RE.test(picked[i].text) || bestBlank(picked[i].text)) { types[i] = 'ox'; break; }
    }
    const qs = [];
    let oxSeq = 0;
    for (let i = 0; i < n; i++) {
      const rule = picked[i];
      let q = null;
      if (types[i] === 'mcq') q = buildMcqQuestion(rule, poolAll, poolByCat, rng, qs.length);
      if (!q) {
        q = buildOxQuestion(rule, oxSeq % 2 === 1, qs.length);
        oxSeq++;
      }
      if (q) qs.push(q);
    }
    return { questions: qs, ruleCount: rules.length };
  }

  /* ============================================================
   * 3. 상태 · 저장소
   * ============================================================ */
  const LS_OWNER = 'first3days.owner.v1';
  const LS_WORKER = 'first3days.worker.v1';
  const LS_MODE = 'first3days.mode.v1';

  const state = {
    mode: 'owner',
    workerView: 'intro',
    quiz: null,
    quizSource: 'local',
    draft: { manualText: '', storeName: '', industry: null },
    manualPanelOpen: false,
    editingId: null,
    editDraft: null,
    newId: null,
    confirmDeleteId: null,
    worker: null,
    print: null,
    scrollToFeedback: false,
    review: null,        // 오답 복습 { indices, pos, picks, finished }
    sharedResult: null   // #result= 공유 링크로 열었을 때
  };

  function normalizeQuestion(q, i) {
    const type = q && q.type === 'ox' ? 'ox' : 'mcq';
    const options = type === 'ox' ? ['O', 'X'] : (Array.isArray(q && q.options) && q.options.length ? q.options.map(String) : ['', '', '', '']);
    const cat = q && q.category && CATEGORIES[q.category] ? q.category : '기타';
    return {
      id: (q && q.id) || ('q' + (i + 1)),
      type: type,
      category: cat,
      prompt: (q && q.prompt) || (type === 'ox' ? '이 규칙, 매뉴얼에 맞을까요?' : '빈칸에 들어갈 말로 알맞은 것은?'),
      body: (q && q.body) || '',
      options: options,
      answer: clamp(Number.isInteger(q && q.answer) ? q.answer : 0, 0, options.length - 1),
      reason: (q && q.reason) || '',
      source: (q && q.source) || ''
    };
  }
  function loadOwner() {
    try {
      const raw = localStorage.getItem(LS_OWNER);
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (!d || !Array.isArray(d.questions)) return null;
      const questions = d.questions.map(normalizeQuestion);
      return {
        storeName: d.storeName || '우리 매장',
        industry: d.industry || null,
        passCount: clamp(Number(d.passCount) || Math.min(4, Math.max(1, questions.length)), 1, Math.max(1, questions.length)),
        manualText: d.manualText || '',
        ruleCount: d.ruleCount || 0,
        createdAt: d.createdAt || Date.now(),
        questions: questions
      };
    } catch (e) { return null; }
  }
  function saveOwner() {
    if (state.quizSource !== 'local' || !state.quiz) return;
    try { localStorage.setItem(LS_OWNER, JSON.stringify(state.quiz)); } catch (e) { /* 저장 공간이 없으면 넘어감 */ }
  }
  function normalizeQuizFromShare(d) {
    const qs = (Array.isArray(d.q) ? d.q : []).map(function (x, i) {
      return normalizeQuestion({ id: 'q' + (i + 1), type: x.t, category: x.c, prompt: x.p, body: x.b, options: x.o, answer: x.a, reason: x.e, source: x.s }, i);
    });
    if (!qs.length) return null;
    return {
      storeName: d.n || '우리 매장',
      industry: d.i || null,
      passCount: clamp(Number.isInteger(d.p) ? d.p : Math.min(4, qs.length), 1, qs.length),
      manualText: '',
      ruleCount: 0,
      createdAt: Date.now(),
      questions: qs
    };
  }
  function buildShareLink() {
    const q = state.quiz;
    if (!q) return '';
    const payload = {
      v: 1, n: q.storeName, i: q.industry || '', p: q.passCount,
      q: q.questions.map(function (x) {
        return { t: x.type, c: x.category, p: x.prompt, b: x.body, o: x.options, a: x.answer, e: x.reason, s: x.source };
      })
    };
    const base = location.href.split('#')[0];
    return base + '#quiz=' + b64urlEncode(JSON.stringify(payload));
  }
  function decodeQuizCode(code) {
    try {
      const d = JSON.parse(b64urlDecode(code));
      if (!d || !Array.isArray(d.q)) return null;
      return normalizeQuizFromShare(d);
    } catch (e) { return null; }
  }
  function readHashQuiz() {
    const m = (location.hash || '').match(/[#&]quiz=([A-Za-z0-9_-]+)/);
    if (!m) return null;
    return decodeQuizCode(m[1]);
  }

  function quizFingerprint(q) {
    return 'f' + hashStr(JSON.stringify(q.questions) + '|' + q.storeName + '|' + q.passCount).toString(36);
  }
  function freshWorker() {
    return { fingerprint: null, name: '', answers: [], current: 0, phase: 'intro', signature: null, completedAt: null };
  }
  function loadWorkerSession(q) {
    const fp = quizFingerprint(q);
    try {
      const all = JSON.parse(localStorage.getItem(LS_WORKER) || '{}');
      const s = all[fp];
      if (s && Array.isArray(s.answers)) {
        const w = freshWorker();
        w.fingerprint = fp;
        w.name = typeof s.name === 'string' ? s.name : '';
        w.answers = s.answers;
        w.current = clamp(Number(s.current) || 0, 0, Math.max(0, q.questions.length - 1));
        w.phase = ['intro', 'quiz', 'result', 'done'].indexOf(s.phase) !== -1 ? s.phase : 'intro';
        w.signature = s.signature || null;
        w.completedAt = s.completedAt || null;
        return w;
      }
    } catch (e) { /* 무시 */ }
    const f = freshWorker();
    f.fingerprint = fp;
    return f;
  }
  function saveWorkerSession() {
    if (!state.worker || !state.quiz) return;
    try {
      const fp = quizFingerprint(state.quiz);
      state.worker.fingerprint = fp;
      const all = JSON.parse(localStorage.getItem(LS_WORKER) || '{}');
      all[fp] = state.worker;
      localStorage.setItem(LS_WORKER, JSON.stringify(all));
    } catch (e) { /* 무시 */ }
  }
  function workerScore(q, w) {
    let score = 0;
    for (let i = 0; i < q.questions.length; i++) if (w.answers[i] === q.questions[i].answer) score++;
    return score;
  }
  function effectivePass(q) { return Math.min(q.passCount || 1, q.questions.length); }

  /* ============================================================
   * 4. 렌더링
   * ============================================================ */
  function clozeHtml(text) {
    return esc(text).replace(/_{3,}/g, '<span class="blank" aria-label="빈칸"></span>');
  }
  function optionLabel(item, choice) {
    if (choice === undefined || choice === null) return '없음';
    if (item.type === 'ox') return choice === 0 ? 'O (맞아요)' : 'X (아니에요)';
    return item.options[choice] != null ? item.options[choice] : String(choice);
  }

  function render() {
    updateChrome();
    const app = document.getElementById('app');
    app.innerHTML = state.mode === 'owner' ? renderOwner() : renderWorker();
    afterRender();
  }
  function updateChrome() {
    const btns = document.querySelectorAll('.mode-btn');
    btns.forEach(function (b) {
      const on = b.dataset.mode === state.mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function afterRender() {
    if (state.mode === 'worker' && state.workerView === 'result') initSignaturePad();
    if (state.scrollToFeedback) {
      state.scrollToFeedback = false;
      const fb = document.getElementById('feedback');
      if (fb) fb.scrollIntoView({ block: 'nearest' });
    }
  }

  /* ---------- 사장님 ---------- */
  function renderOwner() {
    if (!state.quiz) return renderLanding();
    return renderEditor();
  }
  function renderLanding() {
    const d = state.draft;
    const presetBtns = Object.keys(PRESETS).map(function (k) {
      const p = PRESETS[k];
      return '<button type="button" class="preset ' + (d.industry === k ? 'is-active' : '') + '" data-action="load-preset" data-preset="' + k + '">' + p.emoji + ' ' + esc(p.label) + ' 매뉴얼</button>';
    }).join('');
    return '' +
      '<section class="hero">' +
        '<span class="chip chip-green">사장님 모드</span>' +
        '<h1 class="hero-title">매뉴얼만 붙여넣으면,<br><em class="hl">첫 3일에 물어볼 5문항</em>이 돼요.</h1>' +
        '<p class="hero-sub">오픈·마감·POS·위생·클레임 규칙을 읽고 객관식과 OX 퀴즈를 바로 만들어 드려요.<br> 서버도 로그인도 없이, 이 브라우저 안에서만 돌아가요.</p>' +
      '</section>' +
      '<section class="card manual-card">' +
        '<div class="card-head">' +
          '<h2 class="card-title">매장 매뉴얼</h2>' +
          '<div class="preset-row"><span class="preset-label">업종 프리셋</span>' + presetBtns + '</div>' +
        '</div>' +
        '<textarea id="manual-input" class="manual-input" spellcheck="false" placeholder="' + esc(MANUAL_PLACEHOLDER) + '">' + esc(d.manualText) + '</textarea>' +
        '<div class="form-row">' +
          '<label class="field grow"><span class="field-label">매장 이름</span>' +
            '<input id="store-input" class="text-input" type="text" placeholder="예: 달빛 커피" value="' + esc(d.storeName) + '" maxlength="40">' +
          '</label>' +
          '<button type="button" class="btn btn-primary btn-lg" data-action="generate">5문항 퀴즈 만들기 <span aria-hidden="true">→</span></button>' +
        '</div>' +
        '<p class="helper">프리셋을 눌러 바로 체험해 볼 수도 있어요. 매뉴얼 내용은 어디에도 전송되지 않아요.</p>' +
      '</section>' +
      '<p class="flowhint">매뉴얼 붙여넣기 → 5문항 자동 생성 → 링크·인쇄로 알바생에게 전달</p>';
  }

  function renderEditor() {
    const q = state.quiz;
    const n = q.questions.length;
    const mcq = q.questions.filter(function (x) { return x.type === 'mcq'; }).length;
    const ox = n - mcq;
    const link = buildShareLink();
    const srcNote = state.quizSource === 'shared'
      ? '<div class="shared-banner">공유 링크로 열린 퀴즈예요. <button type="button" class="btn-link" data-action="claim-quiz">내 퀴즈로 저장</button></div>'
      : '';
    const passOptions = Array.from({ length: Math.max(1, n) }, function (_, i) { return i + 1; }).map(function (k) {
      return '<option value="' + k + '" ' + (k === Math.min(q.passCount, Math.max(1, n)) ? 'selected' : '') + '>' + k + '문항 이상</option>';
    }).join('');
    const cards = n
      ? q.questions.map(function (item, i) { return renderQuestionCard(item, i, n); }).join('')
      : '<p class="empty-note">문항이 모두 비었어요. 아래에서 새 문항을 추가해 보세요.</p>';
    return '' +
      '<section class="summary card">' +
        '<span class="chip chip-green">사장님 모드 · 퀴즈 준비 완료</span>' +
        '<h2 class="summary-title">' + esc(q.storeName) + ' 첫 3일 퀴즈</h2>' +
        '<div class="meta-row">' +
          '<span class="chip">총 ' + n + '문항</span>' +
          (n ? '<span class="chip">객관식 ' + mcq + ' · OX ' + ox + '</span>' : '') +
          (n ? '<label class="chip chip-select">합격 기준 <select id="pass-select" aria-label="합격 기준 문항 수">' + passOptions + '</select></label>' : '') +
          (q.ruleCount ? '<span class="chip">매뉴얼 규칙 ' + q.ruleCount + '개에서 추출</span>' : '') +
        '</div>' +
        srcNote +
        '<div class="action-row">' +
          '<button type="button" class="btn btn-primary btn-lg" data-action="go-worker">알바생 모드로 풀어보기 →</button>' +
          '<button type="button" class="btn btn-soft" data-action="print-exam"' + (n ? '' : ' disabled') + '>시험지 인쇄</button>' +
          '<button type="button" class="btn btn-soft" data-action="print-cert"' + (n ? '' : ' disabled') + '>교육 확인서 인쇄</button>' +
          '<button type="button" class="btn btn-ghost" data-action="toggle-manual">' + (state.manualPanelOpen ? '매뉴얼 닫기' : '매뉴얼 수정') + '</button>' +
        '</div>' +
        '<div class="share-box">' +
          '<label class="share-label" for="share-link">알바생에게 보낼 공유 링크 <span>서버 없이 링크 안에 퀴즈가 통째로 담겨 있어요</span></label>' +
          '<div class="share-row">' +
            '<input id="share-link" class="share-input" type="text" readonly value="' + esc(link) + '">' +
            '<button type="button" class="btn btn-ink" data-action="copy-link">복사</button>' +
          '</div>' +
        '</div>' +
      '</section>' +
      (state.manualPanelOpen ? renderManualPanel() : '') +
      '<section class="qlist" aria-label="퀴즈 문항">' + cards + '</section>' +
      '<button type="button" class="add-q" data-action="add-question">＋ 문항 추가하기</button>';
  }

  function renderManualPanel() {
    const d = state.draft;
    const presetBtns = Object.keys(PRESETS).map(function (k) {
      const p = PRESETS[k];
      return '<button type="button" class="preset ' + (d.industry === k ? 'is-active' : '') + '" data-action="load-preset-edit" data-preset="' + k + '">' + p.emoji + ' ' + esc(p.label) + '</button>';
    }).join('');
    return '' +
      '<section class="card manual-panel">' +
        '<div class="card-head">' +
          '<h3 class="card-title">매뉴얼 고치기</h3>' +
          '<div class="preset-row"><span class="preset-label">프리셋</span>' + presetBtns + '</div>' +
        '</div>' +
        '<textarea id="manual-edit" class="manual-input" spellcheck="false">' + esc(d.manualText) + '</textarea>' +
        '<div class="form-row">' +
          '<label class="field grow"><span class="field-label">매장 이름</span>' +
            '<input id="store-edit" class="text-input" type="text" value="' + esc(d.storeName) + '" maxlength="40">' +
          '</label>' +
          '<button type="button" class="btn btn-primary" data-action="regenerate">이 매뉴얼로 다시 만들기</button>' +
        '</div>' +
        '<p class="helper">다시 만들면 지금 문항이 새 5문항으로 바뀌어요.</p>' +
      '</section>';
  }

  function renderQuestionCard(item, i, n) {
    if (state.editingId === item.id) return renderEditCard(item, i);
    const cls = categoryCls(item.category);
    const typeLabel = item.type === 'ox' ? 'O · X' : '객관식';
    let optsHtml;
    if (item.type === 'ox') {
      optsHtml = '<div class="ox-preview">' +
        '<span class="ox-pill ' + (item.answer === 0 ? 'is-correct' : '') + '">O <small>맞아요</small></span>' +
        '<span class="ox-pill ' + (item.answer === 1 ? 'is-correct' : '') + '">X <small>아니에요</small></span>' +
        '</div>';
    } else {
      optsHtml = '<div class="opt-grid">' + item.options.map(function (o, j) {
        return '<div class="opt ' + (j === item.answer ? 'is-correct' : '') + '"><span class="opt-badge">' + (LETTERS[j] || (j + 1)) + '</span><span>' + esc(o) + '</span>' + (j === item.answer ? '<span class="opt-flag">정답</span>' : '') + '</div>';
      }).join('') + '</div>';
    }
    const confirmRow = state.confirmDeleteId === item.id
      ? '<div class="confirm-row"><span>이 문항을 삭제할까요?</span><button type="button" class="btn-danger-sm" data-action="confirm-delete" data-id="' + esc(item.id) + '">삭제</button><button type="button" class="btn-ghost-sm" data-action="cancel-delete">취소</button></div>'
      : '';
    return '' +
      '<article class="qcard card" data-qid="' + esc(item.id) + '">' +
        '<header class="qcard-head">' +
          '<span class="chip ' + cls + '">' + esc(item.category) + '</span>' +
          '<span class="chip chip-type">' + typeLabel + '</span>' +
          '<span class="qcard-num">문항 ' + (i + 1) + '</span>' +
          '<div class="qcard-tools">' +
            '<button type="button" class="icon-btn" data-action="move-up" data-id="' + esc(item.id) + '" ' + (i === 0 ? 'disabled' : '') + ' aria-label="위로">↑</button>' +
            '<button type="button" class="icon-btn" data-action="move-down" data-id="' + esc(item.id) + '" ' + (i === n - 1 ? 'disabled' : '') + ' aria-label="아래로">↓</button>' +
            '<button type="button" class="tool-btn" data-action="edit-question" data-id="' + esc(item.id) + '">편집</button>' +
            '<button type="button" class="tool-btn danger" data-action="ask-delete" data-id="' + esc(item.id) + '">삭제</button>' +
          '</div>' +
        '</header>' +
        '<p class="qcard-prompt">' + esc(item.prompt) + '</p>' +
        '<p class="qcard-body">' + (item.type === 'ox' ? esc(item.body) : clozeHtml(item.body)) + '</p>' +
        optsHtml +
        '<div class="explain-box">' +
          '<p class="explain-label">왜 이 규칙일까요?</p>' +
          '<p class="explain-text">' + esc(item.reason || categoryWhy(item.category)) + '</p>' +
          '<p class="explain-source">매뉴얼 원문 · “' + esc(item.source || item.body) + '”</p>' +
        '</div>' +
        confirmRow +
      '</article>';
  }

  function renderEditCard(item, i) {
    const d = state.editDraft;
    const isOx = d.type === 'ox';
    const catOpts = Object.keys(CATEGORIES).map(function (c) {
      return '<option ' + (c === d.category ? 'selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    const optsBlock = isOx
      ? '<div class="field"><span class="field-label">정답</span>' +
          '<div class="seg seg-wide">' +
            '<button type="button" class="seg-btn ' + (d.answer === 0 ? 'is-active' : '') + '" data-action="edit-ox-answer" data-answer="0">O — 매뉴얼에 맞는 규칙</button>' +
            '<button type="button" class="seg-btn ' + (d.answer === 1 ? 'is-active' : '') + '" data-action="edit-ox-answer" data-answer="1">X — 틀린 규칙</button>' +
          '</div></div>'
      : '<div class="field"><span class="field-label">보기 4개 · 정답을 고르세요</span>' +
          '<div class="edit-opts">' + [0, 1, 2, 3].map(function (j) {
            return '<div class="edit-opt">' +
              '<label class="radio-dot"><input type="radio" name="edit-correct" value="' + j + '" ' + (d.answer === j ? 'checked' : '') + '><span>' + LETTERS[j] + '</span></label>' +
              '<input class="text-input" type="text" data-opt="' + j + '" value="' + esc(d.options[j] || '') + '" placeholder="보기 ' + LETTERS[j] + '" maxlength="60">' +
            '</div>';
          }).join('') + '</div></div>';
    return '' +
      '<article class="qcard card is-editing" data-qid="' + esc(item.id) + '">' +
        '<header class="qcard-head">' +
          '<span class="qcard-num">문항 ' + (i + 1) + ' 편집</span>' +
          '<div class="seg" role="group" aria-label="문항 유형">' +
            '<button type="button" class="seg-btn ' + (!isOx ? 'is-active' : '') + '" data-action="edit-type" data-type="mcq">객관식</button>' +
            '<button type="button" class="seg-btn ' + (isOx ? 'is-active' : '') + '" data-action="edit-type" data-type="ox">O · X</button>' +
          '</div>' +
        '</header>' +
        '<div class="edit-grid">' +
          '<label class="field"><span class="field-label">분류</span><select id="edit-category" class="text-input">' + catOpts + '</select></label>' +
          '<label class="field"><span class="field-label">질문</span><input id="edit-prompt" class="text-input" type="text" value="' + esc(d.prompt) + '" maxlength="90"></label>' +
        '</div>' +
        '<label class="field"><span class="field-label">' + (isOx ? '문장 (알바생이 O/X를 고를 문장)' : '본문 (빈칸은 ___ 로 표시)') + '</span>' +
          '<textarea id="edit-body" class="text-input" rows="2">' + esc(d.body) + '</textarea></label>' +
        optsBlock +
        '<label class="field"><span class="field-label">해설 — 왜 이 규칙일까요?</span>' +
          '<textarea id="edit-reason" class="text-input" rows="2">' + esc(d.reason) + '</textarea></label>' +
        '<label class="field"><span class="field-label">매뉴얼 원문</span>' +
          '<input id="edit-source" class="text-input" type="text" value="' + esc(d.source) + '" maxlength="240"></label>' +
        '<p class="edit-error" id="edit-error"></p>' +
        '<div class="edit-actions">' +
          '<button type="button" class="btn btn-primary" data-action="save-question" data-id="' + esc(item.id) + '">저장</button>' +
          '<button type="button" class="btn btn-ghost" data-action="cancel-edit" data-id="' + esc(item.id) + '">취소</button>' +
        '</div>' +
      '</article>';
  }

  /* ---------- 결과 공유 링크 · 공유 결과 카드 (v2) ---------- */
  function encodeResultCode() {
    const q = state.quiz, w = state.worker;
    if (!q || !w) return '';
    const n = q.questions.length;
    const score = workerScore(q, w);
    const pass = effectivePass(q);
    const payload = { v: 1, n: q.storeName, nm: w.name, s: score, t: n, p: pass, ok: score >= pass, d: w.completedAt || new Date().toISOString() };
    return b64urlEncode(JSON.stringify(payload));
  }
  function buildResultLink() {
    if (!state.quiz || !state.worker) return '';
    const share = buildShareLink();
    const code = encodeResultCode();
    if (!share || !code) return '';
    return share + '&result=' + code;
  }
  function decodeResult(code) {
    try {
      const d = JSON.parse(b64urlDecode(code));
      if (!d || typeof d !== 'object') return null;
      const s = Number(d.s), t = Number(d.t), p = Number(d.p);
      if (!isFinite(s) || !isFinite(t) || t < 1) return null;
      return {
        v: 1, n: String(d.n || '우리 매장'), nm: String(d.nm || ''), s: s, t: t,
        p: isFinite(p) ? p : t, ok: !!d.ok, d: typeof d.d === 'string' ? d.d : ''
      };
    } catch (e) { return null; }
  }
  function readHashResult() {
    const m = (location.hash || '').match(/[#&]result=([A-Za-z0-9_-]+)/);
    return m ? decodeResult(m[1]) : null;
  }
  function sharedResultText(r) {
    return '[첫 3일 숙지 결과] ' + r.n + ' — ' + (r.nm || '알바생') + ' · ' + r.s + '/' + r.t + ' (합격 기준 ' + r.p + '문항 이상) · ' +
      (r.ok ? '합격' : '재시험 필요') + (r.d ? ' · ' + formatDateKR(r.d) : '');
  }
  function renderSharedResult() {
    const r = state.sharedResult;
    const pass = !!r.ok;
    const dateStr = r.d ? formatDateKR(r.d) : '';
    return '' +
      '<section class="done-wrap">' +
        '<article class="certificate card">' +
          '<p class="cert-kicker">첫 3일 온보딩 · 결과 공유</p>' +
          '<h2 class="cert-title">' + esc(r.nm || '알바생') + '님 결과</h2>' +
          '<p class="cert-lead">' + esc(r.n) + ' 첫 3일 숙지 퀴즈</p>' +
          '<div class="cert-name">' + esc(r.nm || '') + '</div>' +
          '<div class="cert-meta">' +
            '<div><span>점수</span><strong>' + r.s + ' / ' + r.t + '</strong></div>' +
            '<div><span>합격 기준</span><strong>' + r.p + '문항 이상</strong></div>' +
            '<div><span>완료일</span><strong>' + esc(dateStr) + '</strong></div>' +
          '</div>' +
          '<p class="shared-verdict ' + (pass ? 'is-pass' : 'is-fail') + '">' + (pass ? '합격 — 첫 3일 숙지를 마쳤어요 ✓' : '아직 합격 기준에 못 미쳤어요 — 다시 풀어 보세요') + '</p>' +
          '<div class="action-row center">' +
            '<button type="button" class="btn btn-primary btn-lg" data-action="copy-shared">결과 텍스트 복사</button>' +
            '<button type="button" class="btn btn-soft" data-action="open-shared-quiz">' + (state.quiz ? '퀴즈 화면으로 돌아가기' : '퀴즈 열기') + '</button>' +
          '</div>' +
          '<p class="helper center">이 카드는 링크에 담긴 결과예요. 점수를 바꾸려면 퀴즈를 다시 풀어 주세요.</p>' +
        '</article>' +
      '</section>';
  }

  /* ---------- 오답 복습 모드 (v2) ---------- */
  function wrongIndicesOf(q, w) {
    const out = [];
    q.questions.forEach(function (item, i) { if (w.answers[i] !== item.answer) out.push(i); });
    return out;
  }
  function renderReview() {
    const q = state.quiz;
    const rv = state.review;
    if (rv.finished) return renderReviewDone();
    const n = rv.indices.length;
    const pos = clamp(rv.pos, 0, n - 1);
    const item = q.questions[rv.indices[pos]];
    const picked = rv.picks[pos];
    const revealed = picked !== undefined && picked !== null;
    const pct = Math.round(((pos + (revealed ? 1 : 0.35)) / n) * 100);
    const cls = categoryCls(item.category);
    let optionsHtml;
    if (item.type === 'ox') {
      optionsHtml = '<div class="ox-btns">' + [0, 1].map(function (j) {
        let c = 'ox-btn';
        if (revealed) {
          if (j === item.answer) c += ' is-correct';
          if (j === picked && j !== item.answer) c += ' is-wrong';
          if (j !== picked && j !== item.answer) c += ' is-dim';
        }
        return '<button type="button" class="' + c + '" data-action="review-answer" data-choice="' + j + '" ' + (revealed ? 'disabled' : '') + '>' +
          '<span class="ox-mark">' + (j === 0 ? 'O' : 'X') + '</span><span class="ox-sub">' + (j === 0 ? '맞아요' : '아니에요') + '</span></button>';
      }).join('') + '</div>';
    } else {
      optionsHtml = '<div class="opt-btns">' + item.options.map(function (opt, j) {
        let c = 'opt-btn';
        if (revealed) {
          if (j === item.answer) c += ' is-correct';
          if (j === picked && j !== item.answer) c += ' is-wrong';
          if (j !== picked && j !== item.answer) c += ' is-dim';
        }
        return '<button type="button" class="' + c + '" data-action="review-answer" data-choice="' + j + '" ' + (revealed ? 'disabled' : '') + '>' +
          '<span class="opt-letter">' + (LETTERS[j] || (j + 1)) + '</span><span class="opt-text">' + esc(opt) + '</span>' +
          (revealed && j === picked ? '<span class="opt-my">내 답</span>' : '') + '</button>';
      }).join('') + '</div>';
    }
    const correctLabel = optionLabel(item, item.answer);
    const isCorrect = revealed && picked === item.answer;
    let feedback = '';
    if (revealed) {
      feedback = '<div class="feedback ' + (isCorrect ? 'ok' : 'bad') + '" id="feedback">' +
        '<p class="fb-head">' + (isCorrect ? '이번엔 딱 맞았어요! 👏' : '아직 아쉬워요. 정답은 <b>' + esc(correctLabel) + '</b>예요.') + '</p>' +
        '<div class="fb-box">' +
          '<p class="fb-label">왜 이 규칙일까요?</p>' +
          '<p class="fb-reason">' + esc(item.reason || categoryWhy(item.category)) + '</p>' +
          '<p class="fb-source">매뉴얼 원문 · “' + esc(item.source || item.body) + '”</p>' +
        '</div>' +
        '<button type="button" class="btn btn-primary btn-lg btn-block" data-action="review-next">' + (pos === n - 1 ? '복습 결과 보기 →' : '다음 복습 문제 →') + '</button>' +
      '</div>';
    }
    return '' +
      '<section class="quiz-wrap review-wrap">' +
        '<div class="review-banner"><span class="chip chip-amber">오답 복습</span><span class="review-banner-text">틀린 문제만 다시 풀어요 · 원래 점수는 그대로예요</span><span class="quiz-count">' + (pos + 1) + ' / ' + n + '</span></div>' +
        '<div class="progress"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
        '<article class="quiz-card card">' +
          '<div class="meta-row"><span class="chip ' + cls + '">' + esc(item.category) + '</span><span class="chip chip-type">' + (item.type === 'ox' ? 'O · X' : '객관식') + '</span><span class="chip chip-amber">원래 ' + (rv.indices[pos] + 1) + '번 문제</span></div>' +
          '<p class="quiz-prompt">' + esc(item.prompt) + '</p>' +
          '<p class="quiz-body">' + (item.type === 'ox' ? esc(item.body) : clozeHtml(item.body)) + '</p>' +
          optionsHtml +
          feedback +
        '</article>' +
      '</section>';
  }
  function renderReviewDone() {
    const q = state.quiz;
    const rv = state.review;
    const n = rv.indices.length;
    let ok = 0;
    rv.indices.forEach(function (qi, k) { if (rv.picks[k] === q.questions[qi].answer) ok++; });
    const allOk = ok === n;
    return '' +
      '<section class="result-wrap review-wrap">' +
        '<article class="result-card card">' +
          '<div class="result-top">' +
            '<div class="score-circle ' + (allOk ? 'pass' : 'fail') + '"><span class="score-num">' + ok + '</span><span class="score-of">/ ' + n + '</span></div>' +
            '<div class="result-text">' +
              '<span class="chip ' + (allOk ? 'chip-green' : 'chip-amber') + '">복습 완료</span>' +
              '<h2 class="result-title">' + (allOk ? '틀린 문제를 모두 맞혔어요!' : '한 번 더 보면 좋은 문제가 ' + (n - ok) + '개 남았어요') + '</h2>' +
              '<p class="result-sub">' + n + '문항 중 ' + ok + '문항을 맞혔어요. 복습은 연습 기록이고, 원래 결과 점수는 그대로예요.</p>' +
            '</div>' +
          '</div>' +
          '<div class="action-row center" style="margin-top:24px">' +
            (allOk ? '' : '<button type="button" class="btn btn-primary btn-lg" data-action="review-restart">틀린 문제 다시 복습</button>') +
            '<button type="button" class="btn btn-soft btn-lg" data-action="end-review">결과로 돌아가기</button>' +
          '</div>' +
        '</article>' +
      '</section>';
  }

  /* ---------- 알바생 ---------- */
  function renderWorker() {
    if (state.workerView === 'shared' && state.sharedResult) return renderSharedResult();
    if (!state.quiz || !state.quiz.questions.length) return renderWorkerEmpty();
    if (state.review) return renderReview();
    if (!state.worker) state.worker = loadWorkerSession(state.quiz);
    if (state.workerView === 'quiz') return renderQuizQuestion();
    if (state.workerView === 'result') return renderResult();
    if (state.workerView === 'done') return renderDone();
    return renderWorkerIntro();
  }

  function renderWorkerEmpty() {
    return '' +
      '<section class="worker-intro card">' +
        '<span class="chip chip-amber">알바생 모드</span>' +
        '<h2 class="intro-title">아직 풀 퀴즈가 없어요</h2>' +
        '<p class="intro-sub">사장님에게 받은 공유 링크로 열면 첫 3일 퀴즈가 바로 나타나요. 링크를 아래에 붙여넣어도 돼요.</p>' +
        '<div class="share-row">' +
          '<input id="paste-link" class="text-input" type="text" placeholder="https://…/#quiz=… 공유 링크 붙여넣기">' +
          '<button type="button" class="btn btn-primary" data-action="open-link">열기</button>' +
        '</div>' +
        '<p class="helper">사장님이라면 <button type="button" class="btn-link" data-action="go-owner-create">사장님 모드에서 매뉴얼로 만들기</button></p>' +
      '</section>';
  }

  function renderWorkerIntro() {
    const q = state.quiz;
    const n = q.questions.length;
    const pass = effectivePass(q);
    const w = state.worker;
    const isShared = state.quizSource === 'shared';
    return '' +
      '<section class="worker-intro card">' +
        '<span class="chip ' + (isShared ? 'chip-amber' : 'chip-green') + '">' + (isShared ? '공유 링크로 도착했어요' : '알바생 모드') + '</span>' +
        '<h2 class="intro-title">' + esc(q.storeName) + '<br>첫 3일 숙지 퀴즈</h2>' +
        '<p class="intro-sub">첫 출근 3일 안에 꼭 알아야 할 규칙 ' + n + '문항이에요. 틀리면 바로 해설을 보여 드려요.</p>' +
        '<div class="meta-row">' +
          '<span class="chip">총 ' + n + '문항</span>' +
          '<span class="chip">약 ' + Math.max(1, Math.round(n * 0.4)) + '분</span>' +
          '<span class="chip">' + pass + '문항 이상 맞히면 합격</span>' +
        '</div>' +
        '<label class="field"><span class="field-label">이름</span>' +
          '<input id="worker-name-intro" class="text-input name-input" type="text" placeholder="예: 김알바" value="' + esc(w.name || '') + '" maxlength="20" autocomplete="name">' +
        '</label>' +
        '<button type="button" class="btn btn-primary btn-lg btn-block" id="start-quiz-btn" data-action="start-quiz" ' + ((w.name || '').trim() ? '' : 'disabled') + '>퀴즈 시작하기 →</button>' +
        '<p class="helper">답안은 이 기기에만 저장돼요. 서버로 보내지 않아요.</p>' +
      '</section>';
  }

  function renderQuizQuestion() {
    const q = state.quiz;
    const w = state.worker;
    const n = q.questions.length;
    const idx = clamp(w.current, 0, n - 1);
    const item = q.questions[idx];
    const picked = w.answers[idx];
    const revealed = picked !== undefined && picked !== null;
    const pct = Math.round(((idx + (revealed ? 1 : 0.35)) / n) * 100);
    const cls = categoryCls(item.category);
    let optionsHtml;
    if (item.type === 'ox') {
      optionsHtml = '<div class="ox-btns">' + [0, 1].map(function (j) {
        let c = 'ox-btn';
        if (revealed) {
          if (j === item.answer) c += ' is-correct';
          if (j === picked && j !== item.answer) c += ' is-wrong';
          if (j !== picked && j !== item.answer) c += ' is-dim';
        }
        return '<button type="button" class="' + c + '" data-action="answer" data-choice="' + j + '" ' + (revealed ? 'disabled' : '') + '>' +
          '<span class="ox-mark">' + (j === 0 ? 'O' : 'X') + '</span><span class="ox-sub">' + (j === 0 ? '맞아요' : '아니에요') + '</span></button>';
      }).join('') + '</div>';
    } else {
      optionsHtml = '<div class="opt-btns">' + item.options.map(function (opt, j) {
        let c = 'opt-btn';
        if (revealed) {
          if (j === item.answer) c += ' is-correct';
          if (j === picked && j !== item.answer) c += ' is-wrong';
          if (j !== picked && j !== item.answer) c += ' is-dim';
        }
        return '<button type="button" class="' + c + '" data-action="answer" data-choice="' + j + '" ' + (revealed ? 'disabled' : '') + '>' +
          '<span class="opt-letter">' + (LETTERS[j] || (j + 1)) + '</span><span class="opt-text">' + esc(opt) + '</span>' +
          (revealed && j === picked ? '<span class="opt-my">내 답</span>' : '') + '</button>';
      }).join('') + '</div>';
    }
    const correctLabel = optionLabel(item, item.answer);
    const isCorrect = revealed && picked === item.answer;
    let feedback = '';
    if (revealed) {
      feedback = '<div class="feedback ' + (isCorrect ? 'ok' : 'bad') + '" id="feedback">' +
        '<p class="fb-head">' + (isCorrect ? '딱 맞았어요! 👏' : '아쉬워요. 정답은 <b>' + esc(correctLabel) + '</b>예요.') + '</p>' +
        '<div class="fb-box">' +
          '<p class="fb-label">왜 이 규칙일까요?</p>' +
          '<p class="fb-reason">' + esc(item.reason || categoryWhy(item.category)) + '</p>' +
          '<p class="fb-source">매뉴얼 원문 · “' + esc(item.source || item.body) + '”</p>' +
        '</div>' +
        '<button type="button" class="btn btn-primary btn-lg btn-block" data-action="next-question">' + (idx === n - 1 ? '결과 보기 →' : '다음 문제 →') + '</button>' +
      '</div>';
    }
    return '' +
      '<section class="quiz-wrap">' +
        '<div class="quiz-top"><span class="quiz-who">' + esc(w.name) + '님 · 첫 3일 퀴즈</span><span class="quiz-count">' + (idx + 1) + ' / ' + n + '</span></div>' +
        '<div class="progress"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
        '<article class="quiz-card card">' +
          '<div class="meta-row"><span class="chip ' + cls + '">' + esc(item.category) + '</span><span class="chip chip-type">' + (item.type === 'ox' ? 'O · X' : '객관식') + '</span></div>' +
          '<p class="quiz-prompt">' + esc(item.prompt) + '</p>' +
          '<p class="quiz-body">' + (item.type === 'ox' ? esc(item.body) : clozeHtml(item.body)) + '</p>' +
          optionsHtml +
          feedback +
        '</article>' +
      '</section>';
  }

  function renderResult() {
    const q = state.quiz;
    const w = state.worker;
    const n = q.questions.length;
    const pass = effectivePass(q);
    const score = workerScore(q, w);
    const passed = score >= pass;
    const wrong = [];
    q.questions.forEach(function (item, i) { if (w.answers[i] !== item.answer) wrong.push({ item: item, i: i }); });
    const wrongHtml = wrong.length
      ? '<h3 class="section-h">틀린 문제 복습</h3>' +
        '<button type="button" class="btn btn-soft btn-block review-start" data-action="start-review">틀린 ' + wrong.length + '문항 다시 풀기 →</button>' +
        wrong.map(function (pair) {
          const item = pair.item, i = pair.i;
          return '<article class="review-card">' +
            '<p class="review-num">' + (i + 1) + '번 · ' + esc(item.category) + '</p>' +
            '<p class="review-prompt">' + esc(item.prompt) + '</p>' +
            '<p class="review-body">' + (item.type === 'ox' ? esc(item.body) : clozeHtml(item.body)) + '</p>' +
            '<p class="review-ans"><span class="badge-bad">내 답 ' + esc(optionLabel(item, w.answers[i])) + '</span> <span class="badge-good">정답 ' + esc(optionLabel(item, item.answer)) + '</span></p>' +
            '<div class="explain-box">' +
              '<p class="explain-label">왜 이 규칙일까요?</p>' +
              '<p class="explain-text">' + esc(item.reason || categoryWhy(item.category)) + '</p>' +
              '<p class="explain-source">매뉴얼 원문 · “' + esc(item.source || item.body) + '”</p>' +
            '</div>' +
          '</article>';
        }).join('')
      : '<div class="perfect-box">틀린 문제가 없어요. 완벽하게 숙지했어요! ✨</div>';
    const nameOk = (w.name || '').trim().length > 0;
    const actionHtml = passed
      ? '<button type="button" class="btn btn-primary btn-lg btn-block" id="complete-btn" data-action="complete-quiz" ' + (nameOk ? '' : 'disabled') + '>첫 3일 숙지 완료 ✓</button>' +
        '<p class="helper center">확인을 누르면 오늘 날짜와 서명이 들어간 교육 확인서가 만들어져요.</p>'
      : '<button type="button" class="btn btn-primary btn-lg btn-block" data-action="retry-quiz">한 번 더 풀기 ↻</button>' +
        '<p class="helper center">합격하면 이름과 서명을 확인하고 숙지 완료로 기록할 수 있어요.</p>';
    return '' +
      '<section class="result-wrap">' +
        '<article class="result-card card">' +
          '<div class="result-top">' +
            '<div class="score-circle ' + (passed ? 'pass' : 'fail') + '"><span class="score-num">' + score + '</span><span class="score-of">/ ' + n + '</span></div>' +
            '<div class="result-text">' +
              '<span class="chip ' + (passed ? 'chip-green' : 'chip-amber') + '">' + (passed ? '합격이에요' : '한 번 더 확인해요') + '</span>' +
              '<h2 class="result-title">' + (passed
                ? esc(w.name) + '님, 첫 3일 숙지 완료!'
                : esc(w.name) + '님, ' + Math.max(0, pass - score) + '문항만 더 맞히면 합격이에요') + '</h2>' +
              '<p class="result-sub">' + n + '문항 중 ' + score + '문항을 맞혔어요. 합격 기준은 ' + pass + '문항 이상이에요.</p>' +
            '</div>' +
          '</div>' +
          wrongHtml +
          '<div class="sign-panel">' +
            '<h3 class="section-h">' + (passed ? '이름과 서명을 확인해 주세요' : '이름 확인') + '</h3>' +
            '<label class="field"><span class="field-label">이름</span>' +
              '<input id="worker-name-result" class="text-input name-input" type="text" value="' + esc(w.name) + '" maxlength="20" autocomplete="name">' +
            '</label>' +
            '<div class="field"><span class="field-label">서명 <span class="field-hint">손가락이나 마우스로 서명해 주세요 (선택)</span></span>' +
              '<div class="sign-wrap">' +
                '<canvas id="sign-pad" class="sign-pad" aria-label="서명 패드"></canvas>' +
                '<button type="button" class="btn btn-ghost btn-sm sign-clear" data-action="clear-sign">지우기</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          actionHtml +
        '</article>' +
      '</section>';
  }

  function renderDone() {
    const q = state.quiz;
    const w = state.worker;
    const n = q.questions.length;
    const pass = effectivePass(q);
    const score = workerScore(q, w);
    const dateStr = formatDateKR(w.completedAt);
    return '' +
      '<section class="done-wrap">' +
        '<article class="certificate card">' +
          '<div class="cert-seal" aria-hidden="true"><span>3일</span></div>' +
          '<p class="cert-kicker">첫 3일 온보딩 · 숙지 완료</p>' +
          '<h2 class="cert-title">첫 3일 숙지 완료</h2>' +
          '<p class="cert-lead">' + esc(q.storeName) + '의 첫 3일 온보딩 퀴즈를 통과했어요.</p>' +
          '<div class="cert-name">' + esc(w.name) + '</div>' +
          '<div class="cert-meta">' +
            '<div><span>점수</span><strong>' + score + ' / ' + n + '</strong></div>' +
            '<div><span>합격 기준</span><strong>' + pass + '문항 이상</strong></div>' +
            '<div><span>완료일</span><strong>' + dateStr + '</strong></div>' +
          '</div>' +
          (w.signature ? '<div class="cert-sign"><img src="' + w.signature + '" alt="서명"></div>' : '') +
          '<div class="action-row center">' +
            '<button type="button" class="btn btn-primary btn-lg" data-action="print-cert">교육 확인서 인쇄 (A4)</button>' +
            '<button type="button" class="btn btn-soft" data-action="copy-result">결과 요약 복사</button>' +
            '<button type="button" class="btn btn-soft" data-action="copy-result-link">결과 공유 링크 복사</button>' +
          '</div>' +
          '<p class="helper center">인쇄 창에서 ‘A4 · 여백 기본’으로 저장하면 확인서 PDF가 돼요. 공유 링크를 열면 이름·점수·완료일이 담긴 결과 카드가 보여요.</p>' +
        '</article>' +
        '<div class="action-row center" style="margin-top:16px">' +
          '<button type="button" class="btn btn-ghost" data-action="restart-quiz">처음부터 다시 풀기</button>' +
          '<button type="button" class="btn btn-ghost" data-action="go-owner">사장님 모드로 보기</button>' +
        '</div>' +
      '</section>';
  }

  /* ---------- 서명 패드 ---------- */
  function initSignaturePad() {
    const canvas = document.getElementById('sign-pad');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (state.worker && state.worker.signature) {
      const img = new Image();
      img.onload = function () { c.drawImage(img, 0, 0, rect.width, rect.height); };
      img.src = state.worker.signature;
    }
    let drawing = false;
    let last = null;
    let moved = false;
    const pos = function (e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      drawing = true; moved = false; last = pos(e);
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
      c.strokeStyle = '#262019';
      c.lineWidth = 2.6;
      c.fillStyle = '#262019';
      c.beginPath(); c.arc(last.x, last.y, 1.3, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(last.x, last.y);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drawing) return;
      const p = pos(e);
      c.lineTo(p.x, p.y); c.stroke();
      last = p; moved = true;
    });
    const end = function () {
      if (!drawing) return;
      drawing = false;
      if (moved && state.worker) {
        state.worker.signature = canvas.toDataURL('image/png');
        saveWorkerSession();
      }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  /* ============================================================
   * 5. 인쇄 (A4)
   * ============================================================ */
  function renderPrint() {
    const root = document.getElementById('print-root');
    if (!state.print || !state.quiz) { root.classList.remove('is-open'); root.innerHTML = ''; return; }
    root.classList.add('is-open');
    const kind = state.print;
    const sheet = kind === 'exam' ? examSheetsHtml() : certSheetHtml();
    root.innerHTML = '<div class="print-toolbar">' +
        '<div class="pt-info"><strong>' + (kind === 'exam' ? '시험지' : '교육 확인서') + '</strong><span>A4 인쇄 미리보기</span></div>' +
        '<div class="pt-actions">' +
          '<button type="button" class="btn btn-primary" data-action="do-print">인쇄하기</button>' +
          '<button type="button" class="btn btn-soft" data-action="close-print">닫기</button>' +
        '</div>' +
      '</div>' + sheet;
  }
  function examSheetsHtml() {
    const q = state.quiz;
    const n = q.questions.length;
    const pass = effectivePass(q);
    const head = '<header class="sh-head">' +
        '<div><p class="sh-kicker">첫 3일 온보딩 퀴즈 · 시험지</p><h1 class="sh-title">' + esc(q.storeName) + ' 첫 3일 숙지 퀴즈</h1></div>' +
        '<table class="sh-id"><tr><th>이름</th><td></td></tr><tr><th>날짜</th><td></td></tr><tr><th>점수</th><td>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; / ' + n + '</td></tr></table>' +
      '</header>' +
      '<p class="sh-note">총 ' + n + '문항 · 합격 기준 ' + pass + '문항 이상 · 막히면 해설을 꼭 확인하세요.</p>';
    const items = q.questions.map(function (item, i) {
      const body = item.type === 'ox' ? esc(item.body) : esc(item.body).replace(/_{3,}/g, '（&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;）');
      const opts = item.type === 'ox'
        ? '<div class="sh-opts"><span>○ O — 맞아요</span><span>○ X — 아니에요</span></div>'
        : '<div class="sh-opts">' + item.options.map(function (o, j) { return '<span>' + (CIRCLED[j] || (j + 1)) + ' ' + esc(o) + '</span>'; }).join('') + '</div>';
      return '<li class="sh-q">' +
        '<div class="sh-q-meta"><span class="sh-cat">[' + esc(item.category) + ']</span>' + (item.type === 'ox' ? 'O·X' : '객관식') + '</div>' +
        '<p class="sh-prompt">' + esc(item.prompt) + '</p>' +
        '<p class="sh-body">' + body + '</p>' + opts +
        '<p class="sh-ansline">답: ____________________</p>' +
        '</li>';
    }).join('');
    const examSheet = '<article class="sheet exam-sheet">' + head + '<ol class="sh-qs">' + items + '</ol>' +
      '<p class="sh-foot">첫 3일 — 알바 온보딩 퀴즈 · 매장 매뉴얼에서 자동 생성됨</p></article>';
    const keyItems = q.questions.map(function (item, i) {
      const body = item.type === 'ox' ? esc(item.body) : clozeHtml(item.body);
      return '<li>' +
        '<p class="sh-key-ans">정답 — ' + esc(optionLabel(item, item.answer)) + ' <span>(' + (item.type === 'ox' ? 'O·X' : '객관식') + ')</span></p>' +
        '<p class="sh-key-body">' + body + '</p>' +
        '<p class="sh-key-reason">' + esc(item.reason || categoryWhy(item.category)) + '</p>' +
        '<p class="sh-key-src">원문 · “' + esc(item.source || item.body) + '”</p>' +
        '</li>';
    }).join('');
    const keySheet = '<article class="sheet key-sheet">' +
      '<p class="sh-kicker">첫 3일 온보딩 퀴즈 · 정답과 해설</p>' +
      '<h1 class="sh-title">' + esc(q.storeName) + ' 정답 및 해설</h1>' +
      '<p class="sh-note">채점할 때만 보세요. 틀린 문항은 원문과 함께 다시 설명해 주세요.</p>' +
      '<ol class="sh-key">' + keyItems + '</ol>' +
      '<p class="sh-foot">첫 3일 — 알바 온보딩 퀴즈</p></article>';
    return examSheet + keySheet;
  }
  function certSheetHtml() {
    const q = state.quiz;
    const n = q.questions.length;
    const pass = effectivePass(q);
    const w = state.worker;
    const completed = !!(w && w.completedAt);
    const score = completed ? workerScore(q, w) : null;
    const name = completed ? w.name : '';
    const dateStr = completed ? formatDateKR(w.completedAt) : '';
    const scoreCell = completed ? (score + ' / ' + n) : ('&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; / ' + n);
    const bodyText = completed
      ? '위 사람은 ' + esc(q.storeName) + '의 근무 시작 첫 3일 동안 꼭 알아야 할 매장 규칙 ' + n + '문항을 풀고, ' + score + '/' + n + '점으로 합격 기준(' + pass + '문항 이상)을 충족했습니다.'
      : '위 사람은 ' + esc(q.storeName) + '의 첫 3일 온보딩 교육을 이수하였음을 확인합니다.';
    const sigCell = completed && w.signature
      ? '<img src="' + w.signature + '" alt="서명">'
      : '<div class="sh-signline"></div>';
    return '<article class="sheet cert-sheet">' +
        '<div class="cert-sheet-top"><span class="sh-kicker">첫 3일 온보딩 · 교육 확인서</span><span class="cert-sheet-seal">3일</span></div>' +
        '<h1 class="sh-title big">첫 3일 숙지 완료 확인서</h1>' +
        '<p class="sh-cert-lead">아래 사람은 <b>' + esc(q.storeName) + '</b>의 첫 3일 온보딩 교육을 이수하고, 숙지 퀴즈에서 합격 기준을 충족하였음을 확인합니다.</p>' +
        '<table class="sh-cert-table">' +
          '<tr><th>성명</th><td>' + esc(name) + '</td><th>응시일</th><td>' + esc(dateStr) + '</td></tr>' +
          '<tr><th>매장</th><td colspan="3">' + esc(q.storeName) + '</td></tr>' +
          '<tr><th>퀴즈</th><td colspan="3">' + esc(q.storeName) + ' 첫 3일 숙지 퀴즈 · 총 ' + n + '문항 (객관식·O/X)</td></tr>' +
          '<tr><th>점수</th><td>' + scoreCell + '</td><th>합격 기준</th><td>' + pass + '문항 이상</td></tr>' +
        '</table>' +
        '<p class="sh-cert-body">' + bodyText + '</p>' +
        '<div class="sh-cert-signs">' +
          '<div><p>응시자 서명</p>' + sigCell + '</div>' +
          '<div><p>확인자(점주) 서명 · 날인</p><div class="sh-signline"></div></div>' +
        '</div>' +
        '<p class="sh-cert-foot">' + (completed ? esc(dateStr) + ' · ' : '') + '첫 3일 (알바 온보딩 퀴즈)</p>' +
      '</article>';
  }

  /* ============================================================
   * 6. 토스트 · 복사
   * ============================================================ */
  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }
  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    if (!ok) throw new Error('copy failed');
  }
  function copyText(text, okMsg) {
    const done = function () { toast(okMsg || '복사했어요'); };
    const fail = function () {
      try { fallbackCopy(text); done(); }
      catch (e) { toast('복사가 잘 안 돼요. 직접 선택해서 복사해 주세요.'); }
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(fail);
    } else {
      fail();
    }
  }

  /* ============================================================
   * 7. 동작(액션)
   * ============================================================ */
  function applyPresetToDraft(key) {
    const p = PRESETS[key];
    if (!p) return;
    const d = state.draft;
    if (!d.storeName || Object.keys(PRESETS).some(function (k) { return PRESETS[k].storeName === d.storeName; })) {
      d.storeName = p.storeName;
    }
    d.manualText = p.manual;
    d.industry = key;
  }
  function createQuizFromDraft(isRegen) {
    const text = (state.draft.manualText || '').trim();
    if (!text) { toast('매뉴얼을 붙여넣거나 프리셋을 불러와 주세요'); return; }
    const res = generateQuestions(text);
    if (res.error) { toast(res.error); return; }
    const n = res.questions.length;
    const storeName = (state.draft.storeName || '').trim() || '우리 매장';
    const defaultPass = clamp(Math.round(n * 0.8) || 1, 1, n);
    state.quiz = {
      storeName: storeName,
      industry: state.draft.industry || null,
      passCount: defaultPass,
      manualText: text,
      ruleCount: res.ruleCount,
      createdAt: Date.now(),
      questions: res.questions
    };
    state.quizSource = 'local';
    state.manualPanelOpen = false;
    state.editingId = null;
    state.editDraft = null;
    state.newId = null;
    state.confirmDeleteId = null;
    saveOwner();
    render();
    window.scrollTo(0, 0);
    toast((isRegen ? '다시 만들었어요 · ' : '') + n + '문항을 만들었어요');
  }
  function switchMode(mode) {
    state.mode = mode;
    try { localStorage.setItem(LS_MODE, mode); } catch (e) { /* 무시 */ }
    if (mode === 'worker' && state.quiz && state.quiz.questions.length) {
      const fp = quizFingerprint(state.quiz);
      if (!state.worker || state.worker.fingerprint !== fp) state.worker = loadWorkerSession(state.quiz);
      state.workerView = state.worker.phase || 'intro';
    }
    render();
    window.scrollTo(0, 0);
  }
  function setPhase(phase) {
    state.worker.phase = phase;
    state.workerView = phase;
    saveWorkerSession();
  }
  function findQuestion(id) {
    return state.quiz ? state.quiz.questions.find(function (x) { return x.id === id; }) : null;
  }
  function cloneQuestion(item) {
    return { id: item.id, type: item.type, category: item.category, prompt: item.prompt, body: item.body, options: item.options.slice(), answer: item.answer, reason: item.reason, source: item.source };
  }

  function onClick(e) {
    const modeBtn = e.target.closest('.mode-btn');
    if (modeBtn) { switchMode(modeBtn.dataset.mode); return; }
    const trg = e.target.closest('[data-action]');
    if (!trg) return;
    const act = trg.dataset.action;
    const id = trg.dataset.id;

    switch (act) {
      case 'load-preset': {
        applyPresetToDraft(trg.dataset.preset);
        render();
        break;
      }
      case 'generate': {
        createQuizFromDraft(false);
        break;
      }
      case 'go-worker': {
        switchMode('worker');
        break;
      }
      case 'go-owner': {
        switchMode('owner');
        break;
      }
      case 'go-owner-create': {
        switchMode('owner');
        break;
      }
      case 'copy-link': {
        const link = buildShareLink();
        copyText(link, '공유 링크를 복사했어요');
        const input = document.getElementById('share-link');
        if (input) input.select();
        break;
      }
      case 'print-exam': {
        if (!state.quiz || !state.quiz.questions.length) { toast('먼저 퀴즈를 만들어 주세요'); break; }
        state.print = 'exam'; renderPrint();
        break;
      }
      case 'print-cert': {
        if (!state.quiz || !state.quiz.questions.length) { toast('먼저 퀴즈를 만들어 주세요'); break; }
        state.print = 'certificate'; renderPrint();
        break;
      }
      case 'close-print': {
        state.print = null; renderPrint();
        break;
      }
      case 'do-print': {
        window.print();
        break;
      }
      case 'toggle-manual': {
        state.manualPanelOpen = !state.manualPanelOpen;
        if (state.manualPanelOpen && state.quiz) {
          state.draft.manualText = state.quiz.manualText || '';
          state.draft.storeName = state.quiz.storeName || '';
          state.draft.industry = state.quiz.industry || null;
        }
        state.editingId = null; state.editDraft = null; state.newId = null;
        render();
        break;
      }
      case 'load-preset-edit': {
        applyPresetToDraft(trg.dataset.preset);
        render();
        break;
      }
      case 'regenerate': {
        createQuizFromDraft(true);
        break;
      }
      case 'claim-quiz': {
        state.quizSource = 'local';
        saveOwner();
        try { history.replaceState(null, '', location.href.split('#')[0]); } catch (err) { /* 무시 */ }
        render();
        toast('내 퀴즈로 저장했어요');
        break;
      }
      case 'edit-question': {
        const item = findQuestion(id);
        if (!item) break;
        state.editingId = id;
        state.editDraft = cloneQuestion(item);
        state.newId = null;
        state.confirmDeleteId = null;
        render();
        scrollToCard(id);
        break;
      }
      case 'edit-type': {
        if (!state.editDraft) break;
        const t = trg.dataset.type === 'ox' ? 'ox' : 'mcq';
        const d = state.editDraft;
        if (t === d.type) break;
        d.type = t;
        if (t === 'ox') {
          d.options = ['O', 'X'];
          d.answer = d.answer === 1 ? 1 : 0;
          if (!d.prompt) d.prompt = '이 규칙, 매뉴얼에 맞을까요?';
        } else {
          const wasOx = d.options.length === 2 && d.options[0] === 'O' && d.options[1] === 'X';
          d.options = wasOx ? ['', '', '', ''] : [d.options[0] || '', d.options[1] || '', d.options[2] || '', d.options[3] || ''];
          d.answer = 0;
          if (d.prompt === '이 규칙, 매뉴얼에 맞을까요?') d.prompt = '빈칸에 들어갈 말로 알맞은 것은?';
        }
        render();
        scrollToCard(id);
        break;
      }
      case 'edit-ox-answer': {
        if (!state.editDraft) break;
        state.editDraft.answer = Number(trg.dataset.answer) === 1 ? 1 : 0;
        render();
        scrollToCard(id);
        break;
      }
      case 'save-question': {
        const item = findQuestion(id);
        const draft = state.editDraft;
        if (!item || !draft) break;
        const errEl = document.getElementById('edit-error');
        const fail = function (msg) { if (errEl) errEl.textContent = msg; toast(msg); };
        const prompt = (draft.prompt || '').trim();
        const body = (draft.body || '').trim();
        if (!prompt) { fail('질문을 적어 주세요'); break; }
        if (!body) { fail('본문(문장)을 적어 주세요'); break; }
        let options, answer;
        if (draft.type === 'ox') {
          options = ['O', 'X'];
          answer = draft.answer === 1 ? 1 : 0;
        } else {
          options = [0, 1, 2, 3].map(function (j) { return String(draft.options[j] || '').trim(); });
          if (options.some(function (o) { return !o; })) { fail('보기 4개를 모두 채워 주세요'); break; }
          const uniq = new Set(options);
          if (uniq.size !== 4) { fail('보기가 서로 겹치지 않게 적어 주세요'); break; }
          answer = clamp(Number.isInteger(draft.answer) ? draft.answer : 0, 0, 3);
        }
        item.type = draft.type;
        item.category = CATEGORIES[draft.category] ? draft.category : '기타';
        item.prompt = prompt;
        item.body = body;
        item.options = options;
        item.answer = answer;
        item.reason = (draft.reason || '').trim();
        item.source = (draft.source || '').trim();
        state.editingId = null; state.editDraft = null; state.newId = null;
        saveOwner();
        render();
        toast('문항을 저장했어요');
        break;
      }
      case 'cancel-edit': {
        if (state.newId && state.newId === id && state.quiz) {
          state.quiz.questions = state.quiz.questions.filter(function (x) { return x.id !== id; });
          saveOwner();
        }
        state.editingId = null; state.editDraft = null; state.newId = null;
        render();
        break;
      }
      case 'ask-delete': {
        state.confirmDeleteId = id;
        render();
        break;
      }
      case 'cancel-delete': {
        state.confirmDeleteId = null;
        render();
        break;
      }
      case 'confirm-delete': {
        if (!state.quiz) break;
        state.quiz.questions = state.quiz.questions.filter(function (x) { return x.id !== id; });
        if (state.editingId === id) { state.editingId = null; state.editDraft = null; }
        state.confirmDeleteId = null;
        if (state.quiz.questions.length) state.quiz.passCount = clamp(state.quiz.passCount, 1, state.quiz.questions.length);
        saveOwner();
        render();
        toast('문항을 삭제했어요');
        break;
      }
      case 'move-up':
      case 'move-down': {
        if (!state.quiz) break;
        const arr = state.quiz.questions;
        const i = arr.findIndex(function (x) { return x.id === id; });
        if (i < 0) break;
        const j = act === 'move-up' ? i - 1 : i + 1;
        if (j < 0 || j >= arr.length) break;
        const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
        saveOwner();
        render();
        break;
      }
      case 'add-question': {
        if (!state.quiz) break;
        const newItem = { id: 'q' + Date.now().toString(36), type: 'mcq', category: '기타', prompt: '빈칸에 들어갈 말로 알맞은 것은?', body: '', options: ['', '', '', ''], answer: 0, reason: '', source: '' };
        state.quiz.questions.push(newItem);
        state.newId = newItem.id;
        state.editingId = newItem.id;
        state.editDraft = cloneQuestion(newItem);
        state.confirmDeleteId = null;
        render();
        scrollToCard(newItem.id);
        break;
      }
      case 'open-link': {
        const input = document.getElementById('paste-link');
        const val = input ? input.value.trim() : '';
        const m = val.match(/[#&]quiz=([A-Za-z0-9_-]+)/);
        if (!m) { toast('공유 링크를 붙여넣어 주세요'); break; }
        const q = decodeQuizCode(m[1]);
        if (!q) { toast('링크를 읽지 못했어요. 링크가 잘렸는지 확인해 주세요'); break; }
        state.quiz = q; state.quizSource = 'shared';
        state.worker = loadWorkerSession(q);
        state.workerView = state.worker.phase || 'intro';
        try { history.replaceState(null, '', location.href.split('#')[0] + '#quiz=' + m[1]); } catch (err) { /* 무시 */ }
        render();
        window.scrollTo(0, 0);
        break;
      }
      case 'start-quiz': {
        if (!state.quiz) break;
        if (!(state.worker.name || '').trim()) { toast('이름을 먼저 적어 주세요'); break; }
        state.worker.name = state.worker.name.trim();
        state.worker.answers = [];
        state.worker.current = 0;
        setPhase('quiz');
        render();
        window.scrollTo(0, 0);
        break;
      }
      case 'answer': {
        const q = state.quiz; const w = state.worker;
        if (!q || !w) break;
        const idx = w.current;
        if (w.answers[idx] !== undefined && w.answers[idx] !== null) break;
        w.answers[idx] = Number(trg.dataset.choice);
        saveWorkerSession();
        state.scrollToFeedback = true;
        render();
        break;
      }
      case 'next-question': {
        const q = state.quiz; const w = state.worker;
        if (!q || !w) break;
        if (w.current < q.questions.length - 1) { w.current += 1; saveWorkerSession(); render(); }
        else { setPhase('result'); render(); }
        window.scrollTo(0, 0);
        break;
      }
      case 'clear-sign': {
        if (!state.worker) break;
        state.worker.signature = null;
        saveWorkerSession();
        render();
        break;
      }
      case 'complete-quiz': {
        if (!state.worker) break;
        if (!(state.worker.name || '').trim()) { toast('이름을 먼저 적어 주세요'); break; }
        state.worker.name = state.worker.name.trim();
        state.worker.completedAt = new Date().toISOString();
        setPhase('done');
        render();
        window.scrollTo(0, 0);
        toast('첫 3일 숙지 완료! 🎉');
        break;
      }
      case 'retry-quiz': {
        if (!state.worker) break;
        state.worker.answers = [];
        state.worker.current = 0;
        setPhase('quiz');
        render();
        window.scrollTo(0, 0);
        break;
      }
      case 'restart-quiz': {
        if (!state.quiz) break;
        const oldName = state.worker ? state.worker.name : '';
        state.worker = freshWorker();
        state.worker.fingerprint = quizFingerprint(state.quiz);
        state.worker.name = oldName || '';
        state.workerView = 'intro';
        saveWorkerSession();
        render();
        window.scrollTo(0, 0);
        break;
      }
      case 'copy-result': {
        const q = state.quiz; const w = state.worker;
        if (!q || !w) break;
        const score = workerScore(q, w);
        const pass = effectivePass(q);
        const text = '[첫 3일 숙지 완료] ' + q.storeName + ' — ' + w.name + ' · ' + score + '/' + q.questions.length + ' (합격 기준 ' + pass + '문항 이상) · ' + formatDateKR(w.completedAt);
        copyText(text, '결과 요약을 복사했어요');
        break;
      }
      case 'copy-result-link': {
        const link = buildResultLink();
        if (!link) { toast('결과 링크를 만들 수 없어요'); break; }
        copyText(link, '결과 공유 링크를 복사했어요');
        break;
      }
      case 'copy-shared': {
        if (!state.sharedResult) break;
        copyText(sharedResultText(state.sharedResult), '결과 요약을 복사했어요');
        break;
      }
      case 'open-shared-quiz': {
        state.sharedResult = null;
        state.workerView = (state.worker && state.worker.phase) ? state.worker.phase : 'intro';
        try {
          const cleaned = (location.hash || '').replace(/[#&]result=[A-Za-z0-9_-]+/, '');
          history.replaceState(null, '', location.href.split('#')[0] + (cleaned && cleaned !== '#' ? cleaned : ''));
        } catch (err) { /* 무시 */ }
        render();
        window.scrollTo(0, 0);
        break;
      }
      case 'start-review': {
        const q = state.quiz; const w = state.worker;
        if (!q || !w) break;
        const idx = wrongIndicesOf(q, w);
        if (!idx.length) { toast('틀린 문제가 없어요'); break; }
        state.workerView = 'result';
        state.review = { indices: idx, pos: 0, picks: [], finished: false };
        render();
        window.scrollTo(0, 0);
        break;
      }
      case 'review-answer': {
        const rv = state.review;
        if (!rv || rv.finished) break;
        if (rv.picks[rv.pos] !== undefined && rv.picks[rv.pos] !== null) break;
        rv.picks[rv.pos] = Number(trg.dataset.choice);
        state.scrollToFeedback = true;
        render();
        break;
      }
      case 'review-next': {
        const rv = state.review;
        if (!rv) break;
        if (rv.pos < rv.indices.length - 1) rv.pos += 1;
        else rv.finished = true;
        render();
        window.scrollTo(0, 0);
        break;
      }
      case 'review-restart': {
        const rv = state.review;
        if (!rv) break;
        rv.pos = 0; rv.picks = []; rv.finished = false;
        render();
        window.scrollTo(0, 0);
        break;
      }
      case 'end-review': {
        state.review = null;
        state.workerView = 'result';
        render();
        window.scrollTo(0, 0);
        break;
      }
      default:
        break;
    }
  }

  function scrollToCard(id) {
    const el = document.querySelector('[data-qid="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
    if (el) el.scrollIntoView({ block: 'nearest' });
  }

  function onInput(e) {
    const t = e.target;
    if (!t) return;
    if (t.dataset && t.dataset.opt !== undefined) {
      if (state.editDraft) state.editDraft.options[Number(t.dataset.opt)] = t.value;
      return;
    }
    switch (t.id) {
      case 'manual-input':
      case 'manual-edit':
        state.draft.manualText = t.value; break;
      case 'store-input':
      case 'store-edit':
        state.draft.storeName = t.value; break;
      case 'edit-prompt':
        if (state.editDraft) state.editDraft.prompt = t.value; break;
      case 'edit-body':
        if (state.editDraft) state.editDraft.body = t.value; break;
      case 'edit-reason':
        if (state.editDraft) state.editDraft.reason = t.value; break;
      case 'edit-source':
        if (state.editDraft) state.editDraft.source = t.value; break;
      case 'worker-name-intro': {
        if (state.worker) state.worker.name = t.value;
        const btn = document.getElementById('start-quiz-btn');
        if (btn) btn.disabled = !t.value.trim();
        break;
      }
      case 'worker-name-result': {
        if (state.worker) state.worker.name = t.value;
        const btn = document.getElementById('complete-btn');
        if (btn) btn.disabled = !t.value.trim();
        saveWorkerSession();
        break;
      }
      default: break;
    }
  }
  function onChange(e) {
    const t = e.target;
    if (!t) return;
    if (t.id === 'pass-select' && state.quiz) {
      state.quiz.passCount = clamp(parseInt(t.value, 10) || 1, 1, Math.max(1, state.quiz.questions.length));
      saveOwner();
      toast('합격 기준을 ' + state.quiz.passCount + '문항 이상으로 바꿨어요');
      return;
    }
    if (t.id === 'edit-category' && state.editDraft) { state.editDraft.category = t.value; return; }
    if (t.name === 'edit-correct' && state.editDraft) { state.editDraft.answer = Number(t.value); return; }
  }

  /* ============================================================
   * 8. 부팅
   * ============================================================ */
  function boot() {
    document.addEventListener('click', onClick);
    document.addEventListener('input', onInput);
    document.addEventListener('change', onChange);
    window.addEventListener('hashchange', function () {
      const shared = readHashQuiz();
      if (shared) {
        state.quiz = shared; state.quizSource = 'shared';
        state.mode = 'worker';
        state.worker = loadWorkerSession(shared);
        state.workerView = state.worker.phase || 'intro';
      }
      const res = readHashResult();
      if (res) { state.sharedResult = res; state.mode = 'worker'; state.workerView = 'shared'; }
      if (shared || res) { render(); window.scrollTo(0, 0); }
    });

    const shared = readHashQuiz();
    if (shared) {
      state.quiz = shared; state.quizSource = 'shared'; state.mode = 'worker';
      state.worker = loadWorkerSession(shared);
      state.workerView = state.worker.phase || 'intro';
    } else {
      const saved = loadOwner();
      if (saved) {
        state.quiz = saved; state.quizSource = 'local';
        let lastMode = 'owner';
        try { lastMode = localStorage.getItem(LS_MODE) || 'owner'; } catch (e) { /* 무시 */ }
        state.mode = lastMode === 'worker' ? 'worker' : 'owner';
        if (state.mode === 'worker') {
          state.worker = loadWorkerSession(saved);
          state.workerView = state.worker.phase || 'intro';
        }
      }
    }
    const sharedRes = readHashResult();
    if (sharedRes) { state.sharedResult = sharedRes; state.mode = 'worker'; state.workerView = 'shared'; }
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
