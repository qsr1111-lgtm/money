"import { useCallback, useState } from \"react\";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from \"react-native\";
import { useRouter, useFocusEffect } from \"expo-router\";
import { SafeAreaView } from \"react-native-safe-area-context\";
import { Ionicons } from \"@expo/vector-icons\";
import { Colors, Radius, formatMoney } from \"../src/theme\";
import api from \"../src/api\";
import { useAuth } from \"../src/auth\";
import { MiniLineChart } from \"../src/charts\";

export default function Forecast() {
  const router = useRouter();
  const { user } = useAuth();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = async (d: number) => {
    setLoading(true);
    try {
      const r = await api.get(`/forecast?days=${d}`);
      setData(r.data);
    } catch {}
    setLoading(false);
  };
  useFocusEffect(useCallback(() => { load(days); }, [days]));

  const currency = user?.currency || \"RUB\";

  return (
    <SafeAreaView style={styles.container} edges={[\"top\"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name=\"arrow-back\" size={24} color={Colors.textPrimary} /></TouchableOpacity>
        <Text style={styles.title}>Прогноз баланса</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.tabs}>
        {[7, 14, 30].map((d) => (
          <TouchableOpacity key={d} testID={`forecast-${d}`} style={[styles.tab, days === d && styles.tabActive]} onPress={() => setDays(d)}>
            <Text style={[styles.tabText, days === d && styles.tabTextActive]}>{d} дней</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {loading || !data ? (
          <ActivityIndicator color={Colors.accent} />
        ) : (
          <>
            <View style={styles.endCard}>
              <Text style={styles.endLabel}>Прогноз через {days} дней</Text>
              <Text style={[styles.endAmount, { color: data.end_balance >= 0 ? Colors.accent : Colors.danger }]}>
                {formatMoney(data.end_balance, currency)}
              </Text>
              <View style={{ marginTop: 12 }}>
                <MiniLineChart data={data.points.map((p: any) => p.balance)} width={300} height={100} color={data.end_balance >= 0 ? Colors.accent : Colors.danger} />
              </View>
            </View>

            {data.cashgap_date && (
              <View style={styles.warnCard} testID=\"cashgap-warning\">
                <Ionicons name=\"warning\" size={22} color={Colors.danger} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.warnTitle}>Кассовый разрыв!</Text>
                  <Text style={styles.warnText}>Баланс уйдёт в минус {data.cashgap_date}. Снизь расходы или попроси у AI план.</Text>
                </View>
              </View>
            )}

            <Text style={styles.sectionTitle}>День за днём</Text>
            <View style={styles.list}>
              {data.points.slice(0, 14).map((p: any, i: number) => (
                <View key={p.date} style={[styles.row, i > 0 && styles.rowBorder]}>
                  <Text style={styles.dateText}>{p.date}</Text>
                  <Text style={[styles.balText, { color: p.balance >= 0 ? Colors.textPrimary : Colors.danger }]}>
                    {formatMoney(p.balance, currency)}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: \"row\", alignItems: \"center\", justifyContent: \"space-between\", padding: 16 },
  title: { color: Colors.textPrimary, fontSize: 18, fontWeight: \"700\" },
  tabs: { flexDirection: \"row\", gap: 8, paddingHorizontal: 20, marginBottom: 4 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: Colors.surface, alignItems: \"center\", borderWidth: 1, borderColor: Colors.border },
  tabActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  tabText: { color: Colors.textSecondary, fontSize: 13, fontWeight: \"600\" },
  tabTextActive: { color: Colors.bg },
  scroll: { padding: 20, paddingTop: 16 },
  endCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: 22, borderWidth: 1, borderColor: Colors.border },
  endLabel: { color: Colors.textSecondary, fontSize: 13 },
  endAmount: { fontSize: 36, fontWeight: \"800\", marginTop: 6, letterSpacing: -1 },
  warnCard: { flexDirection: \"row\", padding: 16, marginTop: 16, borderRadius: Radius.lg, backgroundColor: \"rgba(239,68,68,0.1)\", borderWidth: 1, borderColor: Colors.danger },
  warnTitle: { color: Colors.danger, fontSize: 14, fontWeight: \"700\" },
  warnText: { color: Colors.textSecondary, fontSize: 12, marginTop: 4, lineHeight: 17 },
  sectionTitle: { color: Colors.textPrimary, fontSize: 16, fontWeight: \"700\", marginTop: 24, marginBottom: 10 },
  list: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: 4, borderWidth: 1, borderColor: Colors.border },
  row: { flexDirection: \"row\", justifyContent: \"space-between\", padding: 12 },
  rowBorder: { borderTopWidth: 1, borderTopColor: Colors.border },
  dateText: { color: Colors.textSecondary, fontSize: 13 },
  balText: { fontSize: 14, fontWeight: \"700\" },
});
"