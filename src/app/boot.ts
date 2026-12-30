/** 부팅 화면 스타일. 번들보다 먼저 그려져야 하므로 HTML에 그대로 넣는다. */
export const BOOT_CSS = `
html,body{height:100%;margin:0;overflow:hidden;background:#000;overscroll-behavior:none}
#boot{position:fixed;inset:0;z-index:99999;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;transition:opacity .35s ease;font:14px/1.6 system-ui,sans-serif;-webkit-user-select:none;user-select:none}
/* iOS: 문서가 화면보다 짧으면 홈 화면 앱의 뷰포트가 상태 표시줄 높이만큼 짧게 남아 아래에 빈 띠가 생긴다(webkit.org/b/301108).
   문서를 화면만큼 늘려 두면 iOS가 뷰포트를 화면 전체로 키운다. overflow:hidden이면 늘린 것이 소용없다 */
html[data-os=ios],html[data-os=ios] body{overflow:visible}
html[data-os=ios][data-app]{min-height:min(max(100lvh,var(--sh,0px)),calc(100% + env(safe-area-inset-top,0px)))}
html[data-os=ios][data-app] #boot{bottom:auto;height:100lvh}
/* Safari 탭: 도구 막대 색은 처음 그릴 때의 배경색과 fixed 요소에서 정해져 검은색이 남는다. 부팅 화면만 검게 한다 */
html[data-os=ios]:not([data-app]),html[data-os=ios]:not([data-app]) body{background:#fff}
@media (prefers-color-scheme:dark){html[data-os=ios]:not([data-app]),html[data-os=ios]:not([data-app]) body{background:#000}}
html[data-os=ios]:not([data-app]) #boot{position:absolute;bottom:auto;height:100lvh}
#boot[data-done]{opacity:0;pointer-events:none}
#boot>div{display:none;flex-direction:column;align-items:center}
html[data-os=ios] #boot>.b-ios,html[data-os=android] #boot>.b-android,html[data-os=macos] #boot>.b-macos,html[data-os=windows] #boot>.b-windows{display:flex}
.b-bar{position:relative;overflow:hidden;border-radius:9px}
.b-bar i{position:absolute;inset:0;border-radius:inherit}
.b-ios .b-bar{width:128px;height:5px;margin-top:64px;background:#3a3a3c;opacity:0;animation:b-in .3s .5s forwards}
.b-ios .b-bar i{background:#fff;transform-origin:0;animation:b-fill 6s cubic-bezier(.1,.7,.2,1) .5s both}
.b-macos .b-bar{width:200px;height:6px;margin-top:72px;background:#3a3a3c;opacity:0;animation:b-in .3s .5s forwards}
.b-macos .b-bar i{background:#fff;transform-origin:0;animation:b-fill 6s cubic-bezier(.1,.7,.2,1) .5s both}
.b-android .b-bar{width:150px;height:4px;margin-top:72px;background:#2a2d2e;opacity:0;animation:b-in .3s .4s forwards}
.b-android .b-bar i{width:40%;background:#3ddc84;animation:b-slide 1.3s cubic-bezier(.4,0,.2,1) infinite}
.b-android svg{animation:b-pop .6s cubic-bezier(.2,1.2,.3,1) both}
.b-windows .b-ring{position:relative;width:44px;height:44px;margin-top:min(20vh,150px)}
.b-ring i{position:absolute;inset:0;opacity:0;animation:b-orbit 4.2s infinite}
.b-ring i:before{content:"";position:absolute;left:50%;top:0;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:#fff}
.b-ring i:nth-child(2){animation-delay:.18s}.b-ring i:nth-child(3){animation-delay:.36s}.b-ring i:nth-child(4){animation-delay:.54s}.b-ring i:nth-child(5){animation-delay:.72s}
#boot>.b-fail{display:flex;position:absolute;left:24px;right:24px;bottom:calc(48px + env(safe-area-inset-bottom,0px));text-align:center;gap:14px}
.b-fail button{font:inherit;color:#fff;background:#2c2c2e;border:0;border-radius:99px;min-height:48px;padding:0 28px}
@keyframes b-in{to{opacity:1}}
@keyframes b-fill{from{transform:scaleX(.02)}to{transform:scaleX(.94)}}
@keyframes b-slide{from{transform:translateX(-110%)}to{transform:translateX(280%)}}
@keyframes b-pop{from{opacity:0;transform:scale(.8)}}
@keyframes b-orbit{0%{opacity:1;transform:rotate(225deg);animation-timing-function:ease-out}8%{transform:rotate(345deg);animation-timing-function:linear}30%{transform:rotate(455deg);animation-timing-function:ease-in-out}40%{transform:rotate(690deg);animation-timing-function:linear}60%{opacity:1;transform:rotate(815deg);animation-timing-function:ease-out}75%{opacity:0;transform:rotate(945deg)}76%,100%{opacity:0;transform:rotate(945deg)}}
@media (prefers-reduced-motion:reduce){#boot *{animation-duration:.01s!important;animation-iteration-count:1!important}.b-ring{visibility:hidden}}
`;
