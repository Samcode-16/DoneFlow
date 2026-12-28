/**
 * Warm-paper editorial clipart SVGs for the DoneFlow landing page.
 * All fills and strokes inherit CSS theme tokens so light & dark modes stay crisp.
 */

export function BrandMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="10" fill="var(--ink)" />
      <rect x="14" y="10" width="36" height="44" rx="3" fill="var(--bg)" />
      <line
        x1="14"
        y1="20"
        x2="50"
        y2="20"
        stroke="var(--rule-strong)"
        strokeWidth="1.5"
        strokeDasharray="3 2.5"
      />
      <circle cx="14" cy="20" r="2.2" fill="var(--ink)" />
      <circle cx="50" cy="20" r="2.2" fill="var(--ink)" />
      <rect x="20" y="25" width="16" height="2.6" fill="var(--ink)" />
      <rect x="20" y="30" width="24" height="2" fill="var(--rule-strong)" />
      <rect x="20" y="34" width="18" height="2" fill="var(--rule-strong)" />
      <rect x="19" y="40" width="26" height="9" rx="1" fill="var(--accent-fill)" />
      <polyline
        points="27,44.5 30.5,47.2 37.5,41.8"
        fill="none"
        stroke="var(--accent-on)"
        strokeWidth="2.6"
        strokeLinecap="square"
      />
    </svg>
  );
}

export function VoiceWaveBars({ active = true, className = "h-4 w-7" }: { active?: boolean; className?: string }) {
  const heights = [6, 12, 16, 10, 14];
  const delays = ["0s", "0.14s", "0.28s", "0.42s", "0.56s"];
  return (
    <svg viewBox="0 0 28 18" className={className} aria-hidden="true">
      {heights.map((h, i) => (
        <rect
          key={i}
          x={i * 5.6 + 1}
          y={(18 - h) / 2}
          width="3.2"
          height={h}
          rx="1"
          fill="currentColor"
          className={active ? "df-wave-bar" : ""}
          style={active ? { animationDelay: delays[i] } : undefined}
        />
      ))}
    </svg>
  );
}

