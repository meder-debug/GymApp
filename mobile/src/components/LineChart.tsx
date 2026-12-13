import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { C, F } from '@/theme';

/** A small line chart in the mockup's style: 3 grid lines, lime line, dots, x labels. */
export function LineChart({ points, labels, height = 140, label }: { points: number[]; labels: string[]; height?: number; label: string }) {
  const [w, setW] = useState(0);
  const left = 30;
  const top = 12;
  const bottom = 24;
  const plotH = height - top - bottom;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const pad = Math.max(0.5, (max - min) * 0.15);
  const lo = Math.floor(min - pad);
  const hi = Math.ceil(max + pad);
  const y = (v: number) => top + plotH - ((v - lo) / (hi - lo || 1)) * plotH;
  const x = (i: number) => (points.length === 1 ? left + (w - left) / 2 : left + 8 + (i * (w - left - 16)) / (points.length - 1));
  const ticks = [hi, (hi + lo) / 2, lo];
  const every = Math.max(1, Math.ceil(labels.length / 6));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={label} style={{ height }}>
      {w > 0 ? (
        <Svg width={w} height={height}>
          {ticks.map((v, i) => (
            <Line key={i} x1={left} x2={w} y1={y(v)} y2={y(v)} stroke={i === 2 ? C.raised : '#262A2F'} strokeWidth={1} />
          ))}
          {ticks.map((v, i) => (
            <SvgText key={`t${i}`} x={0} y={y(v) + 4} fill={C.faint} fontSize={11} fontFamily={F.body}>
              {Number.isInteger(v) ? v : v.toFixed(1)}
            </SvgText>
          ))}
          {points.length > 1 ? (
            <Polyline points={points.map((p, i) => `${x(i)},${y(p)}`).join(' ')} fill="none" stroke={C.accent} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ) : null}
          {points.map((p, i) => (
            <Circle key={`c${i}`} cx={x(i)} cy={y(p)} r={i === points.length - 1 ? 5 : 3.5} fill={C.accent} stroke={C.surface} strokeWidth={2} />
          ))}
          {labels.map((l, i) =>
            (i % every === 0 && (i === labels.length - 1 || x(labels.length - 1) - x(i) > 48)) || i === labels.length - 1 ? (
              <SvgText
                key={`l${i}`}
                x={i === labels.length - 1 && labels.length > 1 ? w : x(i)}
                y={height - 6}
                fill={C.faint}
                fontSize={11}
                fontFamily={F.body}
                textAnchor={i === labels.length - 1 && labels.length > 1 ? 'end' : 'middle'}>
                {l}
              </SvgText>
            ) : null,
          )}
        </Svg>
      ) : null}
    </View>
  );
}
