import { useEffect, useRef, useState } from "react";
import { ChevronsRight } from "lucide-react";
import "./opening.css";

// The skyline sits below the lettering on both tall and wide screens.
function CampusSky() {
  return (
    <span className="stSky" aria-hidden="true">
      <svg
        className="stStars"
        viewBox="0 0 1200 650"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <path
            id="stStar"
            d="M0 -7Q.6 -.6 5 0Q.6 .6 0 7Q-.6 .6 -5 0Q-.6 -.6 0 -7"
          />
        </defs>
        <g fill="#c7fff2">
          <path
            stroke="currentColor"
            strokeOpacity=".14"
            strokeWidth="1"
            fill="none"
            d="M64 206L141 212L233 115L290 132 M891 142L963 122L985 63L1059 85L1141 28 M311 494L376 477L452 514L491 486"
          />
          <path
            d="M64 206h.1M141 212h.1M233 115h.1M290 132h.1M891 142h.1M963 122h.1M985 63h.1M1059 85h.1M1141 28h.1M311 494h.1M376 477h.1M452 514h.1M491 486h.1"
            stroke="#87fff0"
            strokeWidth="4"
            strokeLinecap="round"
            opacity=".6"
          />
          <path
            d="M83 60h.1M126 135h.1M155 83h.1M346 184h.1M464 68h.1M524 170h.1M770 132h.1M613 98h.1M963 20h.1M828 71h.1M752 47h.1M669 147h.1M552 32h.1M313 88h.1M364 32h.1M1083 161h.1M1167 229h.1M1090 312h.1M76 365h.1M912 490h.1M829 451h.1M552 480h.1M126 458h.1M638 446h.1M517 557h.1M676 592h.1M711 521h.1M255 411h.1M1065 408h.1"
            stroke="#dbfffe"
            strokeWidth="2.7"
            strokeLinecap="round"
            opacity=".52"
          />
          <g className="stTwinkle">
            <use href="#stStar" x="233" y="115" />
            <use href="#stStar" x="537" y="119" fill="#ffdc99" />
            <use href="#stStar" x="963" y="122" />
            <use href="#stStar" x="823" y="490" />
            <use href="#stStar" x="639" y="531" fill="#ffcf85" />
            <use href="#stStar" x="115" y="318" />
          </g>
        </g>
      </svg>
      <svg
        className="stRidge"
        viewBox="0 0 1440 264"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern
            id="stWindows"
            width="24"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <rect x="2" y="4" width="18" height="13" fill="#10465b" />
            <path d="M2 5H8V17H2Z" fill="#ffbd70" />
            <path d="M10 5H19V17H10Z" fill="#ed8645" opacity=".55" />
          </pattern>
          <g id="stBlock">
            <path fill="#08283c" d="M0 0H170V96H0Z" />
            <path fill="#12394a" d="M170 0L206 19V96H170Z" />
            <path fill="url(#stWindows)" d="M12 8H159V86H12Z" opacity=".8" />
            <path
              fill="#031e32"
              d="M-8 -3H179L213 18H191L170 9H-8ZM0 20H170V31H0ZM0 49H170V60H0Z"
            />
            <path fill="#ffcf85" d="M-8 -3H178V-1H-8Z" />
          </g>
        </defs>
        <path
          fill="#2f8b89"
          opacity=".48"
          d="M0 66L70 83L110 76L172 112L254 135L319 118L376 149L461 111L514 130L543 121L673 148L749 132L822 141L898 113L925 117L1032 77L1090 94L1118 88L1205 130L1336 65L1440 95V264H0Z"
        />
        <path
          fill="#0d5063"
          d="M0 112L85 90L129 116L183 95L267 133L314 142L358 169L431 149L490 148L595 183L708 148L781 157L864 124L976 170L1088 136L1160 156L1236 131L1314 125L1398 102L1440 117V264H0Z"
        />
        <path
          fill="#083449"
          d="M0 108L51 99L163 152L228 126L315 170L419 162L578 202L674 185L755 181L794 164L909 181L990 153L1062 164L1162 141L1208 149L1311 97L1420 81L1440 87V264H0Z"
        />
        <g opacity=".85">
          <use href="#stBlock" transform="translate(220 207) scale(.66)" />
          <use href="#stBlock" transform="translate(-40 171) scale(1.4)" />
          <use href="#stBlock" transform="translate(971 216) scale(.55)" />
          <use
            href="#stBlock"
            transform="translate(1248 177) scale(-.98 .98)"
          />
          <use
            href="#stBlock"
            transform="translate(1404 138) scale(-1.35 1.35)"
          />
        </g>
        <path
          fill="#051e32"
          d="M0 230Q40 217 77 225T138 230Q190 210 222 223T300 221Q330 197 373 223Q412 211 446 225L603 223L678 238L847 228L907 232L969 216L1044 225Q1071 197 1105 210Q1150 175 1184 210Q1212 201 1231 216Q1314 192 1361 212Q1405 187 1440 206V264H0Z"
        />
      </svg>
    </span>
  );
}