export function HeroDeskIllustration() {
  return (
    <svg
      viewBox="0 0 460 400"
      className="h-auto w-full select-none overflow-hidden"
      role="img"
      aria-label="Animated desk illustration showing voice waves, a tear-off approval slip, a calendar clock, an email paper plane, and a DONE rubber stamp"
    >
      <defs>
        <pattern id="df-dot-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill="var(--rule-strong)" opacity="0.55" />
        </pattern>
      </defs>

      {/* Editorial graph-paper frame */}
      <rect
        x="24"
        y="28"
        width="412"
        height="344"
        fill="var(--surface-muted)"
        stroke="var(--rule-strong)"
        strokeWidth="1.5"
      />
      <rect x="24" y="28" width="412" height="344" fill="url(#df-dot-grid)" />

      {/* Dashed flight trail from center slip to paper plane */}
      <path
        d="M 288 128 C 325 112, 340 82, 368 68"
        fill="none"
        stroke="var(--accent-text)"
        strokeWidth="1.6"
        strokeDasharray="5 5"
        opacity="0.7"
      />

      {/* Desk surface baseline */}
      <line x1="48" y1="336" x2="412" y2="336" stroke="var(--ink)" strokeWidth="2.2" />

      {/* Back stacked note card for depth */}
      <rect
        x="146"
        y="92"
        width="184"
        height="218"
        transform="rotate(3 238 201)"
        fill="var(--accent-tint)"
        stroke="var(--rule-strong)"
        strokeWidth="1.5"
      />

      {/* Main central tear-off desk slip */}
      <g className="df-float-slow">
        <rect
          x="134"
          y="80"
          width="192"
          height="226"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="2"
        />
        {/* Marigold top stub bar */}
        <rect x="134" y="80" width="192" height="10" fill="var(--accent-fill)" />
        {/* Perforated tear line */}
        <line
          x1="134"
          y1="124"
          x2="326"
          y2="124"
          stroke="var(--rule-strong)"
          strokeWidth="1.8"
          strokeDasharray="6 5"
        />
        {/* Punch notches */}
        <circle cx="134" cy="124" r="6" fill="var(--surface-muted)" stroke="var(--ink)" strokeWidth="1.5" />
        <circle cx="326" cy="124" r="6" fill="var(--surface-muted)" stroke="var(--ink)" strokeWidth="1.5" />

        {/* Header micro labels */}
        <rect x="152" y="102" width="58" height="8" fill="var(--accent-text)" opacity="0.85" />
        <rect x="260" y="102" width="48" height="8" fill="var(--rule-strong)" />

        {/* Task / event lines */}
        <rect x="152" y="144" width="128" height="11" fill="var(--ink)" />
        <rect x="152" y="164" width="152" height="7" fill="var(--rule-strong)" />
        <rect x="152" y="178" width="118" height="7" fill="var(--rule-strong)" />

        {/* Mini checklist row 1 */}
        <rect x="152" y="202" width="18" height="18" fill="var(--accent-tint)" stroke="var(--ink)" strokeWidth="1.5" />
        <polyline
          points="156,211 160,215 167,207"
          fill="none"
          stroke="var(--accent-text)"
          strokeWidth="2.4"
          strokeLinecap="square"
        />
        <rect x="178" y="207" width="106" height="8" fill="var(--ink-soft)" />

        {/* Mini checklist row 2 */}
        <rect x="152" y="230" width="18" height="18" fill="var(--surface)" stroke="var(--rule-strong)" strokeWidth="1.5" />
        <rect x="178" y="235" width="84" height="8" fill="var(--rule-strong)" />

        {/* Approve button strip on slip */}
        <rect x="152" y="264" width="100" height="26" fill="var(--accent-fill)" stroke="var(--ink)" strokeWidth="1.5" />
        <rect x="172" y="274" width="60" height="6" fill="var(--accent-on)" />
        <rect x="260" y="264" width="48" height="26" fill="var(--bg)" stroke="var(--rule-strong)" strokeWidth="1.5" />
        <line x1="278" y1="271" x2="290" y2="283" stroke="var(--ink-soft)" strokeWidth="2" />
        <line x1="290" y1="271" x2="278" y2="283" stroke="var(--ink-soft)" strokeWidth="2" />
      </g>

      {/* Floating voice prompt bubble (top-left) */}
      <g className="df-float-tilt">
        <rect
          x="18"
          y="58"
          width="148"
          height="62"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="1.8"
        />
        <polygon
          points="126,120 144,120 140,134"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="1.8"
          strokeLinejoin="miter"
        />
        <line x1="127" y1="120" x2="143" y2="120" stroke="var(--surface)" strokeWidth="2.5" />
        {/* Mic badge */}
        <circle cx="44" cy="89" r="14" fill="var(--accent-tint)" stroke="var(--accent-text)" strokeWidth="1.4" />
        <rect x="40" y="80" width="8" height="12" rx="4" fill="var(--accent-text)" />
        <path d="M36 89a8 8 0 0 0 16 0" fill="none" stroke="var(--accent-text)" strokeWidth="1.6" />
        {/* Animated waveform bars */}
        <g fill="var(--ink)">
          {[10, 20, 28, 16, 24, 14, 22, 10].map((h, i) => (
            <rect
              key={i}
              x={68 + i * 10}
              y={89 - h / 2}
              width="5"
              height={h}
              rx="1"
              className="df-wave-bar"
              style={{ animationDelay: `${i * 0.11}s` }}
            />
          ))}
        </g>
      </g>

      {/* Gliding paper plane (email draft, top-right) */}
      <g className="df-plane">
        <polygon
          points="350,76 432,44 398,112 384,84"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <polygon
          points="384,84 432,44 374,98"
          fill="var(--accent-fill)"
          stroke="var(--ink)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </g>

      {/* Ticking desk clock (right middle, clear of stamp handle) */}
      <g className="df-float" style={{ animationDelay: "0.6s" }}>
        <circle cx="384" cy="166" r="29" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" />
        <circle cx="384" cy="166" r="23" fill="none" stroke="var(--rule-strong)" strokeWidth="1" strokeDasharray="2 5" />
        {/* Hour ticks */}
        <line x1="384" y1="143" x2="384" y2="148" stroke="var(--ink)" strokeWidth="2" />
        <line x1="384" y1="184" x2="384" y2="189" stroke="var(--ink)" strokeWidth="2" />
        <line x1="361" y1="166" x2="366" y2="166" stroke="var(--ink)" strokeWidth="2" />
        <line x1="402" y1="166" x2="407" y2="166" stroke="var(--ink)" strokeWidth="2" />
        {/* Clock hands */}
        <g transform="translate(384,166)">
          <line x1="0" y1="0" x2="0" y2="-13" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" className="df-tick" />
          <line x1="0" y1="0" x2="10" y2="5" stroke="var(--accent-text)" strokeWidth="1.8" strokeLinecap="round" className="df-tick-fast" />
          <circle cx="0" cy="0" r="2.6" fill="var(--ink)" />
        </g>
      </g>

      {/* Coffee cup with rising steam (bottom-left) */}
      <g>
        {/* Steam wisps */}
        <path
          d="M 74 260 Q 68 250 74 240 T 74 222"
          fill="none"
          stroke="var(--ink-soft)"
          strokeWidth="2"
          strokeLinecap="round"
          className="df-steam-1"
        />
        <path
          d="M 88 262 Q 94 250 88 238 T 88 220"
          fill="none"
          stroke="var(--ink-soft)"
          strokeWidth="2"
          strokeLinecap="round"
          className="df-steam-2"
        />
        <path
          d="M 101 258 Q 95 248 101 238"
          fill="none"
          stroke="var(--accent-text)"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="df-steam-3"
        />
        {/* Cup handle */}
        <path
          d="M 110 286 h 10 a 11 11 0 0 1 0 22 h -10"
          fill="none"
          stroke="var(--ink)"
          strokeWidth="2.2"
        />
        {/* Cup body */}
        <path
          d="M 62 276 h 48 v 44 a 16 16 0 0 1 -16 16 h -16 a 16 16 0 0 1 -16 -16 z"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="2"
        />
        {/* Marigold band */}
        <rect x="63" y="295" width="46" height="12" fill="var(--accent-fill)" />
        <line x1="56" y1="336" x2="116" y2="336" stroke="var(--ink)" strokeWidth="2.4" />
      </g>

      {/* DONE rubber stamp bobbing onto a seal (bottom-right) */}
      <g>
        {/* Flat rubber stamp seal already on paper */}
        <g transform="translate(342 308) rotate(-6)">
          <rect
            x="0"
            y="0"
            width="68"
            height="24"
            fill="var(--stamp-bg)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <text
            x="34"
            y="16"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            letterSpacing="2.2"
            fill="var(--ink)"
          >
            DONE
          </text>
        </g>

        {/* Moving wooden stamp handle */}
        <g className="df-stamp-bob">
          <rect x="358" y="274" width="32" height="11" rx="2" fill="var(--ink)" />
          <path d="M 366 274 L 368 256 C 368 248 380 248 380 256 L 382 274 Z" fill="var(--accent-fill)" stroke="var(--ink)" strokeWidth="1.8" />
          <circle cx="374" cy="251" r="9" fill="var(--accent-fill)" stroke="var(--ink)" strokeWidth="1.8" />
        </g>
      </g>

      {/* Small decorative floating language badge */}
      <g className="df-float-tilt-alt" style={{ animationDelay: "0.3s" }}>
        <rect
          x="36"
          y="168"
          width="74"
          height="32"
          fill="var(--ink)"
        />
        <text
          x="73"
          y="188"
          textAnchor="middle"
          fontSize="12"
          fontWeight="600"
          fill="var(--bg)"
        >
          11 भाषाएँ
        </text>
      </g>
    </svg>
  );
}

