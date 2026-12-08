type TileProps = {
  up: boolean;
  onPress?: () => void;
  highlight?: boolean;
  disabled?: boolean;
  small?: boolean;
  label?: string;
};

const Arrow = ({ up }: { up: boolean }) => (
  <svg
    viewBox="0 0 20 20"
    aria-hidden="true"
    className={`w-1/2 h-1/2 transition-transform duration-300 ${up ? '' : 'rotate-180'}`}
  >
    <path
      fill="currentColor"
      d="M10 2.5 2.5 10.6h4.6v6.9h5.8v-6.9h4.6L10 2.5Z"
    />
  </svg>
);

export const Tile = ({ up, onPress, highlight, disabled, small, label }: TileProps) => (
  <button
    type="button"
    aria-label={label ?? (up ? 'upvote tile' : 'downvote tile')}
    disabled={disabled}
    onClick={onPress}
    className={[
      'flex items-center justify-center aspect-square select-none',
      small ? 'rounded-[4px]' : 'rounded-xl',
      'transition-all duration-200 ease-out',
      up
        ? 'bg-[#ff4500] text-white shadow-[inset_0_-3px_0_rgba(0,0,0,0.18)]'
        : 'bg-[#2a3c42] text-[#7193ff] shadow-[inset_0_-3px_0_rgba(0,0,0,0.25)]',
      highlight ? 'ring-2 ring-white/70 scale-[1.04]' : '',
      disabled ? 'cursor-default' : 'cursor-pointer active:scale-90',
    ].join(' ')}
  >
    {small ? null : <Arrow up={up} />}
  </button>
);
