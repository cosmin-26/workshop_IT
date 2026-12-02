import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
	type ReactNode,
} from "react";
import { request, TOKEN_KEY } from "../utils/api";

export interface User {
	id: string;
	name: string;
	email: string;
}

export interface LoginCredentials {
	email: string;
	password: string;
}

export interface RegisterData extends LoginCredentials {
	name: string;
	phone: string;
}

export interface AuthContextValue {
	user: User | null;
	loading: boolean;
	login: (credentials: LoginCredentials) => Promise<void>;
	register: (data: RegisterData) => Promise<void>;
	logout: () => void;
}

interface AuthResponse {
	token: string;
	user: User;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
	const [user, setUser] = useState<User | null>(null);
	const [loading, setLoading] = useState<boolean>(true);

	// Restore the session on first load
	useEffect(() => {
		const token = localStorage.getItem(TOKEN_KEY);

		if (!token) {
			setLoading(false);
			return;
		}

		let cancelled = false;

		request<User>("/auth/me", {
			headers: { Authorization: `Bearer ${token}` },
		})
			.then((me) => {
				if (!cancelled) setUser(me);
			})
			.catch(() => {
				localStorage.removeItem(TOKEN_KEY);
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});

		return () => {
			cancelled = true;
		};
	}, []);

	const handleAuthSuccess = useCallback(({ token, user }: AuthResponse) => {
		localStorage.setItem(TOKEN_KEY, token);
		setUser(user);
	}, []);

	const login = useCallback(
		async (credentials: LoginCredentials) => {
			const data = await request<AuthResponse>("/auth/login", {
				method: "POST",
				body: JSON.stringify(credentials),
			});
			handleAuthSuccess(data);
		},
		[handleAuthSuccess],
	);

	const register = useCallback(
		async (payload: RegisterData) => {
			const data = await request<AuthResponse>("/auth/register", {
				method: "POST",
				body: JSON.stringify(payload),
			});
			handleAuthSuccess(data);
		},
		[handleAuthSuccess],
	);

	const logout = useCallback(() => {
		localStorage.removeItem(TOKEN_KEY);
		setUser(null);
	}, []);

	const value = useMemo<AuthContextValue>(
		() => ({ user, loading, login, register, logout }),
		[user, loading, login, register, logout],
	);

	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
	const ctx = useContext(AuthContext);
	if (!ctx) {
		throw new Error("useAuth must be used inside <AuthProvider>");
	}
	return ctx;
}
