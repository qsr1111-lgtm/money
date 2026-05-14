"import { useCallback, useState } from \"react\";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Modal, TextInput } from \"react-native\";
import { useRouter, useFocusEffect } from \"expo-router\";
import { SafeAreaView } from \"react-native-safe-area-context\";
import { Ionicons } from \"@expo/vector-icons\";
import { Colors, Radius, formatMoney } from \"../src/theme\";
import api from \"../src/api\";
import { useAuth } from \"../src/auth\";

export default function Budgets() {
  const router = useRouter();
  const { user } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [cats, setCats] = useState<any[]>([]);
  const [spent, setSpent] = useState<{ [k: string]: number }>({});
  const [modal, setModal] = useState(false);
  const [catId, setCatId] = useState<string | null>(null);
  const [limit, setLimit] = useState(\"\");

  const load = async () => {
    const [b, c, a] = await Promise.all([
      api.get(\"/budgets\"), api.get(\"/categories\"), api.get(\"/analytics\"),
    ]);
    setItems(b.data); setCats(c.data);
    const m: any = {};
    for (const cat of a.data.categories || []) m[cat.category_id] = cat.total;
    setSpent(m);
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  const save = async () => {
    if (!catId || !parseFloat(limit)) return;
    await api.post(\"/budgets\", { category_id: catId, period: \"monthly\", limit_amount: parseFloat(limit) });
    setModal(false); setLimit(\"\"); setCatId(null);
    load();
  };

  const del = (id: string) => {
    Alert.alert(\"Удалить?\", \"\", [{ text: \"Отмена\" }, { text: \"Удалить\", style: \"destructive\", onPress: async () => { await api.delete(`/budgets/${id}`); load(); } }]);
  };

  const currency = user?.currency || \"RUB\";
  const catMap = Object.fromEntries(cats.map((c) => [c.id, c]));

  return (
    <SafeAreaView style={styles.container} edges={[\"top\"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name=\"arrow-back\" size={24} color={Colors.textPrimary} /></TouchableOpacity>
        <Text style={styles.title}>Бюджеты</Text>
        <TouchableOpacity testID=\"add-budget\" style={styles.addBtn} onPress={() => setModal(true)}>
          <Ionicons name=\"add\" size={22} color={Colors.bg} />
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        {items.length === 0 && (
          <View style={styles.empty}>
            <Ionicons name=\"stats-chart\" size={48} color={Colors.textTertiary} />
            <Text style={styles.emptyText}>Поставь лимит на категорию — я предупрежу о превышении</Text>
          </View>
        )}
        {items.map((b) => {
          const cat = catMap[b.category_id];
          const sp = spent[b.category_id] || 0;
          const pct = Math.min(100, (sp / b.limit_amount) * 100);
          const over = sp > b.limit_amount;
          return (
            <TouchableOpacity key={b.id} style={styles.card} onLongPress={() => del(b.id)}>
              <View style={styles.cardRow}>
                <View style={[styles.iconWrap, { backgroundColor: (cat?.color || \"#10B981\") + \"20\" }]}>
                  <Ionicons name={(cat?.icon || \"tag\") as any} size={20} color={cat?.color || \"#10B981\"} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{cat?.name || \"Категория\"}</Text>
                  <Text style={styles.itemSub}>{formatMoney(sp, currency)} из {formatMoney(b.limit_amount, currency)}</Text>
                </View>
                <Text style={[styles.pct, { color: over ? Colors.danger : Colors.accent }]}>{Math.round(pct)}%</Text>
              </View>
              <View style={styles.barBg}>
                <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: over ? Colors.danger : Colors.accent }]} />
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Modal visible={modal} transparent animationType=\"slide\" onRequestClose={() => setModal(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Новый бюджет</Text>
            <Text style={styles.label}>Категория</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {cats.filter((c) => c.type === \"expense\").map((c) => (
                <TouchableOpacity key={c.id} style={[styles.catPill, catId === c.id && { borderColor: c.color, backgroundColor: c.color + \"30\" }]} onPress={() => setCatId(c.id)}>
                  <Ionicons name={c.icon} size={14} color={c.color} />
                  <Text style={styles.catText}>{c.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Text style={styles.label}>Месячный лимит</Text>
            <TextInput style={styles.input} placeholder=\"10000\" placeholderTextColor={Colors.textTertiary} keyboardType=\"decimal-pad\" value={limit} onChangeText={setLimit} />
            <TouchableOpacity testID=\"save-budget\" style={styles.saveBtn} onPress={save}>
              <Text style={styles.saveText}>Сохранить</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setModal(false)} style={{ alignSelf: \"center\", marginTop: 12 }}>
              <Text style={{ color: Colors.textSecondary }}>Отмена</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: \"row\", alignItems: \"center\", justifyContent: \"space-between\", padding: 16 },
  title: { color: Colors.textPrimary, fontSize: 19, fontWeight: \"800\", flex: 1, marginLeft: 12 },
  addBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.accent, alignItems: \"center\", justifyContent: \"center\" },
  scroll: { padding: 20, gap: 10 },
  empty: { alignItems: \"center\", paddingTop: 80, gap: 12 },
  emptyText: { color: Colors.textSecondary, fontSize: 14, textAlign: \"center\", paddingHorizontal: 40 },
  card: { padding: 16, backgroundColor: Colors.surface, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, marginBottom: 10 },
  cardRow: { flexDirection: \"row\", alignItems: \"center\", gap: 12 },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: \"center\", justifyContent: \"center\" },
  itemTitle: { color: Colors.textPrimary, fontSize: 15, fontWeight: \"700\" },
  itemSub: { color: Colors.textSecondary, fontSize: 12, marginTop: 2 },
  pct: { fontSize: 16, fontWeight: \"800\" },
  barBg: { height: 6, backgroundColor: \"rgba(255,255,255,0.06)\", borderRadius: 3, marginTop: 10, overflow: \"hidden\" },
  barFill: { height: \"100%\", borderRadius: 3 },
  modalBg: { flex: 1, backgroundColor: \"rgba(0,0,0,0.75)\", justifyContent: \"flex-end\" },
  modalCard: { backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 30 },
  modalTitle: { color: Colors.textPrimary, fontSize: 18, fontWeight: \"700\" },
  label: { color: Colors.textSecondary, fontSize: 12, marginTop: 16, marginBottom: 8 },
  input: { backgroundColor: Colors.bg, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13, color: Colors.textPrimary, fontSize: 15, borderWidth: 1, borderColor: Colors.border },
  catPill: { flexDirection: \"row\", alignItems: \"center\", gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, backgroundColor: Colors.bg, borderWidth: 1, borderColor: Colors.border },
  catText: { color: Colors.textPrimary, fontSize: 12, fontWeight: \"600\" },
  saveBtn: { backgroundColor: Colors.accent, borderRadius: 14, paddingVertical: 14, alignItems: \"center\", marginTop: 20 },
  saveText: { color: Colors.bg, fontSize: 15, fontWeight: \"700\" },
});
"