export function ProfessionalIllustration() {
  return (
    <svg
      viewBox="0 0 360 210"
      className="h-auto w-full select-none overflow-hidden"
      role="img"
      aria-label="Illustration of a professional workspace with a laptop, calendar, ringing reminder bell, steaming coffee, and soaring email paper plane"
    >
      <rect x="0" y="0" width="360" height="210" fill="var(--surface-muted)" stroke="var(--rule)" strokeWidth="1.5" />
      <line x1="24" y1="184" x2="336" y2="184" stroke="var(--ink)" strokeWidth="2" />

      {/* Laptop screen & base */}
      <g>
        <rect x="88" y="66" width="160" height="104" rx="3" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" />
        <rect x="96" y="74" width="144" height="86" fill="var(--bg)" stroke="var(--rule-strong)" strokeWidth="1.2" />
        {/* Top bar */}
        <rect x="96" y="74" width="144" height="14" fill="var(--accent-fill)" />
        <circle cx="105" cy="81" r="2.2" fill="var(--accent-on)" />
        <circle cx="113" cy="81" r="2.2" fill="var(--accent-on)" />
        {/* Calendar grid inside screen */}
        <rect x="106" y="96" width="54" height="54" fill="var(--surface)" stroke="var(--rule-strong)" strokeWidth="1.2" />
        {[0, 1, 2].map((row) =>
          [0, 1, 2].map((col) => (
            <rect
              key={`${row}-${col}`}
              x={113 + col * 14}
              y={104 + row * 13}
              width="10"
              height="9"
              fill={row === 1 && col === 1 ? "var(--accent-fill)" : "var(--surface-muted)"}
            />
          ))
        )}
        {/* Approval lines inside screen */}
        <rect x="170" y="98" width="60" height="8" fill="var(--ink)" />
        <rect x="170" y="112" width="52" height="6" fill="var(--rule-strong)" />
        <rect x="170" y="124" width="40" height="6" fill="var(--rule-strong)" />
        <rect x="170" y="138" width="48" height="12" fill="var(--accent-tint)" stroke="var(--accent-text)" strokeWidth="1.2" />
        {/* Laptop base */}
        <path d="M 70 170 H 266 L 274 184 H 62 Z" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
      </g>

      {/* Steaming coffee cup on left */}
      <g>
        <path d="M 42 134 Q 38 126 42 118" fill="none" stroke="var(--ink-soft)" strokeWidth="1.6" strokeLinecap="round" className="df-steam-1" />
        <path d="M 52 134 Q 56 125 52 116" fill="none" stroke="var(--accent-text)" strokeWidth="1.6" strokeLinecap="round" className="df-steam-2" />
        <path d="M 60 150 h 7 a 7 7 0 0 1 0 14 h -7" fill="none" stroke="var(--ink)" strokeWidth="1.8" />
        <path d="M 32 142 h 28 v 30 a 10 10 0 0 1 -10 10 h -8 a 10 10 0 0 1 -10 -10 z" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.8" />
        <rect x="33" y="156" width="26" height="8" fill="var(--accent-fill)" />
      </g>

      {/* Floating email paper plane */}
      <path d="M 244 74 C 272 56, 286 46, 304 38" fill="none" stroke="var(--accent-text)" strokeWidth="1.4" strokeDasharray="4 4" />
      <g className="df-plane">
        <polygon points="282,42 336,22 314,66 304,48" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="304,48 336,22 296,58" fill="var(--accent-fill)" stroke="var(--ink)" strokeWidth="1.2" />
      </g>

      {/* Ringing standup reminder bell (right) */}
      <g className="df-bell">
        <circle cx="302" cy="116" r="24" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.8" />
        <path d="M 292 122 c 0 -9 4 -14 10 -14 s 10 5 10 14 l 3 4 h -26 z" fill="var(--accent-fill)" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="302" cy="129" r="3" fill="var(--ink)" />
      </g>

      {/* Mini briefcase badge top-left */}
      <g className="df-float">
        <rect x="24" y="28" width="52" height="38" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.8" />
        <path d="M 42 28 v -6 a 3 3 0 0 1 3 -3 h 10 a 3 3 0 0 1 3 3 v 6" fill="none" stroke="var(--ink)" strokeWidth="1.8" />
        <line x1="24" y1="45" x2="76" y2="45" stroke="var(--ink)" strokeWidth="1.5" />
        <rect x="46" y="42" width="8" height="7" fill="var(--accent-fill)" stroke="var(--ink)" strokeWidth="1.2" />
      </g>
    </svg>
  );
}

