export const API_URL = import.meta.env.VITE_API_URL ?? "/api";
export const TOKEN_KEY = "auth_token";

export async function request<T>(
	path: string,
	options: RequestInit = {},
): Promise<T> {
	const headers: Record<string, string> = {
		...(options.headers as Record<string, string> | undefined),
	};

	// atașează automat token-ul, dacă există
	const token = localStorage.getItem(TOKEN_KEY);
	if (token && !headers.Authorization) {
		headers.Authorization = `Bearer ${token}`;
	}

	// JSON doar când nu trimitem FormData (la upload îl setează browserul)
	if (options.body && !(options.body instanceof FormData)) {
		headers["Content-Type"] = "application/json";
	}

	let res: Response;
	try {
		res = await fetch(`${API_URL}${path}`, { ...options, headers });
	} catch {
		throw new Error("Nu m-am putut conecta la server");
	}

	// răspunsurile 204 / goale nu au corp JSON
	const text = await res.text();
	let body: any = null;
	if (text) {
		try {
			body = JSON.parse(text);
		} catch {
			body = null;
		}
	}

	if (!res.ok)
		throw new Error(body?.message ?? `Request failed (${res.status})`);
	return body as T;
}