// Vector version of the app-512 ribbon for a sharp reveal at any density.
// The mask follows the stroke from the lower tip to the amber dot.
function BrandMark() {
  return (
    <g className="stBadge">
      <defs>
        <linearGradient id="stEnamel" x2=".35" y2="1">
          <stop stopColor="white" />
          <stop offset=".67" stopColor="#f9fffd" />
          <stop offset="1" stopColor="#cefff6" />
        </linearGradient>
        <radialGradient id="stAura">
          <stop stopColor="#00ecc0" stopOpacity=".5" />
          <stop offset="1" stopColor="#00ecc0" stopOpacity="0" />
        </radialGradient>
        <mask
          id="stTraceMark"
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="128"
          height="128"
        >
          <path
            className="stInk"
            d="M8 115 Q93 108 94 86 C95 65 30 78 30 57 Q30 35 109 20"
            pathLength="1"
            strokeDasharray="1 1"
            stroke="white"
            strokeLinecap="round"
            strokeWidth="35"
            fill="none"
          />
        </mask>
      </defs>
      <circle fill="url(#stAura)" cx="110" cy="220" r="184" />
      <g
        className="stSyntax"
        stroke="var(--sea)"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        <path d="M-20 188L-53 220L-20 252" />
        <path d="M268 188L301 220L268 252" />
        <path d="M248 181L224 259" stroke="#ffb332" />
      </g>
      <g className="stTile">
        <rect x="22" y="139" width="176" height="176" rx="44" fill="#006c64" />
        <rect x="22" y="135" width="176" height="176" rx="44" fill="#68dacb" />
        <rect
          x="22"
          y="132"
          width="176"
          height="176"
          rx="44"
          fill="url(#stEnamel)"
          stroke="#fff"
          strokeWidth="1.8"
        />
        <g transform="translate(34 144) scale(1.1875)">
          <g mask="url(#stTraceMark)">
            <g transform="translate(-7 -5) scale(.275)">
              <path
                fill="#0d2b44"
                d="M69 456L107 410C148 400 246 375 285 361L388 287C411 313 411 357 394 382C358 438 269 452 203 454Z"
              />
              <path
                fill="#00a58c"
                d="M285 361C318 335 287 323 224 314C165 306 90 296 92 242C94 174 194 122 357 97Q357 125 377 139C300 162 196 197 198 220C200 246 357 234 389 288Q389 320 285 361Z"
              />
              <circle fill="#ff9f17" cx="405" cy="96" r="38.5" />
            </g>
          </g>
        </g>
        <circle
          className="stRipple"
          cx="157"
          cy="169"
          r="16"
          fill="none"
          stroke="#ffb434"
          strokeWidth="2.2"
        />
      </g>
    </g>
  );
}

// The plane takes off from the amber dot and drops a spark over the first i.
// The same curve positions the plane and draws the wake at either aspect ratio.
const routes = {
  wide: "M157 169 C218 17 321 25 451 91 C511 121 633 109 677 25 C712 -48 613 -47 623 6 C638 92 837 110 1001 -127",
  tall: "M520 -33 C604 -205 177 -223 183 14 C186 130 227 167 323 206 C466 264 694 228 720 80 C738 -27 640 -24 651 35 C669 130 942 -56 987 -389",
};

function PaperFlight() {
  return (
    <g fill="none">
      <defs>
        <linearGradient id="stPaper" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#ffe9b9" />
        </linearGradient>
        <linearGradient id="stGold" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#ffe7a1" />
          <stop offset="1" stopColor="#ffac21" />
        </linearGradient>
        <radialGradient id="stShine">
          <stop stopColor="#ffc363" stopOpacity=".46" />
          <stop offset="1" stopColor="#ffb840" stopOpacity="0" />
        </radialGradient>
        <g id="stPaperPlane">
          <circle r="69" fill="url(#stShine)" />
          <path d="M-48 -31L55 0L-24 -4Z" fill="url(#stPaper)" />
          <path d="M-24 -4L55 0L-38 10Z" fill="#00b291" />
          <path d="M-38 10L55 0L-12 1Z" fill="#006359" />
          <path d="M-12 1L55 0L-34 32Z" fill="url(#stPaper)" />
          <path d="M-38 10L55 0L-12 2Z" fill="#ffbb39" />
          <path d="M-48 -31L55 0L-34 32" stroke="#fffdf2" strokeWidth="1.5" />
        </g>
      </defs>
      {Object.entries(routes).map(([shape, path]) => (
        <g key={shape} className={shape === "wide" ? "stWide" : "stTall"}>
          <g className="stWake" strokeDasharray="1 1" strokeLinecap="round">
            <path
              d={path}
              pathLength="1"
              stroke="#ffab44"
              strokeOpacity=".18"
              strokeWidth="10"
            />
            <path d={path} pathLength="1" stroke="#ffce72" strokeWidth="3" />
            <path d={path} pathLength="1" stroke="#fffdd8" strokeWidth="1.4" />
          </g>
          <g className="stPlane" style={{ offsetPath: `path('${path}')` }}>
            <g className="stFold">
              <use href="#stPaperPlane" />
            </g>
          </g>
        </g>
      ))}
    </g>
  );
}