export function StudentIllustration() {
  return (
    <svg
      viewBox="0 0 360 210"
      className="h-auto w-full select-none overflow-hidden"
      role="img"
      aria-label="Illustration of a student study desk with an open notebook, moving pencil, stacked books, ticking alarm clock, and reminder card"
    >
      <rect x="0" y="0" width="360" height="210" fill="var(--surface-muted)" stroke="var(--rule)" strokeWidth="1.5" />
      <line x1="24" y1="184" x2="336" y2="184" stroke="var(--ink)" strokeWidth="2" />

      {/* Stacked textbooks (left) */}
      <g>
        <rect x="28" y="158" width="76" height="24" fill="var(--ink)" />
        <rect x="34" y="166" width="38" height="4" fill="var(--bg)" opacity="0.6" />
        <rect x="36" y="136" width="66" height="22" fill="var(--accent-fill)" stroke="var(--ink)" strokeWidth="1.8" />
        <rect x="44" y="144" width="28" height="4" fill="var(--accent-on)" opacity="0.7" />
        <rect x="30" y="118" width="70" height="18" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.8" />
        <line x1="42" y1="118" x2="42" y2="136" stroke="var(--accent-text)" strokeWidth="3" />
      </g>

      {/* Open notebook */}
      <g>
        {/* Left page */}
        <path d="M 118 82 H 196 V 180 H 118 Z" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" />
        {/* Right page */}
        <path d="M 196 82 H 274 V 180 H 196 Z" fill="var(--bg)" stroke="var(--ink)" strokeWidth="2" />
        {/* Ruled lines left */}
        {[100, 116, 132, 148, 164].map((y) => (
          <line key={y} x1="130" y1={y} x2="184" y2={y} stroke="var(--rule-strong)" strokeWidth="1.4" />
        ))}
        {/* Completed note ticks right */}
        <rect x="208" y="96" width="12" height="12" fill="var(--accent-tint)" stroke="var(--ink)" strokeWidth="1.4" />
        <polyline points="210,102 213,105 218,99" fill="none" stroke="var(--accent-text)" strokeWidth="2" />
        <rect x="226" y="99" width="36" height="6" fill="var(--ink)" />
        <rect x="208" y="118" width="12" height="12" fill="var(--accent-tint)" stroke="var(--ink)" strokeWidth="1.4" />
        <polyline points="210,124 213,127 218,121" fill="none" stroke="var(--accent-text)" strokeWidth="2" />
        <rect x="226" y="121" width="30" height="6" fill="var(--ink-soft)" />
        <rect x="208" y="140" width="12" height="12" fill="var(--surface)" stroke="var(--rule-strong)" strokeWidth="1.4" />
        <rect x="226" y="143" width="34" height="6" fill="var(--rule-strong)" />
        {/* Bookmark ribbon */}
        <polygon points="154,82 166,82 166,112 160,106 154,112" fill="var(--accent-fill)" />
      </g>

      {/* Animated writing pencil */}
      <g className="df-pencil">
        <g transform="translate(174 148) rotate(-36)">
          <rect x="0" y="0" width="58" height="12" fill="var(--accent-fill)" stroke="var(--ink)" strokeWidth="1.6" />
          <rect x="52" y="0" width="10" height="12" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.6" />
          <polygon points="0,0 -14,6 0,12" fill="var(--bg)" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="-9,4 -14,6 -9,8" fill="var(--ink)" />
        </g>
      </g>

      {/* Floating assignment reminder slip (top-left) */}
      <g className="df-float-tilt">
        <rect x="30" y="24" width="108" height="58" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.8" />
        <rect x="30" y="24" width="108" height="8" fill="var(--accent-fill)" />
        <rect x="42" y="42" width="62" height="7" fill="var(--ink)" />
        <rect x="42" y="55" width="84" height="6" fill="var(--rule-strong)" />
        <rect x="42" y="67" width="44" height="6" fill="var(--accent-text)" />
      </g>

      {/* Graduation cap clipart (top-right) */}
      <g className="df-float-slow" style={{ animationDelay: "0.4s" }}>
        <polygon points="292,28 334,44 292,60 250,44" fill="var(--ink)" />
        <path d="M 268 51 v 15 c 12 8 36 8 48 0 v -15 l -24 9 z" fill="var(--ink-soft)" stroke="var(--ink)" strokeWidth="1.4" />
        <line x1="334" y1="44" x2="334" y2="70" stroke="var(--accent-fill)" strokeWidth="2.4" />
        <circle cx="334" cy="72" r="4" fill="var(--accent-fill)" />
      </g>

      {/* Mini ticking study timer clock */}
      <g transform="translate(310 148)">
        <circle cx="0" cy="0" r="24" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.8" />
        <path d="M -18 -20 L -24 -12" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M 18 -20 L 24 -12" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="0" y1="0" x2="0" y2="-11" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" className="df-tick" />
        <line x1="0" y1="0" x2="9" y2="5" stroke="var(--accent-text)" strokeWidth="1.6" strokeLinecap="round" className="df-tick-fast" />
        <circle cx="0" cy="0" r="2.2" fill="var(--ink)" />
      </g>
    </svg>
  );
}

