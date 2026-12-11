interface LogoMarkProps {
  variant?: 'auth' | 'nav';
}

export function LogoMark({ variant = 'nav' }: LogoMarkProps) {
  if (variant === 'auth') {
    return (
      <div className="relative inline-flex items-center justify-center w-14 h-14 rounded-xl bg-light-surface-container border border-light-outline shadow-[0_4px_16px_-2px_rgba(31,41,55,0.05)]">
        <svg
          width="34"
          height="34"
          viewBox="0 0 38 38"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <rect
            x="6"
            y="15"
            width="26"
            height="17"
            rx="4"
            fill="#FFFFFF"
            stroke="#1F2937"
            strokeWidth="2"
          />
          <rect
            x="4"
            y="10"
            width="30"
            height="6"
            rx="2.5"
            fill="#FEF3C7"
            stroke="#1F2937"
            strokeWidth="2"
          />
          <path
            d="M19 10C19 10 14.5 5 11.5 6.8C9.2 8.2 11.5 10 15 10H19Z"
            fill="#EF4444"
            stroke="#1F2937"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M19 10C19 10 23.5 5 26.5 6.8C28.8 8.2 26.5 10 23 10H19Z"
            fill="#EF4444"
            stroke="#1F2937"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="14.5" cy="22" r="1.4" fill="#1F2937" />
          <path
            d="M21.5 22C22.2 21 23.8 21 24.5 22"
            stroke="#1F2937"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M16.5 26C17.8 27.3 20.2 27.3 21.5 26"
            stroke="#1F2937"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute -top-2 -right-2 inline-flex items-center justify-center w-6 h-6 rounded-full bg-light-tertiary-container border border-light-outline text-light-on-tertiary-container">
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
            auto_awesome
          </span>
        </span>
      </div>
    );
  }

  return (
    <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-tertiary-container border border-light-outline">
      <svg
        width="22"
        height="22"
        viewBox="0 0 38 38"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect
          x="6"
          y="15"
          width="26"
          height="17"
          rx="4"
          fill="#FFFFFF"
          stroke="#1F2937"
          strokeWidth="2.2"
        />
        <rect
          x="4"
          y="10"
          width="30"
          height="6"
          rx="2.5"
          fill="#FEF3C7"
          stroke="#1F2937"
          strokeWidth="2.2"
        />
        <path
          d="M19 10C19 10 14.5 5 11.5 6.8C9.2 8.2 11.5 10 15 10H19Z"
          fill="#EF4444"
          stroke="#1F2937"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M19 10C19 10 23.5 5 26.5 6.8C28.8 8.2 26.5 10 23 10H19Z"
          fill="#EF4444"
          stroke="#1F2937"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="14.5" cy="22" r="1.5" fill="#1F2937" />
        <path
          d="M21.5 22C22.2 21 23.8 21 24.5 22"
          stroke="#1F2937"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M16.5 26C17.8 27.3 20.2 27.3 21.5 26"
          stroke="#1F2937"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
