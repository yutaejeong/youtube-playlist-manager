/** 두 앱 화면의 PullToRefresh에 줄 속성. onRefresh가 없는 화면은 당겨지지 않는다 */
export const pullProps = (onRefresh?: () => Promise<unknown>) => ({
  className: "pull",
  label: "새로 고치는 중",
  doneLabel: "새로 고쳤습니다",
  disabled: !onRefresh,
  onRefresh: () => {
    navigator.vibrate?.(8);
    // 금방 끝나도 새로 고친 것을 알 수 있게 잠깐은 보인다
    return Promise.all([onRefresh?.(), new Promise((r) => setTimeout(r, 700))]);
  },
});
