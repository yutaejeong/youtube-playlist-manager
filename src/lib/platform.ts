export type OS = "android" | "ios" | "macos" | "windows";

/**
 * UA로 기기를 가른다. layout.tsx의 인라인 스크립트가 첫 페인트 전에 같은 규칙으로 <html data-os>를 정하고,
 * 나머지 코드는 그 값을 읽는다. 규칙을 바꿀 곳은 여기 한 곳뿐이다.
 * - iPad의 브라우저도 자신을 Macintosh라고 하므로 터치 지점 수로 Mac과 구분한다.
 *   다만 UA에 Firefox/나 Chrome/가 있으면 터치 화면이 있어도 Mac이다. iPad에서는 FxiOS·CriOS로 적힌다.
 * - iOS 홈 화면에서 연 앱이면 <html data-app>을 붙인다.
 *   iPhone은 화면 높이를 --sh에 둔다. 가로로 돌리거나 접고 펼 때마다 다시 재고, 가로에서는 쓰지 않는다.
 * - ?os=ios|android|macos|windows 로 데스크톱에서도 각 디자인을 미리 볼 수 있다.
 */
export const DETECT_OS = `(function(){
var u=navigator.userAgent,q=/[?&]os=(ios|android|macos|windows)\\b/.exec(location.search);
var o=q?q[1]:/iPhone|iPad|iPod/.test(u)?"ios":/Macintosh/.test(u)?(/Firefox\\/|Chrome\\//.test(u)||!(navigator.maxTouchPoints>1)?"macos":"ios"):/Android/.test(u)?"android":"windows";
document.documentElement.dataset.os=o;
if(navigator.standalone){document.documentElement.dataset.app="";if(/iPhone/.test(u)){var h=function(){document.documentElement.style.setProperty("--sh",(matchMedia("(orientation:portrait)").matches?Math.max(screen.width,screen.height):0)+"px")};h();addEventListener("resize",h)}}})()`;

export function currentOS(): OS {
  return (document.documentElement.dataset.os as OS | undefined) ?? "windows";
}

/** 상태 표시줄 · 제목 표시줄 색 */
export function setThemeColor(color: string) {
  let m = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!m) {
    m = document.createElement("meta");
    m.name = "theme-color";
    document.head.appendChild(m);
  }
  m.content = color;
}
