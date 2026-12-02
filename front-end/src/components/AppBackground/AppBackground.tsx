import type { ReactNode } from "react";
import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import "./backgound.css";

type Breakpoint = "mobile" | "tablet" | "desktop";
type AuthState = "auth" | "guest";
type BgVariant = `bg-${AuthState}-${Breakpoint}`;

interface AppBackgroundProps {
	children: ReactNode;
}

function useMediaQuery(query: string) {
	const [matches, setMatches] = useState(
		() => window.matchMedia(query).matches,
	);

	useEffect(() => {
		const mql = window.matchMedia(query);
		const onChange = (e: any) => setMatches(e.matches);
		mql.addEventListener("change", onChange);
		setMatches(mql.matches);
		console.log("ceva");
		return () => mql.removeEventListener("change", onChange);
	}, [query]);

	return matches;
}

export function useBreakpoint(): Breakpoint {
	const isDesktop = useMediaQuery("(min-width: 1200px)");
	const isTablet = useMediaQuery("(min-width: 768px)");

	if (isDesktop) return "desktop";
	if (isTablet) return "tablet";
	return "mobile";
}

export default function AppBackground({ children }: AppBackgroundProps) {
	const { user, loading } = useAuth();
	const breakpoint = useBreakpoint();

	const authState: AuthState = user ? "auth" : "guest";
	const variant: BgVariant = `bg-${authState}-${breakpoint}`;

	const className = loading ? "bg-loading" : `${variant}`;
	console.log(className);

	return <div className={className}>{children}</div>;
}
