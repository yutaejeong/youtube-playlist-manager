# YouTube 탐색기 (YouTube Playlist Manager)

YouTube 플레이리스트를 **컴퓨터의 파일처럼** 관리하는 웹 앱입니다. Windows에서는 Windows 11, Mac에서는 macOS의 방식으로 보입니다.
플레이리스트는 폴더, 동영상은 파일처럼 다룹니다. 끌어서 놓기, 잘라내기/붙여넣기, 다중 선택, 휴지통, 실행 취소를 지원합니다.

**배포:** https://yt-playlist-explorer.vercel.app

## 기기별 디자인

접속한 기기에 따라 디자인이 완전히 달라집니다. 부팅 화면이 뜨는 동안 기기를 구분하고, 그 기기의 번들만 내려받습니다.

| 기기 | 디자인 | 넓은 화면 |
| --- | --- | --- |
| Android | Material 3 (`src/android`) | 600px부터 내비게이션 레일, 840px부터 목록·상세 2단 |
| iPhone · iPad | Liquid Glass (`src/ios`) | iPhone Duo는 옆 세로 바와 분할 보기, iPad는 떠 있는 사이드바 |
| Mac | macOS (`src/mac`) | 메뉴 막대와 Dock, 옮기고 크기를 바꾸는 윈도우 |
| 그 밖 | Windows 11 (`src/components`) | - |

- 모바일 두 디자인은 동작을 `src/mobile`에서 함께 쓰고, 화면과 스타일만 따로 둡니다.
- macOS는 데이터, 명령, 선택, 끌어서 놓기를 Windows와 함께 쓰고(`src/components/explorer`), 메뉴 막대와 Dock, 윈도우, 사이드바 같은 틀만 따로 둡니다.
- iPad의 브라우저도 자신을 Mac이라고 알리므로 터치 지점 수로 가립니다. 규칙은 `src/lib/platform.ts`에 있습니다.
- 다른 기기의 디자인은 주소 뒤에 `?os=ios`, `?os=android`, `?os=macos`, `?os=windows`를 붙여 볼 수 있습니다.
- iOS는 상태 표시줄 설정과 시작 이미지를 홈 화면에 추가할 때 저장합니다. 예전에 추가한 아이콘은 지우고 다시 추가해야 새 디자인이 온전히 적용됩니다.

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

**창 관리 (Windows 11 방식)**
- 창 스냅: 제목 표시줄을 화면 왼쪽/오른쪽 가장자리로 끌면 절반, 모서리는 4분할, 위쪽은 최대화(미리보기 표시)
- 스냅 레이아웃: 최대화 단추에 마우스를 올리거나 창을 위쪽 가운데로 끌면 2분할·3분할·4분할 레이아웃 선택
- 스냅 지원: 한 창을 스냅하면 남은 자리를 채울 다른 창을 고르기
- 탭 끌기: 옆으로 끌어 순서 변경, 아래로 끌어내면 새 창으로 분리, 다른 창 탭 줄에 놓으면 합치기
- 여러 탐색기 창(Ctrl+N, "새 창에서 열기"), 작업 표시줄에서 창 목록 보기

**Mac에서**
- 단축키는 ⌘를 씁니다. ⌘⌫ 휴지통, Return 이름 변경, Space 훑어보기, ⌘I 정보, ⌘K 어디서나 찾기. 전체 목록은 도움말 메뉴의 "키보드 단축키"에 있습니다.
- 브라우저가 가져가는 ⌘T, ⌘W, ⌘N은 쓰지 않습니다. 새로운 탭과 윈도우는 파일 메뉴에 있습니다.
- ⌥를 누르고 끌면 복사합니다. Dock의 휴지통에 끌어다 놓아도 됩니다.
- 윈도우를 화면 가장자리로 끌면 절반, 4분할, 화면 채우기가 되고, 탭을 끌어내면 새로운 윈도우가 됩니다.

**PWA / 모바일**
- 홈 화면에 설치(시작 메뉴 → 앱 설치, iOS는 공유 → 홈 화면에 추가, Mac의 Safari는 파일 → Dock에 추가 안내)
- 앱 아이콘·마스커블 아이콘, 부팅 화면과 이어지는 iOS 시작 화면
- iOS 노치·홈 표시줄 안전 영역 대응, 오프라인에서도 앱 셸과 데모 모드 실행
- 아이콘과 시작 화면 다시 만들기: `node scripts/generate-pwa-assets.mjs`

## 개발

```bash
npx pnpm@9 install
cp .env.example .env.local   # NEXT_PUBLIC_GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET 입력
npx pnpm@9 dev
```

### Google OAuth 설정

1. Google Cloud 콘솔에서 **YouTube Data API v3**를 사용 설정합니다.
2. OAuth 동의 화면을 만들고 `https://www.googleapis.com/auth/youtube` 범위를 사용합니다.
   앱이 '테스트' 상태라면 로그인할 계정을 **테스트 사용자**로 추가해야 합니다.
3. 'OAuth 클라이언트 ID(웹 애플리케이션)'를 만들고, **승인된 JavaScript 원본**에 배포 주소와 `http://localhost:3000`을 넣습니다.
4. 클라이언트 ID를 `NEXT_PUBLIC_GOOGLE_CLIENT_ID`로, 클라이언트 보안 비밀번호를 `GOOGLE_CLIENT_SECRET`으로 설정합니다.
   보안 비밀번호는 서버에서만 쓰므로 `NEXT_PUBLIC_`을 붙이지 않습니다. 바꾸면 모든 기기에서 다시 로그인해야 합니다.

로그인은 Google Identity Services 코드 팝업을 쓰고, 다시 접속해도 유지됩니다.
- 갱신 토큰은 서버(`src/app/api/auth`)가 암호화해 HttpOnly 쿠키에 넣습니다. 서버에는 저장하지 않습니다.
- 액세스 토큰(약 1시간)은 브라우저 탭의 sessionStorage에 두고, 만료되면 쿠키로 조용히 새로 받습니다.
- OAuth 앱이 '테스트' 상태이면 Google이 갱신 토큰을 7일 뒤에 만료시킵니다. 계속 유지하려면 '프로덕션'으로 게시해야 합니다.

## 기술 스택

Next.js 14 (App Router) · React 18 · TypeScript · Tailwind CSS · jotai · TanStack Query · Fluent UI Icons(Windows, MIT) · Material Symbols(Android, Apache-2.0) · Framework7 Icons(iOS, MIT) · YouTube Data API v3
