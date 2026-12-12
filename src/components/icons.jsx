// Small line icons, drawn at 24×24.
const S = ({ children, size = 24, ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
);

export const IconFriends = (p) => <S {...p}><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6" /><circle cx="17" cy="9" r="2.4" /><path d="M16 14.6c2.3.1 4 1.5 4.5 4" /></S>;
export const IconPlate = (p) => <S {...p}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="5.5" opacity=".55" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /></S>;
export const IconYou = (p) => <S {...p}><circle cx="12" cy="8" r="3.6" /><path d="M4.5 20c.8-3.6 3.8-5.6 7.5-5.6s6.7 2 7.5 5.6" /></S>;
export const IconFlip = (p) => <S {...p}><path d="M4 9.5A8 8 0 0 1 18.5 7M20 14.5A8 8 0 0 1 5.5 17" /><path d="M18.8 3.5v3.8H15M5.2 20.5v-3.8H9" /></S>;
export const IconSound = ({ on, ...p }) => <S {...p}><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" />{on ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /> : <path d="M16 10l4 4M20 10l-4 4" />}</S>;
export const IconChevron = (p) => <S {...p}><path d="M7 10l5 5 5-5" /></S>;
export const IconClose = (p) => <S {...p}><path d="M6 6l12 12M18 6L6 18" /></S>;
export const IconMinus = (p) => <S {...p}><path d="M6 12h12" /></S>;
export const IconPlus = (p) => <S {...p}><path d="M6 12h12M12 6v12" /></S>;
export const IconPlay = (p) => <S {...p}><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" /></S>;
export const IconPause = (p) => <S {...p}><path d="M8 5.5v13M16 5.5v13" strokeWidth="3" /></S>;
export const IconTrend = (p) => <S {...p}><path d="M3.5 17l6-6 4 4 7-7.5" /><path d="M15 7.5h5.5V13" /></S>;
export const IconGrid = (p) => <S {...p}><rect x="4" y="4" width="7" height="7" rx="1.6" /><rect x="13" y="4" width="7" height="7" rx="1.6" /><rect x="4" y="13" width="7" height="7" rx="1.6" /><rect x="13" y="13" width="7" height="7" rx="1.6" /></S>;
export const IconFlame = (p) => <S {...p}><path d="M12 21c3.6 0 6-2.4 6-5.8 0-3.8-3-5.6-3.8-9.2-1.9 1.3-2.6 3.1-2.6 4.6-1-.6-1.7-1.8-1.9-3.1C7.5 9.3 6 11.8 6 15.2 6 18.6 8.4 21 12 21z" /></S>;
