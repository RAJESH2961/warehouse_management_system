import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api, clearTokens, post, saveTokens } from "../services/api";
import type { User } from "../types";

const AuthContext = createContext<{
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<User>;
  logout: () => void;
} | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  function logout() {
    clearTokens();
    setUser(null);
  }
  useEffect(() => {
    if (sessionStorage.getItem("access"))
      api<User>("/api/auth/me/")
        .then(setUser)
        .catch(logout)
        .finally(() => setLoading(false));
    else setLoading(false);
    window.addEventListener("session-expired", logout);
    return () => window.removeEventListener("session-expired", logout);
  }, []);
  async function login(username: string, password: string) {
    const tokens = await post<{ access: string; refresh: string }>(
      "/api/auth/login/",
      { username, password },
    );
    saveTokens(tokens);
    const current = await api<User>("/api/auth/me/");
    setUser(current);
    return current;
  }
  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("AuthProvider required");
  return context;
}
