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

def main():
    css = (SRC / "style.css").read_text(encoding="utf-8")
    body = (SRC / "body.html").read_text(encoding="utf-8")
    js = (SRC / "app.js").read_text(encoding="utf-8")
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
</body>
</html>
"""
    out = ROOT / "index.html"
    out.write_text(html, encoding="utf-8")
    print(f"built {out} ({len(html.encode('utf-8')):,} bytes)")

if __name__ == "__main__":
    main()