export function StepSpeakIllustration() {
  return (
    <svg viewBox="0 0 120 88" className="h-20 w-auto select-none" aria-hidden="true">
      <circle cx="60" cy="44" r="24" fill="none" stroke="var(--accent-fill)" strokeWidth="2" className="df-pulse-ring" />
      <circle cx="60" cy="44" r="22" fill="var(--accent-tint)" stroke="var(--accent-text)" strokeWidth="1.6" />
      <rect x="52" y="26" width="16" height="24" rx="8" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" />
      <path d="M 45 43 a 15 15 0 0 0 30 0" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
      <line x1="60" y1="58" x2="60" y2="68" stroke="var(--ink)" strokeWidth="2" />
      <line x1="50" y1="68" x2="70" y2="68" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
      {/* Mini animated wave bars flanking mic */}
      {[18, 28].map((x, idx) => (
        <rect
          key={x}
          x={x}
          y={idx === 0 ? 36 : 30}
          width="4"
          height={idx === 0 ? 16 : 28}
          rx="1"
          fill="var(--accent-text)"
          className="df-wave-bar"
          style={{ animationDelay: `${idx * 0.2}s` }}
        />
      ))}
      {[88, 98].map((x, idx) => (
        <rect
          key={x}
          x={x}
          y={idx === 0 ? 30 : 36}
          width="4"
          height={idx === 0 ? 28 : 16}
          rx="1"
          fill="var(--accent-text)"
          className="df-wave-bar"
          style={{ animationDelay: `${(idx + 2) * 0.2}s` }}
        />
      ))}
    </svg>
  );
}

