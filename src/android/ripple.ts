/** Material 물결 효과. .r 요소를 누르면 누른 자리에서 번진다 */
export function attachRipple(root: HTMLElement) {
  const down = (e: PointerEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>(".r");
    if (!el || el.matches(":disabled")) return;
    const b = el.getBoundingClientRect();
    const size = Math.hypot(b.width, b.height) * 2;
    const s = document.createElement("span");
    s.className = "rp";
    s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - b.left - size / 2}px;top:${e.clientY - b.top - size / 2}px`;
    el.appendChild(s);
    let gone = false;
    const out = () => {
      if (gone) return;
      gone = true;
      s.style.opacity = "0";
      setTimeout(() => s.remove(), 350);
      window.removeEventListener("pointerup", out);
      window.removeEventListener("pointercancel", out);
    };
    window.addEventListener("pointerup", out);
    window.addEventListener("pointercancel", out);
    setTimeout(out, 1500);
  };
  root.addEventListener("pointerdown", down);
  return () => root.removeEventListener("pointerdown", down);
}
