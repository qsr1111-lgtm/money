"import { useCallback, useState } from \"react\";
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from \"react-native\";
import { useFocusEffect } from \"expo-router\";
import { SafeAreaView } from \"react-native-safe-area-context\";
import { Ionicons } from \"@expo/vector-icons\";
import { Colors, Radius, formatMoney } from \"../../src/theme\";
import api from \"../../src/api\";
import { useAuth } from \"../../src/auth\";
import { DonutChart, CircularProgress } from \"../../src/charts\";

export default function Analytics() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const r = await api.get(\"/analytics\");
      setData(r.data);
    } catch {}
    setLoading(false);
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  const currency = user?.currency || \"RUB\";

  if (loading || !data) {
    return (
      <SafeAreaView style={styles.container} edges={[\"top\"]}>
        <View style={{ flex: 1, alignItems: \"center\", justifyContent: \"center\" }}>
          <ActivityIndicator color={Colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  const donutData = (data.categories || []).slice(0, 8).map((c: any) => ({ value: c.total, color: c.color }));
  const healthColor =
    data.health_score >= 80 ? Colors.success :
    data.health_score >= 60 ? Colors.accent :
    data.health_score >= 40 ? Colors.warning : Colors.danger;

  return (
    <SafeAreaView style={styles.container} edges={[\"top\"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Аналитика</Text>
        <Text style={styles.subtitle}>Последние 30 дней</Text>

        {/* Health score */}
        <View style={styles.healthCard} testID=\"health-card\">
          <View style={{ alignItems: \"center\" }}>
            <CircularProgress size={140} strokeWidth={12} progress={data.health_score / 100} color={healthColor}>
              <Text style={[styles.healthScore, { color: healthColor }]}>{data.health_score}</Text>
              <Text style={styles.healthSub}>из 100</Text>
            </CircularProgress>
          </View>
          <View style={{ flex: 1, marginLeft: 16 }}>
            <Text style={styles.healthTitle}>Финансовое здоровье</Text>
            <Text style={[styles.healthStatus, { color: healthColor }]}>{data.health_status}</Text>
            <Text style={styles.healthDesc}>
              Учитывается доля кредитов, подушка безопасности, перерасход и подписки.
            </Text>
          </View>
        </View>

        {/* Income/Expense */}
        <View style={styles.row2}>
          <View style={[styles.miniCard, { flex: 1 }]}>
            <View style={[styles.miniIcon, { backgroundColor: \"rgba(16,185,129,0.2)\" }]}>
              <Ionicons name=\"arrow-up\" size={16} color={Colors.success} />
            </View>
            <Text style={styles.miniLabel}>Доход</Text>
            <Text style={[styles.miniAmount, { color: Colors.success }]} testID=\"analytics-income\">{formatMoney(data.income, currency)}</Text>
          </View>
          <View style={[styles.miniCard, { flex: 1 }]}>
            <View style={[styles.miniIcon, { backgroundColor: \"rgba(239,68,68,0.2)\" }]}>
              <Ionicons name=\"arrow-down\" size={16} color={Colors.danger} />
            </View>
            <Text style={styles.miniLabel}>Расход</Text>
            <Text style={[styles.miniAmount, { color: Colors.danger }]} testID=\"analytics-expense\">{formatMoney(data.expense, currency)}</Text>
          </View>
        </View>

        <View style={[styles.miniCard, { marginTop: 10 }]}>
          <Text style={styles.miniLabel}>Чистый остаток</Text>
          <Text style={[styles.miniAmount, { color: data.net >= 0 ? Colors.accent : Colors.danger }]}>{formatMoney(data.net, currency)}</Text>
          <Text style={styles.compareLine}>
            Расходы {data.expense_change_pct >= 0 ? \"↑\" : \"↓\"} {Math.abs(data.expense_change_pct)}% к прошлому месяцу
          </Text>
        </View>

        {/* Donut */}
        {donutData.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Расходы по категориям</Text>
            <View style={styles.donutCard}>
              <View style={{ alignItems: \"center\" }}>
                <DonutChart data={donutData} size={180} strokeWidth={28} />
              </View>
              <View style={{ marginTop: 16, gap: 10 }}>
                {data.categories.slice(0, 8).map((c: any) => (
                  <View key={c.category_id || c.name} style={styles.catRow}>
                    <View style={[styles.catDot, { backgroundColor: c.color }]} />
                    <Text style={styles.catName}>{c.name}</Text>
                    <Text style={styles.catPct}>{c.percent}%</Text>
                    <Text style={styles.catAmount}>{formatMoney(c.total, currency)}</Text>
                  </View>
                ))}
              </View>
            </View>
          </>
        )}

        {/* Burden */}
        <Text style={styles.sectionTitle}>Финансовая нагрузка</Text>
        <View style={styles.burdenCard}>
          <View style={styles.burdenRow}>
            <Text style={styles.burdenLabel}>Кредиты от дохода</Text>
            <Text style={styles.burdenValue}>{data.loan_burden_pct}%</Text>
          </View>
          <View style={styles.barBg}>
            <View style={[styles.barFill, { width: `${Math.min(100, data.loan_burden_pct)}%`, backgroundColor: data.loan_burden_pct > 40 ? Colors.danger : Colors.accent }]} />
          </View>
          <View style={[styles.burdenRow, { marginTop: 16 }]}>
            <Text style={styles.burdenLabel}>Подписки от дохода</Text>
            <Text style={styles.burdenValue}>{data.subs_burden_pct}%</Text>
          </View>
          <View style={styles.barBg}>
            <View style={[styles.barFill, { width: `${Math.min(100, data.subs_burden_pct)}%`, backgroundColor: \"#A855F7\" }]} />
          </View>
          <View style={styles.burdenStats}>
            <View style={{ flex: 1 }}>
              <Text style={styles.burdenSubL}>Кредиты в мес.</Text>
              <Text style={styles.burdenSubV}>{formatMoney(data.monthly_loans, currency)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.burdenSubL}>Подписки в мес.</Text>
              <Text style={styles.burdenSubV}>{formatMoney(data.monthly_subs, currency)}</Text>
            </View>
          </View>
        </View>
        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scroll: { padding: 20, paddingBottom: 30 },
  title: { color: Colors.textPrimary, fontSize: 26, fontWeight: \"800\", letterSpacing: -0.5 },
  subtitle: { color: Colors.textSecondary, fontSize: 13, marginTop: 4, marginBottom: 18 },
  healthCard: {
    flexDirection: \"row\", alignItems: \"center\",
    backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: 20,
    borderWidth: 1, borderColor: Colors.border,
  },
  healthScore: { fontSize: 36, fontWeight: \"800\", letterSpacing: -1 },
  healthSub: { color: Colors.textSecondary, fontSize: 11, marginTop: -4 },
  healthTitle: { color: Colors.textSecondary, fontSize: 12, fontWeight: \"600\" },
  healthStatus: { fontSize: 20, fontWeight: \"800\", marginTop: 4 },
  healthDesc: { color: Colors.textTertiary, fontSize: 12, marginTop: 8, lineHeight: 17 },
  row2: { flexDirection: \"row\", gap: 10, marginTop: 16 },
  miniCard: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: 16, borderWidth: 1, borderColor: Colors.border },
  miniIcon: { width: 28, height: 28, borderRadius: 10, alignItems: \"center\", justifyContent: \"center\" },
  miniLabel: { color: Colors.textSecondary, fontSize: 12, marginTop: 10 },
  miniAmount: { fontSize: 20, fontWeight: \"800\", marginTop: 4, letterSpacing: -0.5 },
  compareLine: { color: Colors.textTertiary, fontSize: 12, marginTop: 6 },
  sectionTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: \"700\", marginTop: 24, marginBottom: 12 },
  donutCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: 20, borderWidth: 1, borderColor: Colors.border },
  catRow: { flexDirection: \"row\", alignItems: \"center\", gap: 10 },
  catDot: { width: 10, height: 10, borderRadius: 5 },
  catName: { flex: 1, color: Colors.textPrimary, fontSize: 13, fontWeight: \"500\" },
  catPct: { color: Colors.textSecondary, fontSize: 12, width: 50, textAlign: \"right\" },
  catAmount: { color: Colors.textPrimary, fontSize: 13, fontWeight: \"700\", width: 100, textAlign: \"right\" },
  burdenCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: 20, borderWidth: 1, borderColor: Colors.border },
  burdenRow: { flexDirection: \"row\", justifyContent: \"space-between\", marginBottom: 8 },
  burdenLabel: { color: Colors.textSecondary, fontSize: 13 },
  burdenValue: { color: Colors.textPrimary, fontSize: 14, fontWeight: \"700\" },
  barBg: { height: 8, backgroundColor: \"rgba(255,255,255,0.07)\", borderRadius: 4, overflow: \"hidden\" },
  barFill: { height: \"100%\", borderRadius: 4 },
  burdenStats: { flexDirection: \"row\", gap: 14, marginTop: 16 },
  burdenSubL: { color: Colors.textSecondary, fontSize: 11 },
  burdenSubV: { color: Colors.textPrimary, fontSize: 16, fontWeight: \"700\", marginTop: 4 },
});
"