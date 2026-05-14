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

export default function Register() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState(\"\");
  const [email, setEmail] = useState(\"\");
  const [password, setPassword] = useState(\"\");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email || !password || !name) {
      Alert.alert(\"Ошибка\", \"Заполните все поля\");
      return;
    }
    if (password.length < 6) {
      Alert.alert(\"Ошибка\", \"Пароль минимум 6 символов\");
      return;
    }
    setLoading(true);
    try {
      await register(email.trim(), password, name.trim(), \"RUB\");
      router.replace(\"/onboarding\");
    } catch (e: any) {
      Alert.alert(\"Ошибка\", e?.response?.data?.detail || \"Не удалось зарегистрироваться\");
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
            <Text style={styles.logo}>Создать аккаунт</Text>
            <Text style={styles.subtitle}>Начни путь к финансовой свободе</Text>
          </View>

          <View style={styles.form}>
            <Text style={styles.label}>Имя</Text>
            <TextInput
              testID=\"reg-name\"
              style={styles.input}
              placeholder=\"Иван\"
              placeholderTextColor={Colors.textTertiary}
              value={name}
              onChangeText={setName}
            />
            <Text style={styles.label}>Email</Text>
            <TextInput
              testID=\"reg-email\"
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
              testID=\"reg-password\"
              style={styles.input}
              placeholder=\"минимум 6 символов\"
              placeholderTextColor={Colors.textTertiary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />

            <TouchableOpacity testID=\"reg-submit\" style={styles.btnPrimary} onPress={submit} disabled={loading}>
              <Text style={styles.btnPrimaryText}>{loading ? \"Загрузка...\" : \"Создать аккаунт\"}</Text>
            </TouchableOpacity>

            <Link href=\"/login\" asChild>
              <TouchableOpacity style={styles.btnLink}>
                <Text style={styles.linkText}>Уже есть аккаунт? <Text style={{ color: Colors.accent }}>Войти</Text></Text>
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
  logoWrap: { alignItems: \"center\", marginBottom: 40 },
  logoBadge: {
    width: 64, height: 64, borderRadius: 20, backgroundColor: Colors.accent,
    alignItems: \"center\", justifyContent: \"center\", marginBottom: 16,
  },
  logo: { color: Colors.textPrimary, fontSize: 28, fontWeight: \"800\", letterSpacing: -1 },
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