export function StepReviewIllustration() {
  return (
    <svg viewBox="0 0 120 88" className="h-20 w-auto select-none" aria-hidden="true">
      {/* Back stub slot */}
      <rect x="20" y="10" width="80" height="14" fill="var(--ink)" />
      {/* Animated sliding tear-off slip */}
      <g className="df-slip-peek">
        <rect x="26" y="18" width="68" height="54" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.8" />
        <rect x="26" y="18" width="68" height="6" fill="var(--accent-fill)" />
        <line x1="26" y1="36" x2="94" y2="36" stroke="var(--rule-strong)" strokeWidth="1.4" strokeDasharray="4 3" />
        <rect x="35" y="44" width="44" height="6" fill="var(--ink)" />
        <rect x="35" y="54" width="32" height="5" fill="var(--rule-strong)" />
        <circle cx="80" cy="56" r="7" fill="var(--accent-tint)" stroke="var(--accent-text)" strokeWidth="1.4" />
        <polyline points="77,56 79.2,58.4 83.2,53.8" fill="none" stroke="var(--accent-text)" strokeWidth="1.8" />
      </g>
    </svg>
  );
}

export function StepStampIllustration() {
  return (
    <svg viewBox="0 0 120 88" className="h-20 w-auto select-none" aria-hidden="true">
      {/* Paper base */}
      <rect x="18" y="56" width="84" height="22" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.8" />
      <g transform="translate(34 60) rotate(-4)">
        <rect x="0" y="0" width="52" height="16" fill="var(--stamp-bg)" stroke="var(--ink)" strokeWidth="1.6" />
        <text x="26" y="12" textAnchor="middle" fontSize="9" fontWeight="700" letterSpacing="1.6" fill="var(--ink)">
          DONE
        </text>
      </g>
      {/* Bobbing stamp */}
      <g className="df-stamp-bob">
        <rect x="42" y="34" width="36" height="10" rx="1.5" fill="var(--ink)" />
        <path d="M 52 34 L 54 20 C 54 14 66 14 66 20 L 68 34 Z" fill="var(--accent-fill)" stroke="var(--ink)" strokeWidth="1.8" />
        <circle cx="60" cy="15" r="8" fill="var(--accent-fill)" stroke="var(--ink)" strokeWidth="1.8" />
      </g>
    </svg>
  );
}
