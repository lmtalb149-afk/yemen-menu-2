import React from 'react';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ currentPath, onNavigate }) => {
  const go = (path: string) => {
    if (path === '/#pricing') {
      if (currentPath !== '/') {
        onNavigate('/');
        setTimeout(() => {
          document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      } else {
        document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    onNavigate(path);
  };

  return (
    <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-neutral-200 shadow-xs">
      <div className="max-w-[1440px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <BrandLogo onClick={() => go('/')} size="sm" />

        <nav className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => go('/')}
            className={`px-3.5 py-2 rounded-[14px] text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
              currentPath === '/'
                ? 'bg-[#0F2A1D] text-[#C9A227]'
                : 'bg-[#F6F7F9] text-[#0F2A1D] hover:bg-neutral-200/70'
            }`}
          >
            الرئيسية
          </button>

          <button
            type="button"
            onClick={() => go('/#pricing')}
            className="px-3.5 py-2 rounded-[14px] bg-[#F6F7F9] text-[#0F2A1D] hover:bg-neutral-200/70 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            الباقات
          </button>

          <button
            type="button"
            onClick={() => go('/owner-login')}
            className={`px-3.5 py-2 rounded-[14px] text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
              currentPath.startsWith('/owner-login')
                ? 'bg-[#0F2A1D] text-[#C9A227]'
                : 'bg-[#F6F7F9] text-[#0F2A1D] hover:bg-neutral-200/70'
            }`}
          >
            دخول المالك
          </button>

          <button
            type="button"
            onClick={() => go('/restaurant-login')}
            className={`px-4 py-2 rounded-[14px] text-xs sm:text-sm font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
              currentPath.startsWith('/restaurant-login')
                ? 'bg-[#C9A227] text-[#0F2A1D] border-[#0F2A1D]'
                : 'bg-[#0F2A1D] text-white border-[#C9A227]/60 hover:bg-[#173d2b]'
            }`}
          >
            دخول المطعم
          </button>
        </nav>
      </div>
    </header>
  );
};
