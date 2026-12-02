import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

const app = express();
const PORT = process.env.PORT || 6969;
const { MONGODB_URL, JWT_SECRET } = process.env;

if (!MONGODB_URL || !JWT_SECRET) {
	console.error("Lipsește MONGODB_URL sau JWT_SECRET din .env");
	process.exit(1);
}

app.use(cors());
app.use(express.json());

mongoose
	.connect(MONGODB_URL)
	.then(() => console.log("da ma daa"))
	.catch((e) => {
		console.log(e);
		process.exit(1);
	});

/* ------------------------------ MODELE ------------------------------ */

const userSchema = new mongoose.Schema({
	name: { type: String, required: true },
	phone: String,
	email: {
		type: String,
		required: true,
		unique: true,
		lowercase: true,
		trim: true,
	},
	password: { type: String, required: true },
	isAdmin: Boolean,
});
const User = mongoose.model("users", userSchema);

const vlogSchema = new mongoose.Schema(
	{
		owner: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "users",
			required: true,
			index: true,
		},
		title: { type: String, required: true, trim: true, maxlength: 80 },
		description: { type: String, default: "", maxlength: 500 },
		tags: { type: [String], default: [] },
		views: { type: Number, default: 0 },
		likes: { type: Number, default: 0 },
		// NOU: userii care au dat like (un user apare cel mult o dată)
		likedBy: { type: [mongoose.Schema.Types.ObjectId], default: [] },
		videoFile: { type: String, required: true }, // doar numele fișierului
	},
	{ timestamps: true },
);
const Vlog = mongoose.model("vlogs", vlogSchema);

/* ------------------------------ HELPERE ------------------------------ */

const toPublicUser = (u) => ({
	id: u._id.toString(),
	name: u.name,
	email: u.email,
});
const signToken = (u) =>
	jwt.sign({ id: u._id.toString() }, JWT_SECRET, { expiresIn: "7d" });

const requireAuth = (req, res, next) => {
	const header = req.headers.authorization || "";
	const token = header.startsWith("Bearer ") ? header.slice(7) : null;
	if (!token) return res.status(401).json({ message: "Neautentificat" });
	try {
		req.userId = jwt.verify(token, JWT_SECRET).id;
		next();
	} catch {
		res.status(401).json({ message: "Token invalid sau expirat" });
	}
};

// NOU: ca requireAuth, dar nu respinge cererea; doar setează req.userId dacă tokenul e valid
const optionalAuth = (req, _res, next) => {
	const header = req.headers.authorization || "";
	const token = header.startsWith("Bearer ") ? header.slice(7) : null;
	if (token) {
		try {
			req.userId = jwt.verify(token, JWT_SECRET).id;
		} catch {
			/* token invalid: tratăm cererea ca vizitator */
		}
	}
	next();
};

const UPLOAD_DIR = path.resolve("uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
	storage: multer.diskStorage({
		destination: UPLOAD_DIR,
		filename: (_req, file, cb) =>
			cb(null, randomUUID() + path.extname(file.originalname).toLowerCase()),
	}),
	fileFilter: (_req, file, cb) =>
		file.mimetype.startsWith("video/")
			? cb(null, true)
			: cb(new Error("Doar fișiere video")),
	limits: { fileSize: 200 * 1024 * 1024 }, // 200 MB, ca în front-end
});

const removeFile = (name) =>
	name && fs.unlink(path.join(UPLOAD_DIR, name), () => {});

// MODIFICAT: trimite și likes, liked + createdAt
const toPublicVlog = (v, req) => ({
	id: v._id.toString(),
	title: v.title,
	description: v.description,
	tags: v.tags,
	views: v.views,
	likes: v.likes ?? 0,
	// NOU: true dacă userul curent (din token) a dat like; lista likedBy nu se expune
	liked: req.userId
		? (v.likedBy ?? []).some((id) => id.toString() === req.userId)
		: false,
	createdAt: v.createdAt,
	videoUrl: `${req.protocol}://${req.get("host")}/uploads/${v.videoFile}`,
});

const cleanTags = (tags) =>
	Array.isArray(tags)
		? tags
				.map((t) => String(t).trim())
				.filter(Boolean)
				.slice(0, 10)
		: [];

// servește videourile (suportă range requests, deci seek-ul merge)
app.use("/uploads", express.static(UPLOAD_DIR));

/* ------------------------------ AUTH ------------------------------ */

