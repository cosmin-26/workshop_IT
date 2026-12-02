import "./profile.css";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import VlogPopUp, { type Vlog } from "./PopUps/VlogPopUp";
import CreatePostpopup, { type NewVlogData } from "./PopUps/CreatePopUp";
import { request } from "../../utils/api";

export default function ProfilePage() {
	const navigate = useNavigate();
	const { user } = useAuth();
	const [vlogs, setVlogs] = useState<Vlog[]>([]);
	const [selected, setSelected] = useState<Vlog | null>(null);
	const [creating, setCreating] = useState(false);
	const [loadError, setLoadError] = useState<string | null>(null);

	const openVlog = (v: Vlog) => navigate(`/vlog/${v.id}`);

	useEffect(() => {
		request<Vlog[]>("/vlogs/me")
			.then(setVlogs)
			.catch((e: Error) => setLoadError(e.message));
	}, []);

	const handleDelete = async (id: string) => {
		if (!confirm("Ștergi videoul?")) return;
		await request<null>(`/vlogs/${id}`, { method: "DELETE" });
		setVlogs((prev) => prev.filter((v) => v.id !== id));
		setSelected(null);
	};

	const handleSave = async (updated: Vlog) => {
		const saved = await request<Vlog>(`/vlogs/${updated.id}`, {
			method: "PATCH",
			body: JSON.stringify({
				title: updated.title,
				description: updated.description,
				tags: updated.tags,
			}),
		});
		setVlogs((prev) => prev.map((v) => (v.id === saved.id ? saved : v)));
		setSelected(saved);
	};

	const handleCreate = async (data: NewVlogData) => {
		const form = new FormData();
		form.append("title", data.title);
		form.append("description", data.description);
		form.append("tags", JSON.stringify(data.tags));
		form.append("video", data.file); // același nume ca upload.single("video")

		const created = await request<Vlog>("/vlogs", {
			method: "POST",
			body: form,
		});
		setVlogs((prev) => [created, ...prev]);
		setCreating(false);
	};

	const subscribers = 678910123123; // de la backend

	return (
		<div className="profile-container">
			<header className="profile-header">
				<div className="profile-avatar" aria-label="Avatar profil">
					<svg
						viewBox="0 0 24 24"
						width="46"
						height="46"
						fill="none"
						stroke="#222"
						strokeWidth="1.8"
						strokeLinecap="round"
						strokeLinejoin="round">
						<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
						<circle cx="12" cy="13" r="4" />
					</svg>
				</div>

				<div className="profile-user-info">
					<h1 className="profile-username">
						{user?.name ?? "xXxL0rDm4k3rxxX"}
					</h1>

					<div className="profile-sub-row">
						<span className="profile-subscribers">
							Subscribers : {subscribers}
						</span>
						<button type="button" className="btn-dark btn-edit-profile">
							Edit Profile
						</button>
					</div>
				</div>
			</header>
			<hr className="profile-divider" />

			<div className="profile-actions">
				<button
					type="button"
					className="btn-dark"
					onClick={() => setCreating(true)}>
					Create Post
				</button>

				<h2 className="profile-section-title">My Vlogs</h2>

				<button type="button" className="btn-dark btn-filters">
					<svg viewBox="0 0 24 24" width="18" height="18" fill="#000">
						<path d="M3 4h18l-7 8v6l-4 2v-8L3 4z" />
					</svg>
					Filters
				</button>
			</div>

			{loadError && (
				<p role="alert" className="create-error">
					{loadError}
				</p>
			)}
			<div className="vlog-grid">
				{vlogs.map((v) => (
					<article key={v.id} className="vlog-card">
						<div
							className="vlog-thumb"
							role="button"
							tabIndex={0}
							aria-label={`Redă ${v.title}`}
							onClick={() => openVlog(v)}
							onKeyDown={(e) => e.key === "Enter" && openVlog(v)}>
							{v.videoUrl && (
								<video
									src={`${v.videoUrl}#t=0.1`}
									preload="metadata"
									muted
									className="video"
								/>
							)}
							<svg
								className="vlog-thumb-play"
								viewBox="0 0 24 24"
								width="48"
								height="48"
								fill="none"
								stroke="#000"
								strokeWidth="1.2">
								<path d="M7 4l13 8-13 8V4z" />
							</svg>
						</div>

						<div className="vlog-meta">
							<div>
								<h3>{v.title}</h3>
								<span className="vlog-views">▶ {v.views}</span>
							</div>

							<div className="vlog-menu">
								<button
									type="button"
									aria-label="Detalii video"
									onClick={() => setSelected(v)}>
									⋮
								</button>
							</div>
						</div>
					</article>
				))}
			</div>

			{selected && (
				<VlogPopUp
					vlog={selected}
					onClose={() => setSelected(null)}
					onDelete={handleDelete}
					onSave={handleSave}
				/>
			)}
			{creating && (
				<CreatePostpopup
					onClose={() => setCreating(false)}
					onCreate={handleCreate}
				/>
			)}
		</div>
	);
}
