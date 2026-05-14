"import { useEffect, useState } from \"react\";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert,
  KeyboardAvoidingView, Platform,
} from \"react-native\";
import { useRouter, useLocalSearchParams } from \"expo-router\";
import { SafeAreaView } from \"react-native-safe-area-context\";
import { Ionicons } from \"@expo/vector-icons\";
import { Colors, Radius } from \"../src/theme\";
import api from \"../src/api\";

export default function AddTransaction() {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string }>();
  const [type, setType] = useState<\"expense\" | \"income\" | \"transfer\">((params.type as any) || \"expense\");
  const [amount, setAmount] = useState(\"\");
  const [note, setNote] = useState(\"\");
  const [smartText, setSmartText] = useState(\"\");
  const [cats, setCats] = useState<any[]>([]);
  const [accs, setAccs] = useState<any[]>([]);
  const [catId, setCatId] = useState<string | null>(null);
  const [accId, setAccId] = useState<string | null>(null);
  const [toAccId, setToAccId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const [c, a] = await Promise.all([api.get(\"/categories\"), api.get(\"/accounts\")]);
      setCats(c.data);
      setAccs(a.data);
      if (a.data[0]) setAccId(a.data[0].id);
      if (a.data[1]) setToAccId(a.data[1].id);
      const filtered = c.data.filter((x: any) => x.type === type);
      if (filtered[0]) setCatId(filtered[0].id);
    })();
  }, []);

  useEffect(() => {
    const filtered = cats.filter((x) => x.type === type);
    if (filtered[0] && (!catId || !filtered.find((c) => c.id === catId))) setCatId(filtered[0].id);
  }, [type, cats]);

  const submitSmart = async () => {
    if (!smartText.trim()) return;
    try {
      const r = await api.post(\"/transactions/smart-parse\", { text: smartText });
      setAmount(String(r.data.amount));
      setType(r.data.type);
      if (r.data.category_id) setCatId(r.data.category_id);
      setNote(r.data.note);
      setSmartText(\"\");
    } catch {}
  };

  const submit = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { Alert.alert(\"Ошибка\", \"Введите сумму\"); return; }
    if (!accId) { Alert.alert(\"Ошибка\", \"Выберите счёт\"); return; }
    setSaving(true);
    try {
      await api.post(\"/transactions\", {
        account_id: accId,
        type,
        amount: amt,
        category_id: type !== \"transfer\" ? catId : null,
        note,
        to_account_id: type === \"transfer\" ? toAccId : null,
      });
      router.back();
    } catch (e: any) {
      Alert.alert(\"Ошибка\", e?.response?.data?.detail || \"Не удалось\");
    } finally {
      setSaving(false);
    }
  };

  const filteredCats = cats.filter((c) => c.type === type);

  return (
    <SafeAreaView style={styles.container} edges={[\"top\", \"bottom\"]}>
      <KeyboardAvoidingView behavior={Platform.OS === \"ios\" ? \"padding\" : \"height\"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} testID=\"close-add\"><Ionicons name=\"close\" size={26} color={Colors.textPrimary} /></TouchableOpacity>
          <Text style={styles.title}>Новая операция</Text>
          <View style={{ width: 26 }} />
        </View>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps=\"handled\">
          {/* Smart input */}
          <View style={styles.smartBox}>
            <View style={styles.smartHeader}>
              <Ionicons name=\"sparkles\" size={16} color={Colors.accent} />
              <Text style={styles.smartTitle}>Умный ввод</Text>
            </View>
            <View style={styles.smartRow}>
              <TextInput
                testID=\"smart-input\"
                style={styles.smartInput}
                placeholder=\"Кофе 250, Такси 780, Зарплата 120000...\"
                placeholderTextColor={Colors.textTertiary}
                value={smartText}
                onChangeText={setSmartText}
                onSubmitEditing={submitSmart}
              />
              <TouchableOpacity testID=\"smart-go\" style={styles.smartBtn} onPress={submitSmart}>
                <Ionicons name=\"flash\" size={18} color={Colors.bg} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Type tabs */}
          <View style={styles.typeRow}>
            {[
              { k: \"expense\", l: \"Расход\", c: Colors.danger },
              { k: \"income\", l: \"Доход\", c: Colors.success },
              { k: \"transfer\", l: \"Перевод\", c: Colors.info },
            ].map((t) => (
              <TouchableOpacity
                key={t.k}
                testID={`type-${t.k}`}
                style={[styles.typeChip, type === t.k && { backgroundColor: t.c + \"20\", borderColor: t.c }]}
                onPress={() => setType(t.k as any)}
              >
                <Text style={[styles.typeText, type === t.k && { color: t.c }]}>{t.l}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Amount */}
          <Text style={styles.label}>Сумма</Text>
          <TextInput
            testID=\"amount-input\"
            style={styles.amountInput}
            placeholder=\"0\"
            placeholderTextColor={Colors.textTertiary}
            keyboardType=\"decimal-pad\"
            value={amount}
            onChangeText={setAmount}
          />

          {/* Account */}
          <Text style={styles.label}>{type === \"transfer\" ? \"С счёта\" : \"Счёт\"}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {accs.map((a) => (
              <TouchableOpacity
                key={a.id}
                testID={`acc-${a.id}`}
                style={[styles.pill, accId === a.id && styles.pillActive]}
                onPress={() => setAccId(a.id)}
              >
                <Ionicons name={a.icon as any} size={14} color={accId === a.id ? Colors.bg : Colors.textPrimary} />
                <Text style={[styles.pillText, accId === a.id && { color: Colors.bg }]}>{a.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* To account for transfer */}
          {type === \"transfer\" && (
            <>
              <Text style={styles.label}>На счёт</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {accs.filter((a) => a.id !== accId).map((a) => (
                  <TouchableOpacity key={a.id} style={[styles.pill, toAccId === a.id && styles.pillActive]} onPress={() => setToAccId(a.id)}>
                    <Text style={[styles.pillText, toAccId === a.id && { color: Colors.bg }]}>{a.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}

          {/* Category */}
          {type !== \"transfer\" && (
            <>
              <Text style={styles.label}>Категория</Text>
              <View style={styles.catGrid}>
                {filteredCats.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    testID={`cat-${c.id}`}
                    style={[styles.catChip, catId === c.id && { borderColor: c.color, backgroundColor: c.color + \"20\" }]}
                    onPress={() => setCatId(c.id)}
                  >
                    <Ionicons name={c.icon as any} size={14} color={c.color} />
                    <Text style={styles.catText} numberOfLines={1}>{c.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {/* Note */}
          <Text style={styles.label}>Комментарий</Text>
          <TextInput
            testID=\"note-input\"
            style={styles.input}
            placeholder=\"Опционально\"
            placeholderTextColor={Colors.textTertiary}
            value={note}
            onChangeText={setNote}
          />

          <TouchableOpacity testID=\"submit-tx\" style={styles.submitBtn} onPress={submit} disabled={saving}>
            <Text style={styles.submitText}>{saving ? \"Сохраняем...\" : \"Сохранить\"}</Text>
          </TouchableOpacity>
          <View style={{ height: 30 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: \"row\", alignItems: \"center\", justifyContent: \"space-between\", padding: 16 },
  title: { color: Colors.textPrimary, fontSize: 17, fontWeight: \"700\" },
  scroll: { padding: 20 },
  smartBox: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: 14, borderWidth: 1, borderColor: \"rgba(0,255,163,0.3)\" },
  smartHeader: { flexDirection: \"row\", alignItems: \"center\", gap: 6, marginBottom: 8 },
  smartTitle: { color: Colors.accent, fontSize: 12, fontWeight: \"700\" },
  smartRow: { flexDirection: \"row\", gap: 8 },
  smartInput: { flex: 1, backgroundColor: Colors.bg, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, color: Colors.textPrimary, fontSize: 14 },
  smartBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Colors.accent, alignItems: \"center\", justifyContent: \"center\" },
  typeRow: { flexDirection: \"row\", gap: 8, marginTop: 18 },
  typeChip: { flex: 1, paddingVertical: 12, alignItems: \"center\", borderRadius: 14, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border },
  typeText: { color: Colors.textSecondary, fontSize: 14, fontWeight: \"600\" },
  label: { color: Colors.textSecondary, fontSize: 12, marginTop: 18, marginBottom: 8, marginLeft: 4 },
  amountInput: { backgroundColor: Colors.surface, borderRadius: Radius.md, paddingHorizontal: 18, paddingVertical: 16, color: Colors.textPrimary, fontSize: 28, fontWeight: \"800\", borderWidth: 1, borderColor: Colors.border, letterSpacing: -0.5 },
  input: { backgroundColor: Colors.surface, borderRadius: Radius.md, paddingHorizontal: 18, paddingVertical: 14, color: Colors.textPrimary, fontSize: 14, borderWidth: 1, borderColor: Colors.border },
  pill: { flexDirection: \"row\", alignItems: \"center\", gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border },
  pillActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  pillText: { color: Colors.textPrimary, fontSize: 13, fontWeight: \"600\" },
  catGrid: { flexDirection: \"row\", flexWrap: \"wrap\", gap: 8 },
  catChip: { flexDirection: \"row\", alignItems: \"center\", gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, maxWidth: \"48%\" },
  catText: { color: Colors.textPrimary, fontSize: 12, fontWeight: \"600\" },
  submitBtn: { backgroundColor: Colors.accent, borderRadius: Radius.md, paddingVertical: 16, alignItems: \"center\", marginTop: 28 },
  submitText: { color: Colors.bg, fontSize: 16, fontWeight: \"700\" },
});
"