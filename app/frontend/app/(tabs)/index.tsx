"import { useEffect, useState, useCallback } from \"react\";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, ActivityIndicator,
} from \"react-native\";
import { useRouter, useFocusEffect } from \"expo-router\";
import { SafeAreaView } from \"react-native-safe-area-context\";
import { Ionicons } from \"@expo/vector-icons\";
import { Colors, Radius, formatMoney, statusColor, statusLabel } from \"../../src/theme\";
import api from \"../../src/api\";
import { useAuth } from \"../../src/auth\";
import { MiniLineChart } from \"../../src/charts\";

export default function Home() {
  const router = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await api.get(\"/dashboard\");
      setData(res.data);
    } catch {}
    setLoading(false);
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loading || !data) {
    return (
      <SafeAreaView style={styles.container} edges={[\"top\"]}>
        <View style={{ flex: 1, alignItems: \"center\", justifyContent: \"center\" }}>
          <ActivityIndicator color={Colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  const s = data.summary;
  const currency = s.currency;
  const flowData = (data.flow_chart || []).map((p: any) => p.balance);

  const quickActions = [
    { key: \"expense\", label: \"Расход\", icon: \"arrow-down-circle\", color: Colors.danger, params: { type: \"expense\" } },
    { key: \"income\", label: \"Доход\", icon: \"arrow-up-circle\", color: Colors.success, params: { type: \"income\" } },
    { key: \"transfer\", label: \"Перевод\", icon: \"swap-horizontal\", color: Colors.info, params: { type: \"transfer\" } },
    { key: \"loan\", label: \"Кредит\", icon: \"card\", color: \"#F43F5E\", route: \"/loans\" },
    { key: \"sub\", label: \"Подписка\", icon: \"repeat\", color: \"#A855F7\", route: \"/subscriptions\" },
    { key: \"debt\", label: \"Долг\", icon: \"people\", color: Colors.warning, route: \"/debts\" },
  ];

  return (
    <SafeAreaView style={styles.container} edges={[\"top\"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Привет, {user?.name?.split(\" \")[0] || \"Друг\"} 👋</Text>
            <Text style={styles.subgreet}>Финансовый штаб</Text>
          </View>
          <TouchableOpacity testID=\"header-profile\" onPress={() => router.push(\"/(tabs)/profile\")}>
            <View style={styles.avatarBadge}>
              <Text style={styles.avatarText}>{user?.name?.[0]?.toUpperCase() || \"U\"}</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Balance Hero */}
        <View style={styles.heroCard} testID=\"balance-card\">
          <Text style={styles.heroLabel}>Общий баланс</Text>
          <Text style={styles.heroAmount} testID=\"total-balance\">{formatMoney(s.total_balance, currency)}</Text>
          <View style={styles.statusRow}>
            <View style={[styles.statusBadge, { backgroundColor: statusColor(s.status) + \"20\", borderColor: statusColor(s.status) }]}>
              <View style={[styles.statusDot, { backgroundColor: statusColor(s.status) }]} />
              <Text style={[styles.statusText, { color: statusColor(s.status) }]}>{statusLabel(s.status)}</Text>
            </View>
          </View>
          <MiniLineChart data={flowData.length > 1 ? flowData : [0, 0]} width={300} height={60} color={Colors.accent} />
        </View>

        {/* Stat row: free + daily limit */}
        <View style={styles.row2}>
          <View style={[styles.miniCard, { flex: 1 }]}>
            <Text style={styles.miniLabel}>Свободные</Text>
            <Text style={[styles.miniAmount, { color: s.free_money >= 0 ? Colors.accent : Colors.danger }]} testID=\"free-money\">
              {formatMoney(s.free_money, currency)}
            </Text>
            <Text style={styles.miniSub}>после обязат. платежей</Text>
          </View>
          <View style={[styles.miniCard, { flex: 1, backgroundColor: \"rgba(0,255,163,0.08)\", borderColor: \"rgba(0,255,163,0.3)\" }]}>
            <Ionicons name=\"flash\" size={18} color={Colors.accent} style={{ position: \"absolute\", top: 14, right: 14 }} />
            <Text style={styles.miniLabel}>Лимит на сегодня</Text>
            <Text style={[styles.miniAmount, { color: Colors.accent }]} testID=\"daily-limit\">
              {formatMoney(s.daily_safe_limit, currency)}
            </Text>
            <Text style={styles.miniSub}>безопасно потратить</Text>
          </View>
        </View>

        {/* Salary forecast */}
        <View style={styles.salaryCard} testID=\"salary-forecast\">
          <View style={styles.salaryHeader}>
            <Ionicons name=\"calendar\" size={18} color={Colors.accentSecondary} />
            <Text style={styles.salaryTitle}>До зарплаты</Text>
          </View>
          <View style={styles.salaryRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.salaryBigNum}>{s.days_until_salary}</Text>
              <Text style={styles.salarySub}>дней</Text>
            </View>
            <View style={styles.divider} />
            <View style={{ flex: 1.4 }}>
              <Text style={styles.salaryHint}>Прогноз остатка</Text>
              <Text style={[styles.salaryAmount, { color: s.forecast_balance >= 0 ? Colors.textPrimary : Colors.danger }]}>
                {formatMoney(s.forecast_balance, currency)}
              </Text>
            </View>
          </View>
          <TouchableOpacity style={styles.forecastBtn} onPress={() => router.push(\"/forecast\")}>
            <Text style={styles.forecastBtnText}>Подробный прогноз</Text>
            <Ionicons name=\"arrow-forward\" size={14} color={Colors.accent} />
          </TouchableOpacity>
        </View>

        {/* Add operation big button */}
        <TouchableOpacity
          testID=\"add-tx-btn\"
          style={styles.addBtn}
          onPress={() => router.push(\"/add-transaction\")}
        >
          <Ionicons name=\"add-circle\" size={22} color={Colors.bg} />
          <Text style={styles.addBtnText}>Добавить операцию</Text>
        </TouchableOpacity>

        {/* Quick actions */}
        <Text style={styles.sectionTitle}>Быстрые действия</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 20 }}>
          {quickActions.map((q) => (
            <TouchableOpacity
              key={q.key}
              testID={`qa-${q.key}`}
              style={styles.quickItem}
              onPress={() => {
                if (q.route) router.push(q.route as any);
                else router.push({ pathname: \"/add-transaction\", params: q.params });
              }}
            >
              <View style={[styles.quickIcon, { backgroundColor: q.color + \"20\" }]}>
                <Ionicons name={q.icon as any} size={22} color={q.color} />
              </View>
              <Text style={styles.quickLabel}>{q.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* AI Tip */}
        <TouchableOpacity style={styles.aiCard} onPress={() => router.push(\"/(tabs)/ai\")} testID=\"ai-tip-card\">
          <View style={styles.aiIconWrap}>
            <Ionicons name=\"sparkles\" size={22} color={Colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.aiTitle}>AI-совет дня</Text>
            <Text style={styles.aiText}>
              {s.status === \"critical\" || s.status === \"risk\"
                ? `Внимание: до зарплаты ${s.days_until_salary} дн., прогноз идёт в минус. Уменьши ежедневный расход до ${formatMoney(Math.max(s.daily_safe_limit * 0.7, 0), currency)} и спроси у меня как.`
                : `У тебя ${formatMoney(s.daily_safe_limit, currency)}/день безопасный лимит. Спроси меня — как быстрее закрыть кредиты или сэкономить.`}
            </Text>
            <Text style={styles.aiCta}>Открыть чат с AI →</Text>
          </View>
        </TouchableOpacity>

        {/* Upcoming */}
        {data.upcoming_payments?.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Ближайшие платежи</Text>
            <View style={styles.listCard}>
              {data.upcoming_payments.map((p: any, i: number) => (
                <View key={i} style={[styles.listRow, i > 0 && styles.listRowBorder]}>
                  <View style={[styles.listIcon, { backgroundColor: p.type === \"loan\" ? \"rgba(244,63,94,0.15)\" : \"rgba(168,85,247,0.15)\" }]}>
                    <Ionicons name={p.icon as any} size={18} color={p.type === \"loan\" ? \"#F43F5E\" : \"#A855F7\"} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.listName}>{p.name}</Text>
                    <Text style={styles.listSub}>{p.date}</Text>
                  </View>
                  <Text style={styles.listAmount}>-{formatMoney(p.amount, currency)}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {/* Top categories */}
        {data.top_categories?.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Топ категорий (30 дн.)</Text>
            <View style={styles.listCard}>
              {data.top_categories.map((c: any, i: number) => (
                <View key={c.category_id || i} style={[styles.listRow, i > 0 && styles.listRowBorder]}>
                  <View style={[styles.listIcon, { backgroundColor: c.color + \"30\" }]}>
                    <Ionicons name={c.icon as any} size={18} color={c.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.listName}>{c.name}</Text>
                    <Text style={styles.listSub}>{c.count} операций</Text>
                  </View>
                  <Text style={styles.listAmount}>{formatMoney(c.total, currency)}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {/* Section nav buttons */}
        <View style={styles.navGrid}>
          {[
            { i: \"card\", t: \"Кредиты\", r: \"/loans\", c: \"#F43F5E\" },
            { i: \"repeat\", t: \"Подписки\", r: \"/subscriptions\", c: \"#A855F7\" },
            { i: \"flag\", t: \"Цели\", r: \"/goals\", c: \"#00E5FF\" },
            { i: \"people\", t: \"Долги\", r: \"/debts\", c: \"#FBBF24\" },
            { i: \"stats-chart\", t: \"Бюджеты\", r: \"/budgets\", c: \"#10B981\" },
            { i: \"trending-up\", t: \"Прогноз\", r: \"/forecast\", c: \"#00FFA3\" },
          ].map((it) => (
            <TouchableOpacity key={it.t} testID={`nav-${it.t}`} style={styles.navItem} onPress={() => router.push(it.r as any)}>
              <View style={[styles.navIcon, { backgroundColor: it.c + \"20\" }]}>
                <Ionicons name={it.i as any} size={20} color={it.c} />
              </View>
              <Text style={styles.navText}>{it.t}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scroll: { padding: 20, paddingBottom: 30 },
  header: { flexDirection: \"row\", alignItems: \"center\", justifyContent: \"space-between\", marginBottom: 20 },
  greeting: { color: Colors.textPrimary, fontSize: 22, fontWeight: \"700\" },
  subgreet: { color: Colors.textSecondary, fontSize: 13, marginTop: 2 },
  avatarBadge: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.accent,
    alignItems: \"center\", justifyContent: \"center\",
  },
  avatarText: { color: Colors.bg, fontSize: 18, fontWeight: \"700\" },
  heroCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: 22,
    borderWidth: 1, borderColor: Colors.border, overflow: \"hidden\",
  },
  heroLabel: { color: Colors.textSecondary, fontSize: 13, fontWeight: \"500\" },
  heroAmount: { color: Colors.textPrimary, fontSize: 38, fontWeight: \"800\", letterSpacing: -1, marginTop: 6 },
  statusRow: { flexDirection: \"row\", marginTop: 10, marginBottom: 8 },
  statusBadge: {
    flexDirection: \"row\", alignItems: \"center\", gap: 6,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: \"600\" },
  row2: { flexDirection: \"row\", gap: 10, marginTop: 12 },
  miniCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: 16,
    borderWidth: 1, borderColor: Colors.border,
  },
  miniLabel: { color: Colors.textSecondary, fontSize: 12, fontWeight: \"500\" },
  miniAmount: { fontSize: 20, fontWeight: \"800\", marginTop: 6, letterSpacing: -0.5 },
  miniSub: { color: Colors.textTertiary, fontSize: 11, marginTop: 4 },
  salaryCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: 18,
    borderWidth: 1, borderColor: Colors.border, marginTop: 12,
  },
  salaryHeader: { flexDirection: \"row\", alignItems: \"center\", gap: 8 },
  salaryTitle: { color: Colors.textSecondary, fontSize: 13, fontWeight: \"600\" },
  salaryRow: { flexDirection: \"row\", alignItems: \"center\", marginTop: 10 },
  salaryBigNum: { color: Colors.accentSecondary, fontSize: 36, fontWeight: \"800\", letterSpacing: -1 },
  salarySub: { color: Colors.textSecondary, fontSize: 12, marginTop: -2 },
  divider: { width: 1, height: 40, backgroundColor: Colors.border, marginHorizontal: 14 },
  salaryHint: { color: Colors.textSecondary, fontSize: 12 },
  salaryAmount: { fontSize: 22, fontWeight: \"700\", marginTop: 4, letterSpacing: -0.5 },
  forecastBtn: { flexDirection: \"row\", alignItems: \"center\", gap: 6, marginTop: 14, alignSelf: \"flex-start\" },
  forecastBtnText: { color: Colors.accent, fontSize: 13, fontWeight: \"600\" },
  addBtn: {
    flexDirection: \"row\", alignItems: \"center\", justifyContent: \"center\", gap: 8,
    backgroundColor: Colors.accent, borderRadius: Radius.lg, paddingVertical: 16, marginTop: 16,
  },
  addBtnText: { color: Colors.bg, fontSize: 16, fontWeight: \"700\" },
  sectionTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: \"700\", marginTop: 24, marginBottom: 12 },
  quickItem: { alignItems: \"center\", gap: 8, width: 70 },
  quickIcon: { width: 56, height: 56, borderRadius: 18, alignItems: \"center\", justifyContent: \"center\" },
  quickLabel: { color: Colors.textSecondary, fontSize: 12, fontWeight: \"500\" },
  aiCard: {
    flexDirection: \"row\", gap: 14,
    backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: 18, marginTop: 20,
    borderWidth: 1, borderColor: \"rgba(0,255,163,0.3)\",
  },
  aiIconWrap: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: \"rgba(0,255,163,0.15)\",
    alignItems: \"center\", justifyContent: \"center\",
  },
  aiTitle: { color: Colors.textPrimary, fontSize: 14, fontWeight: \"700\" },
  aiText: { color: Colors.textSecondary, fontSize: 13, marginTop: 4, lineHeight: 18 },
  aiCta: { color: Colors.accent, fontSize: 12, fontWeight: \"600\", marginTop: 8 },
  listCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: 6,
    borderWidth: 1, borderColor: Colors.border,
  },
  listRow: { flexDirection: \"row\", alignItems: \"center\", gap: 12, padding: 12 },
  listRowBorder: { borderTopWidth: 1, borderTopColor: Colors.border },
  listIcon: { width: 40, height: 40, borderRadius: 12, alignItems: \"center\", justifyContent: \"center\" },
  listName: { color: Colors.textPrimary, fontSize: 14, fontWeight: \"600\" },
  listSub: { color: Colors.textTertiary, fontSize: 12, marginTop: 2 },
  listAmount: { color: Colors.textPrimary, fontSize: 14, fontWeight: \"700\" },
  navGrid: { flexDirection: \"row\", flexWrap: \"wrap\", gap: 10, marginTop: 20 },
  navItem: {
    width: \"31.5%\", backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: 16, alignItems: \"center\", gap: 8, borderWidth: 1, borderColor: Colors.border,
  },
  navIcon: { width: 40, height: 40, borderRadius: 12, alignItems: \"center\", justifyContent: \"center\" },
  navText: { color: Colors.textPrimary, fontSize: 12, fontWeight: \"600\" },
});
"