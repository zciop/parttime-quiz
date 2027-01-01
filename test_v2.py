#!/usr/bin/env python3
"""parttime-quiz v2 검증 — 오답 복습 모드 · 결과 공유 URL/텍스트 · 완료 확인서(A4) 회귀.
결과: v2-shots/v2-results.json · 스크린샷: v2-shots/
"""
import json, os, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(ROOT, 'v2-shots'); os.makedirs(SHOTS, exist_ok=True)
PORT = 8791
BASE = f'http://127.0.0.1:{PORT}/index.html'

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

srv = ThreadingHTTPServer(('127.0.0.1', PORT), partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()

checks = []
def check(name, ok, detail=''):
    checks.append({'name': name, 'pass': bool(ok), 'detail': str(detail)[:300]})
    print(('PASS ' if ok else 'FAIL ') + name + (' — ' + str(detail)[:150] if detail != '' else ''))

errors, external = [], []
def hook(page, label):
    page.on('console', lambda m: errors.append(f'{label}: {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'{label}: pageerror {e}'))
    page.on('request', lambda r: external.append(r.url) if not (r.url.startswith(f'http://127.0.0.1:{PORT}') or r.url.startswith('data:') or r.url.startswith('blob:')) else None)

def choose(page, q, wrong=False, action='answer'):
    n = 2 if q['type'] == 'ox' else len(q['options'])
    choice = (q['answer'] + 1) % n if wrong else q['answer']
    page.click(f'[data-action="{action}"][data-choice="{choice}"]')
    page.wait_for_selector('#feedback')
    page.wait_for_timeout(280)
    return choice

def make_quiz(page):
    page.click('[data-action="load-preset"][data-preset="cafe"]')
    page.wait_for_timeout(120)
    page.click('[data-action="generate"]')
    page.wait_for_selector('.summary-title')

def play(page, wrong_idx):
    qs = page.evaluate("JSON.parse(localStorage.getItem('first3days.owner.v1')).questions")
    for i, q in enumerate(qs):
        choose(page, q, wrong=(i in wrong_idx))
        page.click('[data-action="next-question"]')
        if i < len(qs) - 1:
            page.wait_for_selector('.quiz-card')
        else:
            page.wait_for_selector('.result-card')
    return qs

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--no-sandbox'])
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, locale='ko-KR')
    ctx.grant_permissions(['clipboard-read', 'clipboard-write'])
    page = ctx.new_page(); hook(page, 'desktop')
    page.goto(BASE); page.wait_for_selector('.hero-title')
    make_quiz(page)
    # 합격 기준을 3문항으로 낮춰 3/5도 합격이 되게 (틀린 2문항으로 복습 2문제 확보)
    page.select_option('#pass-select', '3'); page.wait_for_timeout(200)

    # ── 알바생: 2문항 틀림 → 3/5 ──
    page.click('.mode-btn[data-mode="worker"]'); page.wait_for_selector('#worker-name-intro')
    page.fill('#worker-name-intro', '김복습'); page.click('#start-quiz-btn'); page.wait_for_selector('.quiz-card')
    qs = play(page, {0, 2})
    check('결과 3 / 5 · 틀린 문제 2개', page.inner_text('.score-num').strip() == '3' and page.locator('.review-card').count() == 2, page.inner_text('.score-num'))

    # ── 1. 오답 복습 모드 ──
    btn = page.locator('[data-action="start-review"]')
    check('틀린 2문항 다시 풀기 버튼 표시', btn.count() == 1 and '틀린 2문항' in btn.inner_text(), btn.inner_text() if btn.count() else '')
    btn.click(); page.wait_for_selector('.review-banner')
    check('복습 모드 진입 — 배너·진행 1/2', '오답 복습' in page.inner_text('.review-banner') and '1 / 2' in page.inner_text('.review-banner'), page.inner_text('.review-banner').replace('\n', ' '))
    first_idx = 0
    check('첫 복습 문제 = 원래 1번(틀린 문제)', '원래 1번 문제' in page.inner_text('.quiz-card') and page.inner_text('.quiz-body').strip()[:8] in qs[first_idx]['body'], page.inner_text('.quiz-card .meta-row').replace('\n', ' '))
    page.screenshot(path=os.path.join(SHOTS, 'desktop-review-question.png'))

    # 첫 복습은 정답으로
    choose(page, qs[0], wrong=False, action='review-answer')
    fb = page.inner_text('#feedback')
    check('복습 정답 → 이번엔 딱 맞았어요 피드백', '이번엔 딱 맞았어요' in fb, fb[:40].replace('\n', ' '))
    page.click('[data-action="review-next"]'); page.wait_for_timeout(250)
    check('두 번째 복습 문제 — 2 / 2', '2 / 2' in page.inner_text('.review-banner'), page.inner_text('.review-banner').replace('\n', ' '))
    # 두 번째 복습은 일부러 오답
    choose(page, qs[2], wrong=True, action='review-answer')
    check('복습 오답 → 정답 안내', '아직 아쉬워요' in page.inner_text('#feedback'), '')
    check('마지막 복습 버튼 문구 = 복습 결과 보기', '복습 결과 보기' in page.locator('[data-action="review-next"]').inner_text(), page.locator('[data-action="review-next"]').inner_text())
    page.click('[data-action="review-next"]'); page.wait_for_selector('.review-wrap .result-card')
    rt = page.inner_text('.result-card')
    check('복습 결과 1 / 2 · 남은 문제 안내', '1' in page.inner_text('.score-num') and '/ 2' in page.inner_text('.score-of') and '한 번 더 보면 좋은 문제가 1개' in rt, rt[:80].replace('\n', ' '))
    page.screenshot(path=os.path.join(SHOTS, 'desktop-review-done.png'))
    # 다시 복습 → 결과로 돌아가기
    page.click('[data-action="review-restart"]'); page.wait_for_selector('.review-banner')
    check('틀린 문제 다시 복습 → 1 / 2부터', '1 / 2' in page.inner_text('.review-banner'), '')
    # 재복습 두 문제를 모두 정답으로 → 모두 맞혔어요
    for k in range(2):
        qk = qs[0] if k == 0 else qs[2]
        choose(page, qk, wrong=False, action='review-answer')
        page.click('[data-action="review-next"]'); page.wait_for_timeout(200)
    page.wait_for_selector('.review-wrap .result-card')
    check('복습 모두 맞힘 → 모두 맞혔어요 + 틀린 문제 다시 없음', '틀린 문제를 모두 맞혔어요' in page.inner_text('.result-card') and page.locator('[data-action="review-restart"]').count() == 0, page.inner_text('.result-title'))
    page.click('[data-action="end-review"]'); page.wait_for_timeout(300)
    check('결과로 돌아가기 → 원래 결과 화면 유지 (3 / 5)', page.locator('.result-card').count() == 1 and page.inner_text('.score-num').strip() == '3' and page.locator('.review-card').count() == 2, page.inner_text('.score-num'))

    # ── 2. 완료 → 확인서 → 결과 공유 링크 ──
    page.fill('#worker-name-result', '김복습')
    page.click('#complete-btn'); page.wait_for_selector('.certificate')
    cert = page.inner_text('.certificate')
    check('완료 확인서 — 이름·점수·날짜', '김복습' in cert and '3 / 5' in cert and '2027' in cert, cert[:70].replace('\n', ' '))
    link_btn = page.locator('[data-action="copy-result-link"]')
    check('결과 공유 링크 복사 버튼 표시', link_btn.count() == 1)
    page.screenshot(path=os.path.join(SHOTS, 'desktop-done-cert.png'))
    link_btn.click(); page.wait_for_timeout(400)
    check('결과 링크 복사 토스트', '결과 공유 링크를 복사했어요' in page.inner_text('#toast'), page.inner_text('#toast'))
    clip = page.evaluate('async () => { try { return await navigator.clipboard.readText(); } catch(e) { return "ERR:" + e.message; } }')
    check('복사된 링크에 #quiz= · &result= 포함', isinstance(clip, str) and '#quiz=' in clip and '&result=' in clip, clip[:60] if isinstance(clip, str) else clip)
    page.click('[data-action="copy-result"]'); page.wait_for_timeout(300)
    txt = page.evaluate('async () => { try { return await navigator.clipboard.readText(); } catch(e) { return "ERR"; } }')
    check('결과 요약 텍스트 복사', '[첫 3일 숙지 완료]' in txt and '김복습' in txt and '3/5' in txt, txt[:60])

    # ── 3. 공유 링크를 새 탭에서 열기 → 공유 결과 카드 ──
    if isinstance(clip, str) and clip.startswith('http'):
        p2ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, locale='ko-KR')
        p2 = p2ctx.new_page(); hook(p2, 'shared')
        p2.goto(clip); p2.wait_for_timeout(500)
        body = p2.inner_text('body')
        check('공유 링크 열기 → 결과 카드 (이름·점수·완료일)', '김복습님 결과' in body and '3 / 5' in body and '합격 기준' in body and '2027' in body, body[:120].replace('\n', ' '))
        check('공유 결과에 매장명·합격/불합격 안내', '카페' in body or '매장' in body or '달빛' in body, '')
        check('공유 결과에는 퀴즈 시작 버튼(퀴즈 화면으로)', p2.locator('[data-action="open-shared-quiz"]').count() == 1, '')
        p2.screenshot(path=os.path.join(SHOTS, 'desktop-shared-result.png'))
        p2.locator('[data-action="copy-shared"]').click(); p2.wait_for_timeout(300)
        check('공유 결과 텍스트 복사', '결과 요약을 복사했어요' in p2.inner_text('#toast'), p2.inner_text('#toast'))
        p2.locator('[data-action="open-shared-quiz"]').click(); p2.wait_for_timeout(400)
        check('퀴즈 화면으로 돌아가기 → 알바생 화면', p2.locator('.worker-intro, .quiz-card, .result-wrap, .done-wrap').count() >= 1 and p2.locator('.certificate [data-action="print-cert"]').count() == 0, '')
        # 결과 카드가 아닌 상태에서 해시에 result 제거 확인
        check('돌아가면 주소에서 result 제거', 'result=' not in (p2.url or ''), p2.url[-40:])
        p2ctx.close()
    else:
        check('공유 링크 열기 → 결과 카드', False, 'clipboard link unavailable')

    # ── 4. 확인서 A4 인쇄(회귀) ──
    page.locator('.certificate [data-action="print-cert"]').click()
    page.wait_for_selector('#print-root.is-open .sheet')
    sheet = page.inner_text('#print-root .sheet')
    check('확인서 인쇄 시트 — 이름/점수/합격 기준/날짜', '김복습' in sheet and '3 / 5' in sheet and '합격 기준' in sheet and '2027' in sheet, sheet[:60].replace('\n', ' '))
    page.click('[data-action="close-print"]'); page.wait_for_timeout(200)

    ov = page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
    check('데스크톱 가로 넘침 0', ov <= 0, ov)
    ctx.close()

    # ── 모바일 390: 복습 모드 ──
    mctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR', is_mobile=True, has_touch=True)
    mp = mctx.new_page(); hook(mp, 'mobile')
    mp.goto(BASE); mp.wait_for_selector('.hero-title')
    make_quiz(mp)
    mp.select_option('#pass-select', '4'); mp.wait_for_timeout(200)
    mp.click('.mode-btn[data-mode="worker"]'); mp.wait_for_selector('#worker-name-intro')
    mp.fill('#worker-name-intro', '박모바일'); mp.click('#start-quiz-btn'); mp.wait_for_selector('.quiz-card')
    mqs = play(mp, {1})
    check('모바일 결과 4 / 5 · 틀린 1문항', mp.inner_text('.score-num').strip() == '4' and mp.locator('.review-card').count() == 1, mp.inner_text('.score-num'))
    mp.locator('[data-action="start-review"]').click(); mp.wait_for_selector('.review-banner')
    mov = mp.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
    check('모바일 복습 화면 가로 넘침 0', mov <= 0, mov)
    mp.screenshot(path=os.path.join(SHOTS, 'mobile-review.png'))
    choose(mp, mqs[1], wrong=False, action='review-answer')
    mov2 = mp.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
    check('모바일 복습 피드백 가로 넘침 0', mov2 <= 0, mov2)
    mp.click('[data-action="review-next"]'); mp.wait_for_selector('.review-wrap .result-card')
    mov3 = mp.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
    check('모바일 복습 결과 가로 넘침 0', mov3 <= 0, mov3)
    mp.screenshot(path=os.path.join(SHOTS, 'mobile-review-done.png'))
    mctx.close()
    browser.close()

srv.shutdown()
check('콘솔 에러 0', len(errors) == 0, errors[:3])
check('외부 요청 0', len(external) == 0, external[:3])

passed = sum(1 for c in checks if c['pass'])
out = {'total': len(checks), 'passed': passed, 'failed': len(checks) - passed, 'checks': checks, 'errors': errors, 'external': external}
with open(os.path.join(SHOTS, 'v2-results.json'), 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
print(f"\n=== v2 {passed}/{len(checks)} PASS · FAIL {len(checks)-passed} ===")
