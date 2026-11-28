import React from 'react';

interface BrandLogoProps {
  onClick?: () => void;
  size?: 'sm' | 'md' | 'lg';
  lightText?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  onClick,
  size = 'md',
  lightText = false,
}) => {
  const circleSize =
    size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-9 h-9' : 'w-10 h-10';
  const textSize =
    size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-3 text-right focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] rounded-xl cursor-pointer shrink-0"
      aria-label="Yemen Menu الرئيسية"
    >
      <span
        className={`${circleSize} rounded-full bg-[#0F2A1D] border border-[#C9A227]/70 flex items-center justify-center shrink-0 shadow-sm`}
      >
        <svg
          viewBox="0 0 36 36"
          className="w-6 h-6"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Gold Fork on left */}
          <path
            d="M10 7V14.5C10 16.2 11.3 17.5 13 17.5V29"
            stroke="#C9A227"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M13 7V14"
            stroke="#C9A227"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M16 7V14.5C16 16.2 14.7 17.5 13 17.5"
            stroke="#C9A227"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Gold QR motif on right */}
          <rect
            x="19.5"
            y="8"
            width="4.5"
            height="4.5"
            rx="0.8"
            stroke="#C9A227"
            strokeWidth="1.7"
          />
          <rect
            x="25.5"
            y="8"
            width="4.5"
            height="4.5"
            rx="0.8"
            stroke="#C9A227"
            strokeWidth="1.7"
          />
          <rect
            x="19.5"
            y="14"
            width="4.5"
            height="4.5"
            rx="0.8"
            stroke="#C9A227"
            strokeWidth="1.7"
          />
          <path
            d="M26 14.5H29.5V18H26V21.5H29.5M19.5 22H23V25.5H19.5V28H24.5M26.5 24.5H29.5V28H26.5"
            stroke="#C9A227"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span
        dir="ltr"
        className={`${textSize} font-bold tracking-tight whitespace-nowrap shrink-0 ${
          lightText ? 'text-white' : 'text-[#0F2A1D]'
        }`}
      >
        Yemen <span className="text-[#C9A227]">Menu</span>
      </span>
    </button>
  );
};
