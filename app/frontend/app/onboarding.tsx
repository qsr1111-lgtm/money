"import { useState } from \"react\";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, KeyboardAvoidingView, Platform, Alert,
} from \"react-native\";
import { useRouter } from \"expo-router\";
import { SafeAreaView } from \"react-native-safe-area-context\";
import { Ionicons } from \"@expo/vector-icons\";
import { Colors, Radius, CURRENCIES } from \"../src/theme\";
import api from \"../src/api\";
import { useAuth } from \"../src/auth\";

const GOALS = [
  { key: \"avoid_minus\", label: \"Перестать уходить в минус\", icon: \"trending-down\" },
  { key: \"close_loans\", label: \"Закрыть кредиты\", icon: \"card\" },
  { key: \"save\", label: \"Накопить\", icon: \"wallet\" },
  { key: \"understand\", label: \"Понять расходы\", icon: \"analytics\" },
  { key: \"family\", label: \"Контролировать семью\", icon: \"people\" },
  { key: \"all_in_one\", label: \"Вести всё в одном месте\", icon: \"albums\" },
];

const ACCOUNT_TYPES = [
  { key: \"personal\", label: \"Только личные\", icon: \"person\" },
  { key: \"family\", label: \"Семья\", icon: \"people\" },
  { key: \"business\", label: \"Личные + бизнес\", icon: \"briefcase\" },
];

export default function Onboarding() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [step, setStep] = useState(0);
  const [currency, setCurrency] = useState(\"RUB\");
  const [accountType, setAccountType] = useState(\"personal\");
  const [balance, setBalance] = useState(\"\");
  const [salary, setSalary] = useState(\"\");
  const [salaryDay, setSalaryDay] = useState(\"5\");
  const [goal, setGoal] = useState(\"understand\");
  const [saving, setSaving] = useState(false);

  const next = () => setStep((s) => Math.min(s + 1, 4));
  const back = () => setStep((s) => Math.max(s - 1, 0));

  const finish = async () => {
    setSaving(true);
    try {
      await api.post(\"/onboarding/complete\", {
        currency,
        initial_balance: parseFloat(balance) || 0,
        salary_day: parseInt(salaryDay, 10) || 5,
        salary_amount: parseFloat(salary) || 0,
        account_type: accountType,
        financial_goal: goal,
        seed_demo: true,
      });
      await refresh();
      router.replace(\"/(tabs)\");
    } catch (e: any) {
      Alert.alert(\"Ошибка\", e?.response?.data?.detail || \"Не удалось завершить\");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={[\"top\", \"bottom\"]}>
      <KeyboardAvoidingView behavior={Platform.OS === \"ios\" ? \"padding\" : \"height\"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <View style={styles.progressBar}>
            {[0, 1, 2, 3, 4].map((i) => (
              <View key={i} style={[styles.dot, i <= step && styles.dotActive]} />
            ))}
          </View>
          <Text style={styles.stepLabel}>Шаг {step + 1} из 5</Text>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps=\"handled\">
          {step === 0 && (
            <>
              <Text style={styles.title}>Привет! 👋</Text>
              <Text style={styles.desc}>Я помогу тебе понять, куда уходят деньги, и не уходить в минус. Давай настроим за 1 минуту.</Text>
              <View style={styles.featureList}>
                {[
                  { i: \"flash\", t: \"Дневной безопасный лимит\" },
                  { i: \"trending-up\", t: \"Прогноз до зарплаты\" },
                  { i: \"sparkles\", t: \"AI-советник\" },
                  { i: \"shield-checkmark\", t: \"Финансовое здоровье 0–100\" },
                ].map((f) => (
                  <View key={f.i} style={styles.featureRow}>
                    <Ionicons name={f.i as any} size={20} color={Colors.accent} />
                    <Text style={styles.featureText}>{f.t}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {step === 1 && (
            <>
              <Text style={styles.title}>Выберите валюту</Text>
              <Text style={styles.desc}>В этой валюте будут отображаться все суммы</Text>
              <View style={{ marginTop: 16, gap: 10 }}>
                {CURRENCIES.map((c) => (
                  <TouchableOpacity
                    key={c.code}
                    testID={`currency-${c.code}`}
                    style={[styles.selectItem, currency === c.code && styles.selectItemActive]}
                    onPress={() => setCurrency(c.code)}
                  >
                    <Text style={styles.currencySym}>{c.symbol}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.selectText}>{c.name}</Text>
                      <Text style={styles.selectSub}>{c.code}</Text>
                    </View>
                    {currency === c.code && <Ionicons name=\"checkmark-circle\" size={22} color={Colors.accent} />}
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.title}>Как ведёте учёт?</Text>
              <Text style={styles.desc}>Можно изменить в любой момент</Text>
              <View style={{ marginTop: 16, gap: 10 }}>
                {ACCOUNT_TYPES.map((t) => (
                  <TouchableOpacity
                    key={t.key}
                    testID={`acctype-${t.key}`}
                    style={[styles.selectItem, accountType === t.key && styles.selectItemActive]}
                    onPress={() => setAccountType(t.key)}
                  >
                    <Ionicons name={t.icon as any} size={22} color={accountType === t.key ? Colors.accent : Colors.textSecondary} />
                    <Text style={[styles.selectText, { flex: 1, marginLeft: 12 }]}>{t.label}</Text>
                    {accountType === t.key && <Ionicons name=\"checkmark-circle\" size={22} color={Colors.accent} />}
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {step === 3 && (
            <>
              <Text style={styles.title}>Финансы</Text>
              <Text style={styles.desc}>Текущий баланс на всех картах и наличными</Text>
              <Text style={styles.label}>Текущий баланс</Text>
              <TextInput
                testID=\"onb-balance\"
                style={styles.input}
                placeholder=\"50000\"
                placeholderTextColor={Colors.textTertiary}
                keyboardType=\"decimal-pad\"
                value={balance}
                onChangeText={setBalance}
              />
              <Text style={styles.label}>Зарплата (ежемесячно)</Text>
              <TextInput
                testID=\"onb-salary\"
                style={styles.input}
                placeholder=\"120000\"
                placeholderTextColor={Colors.textTertiary}
                keyboardType=\"decimal-pad\"
                value={salary}
                onChangeText={setSalary}
              />
              <Text style={styles.label}>День зарплаты (1–28)</Text>
              <TextInput
                testID=\"onb-salary-day\"
                style={styles.input}
                placeholder=\"5\"
                placeholderTextColor={Colors.textTertiary}
                keyboardType=\"number-pad\"
                value={salaryDay}
                onChangeText={setSalaryDay}
              />
            </>
          )}

          {step === 4 && (
            <>
              <Text style={styles.title}>Главная цель</Text>
              <Text style={styles.desc}>Так я буду давать тебе советы под твой запрос</Text>
              <View style={{ marginTop: 16, gap: 10 }}>
                {GOALS.map((g) => (
                  <TouchableOpacity
                    key={g.key}
                    testID={`goal-${g.key}`}
                    style={[styles.selectItem, goal === g.key && styles.selectItemActive]}
                    onPress={() => setGoal(g.key)}
                  >
                    <Ionicons name={g.icon as any} size={22} color={goal === g.key ? Colors.accent : Colors.textSecondary} />
                    <Text style={[styles.selectText, { flex: 1, marginLeft: 12 }]}>{g.label}</Text>
                    {goal === g.key && <Ionicons name=\"checkmark-circle\" size={22} color={Colors.accent} />}
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}
        </ScrollView>

        <View style={styles.footer}>
          {step > 0 && (
            <TouchableOpacity testID=\"onb-back\" style={styles.btnSecondary} onPress={back}>
              <Text style={styles.btnSecondaryText}>Назад</Text>
            </TouchableOpacity>
          )}
          {step < 4 ? (
            <TouchableOpacity testID=\"onb-next\" style={[styles.btnPrimary, { flex: 1 }]} onPress={next}>
              <Text style={styles.btnPrimaryText}>Далее</Text>
              <Ionicons name=\"arrow-forward\" size={18} color={Colors.bg} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity testID=\"onb-finish\" style={[styles.btnPrimary, { flex: 1 }]} onPress={finish} disabled={saving}>
              <Text style={styles.btnPrimaryText}>{saving ? \"Сохраняем...\" : \"Готово\"}</Text>
              <Ionicons name=\"checkmark\" size={18} color={Colors.bg} />
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { padding: 24, paddingBottom: 8 },
  progressBar: { flexDirection: \"row\", gap: 6 },
  dot: { flex: 1, height: 4, borderRadius: 2, backgroundColor: Colors.surface },
  dotActive: { backgroundColor: Colors.accent },
  stepLabel: { color: Colors.textSecondary, fontSize: 12, marginTop: 10 },
  scroll: { padding: 24, paddingTop: 16, paddingBottom: 40 },
  title: { color: Colors.textPrimary, fontSize: 30, fontWeight: \"800\", letterSpacing: -1 },
  desc: { color: Colors.textSecondary, fontSize: 15, marginTop: 8, lineHeight: 22 },
  label: { color: Colors.textSecondary, fontSize: 13, marginTop: 18, marginBottom: 6, marginLeft: 4 },
  input: {
    backgroundColor: Colors.surface, borderRadius: Radius.md, paddingHorizontal: 18, paddingVertical: 16,
    color: Colors.textPrimary, fontSize: 18, fontWeight: \"600\", borderWidth: 1, borderColor: Colors.border,
  },
  featureList: { marginTop: 32, gap: 14 },
  featureRow: { flexDirection: \"row\", alignItems: \"center\", gap: 12, padding: 14, backgroundColor: Colors.surface, borderRadius: Radius.md },
  featureText: { color: Colors.textPrimary, fontSize: 15, fontWeight: \"500\" },
  selectItem: {
    flexDirection: \"row\", alignItems: \"center\", gap: 12,
    backgroundColor: Colors.surface, borderRadius: Radius.md, padding: 16,
    borderWidth: 1, borderColor: Colors.border,
  },
  selectItemActive: { borderColor: Colors.accent, backgroundColor: \"rgba(0,255,163,0.06)\" },
  selectText: { color: Colors.textPrimary, fontSize: 15, fontWeight: \"600\" },
  selectSub: { color: Colors.textTertiary, fontSize: 12, marginTop: 2 },
  currencySym: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.surfaceElevated,
    color: Colors.accent, textAlign: \"center\", textAlignVertical: \"center\", lineHeight: 36, fontSize: 16, fontWeight: \"700\",
  },
  footer: { flexDirection: \"row\", gap: 10, padding: 20, paddingBottom: 24 },
  btnPrimary: {
    flexDirection: \"row\", alignItems: \"center\", justifyContent: \"center\", gap: 8,
    backgroundColor: Colors.accent, borderRadius: Radius.md, paddingVertical: 16, paddingHorizontal: 22,
  },
  btnPrimaryText: { color: Colors.bg, fontSize: 16, fontWeight: \"700\" },
  btnSecondary: {
    backgroundColor: Colors.surface, borderRadius: Radius.md, paddingVertical: 16, paddingHorizontal: 22,
    borderWidth: 1, borderColor: Colors.border,
  },
  btnSecondaryText: { color: Colors.textPrimary, fontSize: 15, fontWeight: \"600\" },
});
"