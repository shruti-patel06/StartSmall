/**
 * Inline SVG illustrations for the StartSmall landing page.
 * Digital Bauhaus Edition: bold primary colors (#FACC15, #1D4ED8, #2563EB, #E63946, #000000, #FFFFFF),
 * geometric split-circles, SVG dot/stripe patterns, zero gradients, zero shadows.
 */

/** Illustration 1: Overwhelmed student at desk, paralyzed by mountain of tasks. */
export function OverwhelmedStudentIllustration({ className = '' }) {
  return (
    <svg
      viewBox="0 0 600 340"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Student overwhelmed by tasks before starting"
      role="img"
    >
      <defs>
        <pattern id="bauhausStripes1" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="5" height="10" fill="#1D4ED8" />
          <rect x="5" width="5" height="10" fill="#FFFFFF" />
        </pattern>
        <pattern id="bauhausDots1" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="2.2" fill="#000000" />
        </pattern>
      </defs>

      {/* Bold Bauhaus Primary Backdrop */}
      <rect width="600" height="340" fill="#FACC15" rx="16" />

      {/* Geometric Corner Shapes */}
      <circle cx="545" cy="295" r="46" fill="#1D4ED8" />
      <path d="M 545 249 A 46 46 0 0 1 545 341 Z" fill="url(#bauhausStripes1)" />
      <circle cx="52" cy="298" r="34" fill="#E63946" />
      <circle cx="52" cy="298" r="14" fill="#FFFFFF" />

      {/* Desk */}
      <rect x="60" y="248" width="480" height="20" rx="8" fill="#FFFFFF" stroke="#000000" strokeWidth="2.5" />
      <rect x="100" y="266" width="14" height="55" rx="5" fill="#000000" />
      <rect x="486" y="266" width="14" height="55" rx="5" fill="#000000" />

      {/* Laptop screen blank */}
      <rect x="195" y="160" width="210" height="88" rx="10" fill="#000000" />
      <rect x="204" y="168" width="192" height="72" rx="6" fill="#FFFFFF" />
      <rect x="204" y="168" width="192" height="72" rx="6" fill="url(#bauhausDots1)" opacity="0.14" />
      {/* Blinking cursor block */}
      <rect x="218" y="183" width="4" height="20" rx="2" fill="#E63946" />
      {/* Laptop base */}
      <rect x="176" y="246" width="248" height="10" rx="5" fill="#1D4ED8" stroke="#000000" strokeWidth="2" />

      {/* Student head */}
      <circle cx="300" cy="118" r="36" fill="#FFFFFF" stroke="#000000" strokeWidth="2.5" />
      {/* Hair */}
      <ellipse cx="300" cy="88" rx="36" ry="20" fill="#000000" />
      <ellipse cx="270" cy="104" rx="10" ry="18" fill="#000000" />
      <ellipse cx="330" cy="104" rx="10" ry="18" fill="#000000" />

      {/* Wide stressed eyes */}
      <ellipse cx="287" cy="118" rx="6" ry="6" fill="#FFFFFF" stroke="#000000" strokeWidth="2" />
      <ellipse cx="313" cy="118" rx="6" ry="6" fill="#FFFFFF" stroke="#000000" strokeWidth="2" />
      <circle cx="288" cy="119" r="3" fill="#000000" />
      <circle cx="314" cy="119" r="3" fill="#000000" />
      {/* Worried mouth */}
      <path d="M287 134 Q300 128 313 134" stroke="#E63946" strokeWidth="2.5" strokeLinecap="round" fill="none" />

      {/* Hands on head (overwhelmed) */}
      <path d="M270 148 Q252 134 260 118" stroke="#FCD34D" strokeWidth="13" strokeLinecap="round" fill="none" />
      <path d="M330 148 Q348 134 340 118" stroke="#FCD34D" strokeWidth="13" strokeLinecap="round" fill="none" />
      {/* Body */}
      <path d="M270 148 Q265 195 260 248" stroke="#1D4ED8" strokeWidth="24" strokeLinecap="round" fill="none" />
      <path d="M330 148 Q335 195 340 248" stroke="#1D4ED8" strokeWidth="24" strokeLinecap="round" fill="none" />
      <path d="M270 148 Q300 164 330 148" stroke="#1D4ED8" strokeWidth="24" strokeLinecap="round" fill="none" />

      {/* ── FLOATING TASK BUBBLES ── */}
      {/* Bubble 1 — top left */}
      <rect x="22" y="38" width="148" height="70" rx="14" fill="#FFFFFF" stroke="#000000" strokeWidth="2.5" />
      <rect x="38" y="52" width="22" height="28" rx="4" fill="#1D4ED8" stroke="#000000" strokeWidth="1.5" />
      <line x1="49" y1="52" x2="49" y2="80" stroke="#FFFFFF" strokeWidth="1.5" />
      <rect x="68" y="54" width="84" height="7" rx="3" fill="#000000" />
      <rect x="68" y="66" width="66" height="7" rx="3" fill="#2563EB" />
      <rect x="68" y="78" width="74" height="7" rx="3" fill="#E63946" />
      <circle cx="154" cy="44" r="12" fill="#E63946" stroke="#000000" strokeWidth="2" />
      <rect x="152" y="37" width="4" height="8" rx="2" fill="#FFFFFF" />
      <circle cx="154" cy="49" r="2" fill="#FFFFFF" />
      <line x1="170" y1="85" x2="262" y2="142" stroke="#000000" strokeWidth="2" strokeDasharray="5 4" />

      {/* Bubble 2 — top right */}
      <rect x="430" y="28" width="148" height="70" rx="14" fill="#FFFFFF" stroke="#000000" strokeWidth="2.5" />
      <path d="M448 52 L440 66 L448 80" stroke="#1D4ED8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M468 52 L476 66 L468 80" stroke="#E63946" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <rect x="486" y="52" width="74" height="7" rx="3" fill="#000000" />
      <rect x="486" y="64" width="56" height="7" rx="3" fill="#2563EB" />
      <rect x="486" y="76" width="66" height="7" rx="3" fill="#E63946" />
      <circle cx="562" cy="34" r="12" fill="#E63946" stroke="#000000" strokeWidth="2" />
      <rect x="560" y="27" width="4" height="8" rx="2" fill="#FFFFFF" />
      <circle cx="562" cy="39" r="2" fill="#FFFFFF" />
      <line x1="430" y1="68" x2="338" y2="142" stroke="#000000" strokeWidth="2" strokeDasharray="5 4" />

      {/* Bubble 3 — left mid */}
      <rect x="14" y="148" width="148" height="58" rx="14" fill="#FFFFFF" stroke="#000000" strokeWidth="2.5" />
      <rect x="30" y="162" width="8" height="22" rx="2" fill="#E63946" stroke="#000000" strokeWidth="1.5" transform="rotate(-15 34 173)" />
      <rect x="52" y="160" width="78" height="7" rx="3" fill="#000000" />
      <rect x="52" y="172" width="62" height="7" rx="3" fill="#1D4ED8" />
      <rect x="52" y="184" width="70" height="7" rx="3" fill="#FACC15" />
      <line x1="162" y1="170" x2="265" y2="160" stroke="#000000" strokeWidth="2" strokeDasharray="5 4" />

      {/* Bubble 4 — right mid */}
      <rect x="438" y="148" width="148" height="58" rx="14" fill="#FFFFFF" stroke="#000000" strokeWidth="2.5" />
      <path d="M458 162 L478 162 L468 177 L478 192" stroke="#1D4ED8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <rect x="488" y="160" width="78" height="7" rx="3" fill="#000000" />
      <rect x="488" y="172" width="60" height="7" rx="3" fill="#2563EB" />
      <rect x="488" y="184" width="70" height="7" rx="3" fill="#E63946" />
      <line x1="438" y1="170" x2="336" y2="162" stroke="#000000" strokeWidth="2" strokeDasharray="5 4" />

      {/* Clock — deadline looming */}
      <circle cx="300" cy="40" r="25" fill="#FFFFFF" stroke="#000000" strokeWidth="2.5" />
      <circle cx="300" cy="40" r="3" fill="#000000" />
      <line x1="300" y1="40" x2="300" y2="20" stroke="#000000" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="300" y1="40" x2="318" y2="34" stroke="#E63946" strokeWidth="3" strokeLinecap="round" />

      {/* Sweat drops (Bauhaus Blue teardrops) */}
      <ellipse cx="254" cy="136" rx="5" ry="8" fill="#2563EB" />
      <ellipse cx="348" cy="140" rx="5" ry="8" fill="#2563EB" />

      {/* Stress squiggles */}
      <path d="M272 86 Q267 79 272 72 Q277 65 272 58" stroke="#E63946" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <path d="M328 86 Q333 79 328 72 Q323 65 328 58" stroke="#E63946" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** Illustration 2: Before → After split. Left = paralyzed. Right = focused + timer. */
export function BeforeAfterIllustration({ className = '' }) {
  return (
    <svg
      viewBox="0 0 600 300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Before: student paralyzed. After: student focused in 60 seconds."
      role="img"
    >
      <defs>
        <pattern id="bauhausStripes2" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <rect width="6" height="12" fill="#E63946" />
          <rect x="6" width="6" height="12" fill="#FACC15" />
        </pattern>
      </defs>

      <rect width="600" height="300" fill="#FFFFFF" rx="16" />

      {/* ── LEFT PANEL (Primary Red Poster) ── */}
      <rect x="0" y="0" width="274" height="300" rx="16" fill="#F8F8F8" />
      <circle cx="24" cy="276" r="24" fill="#E63946" />
      <path d="M 0 276 A 24 24 0 0 1 24 252 L 24 276 Z" fill="#FACC15" />

      {/* BEFORE pill */}
      <rect x="16" y="16" width="80" height="26" rx="13" fill="#E63946" stroke="#000000" strokeWidth="2" />
      <rect x="24" y="23" width="22" height="5" rx="2.5" fill="#FFFFFF" />
      <rect x="52" y="23" width="34" height="5" rx="2.5" fill="#FACC15" />

      {/* Giant task mountain shape */}
      <path d="M50 255 L137 90 L224 255 Z" fill="#FACC15" stroke="#000000" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M90 255 L137 140 L184 255 Z" fill="url(#bauhausStripes2)" />

      {/* Peak danger flag */}
      <line x1="137" y1="90" x2="137" y2="54" stroke="#000000" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M137 54 L164 66 L137 78 Z" fill="#E63946" stroke="#000000" strokeWidth="2" strokeLinejoin="round" />

      {/* Stressed student at base */}
      <circle cx="137" cy="236" r="16" fill="#FFFFFF" stroke="#000000" strokeWidth="2" />
      <ellipse cx="137" cy="223" rx="16" ry="8" fill="#000000" />
      <circle cx="131" cy="237" r="2.5" fill="#000000" />
      <circle cx="143" cy="237" r="2.5" fill="#000000" />
      <path d="M130 244 Q137 240 144 244" stroke="#E63946" strokeWidth="2" fill="none" strokeLinecap="round" />

      {/* ── ARROW DIVIDER ── */}
      <rect x="274" y="0" width="52" height="300" fill="#FFFFFF" />
      <circle cx="300" cy="150" r="22" fill="#000000" />
      <path d="M290 150 L310 150 M303 141 L312 150 L303 159" stroke="#FACC15" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="280" y="108" width="40" height="22" rx="11" fill="#FACC15" stroke="#000000" strokeWidth="2" />
      <rect x="286" y="116" width="28" height="6" rx="3" fill="#000000" />

      {/* ── RIGHT PANEL (Bauhaus Blue + White Focus Card) ── */}
      <rect x="326" y="0" width="274" height="300" rx="16" fill="#1D4ED8" />
      <circle cx="570" cy="270" r="28" fill="#FACC15" />
      <circle cx="570" cy="270" r="11" fill="#E63946" />

      {/* AFTER pill */}
      <rect x="342" y="16" width="80" height="26" rx="13" fill="#FACC15" stroke="#000000" strokeWidth="2" />
      <rect x="350" y="23" width="22" height="5" rx="2.5" fill="#000000" />
      <rect x="378" y="23" width="34" height="5" rx="2.5" fill="#E63946" />

      {/* Focus timer circle */}
      <circle cx="463" cy="98" r="52" fill="#FFFFFF" stroke="#000000" strokeWidth="3" />
      <circle
        cx="463"
        cy="98"
        r="44"
        fill="none"
        stroke="#E63946"
        strokeWidth="6"
        strokeDasharray="210 75"
        strokeDashoffset="-30"
        strokeLinecap="round"
      />
      <rect x="438" y="85" width="50" height="10" rx="4" fill="#000000" />
      <rect x="444" y="100" width="38" height="7" rx="3" fill="#2563EB" />

      {/* Tiny first-step card */}
      <rect x="342" y="168" width="208" height="56" rx="12" fill="#FFFFFF" stroke="#000000" strokeWidth="2.5" />
      <circle cx="362" cy="196" r="12" fill="#FACC15" stroke="#000000" strokeWidth="2" />
      <path d="M356 196 L360 200 L370 190" stroke="#000000" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="382" y="185" width="120" height="7" rx="3" fill="#000000" />
      <rect x="382" y="197" width="90" height="7" rx="3" fill="#1D4ED8" />
      <rect x="382" y="209" width="100" height="7" rx="3" fill="#E63946" />

      {/* Happy focused student */}
      <circle cx="400" cy="258" r="22" fill="#FFFFFF" stroke="#000000" strokeWidth="2.5" />
      <ellipse cx="400" cy="240" rx="22" ry="10" fill="#000000" />
      <path d="M392 258 Q394 255 397 258" stroke="#000000" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M403 258 Q406 255 409 258" stroke="#000000" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M390 266 Q400 273 410 266" stroke="#E63946" strokeWidth="2.5" fill="none" strokeLinecap="round" />

      {/* Music note + geometric stars */}
      <path
        d="M488 238 Q496 232 496 244 Q496 250 490 250 Q484 250 484 244 Q484 238 490 238 L490 228 L504 224 L504 236 Q504 240 498 240"
        stroke="#FACC15"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="448" cy="248" r="6" fill="#FACC15" stroke="#000000" strokeWidth="1.5" />
      <circle cx="430" cy="234" r="4" fill="#E63946" />
    </svg>
  );
}
