# 🧭 AI 탐험 이야기 — 어린이 AI 학습 20편

아이와 부모가 함께 읽는 어린이 AI 학습 레퍼런스 20편을 한 페이지에서 읽고 보는 정적 웹사이트입니다.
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
| `.nojekyll` | GitHub Pages의 Jekyll 처리 비활성화 |

## 편 순서

`00`, `01`, `01-01` ~ `01-06`, `02` ~ `13` (총 20편)

## 배포 구조

- GitHub Pages는 `gh-pages` 브랜치의 루트(`/`)를 소스로 배포됩니다 (legacy build).
- `main`과 `gh-pages`는 같은 내용을 유지합니다. 파일을 수정한 뒤에는 두 브랜치에 모두 push하거나,
  저장소 Settings → Pages → Source를 `main / (root)`로 바꿔 주세요.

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