function LetterS() {
  return (
    <g transform="translate(33 129)">
      <g className="stActor">
        <path d="M2 48 L48 46 Q47 56 65 59 L90 65 Q136 76 136 109 C136 144 105 160 68 160 Q13 160 0 118 L41 104 Q47 123 69 123 Q90 123 90 111 Q90 103 72 99 L47 93 Q2 84 2 48Z" />
        <g className="stBrow">
          <path d="M2 50 C2 16 33 -2 70 -2 Q123 -2 135 38 L94 52 Q87 34 68 34 Q47 34 48 51 L8 64 Q2 60 2 50Z" />
          <g className="stLook">
            {[66, 104].map((x, index) => (
              <g key={x} transform={`translate(${x} 13)`}>
                {index === 1 && (
                  <path
                    className="stLid"
                    d="M-14 5 Q-1 -10 14 5"
                    stroke="var(--night)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
                <g className={index ? "stWink" : undefined}>
                  <ellipse
                    rx="20"
                    ry="25"
                    fill="white"
                    stroke="var(--night)"
                    strokeWidth="5"
                  />
                  <g className="stPupil" fill="var(--night)">
                    <ellipse rx="9" ry="13" />
                    <circle cx="3" cy="-6" r="3.2" fill="white" />
                  </g>
                </g>
              </g>
            ))}
          </g>
        </g>
      </g>
    </g>
  );
}

function Wordmark() {
  return (
    <svg viewBox="0 0 880 440" fill="#f3fffd" aria-hidden="true">
      <BrandMark />
      <g className="stName">
        <g className="stLetters">
          <path d="M179 129H218V208L245 174H288L248 222L290 286H244L221 246L218 249V286H179Z" />
          <path d="M299 174H337V286H299Z" />
          <path d="M348 129H386V286H348Z" />
          <path d="M397 129H435V286H397Z" />
          <path fill="var(--sea)" d="M445 133H565V169H526V286H484V169H445Z" />
          <path
            fill="var(--sea)"
            d="M551 174H589V192Q602 169 629 172V211Q589 207 589 245V286H551Z"
          />
          <path
            fill="var(--sea)"
            fillRule="evenodd"
            d="M712 174H750V286H712V275Q702 289 683 289C616 289 616 171 683 171Q702 171 712 185ZM713 230C713 196 672 196 672 230C672 264 713 264 713 230Z"
          />
          <path
            fill="var(--sea)"
            d="M761 174H799V286H761ZM759 142a21 21 0 1 0 42 0a21 21 0 1 0 -42 0Z"
          />
          <path fill="var(--sea)" d="M810 129H848V286H810Z" />
        </g>
        <LetterS />
        <g className="stFlight">
          <g className="stDot">
            <circle r="46" fill="url(#stShine)" />
            <circle r="21" fill="url(#stGold)" />
            <path
              d="M-12 -3 Q-10 -11 -3 -12"
              stroke="white"
              strokeWidth="4.5"
              fill="none"
              strokeLinecap="round"
            />
          </g>
        </g>
        <g fill="#ffe1a0">
          <path
            className="stPing"
            d="M331 88L340 54L353 61ZM352 111L376 87L384 99ZM281 107L253 88L267 78Z"
          />
          <path
            className="stGlimmer"
            d="M151 46Q153 76 178 78Q153 81 151 110Q148 81 124 78Q148 75 151 46Z"
          />
        </g>
      </g>
      <PaperFlight />
    </svg>
  );
}

// A sibling of the portal so session loading, retries and navigation are independent.
export function Opening() {
  const [visible, setVisible] = useState(
    () => window.matchMedia("(prefers-reduced-motion: no-preference)").matches,
  );
  const surface = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!visible) return;
    const finish = () => setVisible(false);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" || event.key === "Tab") finish();
      if (
        event.target === document.body &&
        (event.key === " " || event.key === "Enter")
      ) {
        event.preventDefault();
        finish();
      }
    }
    // Never leave a focused control hidden beneath the artwork.
    function focus(event: FocusEvent) {
      if (event.target !== surface.current) finish();
    }
    const fallback = window.setTimeout(finish, 3000);
    motion.addEventListener?.("change", finish);
    window.addEventListener("keydown", handleKey);
    window.addEventListener("focusin", focus);
    return () => {
      window.clearTimeout(fallback);
      motion.removeEventListener?.("change", finish);
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("focusin", focus);
    };
  }, [visible]);
  if (!visible) return null;
  return (
    <button
      type="button"
      ref={surface}
      className="stOpening"
      aria-label="Skip SkillTrail animation"
      onClick={() => setVisible(false)}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setVisible(false);
      }}
    >
      <CampusSky />
      <Wordmark />
      <span className="stSkip">
        Skip <ChevronsRight aria-hidden="true" />
      </span>
    </button>
  );
}
