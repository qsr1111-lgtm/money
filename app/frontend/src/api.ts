"import axios from \"axios\";
import AsyncStorage from \"@react-native-async-storage/async-storage\";

const API_BASE = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;

const api = axios.create({ baseURL: API_BASE, timeout: 60000 });

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem(\"mm_token\");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
export { API_BASE };
"