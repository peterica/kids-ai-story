# 패카스쿨 (Peca School) — kids-ai-story 허브

어린이 AI 탐험 이야기 20편과 무료 스타터 키트(오늘 저녁 10분 시작 키트)를 한 페이지에서 제공하는 패카스쿨 공식 허브입니다.
백엔드 없이 브라우저에서 바로 동작하며, GitHub Pages에서 서비스됩니다.

- 주소: https://peterica.github.io/kids-ai-story/

## 구성

| 파일 | 설명 |
| --- | --- |
| `index.html` | 앱 화면 (사이드바 목차, 영상 영역, 본문, 이전/다음 편 버튼) |
| `css/styles.css` | 밝고 따뜻한 교육용 UI 스타일 (데스크톱·태블릿 사이드바, 모바일 드로어) |
| `js/app.js` | 해시 라우팅(`#01-01`), 본문 렌더링, `videos.json` 로드, 이전/다음 이동 |
| `data/episodes.json` | 20편 제목·메타데이터와 사전 렌더링된 HTML |
| `videos.json` | 편별 유튜브 videoId 매핑 (비어 있으면 "🎬 영상 준비 중입니다") |
| `css/peca-school.css` | 패카스쿨 브랜드 토큰·허브·스타터 키트 스타일 (`styles.css` 다음에 로드) |
| `assets/peca-school-logo.png` | 로고 (1344×756) |
| `assets/peca-school-favicon.svg` | 파비콘 |
| `assets/peca-school-parent-checklist.pdf` | 부모용 1장 체크리스트 (A4) |
| `assets/gpt-knowledge-kids-ai-20.md` | 20편 통합 GPT 지식 파일 |
| `.nojekyll` | GitHub Pages의 Jekyll 처리 비활성화 |

## 편 순서

`00`, `01`, `01-01` ~ `01-06`, `02` ~ `13` (총 20편)

## 배포 구조

- GitHub Pages는 `gh-pages` 브랜치의 루트(`/`)를 소스로 배포됩니다 (legacy build).
- `main`과 `gh-pages`는 같은 내용을 유지합니다. 파일을 수정한 뒤에는 두 브랜치에 모두 push하거나,
  저장소 Settings → Pages → Source를 `main / (root)`로 바꿔 주세요.
- 브랜드·허브 수정 후에도 두 브랜치를 함께 push한다.

## 유튜브 영상 연결하기

1. 유튜브 스튜디오에 영상을 올리고 영상 링크에서 videoId를 확인합니다.
   예: `https://www.youtube.com/watch?v=AbCdEf12345` → `AbCdEf12345`
2. `videos.json`의 해당 편 키에 videoId를 넣습니다.

```json
{
  "00": "AbCdEf12345",
  "01": "",
  "01-01": ""
}
```

3. 저장해서 `main` 브랜치에 push하면 1~2분 안에 사이트에 반영됩니다.
   videoId가 있으면 `youtube-nocookie.com` 16:9 임베드가, 비어 있으면 안내 박스가 표시됩니다.

## 로컬에서 미리 보기

```bash
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/ 열기
```
