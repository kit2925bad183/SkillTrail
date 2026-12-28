// Decorative. The actual rank and score are announced by the button.
export function RankCup() {
  return (
    <svg
      className="rankCup"
      viewBox="0 0 180 172"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="goldCup" x2="1" y2=".4">
          <stop stopColor="#fffaa1" />
          <stop offset=".3" stopColor="#ffda49" />
          <stop offset=".66" stopColor="#fda21a" />
          <stop offset="1" stopColor="#e5680e" />
        </linearGradient>
        <linearGradient id="goldGlint" x2="1" y2=".2">
          <stop stopColor="#ffac18" />
          <stop offset=".4" stopColor="#fff8a6" />
          <stop offset=".9" stopColor="#ffb515" />
        </linearGradient>
        <path id="rankStar" d="M0-10 2-3 9 0 2 2 0 10 -2 3 -9 0 -2-3Z" />
      </defs>
      <circle cx="90" cy="87" r="69" fill="#fff" opacity=".42" />
      <circle
        cx="90"
        cy="87"
        r="81"
        stroke="#fff"
        strokeWidth="1"
        strokeDasharray="2 6"
      />
      <ellipse cx="89" cy="146" rx="50" ry="7" fill="#cf7619" opacity=".16" />
      <g transform="rotate(9 90 85)">
        <path
          d="M58 44H29Q30 89 68 86 M121 44H151Q150 89 111 86"
          stroke="#de7410"
          strokeWidth="9"
          strokeLinejoin="round"
        />
        <path
          d="M58 41H29Q30 85 68 83 M121 41H151Q150 85 111 83"
          stroke="url(#goldGlint)"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path d="M81 94Q87 117 68 123H112Q93 117 99 94" fill="url(#goldCup)" />
        <path d="M49 34H131Q130 100 90 105Q50 100 49 34Z" fill="#cf5c09" />
        <path d="M49 31H131Q130 97 90 101Q50 97 49 31Z" fill="url(#goldCup)" />
        <path d="M56 37Q57 76 76 88Q63 70 65 37" fill="#fff6a2" />
        <path d="M123 36Q122 76 103 88Q125 80 131 36Z" fill="#de7710" />
        <rect x="44" y="26" width="92" height="12" rx="6" fill="#df7414" />
        <rect
          x="44"
          y="25"
          width="92"
          height="9"
          rx="4.5"
          fill="url(#goldGlint)"
        />
        <path
          d="M90 45 96 58 111 60 100 71 103 85 90 78 77 85 80 71 69 60 84 58Z"
          fill="#cf670d"
        />
        <path
          d="M90 43 96 56 111 58 100 68 103 82 90 75 77 82 80 68 69 58 84 56Z"
          fill="#fff8cb"
        />
        <rect
          x="67"
          y="119"
          width="46"
          height="7"
          rx="3"
          fill="url(#goldGlint)"
        />
        <path d="M63 125H117L121 143H59Z" fill="#28314b" />
        <rect
          x="76"
          y="128"
          width="28"
          height="10"
          rx="2"
          fill="url(#goldGlint)"
        />
        <rect x="56" y="140" width="68" height="6" rx="3" fill="#131e36" />
      </g>
      <g fill="#ee8915">
        <use href="#rankStar" x="33" y="102" />
        <use href="#rankStar" x="141" y="25" />
      </g>
      <use href="#rankStar" x="147" y="110" fill="#fff" />
      <g className="glimmer" fill="white">
        <use href="#rankStar" x="65" y="27" />
        <use href="#rankStar" x="125" y="81" />
      </g>
    </svg>
  );
}
