import { router } from 'expo-router';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path } from 'react-native-svg';

import { attachment, type Attachment } from '@/data/library';
import { useLang, useT } from '@/i18n';
import { C } from '@/theme';

import { Icon } from './icons';
import { Press, Txt } from './ui';

// Line drawings of the cable handles and bars, as they hang from the cable (120 × 90 grid).
// Metal in grey, the part you hold in lime, so the picture says where your hands go.
const METAL = { stroke: C.soft, strokeWidth: 3.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
const GRIP = { stroke: C.accent, strokeWidth: 8, strokeLinecap: 'round' as const, fill: 'none' };

/** The cable coming down and the clip that hooks the attachment on. */
function Clip({ to }: { to: number }) {
  return (
    <>
      <Line x1={60} y1={0} x2={60} y2={8} stroke={C.faint} strokeWidth={2} />
      <Ellipse cx={60} cy={13} rx={3.5} ry={5.5} stroke={C.soft} strokeWidth={2} fill="none" />
      {to > 19 ? <Line x1={60} y1={18.5} x2={60} y2={to} {...METAL} strokeWidth={3} /> : null}
    </>
  );
}

function Drawing({ id }: { id: string }) {
  switch (id) {
    case 'long-bar':
      return (
        <>
          <Clip to={34} />
          <Path {...METAL} d="M8 47 L20 34 L100 34 L112 47" />
          <Line {...GRIP} x1={24} y1={34} x2={42} y2={34} />
          <Line {...GRIP} x1={78} y1={34} x2={96} y2={34} />
        </>
      );
    case 'close-grip':
      return (
        <>
          <Clip to={24} />
          <Path {...METAL} d="M60 24 L46 60 M60 24 L74 60 M46 60 L74 60" />
          <Line {...GRIP} x1={51} y1={55} x2={41} y2={67} />
          <Line {...GRIP} x1={79} y1={55} x2={69} y2={67} />
        </>
      );
    case 'v-bar':
      return (
        <>
          <Clip to={28} />
          <Path {...METAL} d="M22 54 L60 28 L98 54" />
          <Line {...GRIP} x1={42} y1={40.3} x2={27} y2={50.6} />
          <Line {...GRIP} x1={78} y1={40.3} x2={93} y2={50.6} />
        </>
      );
    case 'short-bar':
      return (
        <>
          <Clip to={28} />
          <Circle cx={60} cy={30} r={3} stroke={C.soft} strokeWidth={2} fill="none" />
          <Line {...METAL} x1={24} y1={34} x2={96} y2={34} />
          <Line {...GRIP} x1={28} y1={34} x2={50} y2={34} />
          <Line {...GRIP} x1={70} y1={34} x2={92} y2={34} />
          {/* The EZ version: same length, two bends each side. */}
          <Path {...METAL} d="M24 68 L38 68 L44 63 L50 73 L56 68 L64 68 L70 73 L76 63 L82 68 L96 68" />
          <Path {...GRIP} strokeWidth={6} strokeLinejoin="round" d="M28 68 L38 68 L44 63 L50 73" />
          <Path {...GRIP} strokeWidth={6} strokeLinejoin="round" d="M70 73 L76 63 L82 68 L92 68" />
        </>
      );
    case 'rope':
      return (
        <>
          <Clip to={20} />
          <Path d="M56 20 L64 20 L63 28 L57 28 Z" fill={C.soft} />
          <Path stroke={C.soft} strokeWidth={6} strokeLinecap="round" fill="none" d="M58 28 C 52 44, 46 54, 45 68" />
          <Path stroke={C.soft} strokeWidth={6} strokeLinecap="round" fill="none" d="M62 28 C 68 44, 74 54, 75 68" />
          <Circle cx={45} cy={74} r={6.5} fill={C.accent} />
          <Circle cx={75} cy={74} r={6.5} fill={C.accent} />
        </>
      );
    case 'single-handle':
      return (
        <>
          <Clip to={24} />
          <Circle cx={60} cy={27} r={3} stroke={C.soft} strokeWidth={2} fill="none" />
          <Path {...METAL} d="M60 30 L42 58 M60 30 L78 58" />
          <Line {...GRIP} x1={44} y1={60} x2={76} y2={60} />
        </>
      );
    case 'ankle-strap':
      return (
        <>
          <Clip to={24} />
          <Circle cx={60} cy={31} r={6} stroke={C.soft} strokeWidth={3} fill="none" />
          <Path {...METAL} strokeWidth={3} d="M56 37 L54 47 M64 37 L66 47" />
          <Ellipse cx={60} cy={60} rx={22} ry={12} stroke={C.accent} strokeWidth={9} fill="none" />
          <Path stroke={C.bg} strokeWidth={2} fill="none" d="M72 52 L80 64" />
        </>
      );
    default:
      return null;
  }
}

/** The drawing of a handle or bar, on a dark tile. */
export function AttachmentArt({ id, width = 120, style }: { id: string; width?: number | '100%'; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ width, aspectRatio: 4 / 3, backgroundColor: C.surface2, borderRadius: 12, padding: 6 }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 120 90">
        <Drawing id={id} />
      </Svg>
    </View>
  );
}

/** "Clip on: rope" with the drawing; opens the guide page. Nothing for exercises without one. */
export function ClipOnCard({ id, compact }: { id: string | undefined; compact?: boolean }) {
  const t = useT();
  const lang = useLang();
  const a = attachment(id);
  if (!a) return null;
  const open = () => router.push({ pathname: '/attachment/[id]', params: { id: a.id } });
  if (compact) {
    return (
      <Press accessibilityRole="link" onPress={open} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', minHeight: 32 }}>
        <AttachmentArt id={a.id} width={40} style={{ borderRadius: 6, padding: 2 }} />
        <Txt v="small" style={{ fontSize: 14 }}>
          {`${t.attach.clipOn}: `}
          <Txt v="smallStrong" style={{ fontSize: 14 }}>
            {a.n[lang]}
          </Txt>
        </Txt>
      </Press>
    );
  }
  return (
    <Press accessibilityRole="button" onPress={open} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', marginTop: 10, padding: 12, borderRadius: 16, backgroundColor: C.surface }}>
      <AttachmentArt id={a.id} width={104} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt v="label">{t.attach.clipOn}</Txt>
        <Txt v="title" style={{ marginTop: 2 }}>
          {a.n[lang]}
        </Txt>
        <Txt v="small" numberOfLines={3} style={{ marginTop: 4, fontSize: 14, lineHeight: 20 }}>
          {a.use[lang]}
        </Txt>
      </View>
      <Icon name="chevron" size={18} color={C.faint} />
    </Press>
  );
}

/** A tile for the guide lists (machine page, the guide's index). */
export function AttachmentTile({ a }: { a: Attachment }) {
  const lang = useLang();
  return (
    <Press
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/attachment/[id]', params: { id: a.id } })}
      style={{ width: '48.5%', flexGrow: 1, maxWidth: '50%', borderRadius: 16, backgroundColor: C.surface, overflow: 'hidden' }}>
      <AttachmentArt id={a.id} width="100%" style={{ borderRadius: 0 }} />
      <View style={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 12 }}>
        <Txt v="bodyStrong" numberOfLines={2}>
          {a.n[lang]}
        </Txt>
      </View>
    </Press>
  );
}
