import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { C } from '@/theme';

// Line icons from the mockup (24 px grid, 2 px stroke). The gear is Feather's (MIT).
export type IconName =
  | 'today' | 'plan' | 'grid' | 'progress' | 'back' | 'chevron' | 'down' | 'search' | 'play' | 'check'
  | 'plus' | 'speaker' | 'speakerOff' | 'metronome' | 'swap' | 'clock' | 'up' | 'x' | 'gear' | 'trash'
  | 'info' | 'download' | 'upload' | 'globe' | 'pause' | 'image' | 'arrowDown' | 'mat' | 'jump' | 'food' | 'barcode' | 'minus';

export function Icon({ name, size = 24, color = C.text, strokeWidth = 2 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const p = { stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'today' && <Path {...p} d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />}
      {name === 'plan' && (
        <>
          <Rect {...p} x={3.5} y={5} width={17} height={15} rx={2} />
          <Path {...p} d="M3.5 10h17M8 3v4M16 3v4" />
        </>
      )}
      {name === 'grid' && (
        <>
          <Rect {...p} x={4} y={4} width={7} height={7} rx={1.5} />
          <Rect {...p} x={13} y={4} width={7} height={7} rx={1.5} />
          <Rect {...p} x={4} y={13} width={7} height={7} rx={1.5} />
          <Rect {...p} x={13} y={13} width={7} height={7} rx={1.5} />
        </>
      )}
      {name === 'progress' && <Path {...p} d="M4 19h16M5 15l4-4 3 3 6-7M14 7h4v4" />}
      {name === 'back' && <Path {...p} d="M15 5l-7 7 7 7" />}
      {name === 'chevron' && <Path {...p} d="M9 5l7 7-7 7" />}
      {name === 'down' && <Path {...p} d="M6 9l6 6 6-6" />}
      {name === 'search' && (
        <>
          <Circle {...p} cx={11} cy={11} r={6.5} />
          <Path {...p} d="M16 16l4 4" />
        </>
      )}
      {name === 'play' && <Path d="M8 5.5v13l11-6.5z" fill={color} />}
      {name === 'pause' && <Path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill={color} />}
      {name === 'check' && <Path {...p} d="M5 12.5l4.5 4.5L19 7.5" />}
      {name === 'plus' && <Path {...p} d="M12 5v14M5 12h14" />}
      {name === 'minus' && <Path {...p} d="M5 12h14" />}
      {name === 'speaker' && <Path {...p} d="M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />}
      {name === 'speakerOff' && <Path {...p} d="M4 9.5h3.5L12 6v12l-4.5-3.5H4zM16 9.5l5 5M21 9.5l-5 5" />}
      {name === 'metronome' && <Path {...p} d="M9 3.5h6L19 20H5zM12 16l4-9" />}
      {name === 'swap' && <Path {...p} d="M7 7h12l-3-3M17 17H5l3 3" />}
      {name === 'clock' && (
        <>
          <Circle {...p} cx={12} cy={12} r={8.5} />
          <Path {...p} d="M12 7.5V12l3 2" />
        </>
      )}
      {name === 'up' && <Path {...p} d="M12 19V5M6 11l6-6 6 6" />}
      {name === 'arrowDown' && <Path {...p} d="M12 5v14M6 13l6 6 6-6" />}
      {name === 'x' && <Path {...p} d="M6 6l12 12M18 6L6 18" />}
      {name === 'food' && <Path {...p} d="M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3M17.5 21V3c-2.2 1.3-3.5 4-3.5 7.5V13h3.5" />}
      {name === 'barcode' && <Path {...p} d="M4 7V5h3M17 5h3v2M20 17v2h-3M7 19H4v-2M7.5 9v6M10.5 9v6M13 9v6M16.5 9v6" />}
      {name === 'mat' && <Path {...p} d="M3.5 15.5h14a3 3 0 0 0 0-6h-14zM3.5 15.5v3h15M17.5 9.5V6" />}
      {name === 'jump' && (
        <>
          <Circle {...p} cx={12} cy={5} r={1.8} />
          <Path {...p} d="M12 8v5M8.5 10l3.5-2 3.5 2M9.5 17l2.5-4 2.5 4M4 21h16" />
        </>
      )}
      {name === 'trash' && <Path {...p} d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />}
      {name === 'info' && (
        <>
          <Circle {...p} cx={12} cy={12} r={8.5} />
          <Path {...p} d="M12 11v5M12 8h.01" />
        </>
      )}
      {name === 'download' && <Path {...p} d="M12 4v11M7 10l5 5 5-5M5 20h14" />}
      {name === 'upload' && <Path {...p} d="M12 16V5M7 10l5-5 5 5M5 20h14" />}
      {name === 'globe' && (
        <>
          <Circle {...p} cx={12} cy={12} r={8.5} />
          <Path {...p} d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5z" />
        </>
      )}
      {name === 'image' && (
        <>
          <Rect {...p} x={3.5} y={4.5} width={17} height={15} rx={2} />
          <Circle {...p} cx={9} cy={10} r={1.6} />
          <Path {...p} d="M20.5 16l-5-5-8 8.5" />
        </>
      )}
      {name === 'gear' && (
        <>
          <Circle {...p} cx={12} cy={12} r={3} />
          <Path
            {...p}
            d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
          />
        </>
      )}
    </Svg>
  );
}
