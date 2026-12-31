#!/usr/bin/env python3
"""단일 정적 index.html 빌드: src/style.css + src/body.html + src/app.js → index.html"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"

FAVICON = (
    "data:image/svg+xml,"
    "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E"
    "%3Crect width='64' height='64' rx='18' fill='%233F6B4F'/%3E"
    "%3Ctext x='32' y='43' font-family='Georgia,serif' font-size='32' font-weight='700' fill='%23FBF6EC' text-anchor='middle'%3E3%3C/text%3E"
    "%3C/svg%3E"
)

# 성장 훅(#gh-hub) v1 — 2026-12-31. 외부 링크(<a href>)·외부 요청 0, 페이지 톤에 맞춘 공유/다음 단계 밴드.
GH_HUB = r"""<!-- GH:START v1 (zciop growth-hooks · 2026-12-31) -->
<style id="gh-hub-style">
/* zciop growth-hooks v1 — .gh 밴드 (2026-12-31 · 의존성 0 · 외부 요청 0) */
.gh,.gh *{box-sizing:border-box}
.gh{--gh-ink:#222;--gh-sub:#555;--gh-line:rgba(0,0,0,.14);--gh-accent:#2E6A55;--gh-accent-ink:#fff;--gh-soft:#F3EFE6;--gh-btn-r:999px;--gh-ok:#2F6B4F;--gh-mt:56px;--gh-mb:0px;
position:relative;display:block;margin:var(--gh-mt) auto var(--gh-mb);padding-top:22px;border-top:1px solid var(--gh-line);
color:var(--gh-ink);font-family:inherit;text-align:left;line-height:1.5;letter-spacing:normal;word-break:keep-all;overflow-wrap:anywhere;max-width:100%;}
.gh-inner{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px 24px;max-width:100%;}
.gh-copy{flex:1 1 280px;min-width:0;}
.gh-eyebrow{display:flex;align-items:center;gap:7px;margin:0 0 6px;padding:0;font-size:12px;font-weight:800;line-height:1.3;letter-spacing:.08em;color:var(--gh-accent);}
.gh-eyebrow::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;flex:none;}
.gh-title{margin:0;padding:0;font-family:inherit;font-size:clamp(18px,1.6vw,21px);font-weight:800;line-height:1.35;letter-spacing:-.025em;color:var(--gh-ink);}
.gh-sub{margin:5px 0 0;padding:0;font-size:13.5px;font-weight:500;line-height:1.6;color:var(--gh-sub);max-width:60ch;}
.gh-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;max-width:100%;}
.gh-btn{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:flex-start;gap:8px;min-height:46px;max-width:100%;margin:0;padding:8px 16px;
border:1.5px solid var(--gh-line);border-radius:var(--gh-btn-r);background:transparent;color:var(--gh-ink);box-shadow:none;
font-family:inherit;font-size:14px;font-weight:700;line-height:1.3;letter-spacing:-.01em;text-decoration:none;white-space:nowrap;text-align:left;cursor:pointer;
transition:border-color .15s ease,background .15s ease,transform .12s ease;-webkit-tap-highlight-color:transparent;}
.gh-btn:hover{border-color:var(--gh-accent);}
.gh-btn:not(.gh-btn--key):hover{color:var(--gh-ink);}
.gh-btn:active{transform:translateY(1px);}
.gh-btn:focus-visible{outline:3px solid var(--gh-accent);outline-offset:2px;}
.gh-btn--key{justify-content:center;background:var(--gh-accent);border-color:var(--gh-accent);color:var(--gh-accent-ink);}
.gh-btn--key:hover{border-color:var(--gh-accent);color:var(--gh-accent-ink);filter:brightness(1.06);}
.gh-btn--key.is-done{background:var(--gh-ok);border-color:var(--gh-ok);color:#fff;filter:none;}
.gh-btn[data-gh="next"]{background:var(--gh-soft);border-color:transparent;padding:8px 14px;}
.gh-btn[data-gh="next"]:hover{border-color:var(--gh-accent);}
.gh-ico{flex:none;font-size:16px;line-height:1;}
.gh-txt{display:flex;flex-direction:column;align-items:flex-start;gap:1px;min-width:0;}
.gh-txt b{font-size:13.5px;font-weight:800;line-height:1.3;letter-spacing:-.015em;white-space:normal;}
.gh-txt small{font-size:11.5px;font-weight:600;line-height:1.35;color:var(--gh-sub);white-space:normal;}
.gh-arr{flex:none;font-weight:800;color:var(--gh-accent);margin-left:2px;}
.gh-btn--reroll{background:transparent;border:1.5px dashed var(--gh-line);color:var(--gh-sub);font-weight:700;justify-content:center;}
.gh-btn--reroll:hover{border-color:var(--gh-accent);color:var(--gh-ink);}
.gh-btn--reroll[hidden]{display:none;}
.gh-foot{display:flex;flex-wrap:wrap;align-items:center;gap:2px 8px;margin:16px 0 0;padding:0;font-size:12px;font-weight:500;line-height:1.6;color:var(--gh-sub);}
.gh-dot{opacity:.55;}
.gh-issue{color:var(--gh-sub);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:2px;font-weight:600;}
.gh-issue:hover{color:var(--gh-accent);}
.gh-sr{position:absolute !important;width:1px !important;height:1px !important;margin:-1px !important;padding:0 !important;overflow:hidden !important;clip:rect(0 0 0 0) !important;white-space:nowrap !important;border:0 !important;}
@media (max-width:720px){
  .gh{padding-top:18px;}
  .gh-inner{flex-direction:column;align-items:stretch;gap:14px;}
  .gh-copy,.gh-actions{flex:0 0 auto;}
  .gh-actions{width:100%;}
  .gh-btn{flex:1 1 100%;}
  .gh-btn--key{justify-content:center;}
  .gh-btn[data-gh="next"]{justify-content:flex-start;}
  .gh-btn[data-gh="next"] .gh-arr,.gh-btn--reroll .gh-arr{margin-left:auto;}
}
.gh{--gh-ink:#262019;--gh-sub:#6B6156;--gh-line:#E6DAC6;--gh-accent:#3F6B4F;--gh-accent-ink:#FFFDF8;--gh-soft:#F3EBDB;--gh-btn-r:18px;--gh-mt:0px;width:min(1060px,calc(100% - 32px));}
.gh + .foot{padding-top:18px;}
</style>
<section class="gh" id="gh-hub" aria-labelledby="gh-hub-title" data-gh-repo="parttime-quiz" data-gh-kind="app">
  <div class="gh-inner">
    <div class="gh-copy">
      <p class="gh-eyebrow">다음 단계</p>
      <h2 class="gh-title" id="gh-hub-title">첫 3일 퀴즈, 다른 사장님에게도 알려 주세요</h2>
      <p class="gh-sub">매뉴얼만 붙여넣으면 알바 첫 3일용 5문항 퀴즈가 저절로 만들어져요. 링크를 복사해 공유해 보세요.</p>
    </div>
    <div class="gh-actions">
      <button type="button" class="gh-btn gh-btn--key" data-gh="share"><span class="gh-ico" aria-hidden="true">🔗</span><span data-gh="share-label">링크 복사</span></button>
      <a class="gh-btn" data-gh="next" data-next="shop-handover-ledger" href="https://zciop.github.io/shop-handover-ledger/" target="_blank" rel="noopener noreferrer" title="상가 시설·집기 인수대장 — 가게 넘길 때 쓰는 현장 확인 대장"><span class="gh-ico" aria-hidden="true">📋</span><span class="gh-txt"><b>상가 시설·집기 인수대장</b><small>가게 넘길 때 쓰는 현장 확인 대장</small></span><span class="gh-arr" aria-hidden="true">→</span></a>
    </div>
  </div>
  <p class="gh-foot">
    <span class="gh-fine">학습용 참고 퀴즈 · 매장 공식 매뉴얼이 우선이에요</span>
    <span class="gh-dot" aria-hidden="true">·</span>
    <a class="gh-issue" data-gh="issue" href="https://github.com/zciop/parttime-quiz/issues" target="_blank" rel="noopener noreferrer">피드백·버그 제보 (GitHub Issues) <span aria-hidden="true">↗</span></a>
  </p>
  <span class="gh-sr" data-gh="status" role="status" aria-live="polite"></span>
</section>
<script id="gh-hub-script">
(function () {
  'use strict';
  var root = document.getElementById('gh-hub');
  if (!root) return;
  var CFG = {"repo":"parttime-quiz","kind":"app","url":"https://zciop.github.io/parttime-quiz/","shareText":"📝 첫 3일 — 매장 매뉴얼을 붙여넣으면 알바 온보딩 퀴즈가 저절로"};
  var doc = document;
  var shareBtn = root.querySelector('[data-gh="share"]');
  var shareLabel = root.querySelector('[data-gh="share-label"]');
  var statusEl = root.querySelector('[data-gh="status"]');
  var resetTimer = null;
  var baseLabel = shareLabel ? shareLabel.textContent : '';

  function say(msg) { if (statusEl) statusEl.textContent = msg; }
  function track(path) {
    try {
      if (window.goatcounter && typeof window.goatcounter.count === 'function') {
        window.goatcounter.count({ path: path, title: 'growth-hooks', event: true });
      }
    } catch (e) {}
  }
  function resetShare(ms) {
    clearTimeout(resetTimer);
    resetTimer = setTimeout(function () {
      if (shareBtn) shareBtn.classList.remove('is-done');
      if (shareLabel) shareLabel.textContent = baseLabel;
      say('');
    }, ms || 2200);
  }
  function copyFallback(text) {
    var ta = doc.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    doc.body.appendChild(ta);
    ta.focus(); ta.select();
    var ok = false;
    try { ok = doc.execCommand('copy'); } catch (e) { ok = false; }
    doc.body.removeChild(ta);
    return ok;
  }
  function copied(ok) {
    if (ok) {
      if (shareBtn) shareBtn.classList.add('is-done');
      if (shareLabel) shareLabel.textContent = '복사했어요 ✓';
      say('공유 문구와 링크를 클립보드에 복사했어요');
      track('share/' + CFG.repo);
    } else {
      if (shareLabel) shareLabel.textContent = '복사가 안 됐어요';
      say('자동 복사가 막혔어요. 주소창의 링크를 복사해 주세요.');
    }
    resetShare(ok ? 2200 : 3200);
  }
  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      var text = CFG.shareText + '\n' + CFG.url;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { copied(true); }, function () { copied(copyFallback(text)); });
      } else {
        copied(copyFallback(text));
      }
    });
  }

  var nextLinks = Array.prototype.slice.call(root.querySelectorAll('a[data-gh="next"]'));
  nextLinks.forEach(function (a) {
    a.addEventListener('click', function () {
      track('next/' + CFG.repo + '/' + (a.getAttribute('data-next') || a.getAttribute('data-game') || 'link'));
    });
  });
  var issueLink = root.querySelector('a[data-gh="issue"]');
  if (issueLink) issueLink.addEventListener('click', function () { track('issue/' + CFG.repo); });

  var rerollBtn = root.querySelector('[data-gh="reroll"]');
  if (rerollBtn && CFG.pool && CFG.pool.length > 2 && nextLinks.length === 2) {
    rerollBtn.hidden = false;
    rerollBtn.addEventListener('click', function () {
      var shown = nextLinks.map(function (a) { return a.getAttribute('data-game'); });
      var pool = CFG.pool.filter(function (g) { return shown.indexOf(g.id) === -1; });
      for (var i = pool.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = pool[i]; pool[i] = pool[j]; pool[j] = t;
      }
      nextLinks.forEach(function (a, idx) {
        var g = pool[idx];
        if (!g) return;
        a.setAttribute('data-game', g.id);
        a.setAttribute('href', g.url);
        a.setAttribute('title', g.name + ' — ' + g.sub);
        var ico = a.querySelector('.gh-ico'); if (ico) ico.textContent = g.emoji;
        var b = a.querySelector('.gh-txt b'); if (b) b.textContent = g.name;
        var sm = a.querySelector('.gh-txt small'); if (sm) sm.textContent = g.sub;
      });
      track('reroll/' + CFG.repo);
      say('다른 게임 두 개를 골랐어요');
    });
  }
})();
</script>
<!-- GH:END -->
"""


def main():
    css = (SRC / "style.css").read_text(encoding="utf-8")
    body = (SRC / "body.html").read_text(encoding="utf-8")
    js = (SRC / "app.js").read_text(encoding="utf-8")
    body = body.replace('<footer class="foot">', GH_HUB + '<footer class="foot">', 1)
    html = f"""<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>첫 3일 — 알바 온보딩 퀴즈</title>
