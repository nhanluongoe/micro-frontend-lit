/** Simple drawings, so the demo needs no image files or image server. */
const drawings: Readonly<Record<string, () => React.JSX.Element>> = {
  'headphones-001': Headphones,
  'keyboard-002': Keyboard,
  'monitor-003': Monitor,
};

const ink = '#0c2344';
const blue = '#1c78b1';
const sky = '#4ebdf7';

export function ProductArt({ productId }: { productId: string }) {
  const Drawing = drawings[productId];

  return (
    <div className="product-art" aria-hidden="true">
      {Drawing ? (
        <svg viewBox="0 0 240 180">
          <Drawing />
        </svg>
      ) : null}
    </div>
  );
}

function Headphones() {
  return (
    <>
      <path
        d="M61 116V92a59 59 0 0 1 118 0v24"
        fill="none"
        stroke={ink}
        strokeWidth="13"
      />
      <path
        d="M78 71a46 46 0 0 1 84 0"
        fill="none"
        stroke={sky}
        strokeWidth="7"
        strokeLinecap="round"
      />
      <rect x="42" y="98" width="32" height="58" rx="14" fill={blue} />
      <rect x="74" y="104" width="13" height="46" rx="6.5" fill={sky} />
      <rect x="166" y="98" width="32" height="58" rx="14" fill={blue} />
      <rect x="153" y="104" width="13" height="46" rx="6.5" fill={sky} />
    </>
  );
}

function Keyboard() {
  const keys = [];

  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 12; column += 1) {
      // The space bar takes the place of six keys in the last row.
      if (row === 3 && column >= 3 && column <= 8) {
        continue;
      }

      const isAccent = row === 2 && column === 11;
      keys.push(
        <rect
          key={`${row}-${column}`}
          x={32 + column * 14.8}
          y={60 + row * 17}
          width="12"
          height="13"
          rx="2.5"
          fill={isAccent ? sky : '#ffffff'}
        />,
      );
    }
  }

  return (
    <>
      <rect x="22" y="50" width="196" height="86" rx="10" fill={ink} />
      {keys}
      <rect x="76.4" y="111" width="86" height="13" rx="2.5" fill={sky} />
    </>
  );
}

function Monitor() {
  return (
    <>
      <path d="M108 128h24v24h-24z" fill={blue} />
      <rect x="82" y="150" width="76" height="9" rx="4.5" fill={ink} />
      <rect x="30" y="20" width="180" height="112" rx="8" fill={ink} />
      <path d="M39 29h162v94H39z" fill={sky} />
      <circle cx="160" cy="58" r="13" fill="#ffffff" />
      <path d="M39 123V98l42-34 38 32 26-20 56 40v7z" fill={blue} />
    </>
  );
}
