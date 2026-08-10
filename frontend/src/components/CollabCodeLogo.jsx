// ============================================================
// CollabCodeLogo.jsx — Official CollabCode Brand Logo Icon
// ============================================================

import React from "react";

export default function CollabCodeLogo({ size = 32, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`collab-logo-svg ${className}`}
      style={{ verticalAlign: "middle", flexShrink: 0, display: "inline-block" }}
    >
      <defs>
        {/* Main Cyan-to-Purple Neon Gradient */}
        <linearGradient id="collabLogoGrad" x1="10" y1="10" x2="90" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00d2ff" />
          <stop offset="50%" stopColor="#9d4edd" />
          <stop offset="100%" stopColor="#7b2cbf" />
        </linearGradient>

        {/* Pen Marker Gradient */}
        <linearGradient id="collabPenGrad" x1="60" y1="10" x2="80" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#b5179e" />
          <stop offset="100%" stopColor="#7209b7" />
        </linearGradient>
      </defs>

      {/* Dark rounded container card */}
      <rect width="100" height="100" rx="22" fill="#090a1c" />

      {/* Monitor Chat-Bubble Outer Frame */}
      <path
        d="M 24 22 H 68 C 72.4 22 76 25.6 76 30 V 60 C 76 64.4 72.4 68 68 68 H 36 L 24 78 V 68 C 19.6 68 16 64.4 16 60 V 30 C 16 25.6 19.6 22 24 22 Z"
        stroke="url(#collabLogoGrad)"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Monitor Base Stand */}
      <path
        d="M 46 68 V 76 M 34 76 H 58"
        stroke="url(#collabLogoGrad)"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Code Symbol </ > Inside */}
      <path
        d="M 35 39 L 27 45 L 35 51 M 57 39 L 65 45 L 57 51 M 49 37 L 43 53"
        stroke="#FFFFFF"
        strokeWidth="4.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Top Right Pen Marker */}
      <g transform="translate(64, 14) rotate(42)">
        <rect x="0" y="0" width="9" height="18" rx="3" fill="url(#collabPenGrad)" />
        <polygon points="0,18 4.5,24 9,18" fill="#7209b7" />
      </g>
    </svg>
  );
}
