// Line icons, drawn at 24×24 with rounded ends.
const S = ({ children, size = 24, sw = 1.8, ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
);

export const IconHome = (p) => <S {...p}><path d="M4 10.2 12 3.8l8 6.4v9.2a.8.8 0 0 1-.8.8H15v-5.6H9V20.2H4.8a.8.8 0 0 1-.8-.8z" /></S>;
export const IconHomeFill = (p) => <S {...p}><path d="M4 10.2 12 3.8l8 6.4v9.2a.8.8 0 0 1-.8.8H15v-5.6H9V20.2H4.8a.8.8 0 0 1-.8-.8z" fill="currentColor" /></S>;
export const IconDumbbell = (p) => <S {...p}><rect x="2.5" y="9" width="3" height="6" rx="1" /><rect x="5.5" y="6.5" width="3.2" height="11" rx="1.2" /><rect x="15.3" y="6.5" width="3.2" height="11" rx="1.2" /><rect x="18.5" y="9" width="3" height="6" rx="1" /><path d="M8.7 12h6.6" /></S>;
export const IconDumbbellFill = (p) => <S {...p}><rect x="2.5" y="9" width="3" height="6" rx="1" fill="currentColor" /><rect x="5.5" y="6.5" width="3.2" height="11" rx="1.2" fill="currentColor" /><rect x="15.3" y="6.5" width="3.2" height="11" rx="1.2" fill="currentColor" /><rect x="18.5" y="9" width="3" height="6" rx="1" fill="currentColor" /><path d="M8.7 12h6.6" strokeWidth="2.6" /></S>;
export const IconYou = (p) => <S {...p}><circle cx="12" cy="8" r="3.8" /><path d="M4.5 20.2c.9-3.7 3.9-5.8 7.5-5.8s6.6 2.1 7.5 5.8" /></S>;
export const IconYouFill = (p) => <S {...p}><circle cx="12" cy="8" r="3.8" fill="currentColor" /><path d="M4.5 20.2c.9-3.7 3.9-5.8 7.5-5.8s6.6 2.1 7.5 5.8z" fill="currentColor" /></S>;
export const IconCamera = (p) => <S {...p}><path d="M3.5 8.2c0-.7.6-1.2 1.2-1.2h2.6l1.6-2.2h6.2L16.7 7h2.6c.7 0 1.2.5 1.2 1.2v10c0 .7-.5 1.2-1.2 1.2H4.7c-.6 0-1.2-.5-1.2-1.2z" /><circle cx="12" cy="13" r="3.6" /></S>;
export const IconFlip = (p) => <S {...p}><path d="M3.5 8.2c0-.7.6-1.2 1.2-1.2h2.6l1.6-2.2h6.2L16.7 7h2.6c.7 0 1.2.5 1.2 1.2v10c0 .7-.5 1.2-1.2 1.2H4.7c-.6 0-1.2-.5-1.2-1.2z" /><path d="M8.6 12.4a3.5 3.5 0 0 1 6-1.6M15.4 13.6a3.5 3.5 0 0 1-6 1.6" /><path d="M14.8 9.2v1.8H13M9.2 16.8V15H11" /></S>;
export const IconPlates = (p) => <S {...p}><path d="M2.5 12h4M17.5 12h4" /><rect x="6.5" y="4.5" width="4" height="15" rx="1.5" /><rect x="13.5" y="7" width="4" height="10" rx="1.5" /><path d="M10.5 12h3" /></S>;
export const IconCheck = (p) => <S sw={2.6} {...p}><path d="M5 12.6l4.4 4.4L19 7.4" /></S>;
export const IconDots = (p) => <S {...p}><circle cx="5.5" cy="12" r="1.5" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" /><circle cx="18.5" cy="12" r="1.5" fill="currentColor" stroke="none" /></S>;
export const IconDotsV = (p) => <S {...p}><circle cx="12" cy="5.5" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="18.5" r="1.6" fill="currentColor" stroke="none" /></S>;
export const IconTrophyFill = (p) => <S {...p}><path d="M8 4h8v5.2a4 4 0 0 1-8 0z" fill="currentColor" /><path d="M8 6H5v1.4a3 3 0 0 0 3 3M16 6h3v1.4a3 3 0 0 1-3 3M12 13.2V17M8.5 20h7M9.5 17h5" /></S>;
export const IconTimer = (p) => <S {...p}><circle cx="12" cy="13.5" r="7.2" /><path d="M12 9.6v4l2.6 1.6M9.6 3.4h4.8M18.6 6.2l1.4-1.4" /></S>;
export const IconBack = (p) => <S sw={2} {...p}><path d="M14.5 5.5 8 12l6.5 6.5" /></S>;
export const IconArrowLeft = (p) => <S sw={2} {...p}><path d="M19 12H5M11 5.5 4.5 12l6.5 6.5" /></S>;
export const IconUp = (p) => <S sw={3} {...p}><path d="M12 19V6M6 11.5 12 5.5l6 6" /></S>;
export const IconNext = (p) => <S sw={2} {...p}><path d="M9.5 5.5 16 12l-6.5 6.5" /></S>;
export const IconDown = (p) => <S sw={2} {...p}><path d="M6 9.5l6 6 6-6" /></S>;
export const IconSearch = (p) => <S {...p}><circle cx="11" cy="11" r="6.4" /><path d="M20 20l-4.4-4.4" /></S>;
export const IconGrip = (p) => <S sw={2.4} {...p}><path d="M5 8h14M5 12h14M5 16h14" /></S>;
export const IconSwap = (p) => <S sw={2} {...p}><path d="M4.5 8.5h13M14 5l3.5 3.5L14 12M19.5 15.5h-13M10 12l-3.5 3.5L10 19" /></S>;
export const IconPlus = (p) => <S sw={2} {...p}><path d="M5.5 12h13M12 5.5v13" /></S>;
export const IconClose = (p) => <S sw={2} {...p}><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></S>;
export const IconPlay = (p) => <S {...p}><path d="M8 5.6v12.8a.6.6 0 0 0 .9.5l10-6.4a.6.6 0 0 0 0-1L8.9 5.1a.6.6 0 0 0-.9.5z" fill="currentColor" stroke="none" /></S>;
export const IconPause = (p) => <S sw={3} {...p}><path d="M8.5 6v12M15.5 6v12" /></S>;
export const IconShare = (p) => <S {...p}><path d="M12 14.5V3.8M8 7.6l4-3.8 4 3.8M6.5 11H5.2v9h13.6v-9h-1.3" /></S>;
export const IconFlame = (p) => <S {...p}><path d="M12 21c3.7 0 6.2-2.5 6.2-6 0-3.9-3.1-5.8-3.9-9.5-2 1.4-2.7 3.2-2.7 4.8-1-.6-1.8-1.9-2-3.2C7.6 9 6 11.6 6 15c0 3.5 2.4 6 6 6z" fill="currentColor" stroke="none" /></S>;
export const IconBell = (p) => <S {...p}><path d="M6.2 16.5V11a5.8 5.8 0 0 1 11.6 0v5.5l1.4 1.8H4.8z" /><path d="M10 20.4a2.2 2.2 0 0 0 4 0" /></S>;
export const IconCalendar = (p) => <S {...p}><rect x="3.8" y="5.2" width="16.4" height="15" rx="2.6" /><path d="M3.8 9.8h16.4M8.2 3.4v3.6M15.8 3.4v3.6" /><circle cx="8.6" cy="13.6" r=".6" fill="currentColor" /><circle cx="12" cy="13.6" r=".6" fill="currentColor" /><circle cx="15.4" cy="13.6" r=".6" fill="currentColor" /><circle cx="8.6" cy="16.8" r=".6" fill="currentColor" /><circle cx="12" cy="16.8" r=".6" fill="currentColor" /></S>;
export const IconClipboard = (p) => <S {...p}><rect x="5" y="4.8" width="14" height="16" rx="2.6" /><path d="M9 4.8V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v.8M8.5 11h7M8.5 15h5" /></S>;
export const IconNote = (p) => <S {...p}><path d="M14 3.8H7a2 2 0 0 0-2 2v12.4a2 2 0 0 0 2 2h5M14 3.8l5 5M14 3.8v5h5v3" /><path d="M17.5 14.5v6M14.5 17.5h6" /></S>;
export const IconSettings = (p) => <S {...p}><circle cx="12" cy="12" r="3" /><path d="M12 3.2l1.5 2.2 2.6-.5.9 2.5 2.5.9-.5 2.6 2.2 1.5-2.2 1.5.5 2.6-2.5.9-.9 2.5-2.6-.5L12 20.8l-1.5-2.2-2.6.5-.9-2.5-2.5-.9.5-2.6L2.8 12l2.2-1.5-.5-2.6 2.5-.9.9-2.5 2.6.5z" /></S>;
export const IconUsers = (p) => <S {...p}><circle cx="9" cy="8.5" r="3.3" /><path d="M3.2 19.5c.7-3.2 3-5 5.8-5s5.1 1.8 5.8 5M15.5 5.4a3.2 3.2 0 0 1 0 6.2M17.2 14.6c2 .5 3.3 2.2 3.7 4.9" /></S>;
export const IconBody = (p) => <S {...p}><circle cx="12" cy="4.6" r="2" /><path d="M6 8.4l6 1 6-1M12 9.4v5.2M12 14.6l-3 6M12 14.6l3 6" /></S>;
export const IconInfo = (p) => <S {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.2M12 7.8v.01" strokeWidth="2.2" /></S>;
export const IconMedal = (p) => <S {...p}><path d="M8 3.5h8l-2.5 6h-3z" /><circle cx="12" cy="15" r="5.5" /><path d="M12 12.6v4.8" /></S>;
export const IconGauge = (p) => <S {...p}><path d="M4.5 17a8 8 0 1 1 15 0" /><path d="M12 13l4-4" strokeWidth="2.2" /><circle cx="12" cy="13" r="1.3" fill="currentColor" /></S>;
export const IconImage = (p) => <S {...p}><rect x="3.8" y="4.8" width="16.4" height="14.4" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="M5 17.5l4.6-4.4 3 2.8 2.4-2.2 4 3.8" /></S>;
export const IconDim = (p) => <S {...p}><path d="M12 3.8v1.6M12 18.6v1.6M5.5 5.5l1.1 1.1M17.4 17.4l1.1 1.1M3.8 12h1.6M18.6 12h1.6M5.5 18.5l1.1-1.1M17.4 6.6l1.1-1.1" /><path d="M12 8a4 4 0 1 0 0 8z" fill="currentColor" /><circle cx="12" cy="12" r="4" /></S>;


export const IconArrowRight = (p) => <S sw={2.4} {...p}><path d="M4.5 12h15M13 5.5 19.5 12 13 18.5" /></S>;
export const IconBackspace = (p) => <S {...p}><path d="M8.8 5.5h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-10a2 2 0 0 1-1.5-.7L3 12l4.3-5.8a2 2 0 0 1 1.5-.7z" /><path d="M11.5 9.5l5 5M16.5 9.5l-5 5" /></S>;
export const IconKeysDown = (p) => <S {...p}><rect x="3" y="4" width="18" height="11.5" rx="2.6" /><path d="M7 7.8h.01M10.3 7.8h.01M13.7 7.8h.01M17 7.8h.01M8.5 11.7h7" strokeWidth="2.2" /><path d="M9.5 18.5 12 21l2.5-2.5" /></S>;
export const IconCopy = (p) => <S {...p}><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.8" /><path d="M15.5 5.5A2 2 0 0 0 13.7 4H6.5A2.5 2.5 0 0 0 4 6.5v7.2a2 2 0 0 0 1.5 1.8" /></S>;
export const IconPencil = (p) => <S {...p}><path d="M4.5 19.5l1-4.2L16 4.8a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.7 18.5z" /><path d="M14 6.8l3.2 3.2" /></S>;
export const IconKeep = (p) => <S {...p}><path d="M7 4h10a1.5 1.5 0 0 1 1.5 1.5V20L12 15.8 5.5 20V5.5A1.5 1.5 0 0 1 7 4z" /></S>;
export const IconTrash = (p) => <S {...p}><path d="M4.5 7h15M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7M6.5 7l.8 11.2A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.8L17.5 7M10.2 11v5M13.8 11v5" /></S>;
export const IconLock = (p) => <S {...p}><rect x="5" y="10.5" width="14" height="9.5" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></S>;

// Spotter's mark: a record light inside a ring (the camera that spots you).
export function Logo({ size = 30, word = true }) {
  return (
    <span className="logo">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="12.5" fill="none" stroke="var(--accent)" strokeWidth="4" />
        <circle cx="16" cy="16" r="5.5" fill="var(--text)" />
      </svg>
      {word && <span className="logo-word">spotter</span>}
    </span>
  );
}
