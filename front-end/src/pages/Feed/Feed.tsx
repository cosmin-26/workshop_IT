import "./feed.css";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { request } from "../../utils/api";
import type { Vlog } from "../Profile/PopUps/VlogPopUp";

/* ---------- mici componente ---------- */

function LikeIcon() {
	return (
		<svg viewBox="0 0 64 64" width="22" height="22" aria-hidden="true">
			<path
				d="M32 4c-6 0-9 5-9 9 0 3 2 5 4 6-8 2-14 9-14 18 0 11 8 19 19 19s19-8 19-19c0-9-6-16-14-18 2-1 4-3 4-6 0-4-3-9-9-9z"
				fill="#f59e0b"
			/>
			<path
				d="M32 22l8 6v10l-8 6-8-6V28z"
				fill="#fbbf24"
				stroke="#b45309"
				strokeWidth="2"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

function Arrow({ dir }: { dir: "prev" | "next" }) {
	return (
		<svg
			viewBox="0 0 24 24"
			width="28"
			height="28"
			fill="none"
			stroke="#fff"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true">
			<path d={dir === "prev" ? "M15 4l-8 8 8 8" : "M9 4l8 8-8 8"} />
		</svg>
	);
}

/**
 * Pe desktop/tabletă e o grilă normală; pe mobil devine un carusel
 * (scroll-snap + săgeți) – vezi feed.css.
 */
function FeedList({ children }: { children: ReactNode }) {
	const ref = useRef<HTMLDivElement>(null);

	const scroll = (dir: 1 | -1) => {
		const el = ref.current;
		if (el) el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" });
	};

	return (
		<div className="feed-carousel">
			<button
				type="button"
				className="feed-arrow feed-arrow-prev"
				aria-label="Anterior"
				onClick={() => scroll(-1)}>
				<Arrow dir="prev" />
			</button>
			<div className="feed-list" ref={ref}>
				{children}
			</div>
			<button
				type="button"
				className="feed-arrow feed-arrow-next"
				aria-label="Următorul"
				onClick={() => scroll(1)}>
				<Arrow dir="next" />
			</button>
		</div>
	);
}

interface CardProps {
	vlog: Vlog;
	onOpen: (v: Vlog) => void;
	onTag: (tag: string) => void;
}

function FeedCard({ vlog, onOpen, onTag }: CardProps) {
	return (
		<article className="feed-card">
			<div
				className="feed-thumb"
				role="button"
				tabIndex={0}
				aria-label={`Redă ${vlog.title}`}
				onClick={() => onOpen(vlog)}
				onKeyDown={(e) => e.key === "Enter" && onOpen(vlog)}>
				{vlog.videoUrl && (
					<video
						src={`${vlog.videoUrl}#t=0.1`}
						preload="metadata"
						muted
						playsInline
					/>
				)}
				<svg
					className="feed-thumb-play"
					viewBox="0 0 24 24"
					width="44"
					height="44"
					fill="none"
					stroke="#000"
					strokeWidth="1.2">
					<path d="M7 4l13 8-13 8V4z" />
				</svg>
			</div>

			<div className="feed-meta">
				<h3>{vlog.title}</h3>
				<span className="feed-likes">
					<LikeIcon />
					{vlog.likes ?? 0}
				</span>
			</div>

			<span className="feed-views">{vlog.views} views</span>

			{!!vlog.tags?.length && (
				<div className="feed-tags">
					<span>Tags:</span>
					{vlog.tags.map((t) => (
						<button
							type="button"
							key={t}
							className="feed-tag"
							onClick={() => onTag(t)}>
							{t}
						</button>
					))}
				</div>
			)}
		</article>
	);
}

/* ---------- pagina ---------- */

const matches = (v: Vlog, q: string, tagTerms: string[]) => {
	const tags = (v.tags ?? []).map((t) => t.toLowerCase());

	if (q) {
		const hay = [v.title, v.description ?? "", ...tags].join(" ").toLowerCase();
		if (!hay.includes(q)) return false;
	}
	// fiecare termen din filtrul de taguri trebuie să se potrivească cu un tag
	return tagTerms.every((term) => tags.some((t) => t.includes(term)));
};

export default function FeedPage() {
	const navigate = useNavigate();
	const location = useLocation();
	const [params, setParams] = useSearchParams();

	const [vlogs, setVlogs] = useState<Vlog[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [tagFilter, setTagFilter] = useState("");

	const searchRef = useRef<HTMLInputElement>(null);
	const query = params.get("q") ?? "";

	useEffect(() => {
		let cancelled = false;
		request<Vlog[]>("/vlogs")
			.then((data) => {
				if (!cancelled) setVlogs(Array.isArray(data) ? data : []);
			})
			.catch((e: Error) => {
				if (!cancelled) setError(e.message);
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, []);

	// butonul „Search” din navbar ne trimite aici cu state.focusSearch
	useEffect(() => {
		const st = location.state as { focusSearch?: boolean } | null;
		if (st?.focusSearch) {
			searchRef.current?.focus();
			searchRef.current?.scrollIntoView({
				block: "center",
				behavior: "smooth",
			});
		}
	}, [location.key, location.state]);

	const setQuery = (value: string) => {
		const next = new URLSearchParams(params);
		if (value) next.set("q", value);
		else next.delete("q");
		setParams(next, { replace: true });
	};

	const filtered = useMemo(() => {
		const q = query.trim().toLowerCase();
		const terms = tagFilter
			.split(",")
			.map((t) => t.trim().toLowerCase())
			.filter(Boolean);
		return vlogs.filter((v) => matches(v, q, terms));
	}, [vlogs, query, tagFilter]);

	const mostLiked = useMemo(
		() =>
			[...vlogs].sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0)).slice(0, 5),
		[vlogs],
	);

	const openVlog = (v: Vlog) => navigate(`/vlog/${v.id}`);

	return (
		<div className="feed">
			<form
				className="feed-search"
				role="search"
				onSubmit={(e) => {
					e.preventDefault();
					searchRef.current?.blur();
				}}>
				<input
					ref={searchRef}
					type="search"
					placeholder="Search"
					aria-label="Caută vloguri"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
				/>
				<button type="submit" aria-label="Caută">
					<svg
						viewBox="0 0 24 24"
						width="30"
						height="30"
						fill="none"
						stroke="#222"
						strokeWidth="2"
						strokeLinecap="round">
						<circle cx="10.5" cy="10.5" r="6.5" />
						<path d="M15.5 15.5L21 21" />
					</svg>
				</button>
			</form>

			{error && (
				<p role="alert" className="feed-state">
					{error}
				</p>
			)}

			<div className="feed-grid">
				<section className="feed-panel feed-panel-main">
					<h2>VLOGURI IT</h2>

					<label className="feed-filter">
						<span>FILTER BY TAGS</span>
						<input
							value={tagFilter}
							onChange={(e) => setTagFilter(e.target.value)}
							placeholder="Search..."
							aria-label="Filtrează după taguri (separate prin virgulă)"
						/>
					</label>

					{loading ? (
						<p className="feed-state">Se încarcă...</p>
					) : filtered.length === 0 ? (
						<p className="feed-state">Niciun vlog găsit.</p>
					) : (
						<FeedList>
							{filtered.map((v) => (
								<FeedCard
									key={v.id}
									vlog={v}
									onOpen={openVlog}
									onTag={setTagFilter}
								/>
							))}
						</FeedList>
					)}
				</section>

				<section className="feed-panel feed-panel-liked">
					<h2>MOST LIKED</h2>

					{loading ? (
						<p className="feed-state">Se încarcă...</p>
					) : mostLiked.length === 0 ? (
						<p className="feed-state">Încă nu există vloguri.</p>
					) : (
						<FeedList>
							{mostLiked.map((v) => (
								<FeedCard
									key={v.id}
									vlog={v}
									onOpen={openVlog}
									onTag={setTagFilter}
								/>
							))}
						</FeedList>
					)}
				</section>
			</div>
		</div>
	);
}