app.post("/auth/register", async (req, res) => {
	try {
		const { name, phone, email, password } = req.body;
		if (!name || !email || !password) {
			return res
				.status(400)
				.json({ message: "Nume, email și parolă sunt obligatorii" });
		}
		if (password.length < 8) {
			return res
				.status(400)
				.json({ message: "Parola trebuie să aibă minim 8 caractere" });
		}
		if (await User.findOne({ email: email.toLowerCase() })) {
			return res.status(409).json({ message: "Email-ul este deja folosit" });
		}
		const hash = await bcrypt.hash(password, 10);
		const user = await User.create({
			name,
			phone,
			email,
			password: hash,
			isAdmin: false,
		});
		res.status(201).json({ token: signToken(user), user: toPublicUser(user) });
	} catch (e) {
		console.log(e);
		res.status(500).json({ message: "Eroare de server" });
	}
});

app.post("/auth/login", async (req, res) => {
	try {
		const { email, password } = req.body;
		const user = email && (await User.findOne({ email: email.toLowerCase() }));
		if (!user || !(await bcrypt.compare(password || "", user.password))) {
			return res.status(401).json({ message: "Email sau parolă greșită" });
		}
		res.json({ token: signToken(user), user: toPublicUser(user) });
	} catch (e) {
		console.log(e);
		res.status(500).json({ message: "Eroare de server" });
	}
});

app.get("/auth/me", requireAuth, async (req, res) => {
	try {
		const user = await User.findById(req.userId);
		if (!user)
			return res.status(401).json({ message: "Utilizator inexistent" });
		res.json(toPublicUser(user));
	} catch (e) {
		console.log(e);
		res.status(500).json({ message: "Eroare de server" });
	}
});

/* ------------------------------ VLOGS ------------------------------ */

// vlogurile mele
app.get("/vlogs/me", requireAuth, async (req, res) => {
	try {
		const vlogs = await Vlog.find({ owner: req.userId }).sort({
			createdAt: -1,
		});
		res.json(vlogs.map((v) => toPublicVlog(v, req)));
	} catch (e) {
		console.log(e);
		res.status(500).json({ message: "Eroare de server" });
	}
});

// NOU: feed cu vlogurile tuturor, cele mai noi primele (public)
// trebuie să rămână ÎNAINTEA lui /vlogs/:id
app.get("/vlogs", optionalAuth, async (req, res) => {
	try {
		const vlogs = await Vlog.find().sort({ createdAt: -1 }).limit(200);
		res.json(vlogs.map((v) => toPublicVlog(v, req)));
	} catch (e) {
		console.log(e);
		res.status(500).json({ message: "Eroare de server" });
	}
});

// creează (multipart/form-data, câmpul fișierului se numește "video")
app.post("/vlogs", requireAuth, upload.single("video"), async (req, res) => {
	try {
		if (!req.file) return res.status(400).json({ message: "Lipsește videoul" });

		const title = (req.body.title || "").trim();
		if (!title) {
			removeFile(req.file.filename);
			return res.status(400).json({ message: "Titlul este obligatoriu" });
		}

		let tags = [];
		try {
			tags = cleanTags(JSON.parse(req.body.tags || "[]"));
		} catch {
			tags = [];
		}

		const vlog = await Vlog.create({
			owner: req.userId,
			title,
			description: (req.body.description || "").trim(),
			tags,
			videoFile: req.file.filename,
		});
		res.status(201).json(toPublicVlog(vlog, req));
	} catch (e) {
		console.log(e);
		if (req.file) removeFile(req.file.filename);
		res.status(500).json({ message: "Eroare de server" });
	}
});

// editează titlu / descriere / taguri
app.patch("/vlogs/:id", requireAuth, async (req, res) => {
	try {
		if (!mongoose.isValidObjectId(req.params.id))
			return res.status(404).json({ message: "Vlog inexistent" });

		const vlog = await Vlog.findOne({ _id: req.params.id, owner: req.userId });
		if (!vlog) return res.status(404).json({ message: "Vlog inexistent" });

		const { title, description, tags } = req.body;
		if (title !== undefined) {
			if (!String(title).trim())
				return res.status(400).json({ message: "Titlul nu poate fi gol" });
			vlog.title = String(title).trim();
		}
		if (description !== undefined)
			vlog.description = String(description).trim();
		if (tags !== undefined) vlog.tags = cleanTags(tags);

		await vlog.save();
		res.json(toPublicVlog(vlog, req));
	} catch (e) {
		console.log(e);
		res.status(500).json({ message: "Eroare de server" });
	}
});

