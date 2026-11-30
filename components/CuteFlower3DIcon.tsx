import React from 'react';

interface CuteFlower3DIconProps {
  className?: string;
  size?: number | string;
  mood?: string;
  animated?: boolean;
}

export const CuteFlower3DIcon: React.FC<CuteFlower3DIconProps> = ({
  className = "w-7 h-7",
  mood = "happy",
  animated = true
}) => {
  return (
    <div className={`relative flex items-center justify-center bg-transparent select-none ${className}`}>
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`w-full h-full overflow-visible ${animated ? 'hover:scale-110 transition-transform duration-300' : ''}`}
        style={{ filter: 'drop-shadow(0 4px 10px rgba(244, 114, 182, 0.45))' }}
      >
        <defs>
          {/* 3D Petal Gradients */}
          <linearGradient id="petalGrad1" x1="50" y1="10" x2="50" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffb3d9" />
            <stop offset="50%" stopColor="#f472b6" />
            <stop offset="100%" stopColor="#db2777" />
          </linearGradient>

          <linearGradient id="petalGrad2" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fbcfe8" />
            <stop offset="60%" stopColor="#f43f5e" />
            <stop offset="100%" stopColor="#be123c" />
          </linearGradient>

          <linearGradient id="petalShine" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>

          {/* 3D Center Sphere Gradient */}
          <radialGradient id="center3DGlow" cx="40%" cy="35%" r="60%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="40%" stopColor="#fde047" />
            <stop offset="80%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#d97706" />
          </radialGradient>

          {/* Soft Shadow Underneath */}
          <filter id="petalShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#9d174d" floodOpacity="0.4" />
          </filter>
        </defs>

        {/* Layer 1: 3D Petals (6 petals arranged radially with 3D overlapping and bevel effects) */}
        <g filter="url(#petalShadow)">
          {/* Petal Top */}
          <path
            d="M50 8 C40 8 34 24 44 42 C47 48 53 48 56 42 C66 24 60 8 50 8 Z"
            fill="url(#petalGrad1)"
          />
          <path
            d="M48 11 C42 11 38 22 45 35 C47 37 50 37 51 35 C56 22 53 11 48 11 Z"
            fill="url(#petalShine)"
            opacity="0.6"
          />

          {/* Petal Top-Right */}
          <path
            d="M86 29 C81 20 66 22 53 38 C49 43 52 48 57 47 C75 44 89 36 86 29 Z"
            fill="url(#petalGrad2)"
          />
          <path
            d="M82 31 C78 24 67 26 57 37 C54 40 56 43 59 42 C72 40 83 34 82 31 Z"
            fill="url(#petalShine)"
            opacity="0.5"
          />

          {/* Petal Bottom-Right */}
          <path
            d="M86 71 C89 62 75 54 57 53 C52 52 49 57 53 62 C66 78 81 80 86 71 Z"
            fill="url(#petalGrad1)"
          />
          <path
            d="M82 69 C83 63 72 57 59 58 C56 57 54 60 57 63 C67 74 78 76 82 69 Z"
            fill="url(#petalShine)"
            opacity="0.4"
          />

          {/* Petal Bottom */}
          <path
            d="M50 92 C60 92 66 76 56 58 C53 52 47 52 44 58 C34 76 40 92 50 92 Z"
            fill="url(#petalGrad2)"
          />
          <path
            d="M50 88 C56 88 60 76 53 62 C51 60 48 60 46 62 C41 76 45 88 50 88 Z"
            fill="url(#petalShine)"
            opacity="0.3"
          />

          {/* Petal Bottom-Left */}
          <path
            d="M14 71 C19 80 34 78 47 62 C51 57 48 52 43 53 C25 54 11 62 14 71 Z"
            fill="url(#petalGrad1)"
          />
          <path
            d="M18 69 C22 76 33 74 43 63 C46 60 44 57 41 58 C28 57 17 63 18 69 Z"
            fill="url(#petalShine)"
            opacity="0.4"
          />

          {/* Petal Top-Left */}
          <path
            d="M14 29 C11 36 25 44 43 47 C48 48 51 43 47 38 C34 22 19 20 14 29 Z"
            fill="url(#petalGrad2)"
          />
          <path
            d="M18 31 C17 34 28 40 41 42 C44 43 46 40 43 37 C33 26 22 24 18 31 Z"
            fill="url(#petalShine)"
            opacity="0.5"
          />
        </g>

        {/* Layer 2: 3D Cute Center Sphere */}
        <circle cx="50" cy="50" r="19" fill="url(#center3DGlow)" style={{ filter: 'drop-shadow(0 2px 5px rgba(217, 119, 6, 0.5))' }} />

        {/* 3D Highlight on Center Core */}
        <ellipse cx="44" cy="42" rx="7" ry="4.5" fill="#ffffff" opacity="0.65" transform="rotate(-25 44 42)" />

        {/* Cute Face details on Flower */}
        {/* Left Eye */}
        <ellipse cx="43" cy="49" rx="2.2" ry="3" fill="#3b200b" />
        <circle cx="42" cy="47.5" r="0.9" fill="#ffffff" />

        {/* Right Eye */}
        <ellipse cx="57" cy="49" rx="2.2" ry="3" fill="#3b200b" />
        <circle cx="56" cy="47.5" r="0.9" fill="#ffffff" />

        {/* Rosy Blush Cheeks */}
        <ellipse cx="38" cy="53" rx="3" ry="1.8" fill="#f43f5e" opacity="0.65" />
        <ellipse cx="62" cy="53" rx="3" ry="1.8" fill="#f43f5e" opacity="0.65" />

        {/* Cute Smile */}
        <path
          d="M47 54.5 Q50 57.5 53 54.5"
          stroke="#451a03"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        />

        {/* Little Floating Star/Sparkle */}
        <path
          d="M80 18 Q80 22 84 22 Q80 22 80 26 Q80 22 76 22 Q80 22 80 18 Z"
          fill="#fef08a"
          opacity="0.9"
        />
        <circle cx="20" cy="20" r="1.5" fill="#ffffff" opacity="0.8" />
      </svg>
    </div>
  );
};
