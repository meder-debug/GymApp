import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { exName, subtitle, type Exercise } from '@/data/library';
import { thumbs, videos } from '@/data/generated/media';
import { useLang } from '@/i18n';
import { C } from '@/theme';

import { Icon } from './icons';
import { Press, Txt } from './ui';

/** The still picture of an exercise (white background, from the animation set). */
export function Thumb({ id, size = 64, radius = 12, style }: { id: string; size?: number | '100%'; radius?: number; style?: StyleProp<ViewStyle> }) {
  const src = thumbs[id];
  return (
    <View style={[{ width: size, height: size, borderRadius: radius, backgroundColor: C.media, overflow: 'hidden' }, style]}>
      {src ? <Image source={src} style={StyleSheet.absoluteFill} contentFit="contain" transition={120} recyclingKey={id} /> : null}
    </View>
  );
}

function setRate(player: VideoPlayer, rate: number) {
  player.playbackRate = rate;
}

/** The looping animation of an exercise. `rate` 0.5 gives slow motion. */
export function ExerciseVideo({ id, rate = 1, style }: { id: string; rate?: number; style?: StyleProp<ViewStyle> }) {
  const player = useVideoPlayer(videos[id] ?? null, (p) => {
    p.loop = true;
    p.muted = true;
    p.audioMixingMode = 'mixWithOthers';
    p.play();
  });
  useEffect(() => setRate(player, rate), [player, rate]);
  return (
    <View style={[{ backgroundColor: C.media, overflow: 'hidden' }, style]}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} surfaceType="textureView" />
    </View>
  );
}

/** A row in an exercise list: picture, name, equipment and muscles. */
export function ExerciseRow({ e, right, onPress, sub }: { e: Exercise; right?: ReactNode; onPress?: () => void; sub?: string }) {
  const lang = useLang();
  return (
    <Press
      accessibilityRole="button"
      onPress={onPress ?? (() => router.push({ pathname: '/exercise/[id]', params: { id: e.id } }))}
      style={styles.row}>
      <Thumb id={e.id} size={64} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt v="bodyStrong" numberOfLines={2}>
          {exName(e, lang)}
        </Txt>
        <Txt v="small" numberOfLines={1} style={{ marginTop: 2 }}>
          {sub ?? subtitle(e, lang)}
        </Txt>
      </View>
      {right ?? <Icon name="chevron" size={18} color={C.faint} />}
    </Press>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 76, paddingHorizontal: 8, borderRadius: 16, backgroundColor: C.surface },
});
