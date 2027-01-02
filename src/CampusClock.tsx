// A small elevation of the clock tower from the sign-in scene.
// The hands indicate the same India time as the nearby event label.
export function CampusClock({ at }: { at?: number }) {
  const clock = at ? new Date(at + 330 * 60_000) : null;
  const minute = clock?.getUTCMinutes() ?? 10;
  const hour = clock?.getUTCHours() ?? 10;
  return (
    <svg
      className="campusClock"
      aria-hidden="true"
      viewBox="0 0 320 212"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    >
      <path d="M1 185h305M18 162h110M198 93h120M60 120h74" opacity=".4" />
      <path d="M62 112c38-71 125-60 164-79" strokeDasharray="4 6" />
      <path d="M218 28l47-11-22 30-7-12z" fill="#ffd28b" stroke="none" />
      <path d="M236 35l29-18-33 21-1 9z" fill="#cf8541" stroke="none" />
      <g fill="#0c4148">
        <path d="M36 212v-77l107-28v105M35 141l107-28M35 166l107-22M35 175l107-20" />
        <path d="M199 116l121-35v131H199zM200 123l120-35M200 156l120-29M200 165l120-26" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <g key={i} transform={`translate(${44 + i * 13} ${148 - i * 3.4})`}>
            <path d="M0 0l7-2v13l-7 2zM0 33l7-1v38H0z" fill="#092f3a" />
          </g>
        ))}
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} transform={`translate(${216 + i * 23} ${129 - i * 6.6})`}>
            <path d="M0 0l13-4v20L0 20zM0 38l13-3v81H0z" fill="#092f3a" />
            <path d="M6 1v15M6 40v58" opacity=".6" />
          </g>
        ))}
        <path d="M116 213V97h10V72h11V42l9-5 6-10h15l6 10 9 5v30h12v25h10v116z" />
        <path d="M126 98h68v115h-68zM112 98h96l-5 7h-86zM121 72h78l-5 7h-68zM132 42h55l-4 5h-47zM159 27V9" />
        <path d="M135 212v-49q0-24 25-34 25 10 25 34v49" fill="#092f3a" />
        <path d="M143 212v-49q0-17 17-25 17 8 17 25v49M160 138v74M135 165h50M135 182h50M135 199h50" />
        <path d="M134 85h53M134 90h53M135 114h50M135 119h50M116 135h10M194 135h10" />
      </g>
      <g stroke="#ffd28b" strokeLinecap="round">
        <circle cx="160" cy="59" r="10" fill="#0b343e" />
        <path d="M160 59v-7" transform={`rotate(${minute * 6} 160 59)`} />
        <path
          d="M160 59v-5"
          transform={`rotate(${hour * 30 + minute / 2} 160 59)`}
          strokeWidth="2.2"
        />
        <path d="M159 10v8l14-4z" fill="#ffd28b" />
        <path d="M14 198h78M251 185h68" />
      </g>
    </svg>
  );
}
