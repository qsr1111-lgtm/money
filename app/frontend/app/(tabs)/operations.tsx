"import { useCallback, useState } from \"react\";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert,
} from \"react-native\";
import { useRouter, useFocusEffect } from \"expo-router\";
import { SafeAreaView } from \"react-native-safe-area-context\";
import { Ionicons } from \"@expo/vector-icons\";
import { Colors, Radius, formatMoney } from \"../../src/theme\";
import api from \"../../src/api\";
import { useAuth } from \"../../src/auth\";

export default function Operations() {
  const router = useRouter();
  const { user } = useAuth();
  const [txs, setTxs] = useState<any[]>([]);
  const [cats, setCats] = useState<any[]>([]);
  const [accs, setAccs] = useState<any[]>([]);
  const [filter, setFilter] = useState<\"all\" | \"income\" | \"expense\">(\"all\");
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const [t, c, a] = await Promise.all([
        api.get(\"/transactions\"),
        api.get(\"/categories\"),
        api.get(\"/accounts\"),
      ]);
      setTxs(t.data);
      setCats(c.data);
      setAccs(a.data);
    } catch {}
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  const onRefresh = async () => {
    setRefreshing(true); await load(); setRefreshing(false);
  };

  const delTx = (id: string) => {
    Alert.alert(\"Удалить операцию?\", \"Действие необратимо\", [
      { text: \"Отмена\" },
      { text: \"Удалить\", style: \"destructive\", onPress: async () => {
        await api.delete(`/transactions/${id}`);
        load();
      } },
    ]);
  };

  const catMap = Object.fromEntries(cats.map((c) => [c.id, c]));
  const accMap = Object.fromEntries(accs.map((a) => [a.id, a]));
  const filtered = filter === \"all\" ? txs : txs.filter((t) => t.type === filter);
  const currency = user?.currency || \"RUB\";

  // Group by date
  const groups: { [k: string]: any[] } = {};
  for (const t of filtered) {
    const d = (t.date || \"\").slice(0, 10);
    if (!groups[d]) groups[d] = [];
    groups[d].push(t);
  }
  const sortedDays = Object.keys(groups).sort().reverse();

  return (
    <SafeAreaView style={styles.container} edges={[\"top\"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Операции</Text>
        <TouchableOpacity testID=\"op-add\" style={styles.addBtn} onPress={() => router.push(\"/add-transaction\")}>
          <Ionicons name=\"add\" size={24} color={Colors.bg} />
        </TouchableOpacity>
      </View>

      <View style={styles.filters}>
        {[
          { k: \"all\", l: \"Все\" },
          { k: \"income\", l: \"Доходы\" },
          { k: \"expense\", l: \"Расходы\" },
        ].map((f) => (
          <TouchableOpacity
            key={f.k}
            testID={`filter-${f.k}`}
            style={[styles.filterChip, filter === f.k && styles.filterChipActive]}
            onPress={() => setFilter(f.k as any)}
          >
            <Text style={[styles.filterText, filter === f.k && styles.filterTextActive]}>{f.l}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
      >
        {sortedDays.length === 0 && (
          <View style={styles.empty}>
            <Ionicons name=\"receipt-outline\" size={48} color={Colors.textTertiary} />
            <Text style={styles.emptyText}>Нет операций</Text>
            <Text style={styles.emptySub}>Нажми + чтобы добавить первую</Text>
          </View>
        )}
        {sortedDays.map((day) => (
          <View key={day} style={{ marginBottom: 8 }}>
            <Text style={styles.dayLabel}>{day}</Text>
            <View style={styles.dayCard}>
              {groups[day].map((t, i) => {
                const cat = catMap[t.category_id];
                const acc = accMap[t.account_id];
                const isIncome = t.type === \"income\";
                const isTransfer = t.type === \"transfer\";
                return (
                  <TouchableOpacity
                    key={t.id}
                    testID={`tx-${t.id}`}
                    onLongPress={() => delTx(t.id)}
                    style={[styles.txRow, i > 0 && styles.txRowBorder]}
                  >
                    <View style={[styles.txIcon, { backgroundColor: (cat?.color || Colors.textTertiary) + \"30\" }]}>
                      <Ionicons name={(cat?.icon || \"ellipsis-horizontal\") as any} size={18} color={cat?.color || Colors.textTertiary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.txName} numberOfLines={1}>{t.note || cat?.name || \"Операция\"}</Text>
                      <Text style={styles.txSub}>{cat?.name || (isTransfer ? \"Перевод\" : \"\")} · {acc?.name || \"\"}</Text>
                    </View>
                    <Text style={[styles.txAmount, { color: isIncome ? Colors.success : isTransfer ? Colors.info : Colors.textPrimary }]}>
                      {isIncome ? \"+\" : isTransfer ? \"\" : \"-\"}{formatMoney(t.amount, currency).replace(\"-\", \"\")}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: \"row\", alignItems: \"center\", justifyContent: \"space-between\", padding: 20, paddingBottom: 8 },
  title: { color: Colors.textPrimary, fontSize: 26, fontWeight: \"800\", letterSpacing: -0.5 },
  addBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.accent,
    alignItems: \"center\", justifyContent: \"center\",
  },
  filters: { flexDirection: \"row\", gap: 8, paddingHorizontal: 20, marginBottom: 8 },
  filterChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
  },
  filterChipActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  filterText: { color: Colors.textSecondary, fontSize: 13, fontWeight: \"600\" },
  filterTextActive: { color: Colors.bg },
  scroll: { padding: 20, paddingBottom: 30 },
  empty: { alignItems: \"center\", paddingTop: 60, gap: 8 },
  emptyText: { color: Colors.textPrimary, fontSize: 16, fontWeight: \"600\", marginTop: 12 },
  emptySub: { color: Colors.textSecondary, fontSize: 13 },
  dayLabel: { color: Colors.textSecondary, fontSize: 12, fontWeight: \"600\", marginBottom: 8, marginLeft: 4, marginTop: 8 },
  dayCard: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: 6, borderWidth: 1, borderColor: Colors.border },
  txRow: { flexDirection: \"row\", alignItems: \"center\", gap: 12, padding: 12 },
  txRowBorder: { borderTopWidth: 1, borderTopColor: Colors.border },
  txIcon: { width: 40, height: 40, borderRadius: 12, alignItems: \"center\", justifyContent: \"center\" },
  txName: { color: Colors.textPrimary, fontSize: 14, fontWeight: \"600\" },
  txSub: { color: Colors.textTertiary, fontSize: 12, marginTop: 2 },
  txAmount: { fontSize: 14, fontWeight: \"700\" },
});
"