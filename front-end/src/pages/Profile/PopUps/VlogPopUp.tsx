import { useEffect, useState, type FormEvent } from "react";
import "./vlog.css";

export interface Vlog {
	id: string;
	title: string;
	description?: string;
	tags?: string[];
	videoUrl?: string;
	views: number;
	createdAt?: string;
	likes?: number;
	liked?: boolean;
	commentsCount?: number;
}

interface Props {
	vlog: Vlog;
	onClose: () => void;
	onDelete: (id: string) => Promise<void>;
	onSave: (updated: Vlog) => Promise<void>;
}

export default function VlogPopUp({ vlog, onClose, onDelete, onSave }: Props) {
	const [editing, setEditing] = useState(true);
	const [title, setTitle] = useState(vlog.title);
	const [description, setDescription] = useState(vlog.description ?? "");
	const [tagsText, setTagsText] = useState((vlog.tags ?? []).join(", "));
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	// închide cu Escape
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose]);

	const resetDraft = () => {
		setTitle(vlog.title);
		setDescription(vlog.description ?? "");
		setTagsText((vlog.tags ?? []).join(", "));
	};

	const handleCancel = () => {
		resetDraft();
		setError(null);
		setEditing(false);
	};

	const handleSave = async (e: FormEvent) => {
		e.preventDefault();
		if (!title.trim()) return; // titlul e obligatoriu

		const tags = tagsText
			.split(",")
			.map((t) => t.trim())
			.filter(Boolean);

		setBusy(true);
		setError(null);
		try {
			await onSave({
				...vlog,
				title: title.trim(),
				description: description.trim(),
				tags,
			});
			setEditing(false);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Salvarea a eșuat");
		} finally {
			setBusy(false);
		}
	};

	const handleDelete = async () => {
		setBusy(true);
		setError(null);
		try {
			await onDelete(vlog.id);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Ștergerea a eșuat");
			setBusy(false);
		}
	};

	return (
		<div className="popup-overlay" onClick={onClose}>
			<form
				className="vlog-popup"
				role="dialog"
				aria-modal="true"
				onClick={(e) => e.stopPropagation()}
				onSubmit={handleSave}>
				<button
					type="button"
					className="popup-close"
					aria-label="Închide"
					onClick={onClose}>
					<svg
						viewBox="0 0 24 24"
						stroke="#fff"
						strokeWidth="2"
						strokeLinecap="round">
						<path d="M4 4l16 16M20 4L4 20" />
					</svg>
				</button>

				<div className="popup-body">
					<div className="popup-video">
						{vlog.videoUrl ? (
							<video src={vlog.videoUrl} controls />
						) : (
							<svg
								viewBox="0 0 24 24"
								width="56"
								height="56"
								fill="none"
								stroke="#000"
								strokeWidth="1.2">
								<path d="M7 4l13 8-13 8V4z" />
							</svg>
						)}
					</div>

					<div className="popup-details">
						<label className="popup-row">
							<span className="popup-label">Video name:</span>
							{editing ? (
								<input
									className="popup-input"
									value={title}
									onChange={(e) => setTitle(e.target.value)}
									maxLength={80}
									required
									autoFocus
								/>
							) : (
								<span className="popup-value">{vlog.title}</span>
							)}
						</label>

						<label className="popup-row">
							<span className="popup-label">Description:</span>
							{editing ? (
								<input
									className="popup-input"
									value={description}
									onChange={(e) => setDescription(e.target.value)}
									maxLength={500}
								/>
							) : (
								<span className="popup-value">{vlog.description || "—"}</span>
							)}
						</label>

						<label className="popup-row">
							<span className="popup-label">Tags:</span>
							{editing ? (
								<input
									className="popup-input"
									value={tagsText}
									onChange={(e) => setTagsText(e.target.value)}
									placeholder="tag1, tag2, tag3"
								/>
							) : (
								<span className="popup-value">
									{vlog.tags?.length ? vlog.tags.join(", ") : "NONE"}
								</span>
							)}
						</label>
					</div>
				</div>

				{error && (
					<p role="alert" className="create-error">
						{error}
					</p>
				)}

				<div className="popup-footer">
					{editing ? (
						<>
							<button
								type="submit"
								className="btn-popup btn-save"
								disabled={busy}>
								Save
							</button>
							<button
								type="button"
								className="btn-popup"
								onClick={handleCancel}>
								Cancel
							</button>
						</>
					) : (
						<>
							<button
								type="button"
								className="btn-popup"
								onClick={() => setEditing(true)}>
								Edit
							</button>
							<button
								type="button"
								className="btn-popup"
								disabled={busy}
								onClick={handleDelete}>
								Delete video
							</button>
						</>
					)}
				</div>
			</form>
		</div>
	);
}
