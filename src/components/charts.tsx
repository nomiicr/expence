import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop, G } from 'react-native-svg';
import { useApp } from '@/state/app';
import { Txt } from '@/components/ui';

export function ProgressRing({ progress, size = 120, stroke = 12, color, track, children }: {
  progress: number;
  size?: number;
  stroke?: number;
  color: string;
  track?: string;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? 'rgba(255,255,255,0.18)'} strokeWidth={stroke} fill="none" />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={c * (1 - p)}
            strokeLinecap="round"
          />
        </G>
      </Svg>
      {children}
    </View>
  );
}

export function Donut({ segments, size = 150, stroke = 20, children }: {
  segments: { value: number; color: string }[];
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
}) {
  const { palette } = useApp();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0);
  const gap = segments.length > 1 ? 3 : 0;
  let offset = 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={palette.surface2} strokeWidth={stroke} fill="none" />
          {total > 0 &&
            segments.map((s, i) => {
              const len = (s.value / total) * c;
              const dash = Math.max(0, len - gap);
              const el = (
                <Circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={s.color}
                  strokeWidth={stroke}
                  fill="none"
                  strokeDasharray={`${dash} ${c - dash}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return el;
            })}
        </G>
      </Svg>
      {children}
    </View>
  );
}

/** Vertical bars; with `b` values it draws pairs (e.g. income vs expense). */
export function BarChart({ data, colorA, colorB, height = 150, highlight }: {
  data: { label: string; a: number; b?: number }[];
  colorA: string;
  colorB?: string;
  height?: number;
  highlight?: number;
}) {
  const { palette, isRTL } = useApp();
  const [w, setW] = React.useState(0);
  const max = Math.max(1, ...data.map((d) => Math.max(d.a, d.b ?? 0)));
  const n = data.length;
  const slot = n > 0 ? w / n : 0;
  const pair = data.some((d) => d.b !== undefined);
  const barW = Math.max(3, Math.min(pair ? 9 : 18, slot * (pair ? 0.32 : 0.55)));
  const chartH = height - 22;
  const ordered = isRTL ? [...data].reverse() : data;
  const hl = highlight === undefined ? -1 : isRTL ? n - 1 - highlight : highlight;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height }}>
      {w > 0 && (
        <Svg width={w} height={chartH}>
          <Defs>
            <LinearGradient id="ga" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colorA} stopOpacity="1" />
              <Stop offset="1" stopColor={colorA} stopOpacity="0.55" />
            </LinearGradient>
            {colorB ? (
              <LinearGradient id="gb" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colorB} stopOpacity="1" />
                <Stop offset="1" stopColor={colorB} stopOpacity="0.55" />
              </LinearGradient>
            ) : null}
          </Defs>
          {ordered.map((d, i) => {
            const cx = slot * i + slot / 2;
            const ha = (d.a / max) * (chartH - 6);
            const hb = ((d.b ?? 0) / max) * (chartH - 6);
            const dim = hl >= 0 && hl !== i ? 0.45 : 1;
            return (
              <G key={i} opacity={dim}>
                {pair ? (
                  <>
                    <Rect x={cx - barW - 1} y={chartH - ha} width={barW} height={Math.max(ha, 0)} rx={barW / 2} fill="url(#ga)" />
                    <Rect x={cx + 1} y={chartH - hb} width={barW} height={Math.max(hb, 0)} rx={barW / 2} fill="url(#gb)" />
                  </>
                ) : (
                  <Rect x={cx - barW / 2} y={chartH - ha} width={barW} height={Math.max(ha, 0)} rx={Math.min(6, barW / 2)} fill="url(#ga)" />
                )}
              </G>
            );
          })}
        </Svg>
      )}
      <View style={{ flexDirection: 'row', marginTop: 4 }}>
        {ordered.map((d, i) => (
          <View key={i} style={{ width: slot, alignItems: 'center' }}>
            <Txt v="label" num muted color={hl === i ? palette.text : undefined}>
              {d.label}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Thin horizontal progress bar. */
export function Bar({ progress, color, track, height = 8 }: { progress: number; color: string; track?: string; height?: number }) {
  const { palette, isRTL } = useApp();
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track ?? palette.surface2, overflow: 'hidden', flexDirection: isRTL ? 'row-reverse' : 'row' }}>
      <View style={{ width: `${p * 100}%`, backgroundColor: color, borderRadius: height }} />
    </View>
  );
}
