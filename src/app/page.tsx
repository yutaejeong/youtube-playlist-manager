import { BootLoader } from "./BootLoader";

export default function Page() {
  return (
    <BootLoader>
      <div className="b-ios">
        <svg width="78" height="96" viewBox="4 32 376 448" fill="#fff" aria-hidden>
          <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
        </svg>
        <span className="b-bar"><i /></span>
      </div>
      <div className="b-android">
        <svg width="132" height="78" viewBox="0 0 132 78" fill="#3ddc84" aria-hidden>
          <path d="M34 8l13 22M98 8L85 30" stroke="#3ddc84" strokeWidth="5" strokeLinecap="round" />
          <path d="M4 76a62 57 0 0 1 124 0z" />
          <circle cx="38" cy="53" r="5.5" fill="#000" />
          <circle cx="94" cy="53" r="5.5" fill="#000" />
        </svg>
        <span className="b-bar"><i /></span>
      </div>
      <div className="b-macos">
        <svg width="112" height="112" viewBox="0 0 48 48" aria-hidden>
          <path d="M4 9a3 3 0 0 1 3-3h11l4 4h19a3 3 0 0 1 3 3v24a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="#9a9aa0" />
          <path d="M3 16a3 3 0 0 1 3-3h36a3 3 0 0 1 3 3v21a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#fff" />
          <path d="M20 20v13l11-6.5z" fill="#000" />
        </svg>
        <span className="b-bar"><i /></span>
      </div>
      <div className="b-windows">
        <svg width="112" height="112" viewBox="0 0 112 112" fill="#0a84e0" aria-hidden>
          <path d="M0 0h53v53H0zM59 0h53v53H59zM0 59h53v53H0zM59 59h53v53H59z" />
        </svg>
        <span className="b-ring"><i /><i /><i /><i /><i /></span>
      </div>
    </BootLoader>
  );
}
