/** 바탕 화면. 겹친 언덕을 직접 그린 그림이다 */
export function Backdrop({ dark }: { dark: boolean }) {
  const sky = dark ? ["#0b1030", "#2b1f5e", "#7a3d7c"] : ["#7fb7ee", "#c9d8f6", "#fbd9c6"];
  const hills = dark ? ["#4b2f73", "#33286a", "#1e2256", "#111839"] : ["#f2a98f", "#d77f96", "#8c6db4", "#4a62ad"];
  return (
    <svg className="backdrop" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="mb-sky" x1="0" y1="0" x2="0" y2="1">
          {sky.map((c, i) => (
            <stop key={c} offset={[0, 0.45, 0.8][i]} stopColor={c} />
          ))}
        </linearGradient>
        <radialGradient id="mb-sun">
          {/* 가장자리에 띠가 생기지 않게 종 모양으로 옅어진다 */}
          {Array.from({ length: 13 }, (_, i) => (
            <stop key={i} offset={i / 12} stopColor={dark ? "#ffc4ea" : "#fff0d6"} stopOpacity={(dark ? 0.5 : 0.95) * ((Math.exp(-4.5 * (i / 12) ** 2) - Math.exp(-4.5)) / (1 - Math.exp(-4.5)))} />
          ))}
        </radialGradient>
        {hills.map((c, i) => (
          <linearGradient key={c} id={`mb-h${i}`} x1="0" y1="0" x2="0.3" y2="1">
            <stop offset="0" stopColor={c} />
            <stop offset="1" stopColor={hills[Math.min(i + 1, 3)]} />
          </linearGradient>
        ))}
      </defs>
      <rect width="1600" height="1000" fill="url(#mb-sky)" />
      <circle cx="1130" cy="430" r="520" fill="url(#mb-sun)" />
      <path d="M0 610C220 520 380 500 600 575S1000 690 1230 590s280-90 370-70V1000H0Z" fill="url(#mb-h0)" />
      <path d="M0 700C260 760 420 600 700 660s420 150 900 10V1000H0Z" fill="url(#mb-h1)" />
      <path d="M0 830C200 720 470 740 760 810s560 20 840-60V1000H0Z" fill="url(#mb-h2)" />
      <path d="M0 900C330 960 640 830 940 890s440 60 660 0V1000H0Z" fill="url(#mb-h3)" />
    </svg>
  );
}
