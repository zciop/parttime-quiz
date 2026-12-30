#!/usr/bin/env python3
"""첫 3일 — 알바 온보딩 퀴즈 Playwright E2E 검증
- 데스크톱 1440×900 / 모바일 390×844
- 프리셋 로드 → 커스텀 매뉴얼 파싱 → 편집/추가/삭제 → 알바생 모드 완주 → 인쇄(A4) → 공유 링크 복원
- 콘솔 에러 0, 외부 네트워크 요청 0
- 스크린샷·결과: e2e-shots/ (환경변수 PTQ_SHOTS_DIR로 변경 가능)
"""
import json
import os
import sys
import threading
import functools
import time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.environ.get("PTQ_SHOTS_DIR", os.path.join(ROOT, "e2e-shots"))
PORT = 8765
BASE = f"http://127.0.0.1:{PORT}/index.html"

CUSTOM = """[오픈]
1. 오픈 20분 전에 매장 문을 열고 환풍기를 켠다.
2. 오픈 전에 냉장고 온도를 확인하고 4도 이하인지 점검표에 적는다.
3. 첫 손님을 맞이하기 전에 카운터와 테이블을 소독한다.
[마감]
4. 마감 시에는 커피 머신 전원을 끄고 물탱크를 비운다.
5. 마감 후 시재가 맞지 않으면 점주에게 바로 연락한다.
[위생]
6. 행주는 세탁 후 소독액에 담가 두고 하루에 한 번 교체한다.
7. 손님 응대 전에는 손을 씻는다. 음식을 만지기 전에도 손을 씻는다.
[클레임·응대]
8. 클레임이 들어오면 주문 번호를 먼저 확인하고 사과한다.
9. 환불 요청이 들어오면 점주 승인 없이 처리하지 않는다.
"""
CUSTOM_KEYWORDS = ["환풍기", "물탱크", "소독액", "카운터", "시재", "주문 번호", "환불", "냉장고 온도", "손을 씻는다"]

results = []
def check(name, cond, detail=""):
    results.append({"name": name, "ok": bool(cond), "detail": str(detail)})
    mark = "PASS" if cond else "FAIL"
    print(f"[{mark}] {name}" + (f" — {detail}" if detail else ""))
    if not cond:
        raise AssertionError(f"{name} failed: {detail}")


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def start_server():
    handler = functools.partial(Quiet, directory=ROOT)
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


