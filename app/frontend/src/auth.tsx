"import React, { createContext, useContext, useEffect, useState } from \"react\";
import AsyncStorage from \"@react-native-async-storage/async-storage\";
import api from \"./api\";

type User = {
  id: string;
  email: string;
  name: string;
  currency: string;
  salary_day?: number;
  salary_amount?: number;
  onboarded?: boolean;
};

type AuthCtx = {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string, currency: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({} as any);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const t = await AsyncStorage.getItem(\"mm_token\");
        if (t) {
          setToken(t);
          const res = await api.get(\"/auth/me\");
          setUser(res.data);
        }
      } catch (e) {
        await AsyncStorage.removeItem(\"mm_token\");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.post(\"/auth/login\", { email, password });
    await AsyncStorage.setItem(\"mm_token\", res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
  };

  const register = async (email: string, password: string, name: string, currency: string) => {
    const res = await api.post(\"/auth/register\", { email, password, name, currency });
    await AsyncStorage.setItem(\"mm_token\", res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
  };

  const logout = async () => {
    await AsyncStorage.removeItem(\"mm_token\");
    setToken(null);
    setUser(null);
  };

  const refresh = async () => {
    try {
      const res = await api.get(\"/auth/me\");
      setUser(res.data);
    } catch {}
  };

  return (
    <Ctx.Provider value={{ user, token, loading, login, register, logout, refresh }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
"