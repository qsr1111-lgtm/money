"export const Colors = {
  bg: \"#080A0F\",
  surface: \"#111827\",
  surfaceElevated: \"#1F2937\",
  border: \"rgba(255,255,255,0.08)\",
  textPrimary: \"#FFFFFF\",
  textSecondary: \"#9CA3AF\",
  textTertiary: \"#6B7280\",
  accent: \"#00FFA3\",
  accentGlow: \"rgba(0,255,163,0.25)\",
  accentSecondary: \"#00E5FF\",
  success: \"#10B981\",
  warning: \"#F59E0B\",
  danger: \"#EF4444\",
  info: \"#3B82F6\",
  chart: [\"#00FFA3\", \"#00E5FF\", \"#8B5CF6\", \"#F43F5E\", \"#FBBF24\", \"#22C55E\", \"#F472B6\", \"#6366F1\"],
};

export const Radius = {
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
};

export const Spacing = {
  xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32,
};

export const CURRENCIES = [
  { code: \"RUB\", symbol: \"₽\", name: \"Российский рубль\" },
  { code: \"USD\", symbol: \"$\", name: \"Доллар США\" },
  { code: \"EUR\", symbol: \"€\", name: \"Евро\" },
  { code: \"GBP\", symbol: \"£\", name: \"Фунт стерлингов\" },
  { code: \"KZT\", symbol: \"₸\", name: \"Тенге\" },
  { code: \"UAH\", symbol: \"₴\", name: \"Гривна\" },
  { code: \"BYN\", symbol: \"Br\", name: \"Белорусский рубль\" },
  { code: \"TRY\", symbol: \"₺\", name: \"Турецкая лира\" },
  { code: \"CNY\", symbol: \"¥\", name: \"Юань\" },
  { code: \"AED\", symbol: \"د.إ\", name: \"Дирхам\" },
];

export function symbolFor(code: string): string {
  return CURRENCIES.find((c) => c.code === code)?.symbol || code;
}

export function formatMoney(n: number, currency: string = \"RUB\"): string {
  const sym = symbolFor(currency);
  const sign = n < 0 ? \"-\" : \"\";
  const abs = Math.abs(n);
  const s = abs.toLocaleString(\"ru-RU\", { maximumFractionDigits: 0 });
  return `${sign}${s} ${sym}`;
}

export function statusColor(status: string): string {
  if (status === \"calm\") return Colors.success;
  if (status === \"careful\") return Colors.warning;
  if (status === \"risk\") return \"#FB923C\";
  if (status === \"critical\") return Colors.danger;
  return Colors.textSecondary;
}

export function statusLabel(status: string): string {
  if (status === \"calm\") return \"Спокойно\";
  if (status === \"careful\") return \"Осторожно\";
  if (status === \"risk\") return \"Риск минуса\";
  if (status === \"critical\") return \"Критично\";
  return status;
}
"