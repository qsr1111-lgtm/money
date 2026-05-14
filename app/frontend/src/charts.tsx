"import React from \"react\";
import Svg, { Path, Circle, Defs, LinearGradient, Stop, Line } from \"react-native-svg\";
import { View } from \"react-native\";

export function MiniLineChart({
  data,
  width = 320,
  height = 80,
  color = \"#00FFA3\",
  fillColor = \"rgba(0,255,163,0.15)\",
}: {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  fillColor?: string;
}) {
  if (!data || data.length === 0) return <View style={{ width, height }} />;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const stepX = width / (data.length - 1 || 1);
  const points = data.map((v, i) => {
    const x = i * stepX;
    const y = height - ((v - min) / range) * (height - 10) - 5;
    return { x, y };
  });
  const path = points.map((p, i) => `${i === 0 ? \"M\" : \"L\"} ${p.x} ${p.y}`).join(\" \");
  const fillPath = `${path} L ${width} ${height} L 0 ${height} Z`;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id=\"grad1\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">
          <Stop offset=\"0\" stopColor={color} stopOpacity=\"0.4\" />
          <Stop offset=\"1\" stopColor={color} stopOpacity=\"0\" />
        </LinearGradient>
      </Defs>
      <Path d={fillPath} fill=\"url(#grad1)\" />
      <Path d={path} stroke={color} strokeWidth={2.5} fill=\"none\" strokeLinejoin=\"round\" />
    </Svg>
  );
}

export function CircularProgress({
  size = 120,
  strokeWidth = 10,
  progress, // 0-1
  color = \"#00FFA3\",
  bgColor = \"rgba(255,255,255,0.08)\",
  children,
}: {
  size?: number;
  strokeWidth?: number;
  progress: number;
  color?: string;
  bgColor?: string;
  children?: React.ReactNode;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(1, progress)));
  return (
    <View style={{ width: size, height: size, alignItems: \"center\", justifyContent: \"center\" }}>
      <Svg width={size} height={size} style={{ position: \"absolute\" }}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={bgColor} strokeWidth={strokeWidth} fill=\"none\" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill=\"none\"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
          strokeLinecap=\"round\"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function DonutChart({
  data, // [{value, color}]
  size = 180,
  strokeWidth = 28,
}: {
  data: { value: number; color: string }[];
  size?: number;
  strokeWidth?: number;
}) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={radius} stroke=\"rgba(255,255,255,0.05)\" strokeWidth={strokeWidth} fill=\"none\" />
      {data.map((d, i) => {
        const fraction = d.value / total;
        const dash = fraction * circumference;
        const gap = circumference - dash;
        const dashOffset = -offset;
        offset += dash;
        return (
          <Circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={d.color}
            strokeWidth={strokeWidth}
            fill=\"none\"
            strokeDasharray={`${dash} ${gap}`}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            strokeLinecap=\"butt\"
          />
        );
      })}
    </Svg>
  );
}
"