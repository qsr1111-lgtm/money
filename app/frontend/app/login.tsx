"import { useState } from \"react\";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, Alert, ScrollView,
} from \"react-native\";
import { useRouter, Link } from \"expo-router\";
import { SafeAreaView } from \"react-native-safe-area-context\";
import { Ionicons } from \"@expo/vector-icons\";
import { Colors, Radius } from \"../src/theme\";
import { useAuth } from \"../src/auth\";

export default function Login() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState(\"\");
  const [password, setPassword] = useState(\"\");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email || !password) {
      Alert.alert(\"Ошибка\", \"Заполните все поля\");
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace(\"/\");
    } catch (e: any) {
      Alert.alert(\"Ошибка\", e?.response?.data?.detail || \"Неверные данные\");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={[\"top\", \"bottom\"]}>
      <KeyboardAvoidingView behavior={Platform.OS === \"ios\" ? \"padding\" : \"height\"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps=\"handled\">
          <View style={styles.logoWrap}>
            <View style={styles.logoBadge}>
              <Ionicons name=\"sparkles\" size={28} color={Colors.bg} />
            </View>
            <Text style={styles.logo}>MoneyMind</Text>
            <Text style={styles.subtitle}>AI-помощник для твоих финансов</Text>
          </View>

          <View style={styles.form}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              testID=\"login-email\"
              style={styles.input}
              placeholder=\"you@example.com\"
              placeholderTextColor={Colors.textTertiary}
              value={email}
              onChangeText={setEmail}
              autoCapitalize=\"none\"
              keyboardType=\"email-address\"
            />
            <Text style={styles.label}>Пароль</Text>
            <TextInput
              testID=\"login-password\"
              style={styles.input}
              placeholder=\"••••••••\"
              placeholderTextColor={Colors.textTertiary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />

            <TouchableOpacity testID=\"login-submit\" style={styles.btnPrimary} onPress={submit} disabled={loading}>
              <Text style={styles.btnPrimaryText}>{loading ? \"Загрузка...\" : \"Войти\"}</Text>
            </TouchableOpacity>

            <Link href=\"/register\" asChild>
              <TouchableOpacity testID=\"goto-register\" style={styles.btnLink}>
                <Text style={styles.linkText}>Нет аккаунта? <Text style={{ color: Colors.accent }}>Создать</Text></Text>
              </TouchableOpacity>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scroll: { flexGrow: 1, padding: 24, justifyContent: \"center\" },
  logoWrap: { alignItems: \"center\", marginBottom: 48 },
  logoBadge: {
    width: 64, height: 64, borderRadius: 20, backgroundColor: Colors.accent,
    alignItems: \"center\", justifyContent: \"center\", marginBottom: 16,
    shadowColor: Colors.accent, shadowOpacity: 0.5, shadowRadius: 20, shadowOffset: { width: 0, height: 0 },
  },
  logo: { color: Colors.textPrimary, fontSize: 32, fontWeight: \"800\", letterSpacing: -1 },
  subtitle: { color: Colors.textSecondary, fontSize: 14, marginTop: 6 },
  form: { gap: 4 },
  label: { color: Colors.textSecondary, fontSize: 13, marginTop: 14, marginBottom: 6, marginLeft: 4 },
  input: {
    backgroundColor: Colors.surface, borderRadius: Radius.md, paddingHorizontal: 18, paddingVertical: 16,
    color: Colors.textPrimary, fontSize: 16, borderWidth: 1, borderColor: Colors.border,
  },
  btnPrimary: {
    backgroundColor: Colors.accent, borderRadius: Radius.md, paddingVertical: 16,
    alignItems: \"center\", marginTop: 28,
  },
  btnPrimaryText: { color: Colors.bg, fontSize: 16, fontWeight: \"700\" },
  btnLink: { alignItems: \"center\", marginTop: 18 },
  linkText: { color: Colors.textSecondary, fontSize: 14 },
});
"