// șterge
app.delete("/vlogs/:id", requireAuth, async (req, res) => {
	try {
		if (!mongoose.isValidObjectId(req.params.id))
			return res.status(404).json({ message: "Vlog inexistent" });

		const vlog = await Vlog.findOneAndDelete({
			_id: req.params.id,
			owner: req.userId,
		});
		if (!vlog) return res.status(404).json({ message: "Vlog inexistent" });
		removeFile(vlog.videoFile);
		res.status(204).end();
	} catch (e) {
		console.log(e);
		res.status(500).json({ message: "Eroare de server" });
	}
});

// un vlog după id (public, pentru pagina de vizionare); rămâne DUPĂ /vlogs/me
app.get("/vlogs/:id", optionalAuth, async (req, res) => {
	try {
		if (!mongoose.isValidObjectId(req.params.id))
			return res.status(404).json({ message: "Vlog inexistent" });
		const vlog = await Vlog.findById(req.params.id);
		if (!vlog) return res.status(404).json({ message: "Vlog inexistent" });
		res.json(toPublicVlog(vlog, req));
	} catch (e) {
		console.log(e);
		res.status(500).json({ message: "Eroare de server" });
	}
});

// +1 vizionare (public, apelat când se deschide pagina vlogului)
app.post("/vlogs/:id/view", async (req, res) => {
	try {
		if (!mongoose.isValidObjectId(req.params.id))
			return res.status(404).json({ message: "Vlog inexistent" });
		const vlog = await Vlog.findByIdAndUpdate(
			req.params.id,
			{ $inc: { views: 1 } },
			{ new: true },
		);
		if (!vlog) return res.status(404).json({ message: "Vlog inexistent" });
		res.json({ views: vlog.views });
	} catch (e) {
		console.log(e);
		res.status(500).json({ message: "Eroare de server" });
	}
});

// NOU: like (necesită cont). Atomic: filtrul cere ca userul să nu fie deja în likedBy,
// deci un user nu poate da două like-uri, nici cu click-uri repetate sau cereri paralele.
app.post("/vlogs/:id/like", requireAuth, async (req, res) => {
	try {
		if (!mongoose.isValidObjectId(req.params.id))
			return res.status(404).json({ message: "Vlog inexistent" });

		const updated = await Vlog.findOneAndUpdate(
			{ _id: req.params.id, likedBy: { $ne: req.userId } },
			{ $addToSet: { likedBy: req.userId }, $inc: { likes: 1 } },
			{ new: true },
		);
		if (updated) return res.json({ likes: updated.likes, liked: true });

		// nu s-a modificat nimic: ori nu există vlogul, ori e deja apreciat
		const existing = await Vlog.findById(req.params.id);
		if (!existing) return res.status(404).json({ message: "Vlog inexistent" });
		res.json({ likes: existing.likes, liked: true });
	} catch (e) {
		console.log(e);
		res.status(500).json({ message: "Eroare de server" });
	}
});

// NOU: scoate like-ul dat de userul curent
app.delete("/vlogs/:id/like", requireAuth, async (req, res) => {
	try {
		if (!mongoose.isValidObjectId(req.params.id))
			return res.status(404).json({ message: "Vlog inexistent" });

		const updated = await Vlog.findOneAndUpdate(
			{ _id: req.params.id, likedBy: req.userId },
			{ $pull: { likedBy: req.userId }, $inc: { likes: -1 } },
			{ new: true },
		);
		if (updated) return res.json({ likes: updated.likes, liked: false });

		const existing = await Vlog.findById(req.params.id);
		if (!existing) return res.status(404).json({ message: "Vlog inexistent" });
		res.json({ likes: existing.likes, liked: false });
	} catch (e) {
		console.log(e);
		res.status(500).json({ message: "Eroare de server" });
	}
});

// MUTAT AICI: erori multer (fișier prea mare, tip greșit) ca JSON; trebuie să fie ultimul
app.use((err, _req, res, _next) => {
	const msg =
		err.code === "LIMIT_FILE_SIZE" ? "Fișierul depășește 200 MB" : err.message;
	res.status(400).json({ message: msg || "Eroare" });
});

app.listen(PORT, () => console.log("Viata de caine"));
