type IconProps = { className?: string };

const base = (className = "h-5 w-5") => ({
  className,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true as const,
});

export const IconMic = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0" />
    <line x1="12" y1="18" x2="12" y2="21" />
    <line x1="8" y1="21" x2="16" y2="21" />
  </svg>
);

export const IconStop = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor" stroke="none" />
  </svg>
);

export const IconSend = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="13 6 19 12 13 18" />
  </svg>
);

export const IconCheck = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <polyline points="5 13 9.5 17.5 19 7" />
  </svg>
);

export const IconX = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <line x1="6" y1="6" x2="18" y2="18" />
    <line x1="18" y1="6" x2="6" y2="18" />
  </svg>
);

export const IconCalendar = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
    <line x1="3.5" y1="10" x2="20.5" y2="10" />
    <line x1="8" y1="3" x2="8" y2="6.5" />
    <line x1="16" y1="3" x2="16" y2="6.5" />
  </svg>
);

export const IconMail = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <rect x="3" y="5.5" width="18" height="13" rx="1.5" />
    <polyline points="3.5 6.5 12 13 20.5 6.5" />
  </svg>
);

export const IconTrash = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <line x1="4" y1="7" x2="20" y2="7" />
    <path d="M9 7V4.5h6V7" />
    <path d="M6.5 7l1 13h9l1-13" />
  </svg>
);

export const IconVolume = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <polygon points="4 9.5 8.5 9.5 13 5.5 13 18.5 8.5 14.5 4 14.5" />
    <path d="M16.5 9a4.5 4.5 0 0 1 0 6" />
    <path d="M19.5 6.5a8 8 0 0 1 0 11" />
  </svg>
);

export const IconSun = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <circle cx="12" cy="12" r="4" />
    <line x1="12" y1="2.5" x2="12" y2="5" />
    <line x1="12" y1="19" x2="12" y2="21.5" />
    <line x1="2.5" y1="12" x2="5" y2="12" />
    <line x1="19" y1="12" x2="21.5" y2="12" />
    <line x1="5.3" y1="5.3" x2="7.1" y2="7.1" />
    <line x1="16.9" y1="16.9" x2="18.7" y2="18.7" />
    <line x1="18.7" y1="5.3" x2="16.9" y2="7.1" />
    <line x1="7.1" y1="16.9" x2="5.3" y2="18.7" />
  </svg>
);

export const IconMoon = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z" />
  </svg>
);

export const IconPlus = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

export const IconEdit = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" />
    <line x1="13.5" y1="8.5" x2="16.5" y2="11.5" />
  </svg>
);

export const IconRefresh = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <path d="M20 11a8 8 0 1 0 2 5.3" />
    <polyline points="20 4 20 11 13 11" />
  </svg>
);

export const IconLogOut = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4" />
    <polyline points="15 8 19 12 15 16" />
    <line x1="9" y1="12" x2="19" y2="12" />
  </svg>
);

export const IconChevronUp = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <polyline points="6 15 12 9 18 15" />
  </svg>
);

export const IconChevronDown = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

export const IconMessage = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <path d="M4 5h16v11H8l-4 3.5V5Z" />
  </svg>
);

export const IconBriefcase = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <rect x="3" y="7.5" width="18" height="12" rx="1.5" />
    <path d="M8.5 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v2" />
    <line x1="3" y1="12.5" x2="21" y2="12.5" />
  </svg>
);

export const IconBook = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <path d="M4 5.5A2 2 0 0 1 6 3.5h13v16H6a2 2 0 0 0-2 2v-16Z" />
    <path d="M4 19.5A2 2 0 0 1 6 17.5h13" />
    <line x1="9" y1="8.5" x2="15.5" y2="8.5" />
  </svg>
);

export const IconClock = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <circle cx="12" cy="12" r="8.5" />
    <polyline points="12 7 12 12 15.5 14" />
  </svg>
);

export const IconShield = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <path d="M12 3l7.5 3.2v5.4c0 4.6-3.1 8-7.5 9.4-4.4-1.4-7.5-4.8-7.5-9.4V6.2L12 3Z" />
    <polyline points="9 12.2 11.2 14.4 15.5 9.8" />
  </svg>
);

export const IconGlobe = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <circle cx="12" cy="12" r="8.5" />
    <ellipse cx="12" cy="12" rx="3.8" ry="8.5" />
    <line x1="3.5" y1="12" x2="20.5" y2="12" />
  </svg>
);

export const IconArrowLeft = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="11 6 5 12 11 18" />
  </svg>
);

export const IconArrowRight = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="13 6 19 12 13 18" />
  </svg>
);

export const IconPause = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <rect x="6.5" y="5.5" width="3.5" height="13" fill="currentColor" stroke="none" />
    <rect x="14" y="5.5" width="3.5" height="13" fill="currentColor" stroke="none" />
  </svg>
);

export const IconPlay = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <polygon points="7 5 19 12 7 19" fill="currentColor" stroke="none" />
  </svg>
);

export const IconPaperclip = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
  </svg>
);

export const IconFile = ({ className }: IconProps) => (
  <svg {...base(className)}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
  </svg>
);
