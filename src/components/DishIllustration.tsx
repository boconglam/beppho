import React from 'react';
import type { ProductCategory } from '../types/app';

interface Props {
  category: ProductCategory;
  name: string;
}

export const DishIllustration: React.FC<Props> = ({ category, name }) => {
  return (
    <div className="w-full h-full bg-[#F3F4F2] flex flex-col items-center justify-center p-5 text-center select-none">
      <svg
        viewBox="0 0 120 90"
        className="w-24 h-20 text-[#0F766E]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {category === 'Combo' ? (
          <>
            <rect x="18" y="28" width="52" height="38" rx="6" stroke="currentColor" strokeWidth="2.5" fill="#FFFFFF" />
            <circle cx="44" cy="47" r="11" stroke="#B45309" strokeWidth="2" strokeDasharray="3 2" />
            <rect x="76" y="22" width="24" height="44" rx="4" stroke="currentColor" strokeWidth="2.5" fill="#FFFFFF" />
            <path d="M88 14L93 22" stroke="#B45309" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="76" y1="36" x2="100" y2="36" stroke="currentColor" strokeWidth="2" />
          </>
        ) : category === 'Tráng miệng' ? (
          <>
            <path d="M28 54C28 66 42 74 60 74C78 74 92 66 92 54H28Z" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="48" cy="46" r="7" fill="#FEF3C7" stroke="#B45309" strokeWidth="2" />
            <circle cx="62" cy="42" r="8" fill="#FFFFFF" stroke="currentColor" strokeWidth="2" />
            <circle cx="74" cy="47" r="6" fill="#ECFDF5" stroke="#0F766E" strokeWidth="2" />
            <path d="M60 22C63 26 63 31 60 34" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
          </>
        ) : category === 'Đồ uống' ? (
          <>
            <path d="M40 24H80L75 74H45L40 24Z" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.5" />
            <line x1="42" y1="40" x2="78" y2="40" stroke="#B45309" strokeWidth="2" />
            <path d="M66 12L58 46" stroke="#B45309" strokeWidth="2.5" strokeLinecap="round" />
          </>
        ) : (
          <>
            <ellipse cx="60" cy="56" rx="38" ry="16" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.5" />
            <path d="M26 52C32 34 88 34 94 52" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M46 24C46 20 50 18 50 14" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
            <path d="M60 22C60 18 64 16 64 12" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
            <path d="M74 24C74 20 78 18 78 14" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </svg>
      <span className="mt-2 text-xs font-medium text-zinc-600 line-clamp-1 max-w-[180px]">{name}</span>
    </div>
  );
};
