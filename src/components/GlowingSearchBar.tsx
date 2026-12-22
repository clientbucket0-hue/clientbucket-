/*
 * From Uiverse.io by Javierrocadev - https://uiverse.io/Javierrocadev/nasty-jellyfish-18
 * MIT License, Copyright (c) Javierrocadev (Javier Roca)
 */

interface GlowingSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}

export function GlowingSearchBar({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: GlowingSearchBarProps) {
  return (
    <div className="relative flex-1 min-w-[230px] group rounded-lg bg-gray-50 overflow-hidden before:absolute before:w-12 before:h-12 before:content-[''] before:right-0 before:bg-violet-500 before:rounded-full before:blur-lg before:[box-shadow:-60px_20px_10px_10px_#F9B0B9]">
      <svg
        y="0"
        xmlns="http://www.w3.org/2000/svg"
        x="0"
        width="100"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
        height="100"
        aria-hidden="true"
        className="w-8 h-8 absolute right-1.5 -rotate-45 stroke-pink-300 top-1.5 group-hover:rotate-0 duration-300 pointer-events-none z-10"
      >
        <path
          strokeWidth="4"
          strokeLinejoin="round"
          strokeLinecap="round"
          fill="none"
          d="M60.7,53.6,50,64.3m0,0L39.3,53.6M50,64.3V35.7m0,46.4A32.1,32.1,0,1,1,82.1,50,32.1,32.1,0,0,1,50,82.1Z"
        />
      </svg>
      <input
        type="search"
        role="searchbox"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder || 'Search stores'}
        className="appearance-none relative bg-transparent ring-0 outline-none border border-neutral-500 text-neutral-900 placeholder:text-violet-700 text-sm font-bold rounded-lg focus:ring-1 focus:ring-violet-500 focus:border-violet-500 block w-full p-2.5 pr-11"
      />
    </div>
  );
}
