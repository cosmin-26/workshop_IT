import "./vlogPage.css";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { request } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
import type { Vlog } from "../Profile/PopUps/VlogPopUp";

function timeAgo(iso?: string): string {
	if (!iso) return "";
	const diff = Math.max(0, Date.now() - new Date(iso).getTime());
	const min = Math.floor(diff / 60000);
	if (min < 1) return "just now";
	if (min < 60) return `${min}m ago`;
	const h = Math.floor(min / 60);
	if (h < 24) return `${h}h ago`;
	const d = Math.floor(h / 24);
	if (d < 30) return `${d}d ago`;
	const mo = Math.floor(d / 30);
	if (mo < 12) return `${mo}mo ago`;
	return `${Math.floor(mo / 12)}y ago`;
}

export default function VlogPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const location = useLocation();

	const [vlog, setVlog] = useState<Vlog | null>(null);
	const [error, setError] = useState<string | null>(null);
	const counted = useRef<string | null>(null);
	const { user } = useAuth();
	const [liking, setLiking] = useState(false);

	// like / unlike; serverul ține minte userii, deci nu se poate da de două ori
	const toggleLike = async () => {
		if (!vlog || liking) return;
		if (!user) {
			navigate("/login");
			return;
		}
		setLiking(true);
		try {
			const res = await request<{ likes: number; liked: boolean }>(
				`/vlogs/${vlog.id}/like`,
				{ method: vlog.liked ? "DELETE" : "POST" },
			);
			setVlog((cur) =>
				cur ? { ...cur, likes: res.likes, liked: res.liked } : cur,
			);
		} catch (e) {
			alert(e instanceof Error ? e.message : "Nu am putut salva like-ul");
		} finally {
			setLiking(false);
		}
	};

	// X / Escape: înapoi la pagina anterioară, sau la profil dacă am intrat direct pe link
	const close = () => {
		if (location.key !== "default") navigate(-1);
		else navigate("/profile");
	};

	useEffect(() => {
		if (!id) return;
		let cancelled = false;
		setVlog(null);
		setError(null);

		request<Vlog>(`/vlogs/${id}`)
			.then((v) => {
				if (cancelled) return;
				setVlog(v);

				// numără o singură vizionare per deschidere (evită dublarea din StrictMode)
				if (counted.current === id) return;
				counted.current = id;
				request<{ views: number }>(`/vlogs/${id}/view`, { method: "POST" })
					.then(({ views }) => {
						if (!cancelled) setVlog((cur) => (cur ? { ...cur, views } : cur));
					})
					.catch(() => {});
			})
			.catch((e: Error) => {
				if (!cancelled) setError(e.message);
			});

		return () => {
			cancelled = true;
		};
	}, [id]);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [location.key]);

	if (error) {
		return (
			<div className="vlog-page">
				<div className="viewer viewer-state">
					<p role="alert">{error}</p>
					<button type="button" className="btn-dark" onClick={close}>
						Înapoi
					</button>
				</div>
			</div>
		);
	}

	if (!vlog) {
		return (
			<div className="vlog-page">
				<div className="viewer viewer-state">
					<p>Se încarcă...</p>
				</div>
			</div>
		);
	}

	const likes = vlog.likes ?? 0;
	const comments = vlog.commentsCount ?? 0;

	return (
		<div className="vlog-page">
			<article className="viewer">
				<button
					type="button"
					className="viewer-close"
					aria-label="Închide"
					onClick={close}>
					<svg
						viewBox="0 0 24 24"
						stroke="#000"
						strokeWidth="1.5"
						strokeLinecap="round">
						<path d="M4 4l16 16M20 4L4 20" />
					</svg>
				</button>

				<div className="viewer-video">
					<video src={vlog.videoUrl} controls autoPlay playsInline />
				</div>

				<div className="viewer-info">
					<div className="viewer-main">
						<h1 className="viewer-title">{vlog.title}</h1>

						<div className="viewer-meta">
							<span>{vlog.views} views</span>
							{vlog.createdAt && <span>{timeAgo(vlog.createdAt)}</span>}
							{!!vlog.tags?.length && (
								<span className="viewer-tags">
									<span>Tags:</span>
									{vlog.tags.map((t) => (
										<span key={t} className="viewer-tag">
											{t}
										</span>
									))}
								</span>
							)}
						</div>

						{vlog.description && (
							<p className="viewer-description">{vlog.description}</p>
						)}

						<p className="viewer-comments-count">{comments} Comments</p>
						<input
							className="viewer-comment-input"
							placeholder="Leave a comment..."
							aria-label="Leave a comment"
						/>
					</div>

					<button
						type="button"
						className={vlog.liked ? "viewer-likes liked" : "viewer-likes"}
						aria-pressed={!!vlog.liked}
						aria-label={
							vlog.liked
								? `Retrage aprecierea (${likes})`
								: `Apreciază (${likes} aprecieri)`
						}
						title={user ? undefined : "Autentifică-te ca să apreciezi"}
						disabled={liking}
						onClick={toggleLike}>
						<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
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
						<span>{likes}</span>
					</button>
				</div>
			</article>
		</div>
	);
}