<meta name="description" content="매장 매뉴얼을 붙여넣으면 알바 첫 3일용 5문항 퀴즈(객관식·OX)가 저절로 만들어져요. 사장님은 공유 링크·A4 인쇄로, 알바생은 큰 버튼으로. 서버 없이 100% 브라우저에서.">
<meta name="theme-color" content="#FBF6EC">
<meta property="og:title" content="첫 3일 — 알바 온보딩 퀴즈">
<meta property="og:description" content="매장 매뉴얼만 붙여넣으면 첫 3일에 물어볼 5문항이 돼요. 링크·인쇄·서명까지, 서버 없이.">
<meta property="og:type" content="website">
<meta property="og:site_name" content="첫 3일">
<meta property="og:locale" content="ko_KR">
<meta property="og:url" content="https://zciop.github.io/parttime-quiz/">
<meta property="og:image" content="https://zciop.github.io/parttime-quiz/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="첫 3일 — 알바 온보딩 퀴즈 화면">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="첫 3일 — 알바 온보딩 퀴즈">
<meta name="twitter:description" content="매장 매뉴얼만 붙여넣으면 첫 3일에 물어볼 5문항이 돼요. 링크·인쇄·서명까지, 서버 없이.">
<meta name="twitter:image" content="https://zciop.github.io/parttime-quiz/og.png">
<link rel="icon" href="{FAVICON}">
<style>
{css}
</style>
</head>
<body>
{body}
<script>
{js}
</script>
<!-- ANALYTICS_SLOT -->
</body>
</html>
"""
    out = ROOT / "index.html"
    out.write_text(html, encoding="utf-8")
    print(f"built {out} ({len(html.encode('utf-8')):,} bytes)")

if __name__ == "__main__":
    main()
