import {
	useEffect,
	useRef,
	useState,
	type ChangeEvent,
	type FormEvent,
} from "react";
import "./vlog.css";
import "./createPost.css";

export interface NewVlogData {
	title: string;
	description: string;
	tags: string[];
	file: File;
}

interface Props {
	onClose: () => void;
	onCreate: (data: NewVlogData) => Promise<void>;
}

const MAX_SIZE_MB = 200;

export default function CreatePostpopup({ onClose, onCreate }: Props) {
	const fileInput = useRef<HTMLInputElement>(null);
	const [file, setFile] = useState<File | null>(null);
	const [previewUrl, setPreviewUrl] = useState<string | null>(null);
	const [title, setTitle] = useState("");
	const [description, setDescription] = useState("");
	const [tagsText, setTagsText] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);

	// închide cu Escape
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose]);

	// eliberează URL-ul de preview
	useEffect(() => {
		return () => {
			if (previewUrl) URL.revokeObjectURL(previewUrl);
		};
	}, [previewUrl]);

	const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
		const picked = e.target.files?.[0];
		if (!picked) return;

		if (!picked.type.startsWith("video/")) {
			setError("Alege un fișier video");
			return;
		}
		if (picked.size > MAX_SIZE_MB * 1024 * 1024) {
			setError(`Fișierul depășește ${MAX_SIZE_MB} MB`);
			return;
		}

		setError(null);
		setFile(picked);
		setPreviewUrl(URL.createObjectURL(picked));
	};

	const handleSubmit = async (e: FormEvent) => {
		e.preventDefault();
		setError(null);

		if (!file) return setError("Încarcă un video");
		if (!title.trim()) return setError("Titlul este obligatoriu");

		const tags = tagsText
			.split(",")
			.map((t) => t.trim())
			.filter(Boolean);

		setSubmitting(true);
		try {
			await onCreate({
				title: title.trim(),
				description: description.trim(),
				tags,
				file,
			});
			// la succes, părintele închide popup-ul
		} catch (err) {
			setError(err instanceof Error ? err.message : "Postarea a eșuat");
			setSubmitting(false);
		}
	};

	return (
		<div className="popup-overlay" onClick={onClose}>
			<form
				className="vlog-popup create-popup"
				role="dialog"
				aria-popup="true"
				onClick={(e) => e.stopPropagation()}
				onSubmit={handleSubmit}>
				<button
					type="button"
					className="popup-close"
					aria-label="Închide"
					onClick={onClose}>
					<svg
						viewBox="0 0 24 24"
						stroke="#000"
						strokeWidth="1.5"
						strokeLinecap="round">
						<path d="M4 4l16 16M20 4L4 20" />
					</svg>
				</button>

				<div className="popup-body create-body">
					<div className="upload-zone">
						{previewUrl ? (
							<video src={previewUrl} controls />
						) : (
							<button
								type="button"
								className="btn-upload"
								onClick={() => fileInput.current?.click()}>
								<svg
									viewBox="0 0 24 24"
									width="22"
									height="22"
									fill="none"
									stroke="#fff"
									strokeWidth="1.6"
									strokeLinecap="round"
									strokeLinejoin="round">
									<path d="M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7" />
								</svg>
								Upload video
							</button>
						)}
						<input
							ref={fileInput}
							type="file"
							accept="video/*"
							hidden
							onChange={handleFile}
						/>
						{previewUrl && (
							<button
								type="button"
								className="btn-change"
								onClick={() => fileInput.current?.click()}>
								Change video
							</button>
						)}
					</div>

					<div className="create-fields">
						<label className="popup-row">
							<span className="popup-label">Video name:</span>
							<input
								className="line-input"
								value={title}
								onChange={(e) => setTitle(e.target.value)}
								maxLength={80}
							/>
						</label>

						<label className="popup-row">
							<span className="popup-label">Description:</span>
							<input
								className="line-input"
								value={description}
								onChange={(e) => setDescription(e.target.value)}
								maxLength={500}
							/>
						</label>

						<label className="popup-row">
							<span className="popup-label">Tags:</span>
							<input
								className="line-input"
								value={tagsText}
								onChange={(e) => setTagsText(e.target.value)}
								placeholder="tag1, tag2"
							/>
						</label>

						{error && (
							<p role="alert" className="create-error">
								{error}
							</p>
						)}

						<div className="create-footer">
							<button
								type="submit"
								className="btn-popup btn-post"
								disabled={submitting}>
								{submitting ? "Se încarcă..." : "Post vlog"}
							</button>
						</div>
					</div>
				</div>
			</form>
		</div>
	);
}
