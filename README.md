# YouTube 탐색기 (YouTube Playlist Manager)

YouTube 플레이리스트를 **Windows 11 파일 탐색기처럼** 관리하는 웹 앱입니다.
플레이리스트는 폴더, 동영상은 파일처럼 다룹니다. 끌어서 놓기, 잘라내기/붙여넣기, 다중 선택, 휴지통, 실행 취소를 지원합니다.

**배포:** https://yt-playlist-explorer.vercel.app

## 주요 기능

**탐색**
- 탭, 뒤로/앞으로/위로, 브레드크럼 주소 표시줄(플레이리스트 URL·ID·이름을 바로 입력)
- 탐색 창(트리), 즐겨찾기 고정, 최근 항목
- 보기 4종: 자세히 / 타일 / 보통 아이콘 / 큰 아이콘(Ctrl+휠). 열 정렬과 열 너비 조절
- 세부 정보 창: 미리보기 재생, 속성, 이 동영상이 담긴 플레이리스트
- 모든 플레이리스트를 한 번에 검색

**편집**
- 드래그로 순서 바꾸기, 다른 플레이리스트로 드래그해 이동(Ctrl을 누르면 복사)
- 잘라내기/복사/붙여넣기(Ctrl+X/C/V). YouTube 링크를 복사해 Ctrl+V로 바로 추가
- 브라우저 밖의 YouTube 링크를 끌어다 놓아 추가
- 이름 바꾸기(F2), 새 플레이리스트(Ctrl+Shift+N), 속성(Alt+Enter)
- **휴지통**: 삭제한 동영상과 플레이리스트를 원래 위치로 복원
- **실행 취소**(Ctrl+Z): 삭제, 이동, 순서 변경, 이름 바꾸기
- 붙여넣을 때 중복 확인(건너뛰기 또는 모두 추가)

**정리 도구**
- 중복 동영상 선택, 삭제되거나 비공개로 바뀐 동영상 선택
- 정렬 순서대로, 섞어서, 뒤집어서 저장(최소 이동 알고리즘으로 API 호출을 줄임)
- 플레이리스트 복제와 병합, CSV/JSON/TXT로 내보내기, 전체 백업

**기타**
- 미디어 플레이어 창: 연속 재생, 대기열, 셔플, 반복
- API 할당량 표시. 쓰기 작업 전에 예상 비용을 안내
- 밝은/어두운 테마, 잠금 화면, 시작 메뉴, 작업 표시줄
- **데모 모드**: 로그인 없이 모든 기능을 체험(데이터는 브라우저에만 저장)

## 개발

```bash
npx pnpm@9 install
cp .env.example .env.local   # NEXT_PUBLIC_GOOGLE_CLIENT_ID 입력
npx pnpm@9 dev
```

### Google OAuth 설정

1. Google Cloud 콘솔에서 **YouTube Data API v3**를 사용 설정합니다.
2. OAuth 동의 화면을 만들고 `https://www.googleapis.com/auth/youtube` 범위를 사용합니다.
   앱이 '테스트' 상태라면 로그인할 계정을 **테스트 사용자**로 추가해야 합니다.
3. 'OAuth 클라이언트 ID(웹 애플리케이션)'를 만들고, **승인된 JavaScript 원본**에 배포 주소와 `http://localhost:3000`을 넣습니다.
4. 클라이언트 ID를 `NEXT_PUBLIC_GOOGLE_CLIENT_ID`로 설정합니다.

로그인은 Google Identity Services 토큰 팝업을 씁니다. 액세스 토큰은 브라우저 탭의 sessionStorage에만 저장되고 서버로 보내지 않습니다.

## 기술 스택

Next.js 14 (App Router) · React 18 · TypeScript · Tailwind CSS · jotai · TanStack Query · Fluent UI Icons · YouTube Data API v3
