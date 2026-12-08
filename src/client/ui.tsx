import type { CSSProperties, ReactNode } from 'react';

/** The banned letter in a red rubber-stamp ring with a slash. */
export const BannedStamp = ({
  letter,
  size,
  slam = false,
  rot = -8,
  style,
}: {
  letter: string;
  size: number;
  slam?: boolean;
  rot?: number;
  style?: CSSProperties;
}) => (
  <div
    className={`stamp-ring ${slam ? 'slam' : ''}`}
    role="img"
    aria-label={`Banned letter ${letter.toUpperCase()}`}
    style={
      {
        width: size,
        height: size,
        fontSize: size,
        '--rot': `${rot}deg`,
        transform: `rotate(${rot}deg)`,
        ...style,
      } as CSSProperties
    }
  >
    <span className="letter" style={{ fontSize: '0.62em', transform: 'translateY(0.04em)' }}>{letter.toUpperCase()}</span>
    <span className="slash" aria-hidden="true" />
  </div>
);

export const WordStamp = ({
  children,
  tone = 'stamp',
  rot = -8,
  size = 30,
  slam = true,
  className = '',
  style,
}: {
  children: ReactNode;
  tone?: 'stamp' | 'ink' | 'good';
  rot?: number;
  size?: number;
  slam?: boolean;
  className?: string;
  style?: CSSProperties;
}) => (
  <span
    className={`stamp-word ${tone === 'stamp' ? '' : tone} ${slam ? 'slam' : ''} ${className}`}
    style={{ fontSize: size, '--rot': `${rot}deg`, transform: `rotate(${rot}deg)`, ...style } as CSSProperties}
  >
    {children}
  </span>
);

// Hand-drawn inline icons (stroke = currentColor).
const I = ({ children, size = 18, label }: { children: ReactNode; size?: number; label?: string }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    role={label ? 'img' : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : true}
  >
    {children}
  </svg>
);

export const HeartIcon = ({ filled, size }: { filled?: boolean; size?: number }) => (
  <I size={size ?? 18}>
    <path
      d="M12 20.2c-.3 0-7.8-4.6-8.6-9.6C2.8 6.9 5.2 4.3 7.9 4.4c1.8 0 3.1 1.1 4 2.6.9-1.5 2.3-2.6 4.1-2.6 2.8-.1 5 2.6 4.4 6.2-.8 5-8.1 9.6-8.4 9.6z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </I>
);

export const SkullIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 16} label="hardcore">
    <path d="M12 3.2c-4.4 0-7.6 3-7.6 7 0 2.4 1.1 4.1 2.8 5.1v2.6c0 .6.5 1 1 1h7.6c.6 0 1-.4 1-1v-2.6c1.7-1 2.8-2.7 2.8-5.1 0-4-3.2-7-7.6-7z" />
    <circle cx="9" cy="11" r="1.6" fill="currentColor" />
    <circle cx="15" cy="11" r="1.6" fill="currentColor" />
    <path d="M10.4 19v-2M13.6 19v-2" />
  </I>
);

export const FlameIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 18}>
    <path d="M12.2 21c-3.9 0-6.4-2.6-6.4-6 0-3.2 2.3-5 3.4-7.6.5 1.6 1.4 2.6 2.4 3 .1-3 1.4-5.8 3.6-7.4-.2 2.9 1.2 4.6 2.4 6.3 1 1.4 1.7 3 1.7 4.8 0 4-2.9 6.9-7.1 6.9z" />
    <path d="M12.3 18.4c-1.5 0-2.6-1-2.6-2.4 0-1.6 1.4-2.4 1.9-3.8.9 1.1 3.2 2 3.2 3.9 0 1.4-1.1 2.3-2.5 2.3z" />
  </I>
);

export const SpeakerIcon = ({ on }: { on: boolean }) => (
  <I size={20} label={on ? 'Sound on' : 'Sound off'}>
    <path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" />
    {on ? (
      <>
        <path d="M15.2 9.2c.9.8 1.3 1.7 1.3 2.8s-.4 2-1.3 2.8" />
        <path d="M17.6 6.8c1.6 1.4 2.4 3.1 2.4 5.2s-.8 3.8-2.4 5.2" />
      </>
    ) : (
      <path d="M16 9.5l4.5 5M20.5 9.5l-4.5 5" />
    )}
  </I>
);

export const DotsIcon = () => (
  <I size={18}>
    <circle cx="5.5" cy="12" r="1.2" fill="currentColor" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    <circle cx="18.5" cy="12" r="1.2" fill="currentColor" />
  </I>
);

export const TombIcon = () => (
  <I size={22}>
    <path d="M6 20.5V10a6 6 0 0 1 12 0v10.5" />
    <path d="M4 20.5h16M12 8.5v6M9.5 11h5" />
  </I>
);

export const Spinner = () => (
  <span className="inline-block blink" aria-hidden="true">
    ▍
  </span>
);