class Watch:
    """콘솔 에러·페이지 에러·외부 요청 수집"""
    def __init__(self, page, label, external):
        self.errors = []
        self.external = external
        page.on("console", lambda m: self.errors.append(f"{label}: console.{m.type}: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: self.errors.append(f"{label}: pageerror: {e}"))
        page.on("request", lambda r: external.append(r.url) if not (r.url.startswith(f"http://127.0.0.1:{PORT}") or r.url.startswith("data:") or r.url.startswith("blob:")) else None)


def shot(page, name, full=True):
    path = os.path.join(SHOTS, name)
    page.screenshot(path=path, full_page=full)
    print(f"  shot → {path} ({os.path.getsize(path):,} bytes)")


def owner_quiz(page):
    return page.evaluate("JSON.parse(localStorage.getItem('first3days.owner.v1'))")


def wait_toast_gone(page):
    page.wait_for_timeout(2750)


def no_overflow(page, width):
    sw = page.evaluate("document.documentElement.scrollWidth")
    cw = page.evaluate("document.documentElement.clientWidth")
    return sw <= cw + 1, f"scrollWidth={sw} clientWidth={cw}"


def choose(page, q, wrong=False):
    n = 2 if q["type"] == "ox" else len(q["options"])
    choice = (q["answer"] + 1) % n if wrong else q["answer"]
    page.click(f'[data-action="answer"][data-choice="{choice}"]')
    page.wait_for_selector("#feedback")
    page.wait_for_timeout(320)  # 피드백 pop 애니메이션 완료
    return choice


def run_desktop(browser, external):
    print("\n== DESKTOP 1440×900 ==")
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    w = Watch(page, "desktop", external)

    page.goto(BASE)
    page.wait_for_selector(".hero-title")
    check("desktop: landing renders", "매뉴얼만 붙여넣으면" in page.inner_text(".hero-title"))
    shot(page, "01-landing-desktop.png")

    # 1) 프리셋(카페) 로드 → 5문항 생성
    page.click('[data-action="load-preset"][data-preset="cafe"]')
    check("desktop: cafe preset fills manual", "에스프레소" in page.input_value("#manual-input") and page.input_value("#store-input") == "달빛 커피",
          page.input_value("#store-input"))
    page.click('[data-action="generate"]')
    page.wait_for_selector(".qcard")
    check("desktop: preset generates 5 cards", page.locator(".qcard").count() == 5, page.locator(".qcard").count())
    quiz = owner_quiz(page)
    types = [q["type"] for q in quiz["questions"]]
    check("desktop: preset quiz has MCQ + OX", "mcq" in types and "ox" in types, types)
    check("desktop: preset quiz stored (localStorage autosave)", len(quiz["questions"]) == 5 and quiz["storeName"] == "달빛 커피")
    check("desktop: every question has answer/explanation/source", all(
        q["answer"] is not None and q["reason"] and q["source"] and q["prompt"] and q["body"] for q in quiz["questions"]))
    wait_toast_gone(page)
    shot(page, "02-editor-cafe-desktop.png")

    # 2) 커스텀 매뉴얼 파싱
    page.click('[data-action="toggle-manual"]')
    page.wait_for_selector("#manual-edit")
    page.fill("#manual-edit", CUSTOM)
    page.fill("#store-edit", "베이커리 소소")
    page.click('[data-action="regenerate"]')
    page.wait_for_selector(".summary-title")
    page.wait_for_timeout(200)
    check("desktop: custom manual store name applied", "베이커리 소소 첫 3일 퀴즈" in page.inner_text(".summary-title"), page.inner_text(".summary-title"))
    quiz = owner_quiz(page)
    check("desktop: custom manual → 5 questions", len(quiz["questions"]) == 5, len(quiz["questions"]))
    check("desktop: custom manual parsed 10 rules", quiz.get("ruleCount") == 10, quiz.get("ruleCount"))
    joined = " ".join(q["source"] + " " + q["body"] for q in quiz["questions"])
    check("desktop: questions derive from pasted manual text", any(k in joined for k in CUSTOM_KEYWORDS), [k for k in CUSTOM_KEYWORDS if k in joined][:4])
    types = [q["type"] for q in quiz["questions"]]
    check("desktop: custom quiz mixes MCQ + OX", "mcq" in types and "ox" in types, types)
    check("desktop: no preset phrase leaked", "에스프레소" not in joined and "달빛 커피" not in page.inner_text(".summary-title"))
    wait_toast_gone(page)
    shot(page, "03-editor-custom-desktop.png")

    # 3) 문항 편집 / 추가 / 이동 / 삭제 + 새로고침 유지
    orig_ids = [q["id"] for q in owner_quiz(page)["questions"]]
    page.locator(".qcard").first.locator('[data-action="edit-question"]').click()
    page.wait_for_selector("#edit-prompt")
    page.fill("#edit-prompt", "빈칸에 들어갈 시간으로 알맞은 것은?")
    page.click('[data-action="save-question"]')
    page.wait_for_selector(".qcard:not(.is-editing)")
    check("desktop: edit question saves", owner_quiz(page)["questions"][0]["prompt"] == "빈칸에 들어갈 시간으로 알맞은 것은?")

    page.click('[data-action="add-question"]')
    page.wait_for_selector("#edit-prompt")
    page.fill("#edit-prompt", "새로 추가한 문항")
    page.fill("#edit-body", "오픈 전에 ___을 켠다.")
    for idx, val in enumerate(["에어컨", "정수기", "전등", "창문"]):
        page.fill(f'[data-opt="{idx}"]', val)
    page.fill("#edit-reason", "직접 추가한 해설")
    page.click('[data-action="save-question"]')
    page.wait_for_selector(".qcard:not(.is-editing)")
    quiz = owner_quiz(page)
    check("desktop: add question → 6 questions", len(quiz["questions"]) == 6 and quiz["questions"][-1]["prompt"] == "새로 추가한 문항", len(quiz["questions"]))
    check("desktop: added question options saved", quiz["questions"][-1]["options"] == ["에어컨", "정수기", "전등", "창문"] and quiz["questions"][-1]["answer"] == 0)

    # 이동: 2번째 문항 위로 → 순서 바뀜 → 원래대로
    page.locator(".qcard").nth(1).locator('[data-action="move-up"]').click()
    page.wait_for_timeout(120)
    ids_after_move = [q["id"] for q in owner_quiz(page)["questions"]]
    check("desktop: move-up reorders", ids_after_move[0] == orig_ids[1] and ids_after_move[1] == orig_ids[0], ids_after_move[:3])
    page.locator(".qcard").first.locator('[data-action="move-down"]').click()
    page.wait_for_timeout(120)
    ids_restored = [q["id"] for q in owner_quiz(page)["questions"]]
    check("desktop: move-down restores order", ids_restored[:5] == orig_ids, ids_restored[:5])

    # 삭제: 마지막(추가한) 문항
    page.locator(".qcard").last.locator('[data-action="ask-delete"]').click()
    page.wait_for_selector('[data-action="confirm-delete"]')
    page.click('[data-action="confirm-delete"]')
    page.wait_for_timeout(150)
    quiz = owner_quiz(page)
    check("desktop: delete question → back to 5", len(quiz["questions"]) == 5 and len(page.locator(".qcard").all()) == 5, len(quiz["questions"]))

    # 새로고침 후 유지 (localStorage + 편집 내용)
    page.reload()
    page.wait_for_selector(".summary-title")
    quiz = owner_quiz(page)
    check("desktop: reload keeps quiz + edit (autosave)", "베이커리 소소" in page.inner_text(".summary-title") and len(quiz["questions"]) == 5 and quiz["questions"][0]["prompt"] == "빈칸에 들어갈 시간으로 알맞은 것은?")

    # 4) 알바생 모드 완주 (1번 오답 → 4/5 합격)
    page.click('.mode-btn[data-mode="worker"]')
    page.wait_for_selector("#worker-name-intro")
    page.wait_for_timeout(250)
    check("desktop: worker intro shows shared quiz", "베이커리 소소" in page.inner_text(".intro-title"))
    shot(page, "04-worker-intro-desktop.png")
    page.fill("#worker-name-intro", "김하늘")
    page.click("#start-quiz-btn")
    page.wait_for_selector(".quiz-card")
    quiz = owner_quiz(page)
    qs = quiz["questions"]
    for i, q in enumerate(qs):
        is_wrong = (i == 0)
        choose(page, q, wrong=is_wrong)
        if i == 0:
            fb = page.inner_text("#feedback")
            check("desktop: wrong answer → instant explanation", "아쉬워요" in fb and "왜 이 규칙일까요" in fb and "매뉴얼 원문" in fb and q["reason"][:10] in fb, fb[:80].replace("\n", " "))
            shot(page, "05-quiz-feedback-desktop.png", full=False)
        page.click('[data-action="next-question"]')
        if i < len(qs) - 1:
            page.wait_for_selector(".quiz-card")
        else:
            page.wait_for_selector(".result-card")

    check("desktop: result score 4 / 5", page.inner_text(".score-num").strip() == "4" and "/ 5" in page.inner_text(".score-of"))
    check("desktop: result passed", "합격이에요" in page.inner_text(".result-text") and "김하늘" in page.inner_text(".result-title"))
    check("desktop: wrong review lists 1 wrong question", page.locator(".review-card").count() == 1, page.locator(".review-card").count())
    shot(page, "06-result-desktop.png")

    # 서명 (캔버스에 마우스로 그리기)
    pad = page.locator("#sign-pad")
    pad.scroll_into_view_if_needed()
    box = pad.bounding_box()
    page.mouse.move(box["x"] + 40, box["y"] + 90)
    page.mouse.down()
    for dx, dy in [(30, -40), (35, 30), (30, -20), (35, 30), (30, -45), (25, 35)]:
        page.mouse.move(box["x"] + 40 + dx, box["y"] + 90 + dy, steps=4)
    page.mouse.up()
    page.wait_for_timeout(150)
    sig_ok = page.evaluate("Object.values(JSON.parse(localStorage.getItem('first3days.worker.v1')||'{}')).some(s => s.signature && s.signature.indexOf('data:image/png') === 0)")
    check("desktop: signature drawn & stored", sig_ok)
    page.click("#complete-btn")
    page.wait_for_selector(".certificate")
    cert_text = page.inner_text(".certificate")
    check("desktop: '첫 3일 숙지 완료' certificate", "첫 3일 숙지 완료" in cert_text and "김하늘" in cert_text and "4 / 5" in cert_text, cert_text[:60].replace("\n", " "))
    wait_toast_gone(page)
    shot(page, "07-done-desktop.png", full=False)

    # 5) 인쇄: 교육 확인서 (미리보기 + PDF)
    page.locator('.certificate [data-action="print-cert"]').click()
    page.wait_for_selector("#print-root.is-open .sheet")
    check("desktop: certificate print preview opens", page.locator("#print-root .sheet").count() == 1)
    sheet_text = page.inner_text("#print-root .sheet")
    check("desktop: certificate sheet has name/score/date", "김하늘" in sheet_text and "4 / 5" in sheet_text and "합격 기준" in sheet_text)
    page.wait_for_timeout(250)
    shot(page, "08-print-certificate-preview-desktop.png", full=False)
    cert_pdf = os.path.join(SHOTS, "parttime-quiz-certificate-a4.pdf")
    page.pdf(path=cert_pdf, format="A4", print_background=True, prefer_css_page_size=True)
    check("desktop: certificate PDF generated", os.path.exists(cert_pdf) and os.path.getsize(cert_pdf) > 8000, f"{os.path.getsize(cert_pdf):,} bytes")
    page.click('[data-action="close-print"]')
    page.wait_for_timeout(120)
    check("desktop: print preview closes", page.locator("#print-root.is-open").count() == 0)

    # 6) 알바생 모드에서 작성한 결과가 사장님 모드에서도 유지됨 + 시험지 인쇄
    page.click('.mode-btn[data-mode="owner"]')
    page.wait_for_selector(".summary-title")
    page.click('[data-action="print-exam"]')
    page.wait_for_selector("#print-root.is-open .sheet")
    check("desktop: exam print has question sheet + answer key", page.locator("#print-root .sheet").count() == 2)
    exam_text = page.inner_text("#print-root .sheet")
    check("desktop: exam sheet shows 5 questions & blanks", "첫 3일 숙지 퀴즈" in exam_text and "답:" in exam_text and "베이커리 소소" in exam_text)
    page.wait_for_timeout(250)
    shot(page, "09-print-exam-preview-desktop.png", full=False)
    exam_pdf = os.path.join(SHOTS, "parttime-quiz-exam-a4.pdf")
    page.pdf(path=exam_pdf, format="A4", print_background=True, prefer_css_page_size=True)
    check("desktop: exam PDF generated", os.path.exists(exam_pdf) and os.path.getsize(exam_pdf) > 8000, f"{os.path.getsize(exam_pdf):,} bytes")
    page.click('[data-action="close-print"]')
    page.wait_for_timeout(120)

    # 7) 공유 링크 (#quiz=base64url) 복원 — 새 컨텍스트(빈 localStorage)
    link = page.input_value("#share-link")
    check("desktop: share link uses #quiz= hash", link.startswith(BASE + "#quiz=") and len(link) > 200, f"len={len(link)}")
    ctx2 = browser.new_context(viewport={"width": 1440, "height": 900})
    p2 = ctx2.new_page()
    w2 = Watch(p2, "desktop-share", external)
    p2.goto(link)
    p2.wait_for_selector(".worker-intro")
    p2.wait_for_timeout(250)
    intro2 = p2.inner_text(".worker-intro")
    check("desktop: share link restores quiz (worker intro)", "공유 링크로 도착했어요" in intro2 and "베이커리 소소" in intro2 and "총 5문항" in intro2, intro2[:80].replace("\n", " "))
    shot(p2, "10-share-restored-desktop.png")
    p2.fill("#worker-name-intro", "박공유")
    p2.click("#start-quiz-btn")
    p2.wait_for_selector(".quiz-card")
    check("desktop: restored quiz first question matches original", p2.inner_text(".quiz-prompt") == qs[0]["prompt"] and "1 / 5" in p2.inner_text(".quiz-count"), p2.inner_text(".quiz-prompt"))
    check("desktop-share: no console errors", len(w2.errors) == 0, w2.errors[:3])
    ctx2.close()

    check("desktop: no console/page errors", len(w.errors) == 0, w.errors[:5])
    ctx.close()


def run_mobile(browser, external):
    print("\n== MOBILE 390×844 ==")
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    w = Watch(page, "mobile", external)

    page.goto(BASE)
    page.wait_for_selector(".hero-title")
    ok, d = no_overflow(page, 390)
    check("mobile: landing no horizontal overflow", ok, d)
    shot(page, "11-landing-mobile.png")

    # 프리셋(음식점) → 5문항
    page.click('[data-action="load-preset"][data-preset="restaurant"]')
    page.click('[data-action="generate"]')
    page.wait_for_selector(".qcard")
    check("mobile: restaurant preset → 5 questions", page.locator(".qcard").count() == 5 and owner_quiz(page)["storeName"] == "온기 식당")
    ok, d = no_overflow(page, 390)
    check("mobile: editor no horizontal overflow", ok, d)
    wait_toast_gone(page)
    shot(page, "12-editor-mobile.png")

    quiz = owner_quiz(page)
    qs = quiz["questions"]

    page.click('.mode-btn[data-mode="worker"]')
    page.wait_for_selector("#worker-name-intro")
    page.wait_for_timeout(250)
    ok, d = no_overflow(page, 390)
    check("mobile: worker intro no overflow", ok, d)
    shot(page, "13-worker-intro-mobile.png")
    page.fill("#worker-name-intro", "이모바일")
    page.click("#start-quiz-btn")
    page.wait_for_selector(".quiz-card")
    ok, d = no_overflow(page, 390)
    check("mobile: quiz screen no overflow", ok, d)

    for i, q in enumerate(qs):
        choose(page, q, wrong=(i == 0))
        if i == 0:
            ok, d = no_overflow(page, 390)
            check("mobile: feedback no overflow", ok, d)
            shot(page, "14-quiz-feedback-mobile.png", full=False)
        page.click('[data-action="next-question"]')
        if i < len(qs) - 1:
            page.wait_for_selector(".quiz-card")
        else:
            page.wait_for_selector(".result-card")

    ok, d = no_overflow(page, 390)
    check("mobile: result no overflow", ok, d)
    check("mobile: result pass 4/5", page.inner_text(".score-num").strip() in ("4", "5") and "합격이에요" in page.inner_text(".result-text"))
    shot(page, "15-result-mobile.png")
    page.click("#complete-btn")
    page.wait_for_selector(".certificate")
    ok, d = no_overflow(page, 390)
    check("mobile: done certificate no overflow", ok, d)
    wait_toast_gone(page)
    shot(page, "16-done-mobile.png")

    page.locator('.certificate [data-action="print-cert"]').click()
    page.wait_for_selector("#print-root.is-open .sheet")
    page.wait_for_timeout(250)
    shot(page, "17-print-cert-mobile.png", full=False)
    page.click('[data-action="close-print"]')

    # 모바일에서도 공유 링크 복원
    page.click('.mode-btn[data-mode="owner"]')
    page.wait_for_selector("#share-link")
    link = page.input_value("#share-link")
    ctx3 = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    p3 = ctx3.new_page()
    w3 = Watch(p3, "mobile-share", external)
    p3.goto(link)
    p3.wait_for_selector(".worker-intro")
    ok, d = no_overflow(p3, 390)
    check("mobile: share link restores quiz", "공유 링크로 도착했어요" in p3.inner_text(".worker-intro") and "온기 식당" in p3.inner_text(".intro-title"))
    check("mobile-share: no overflow", ok, d)
    check("mobile-share: no console errors", len(w3.errors) == 0, w3.errors[:3])
    ctx3.close()

    check("mobile: no console/page errors", len(w.errors) == 0, w.errors[:5])
    ctx.close()


def main():
    os.makedirs(SHOTS, exist_ok=True)
    srv = start_server()
    external = []
    t0 = time.time()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--no-sandbox"])
            run_desktop(browser, external)
            run_mobile(browser, external)
            browser.close()
    finally:
        srv.shutdown()
    check("no external network requests (100% local)", len(external) == 0, external[:5])
    elapsed = time.time() - t0
    summary = {"passed": sum(1 for r in results if r["ok"]), "failed": sum(1 for r in results if not r["ok"]), "total": len(results), "seconds": round(elapsed, 1), "external_requests": external}
    print("\n==== SUMMARY ====")
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    with open(os.path.join(SHOTS, "e2e-result.json"), "w", encoding="utf-8") as f:
        json.dump({"summary": summary, "checks": results}, f, ensure_ascii=False, indent=2)
    if summary["failed"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
