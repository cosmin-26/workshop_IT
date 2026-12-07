import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import multer from "multer";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { pipeline } from "node:stream/promises";

const app = express();
const PORT = process.env.PORT || 6969;
const { MONGODB_URL, JWT_SECRET } = process.env;

if (!MONGODB_URL || !JWT_SECRET) {
	console.error("Lipseste MONGODB_URL sau JWT_SECRET din .env");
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
		likedBy: { type: [mongoose.Schema.Types.ObjectId], default: [] },
		videoFile: { type: String, required: true }, // numele fișierului din GridFS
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

const optionalAuth = (req, _res, next) => {
	const header = req.headers.authorization || "";
	const token = header.startsWith("Bearer ") ? header.slice(7) : null;
	if (token) {
		try {
			req.userId = jwt.verify(token, JWT_SECRET).id;
		} catch {
			// token invalid: continuăm ca vizitator
		}
	}
	next();
};

const toPublicVlog = (v, req) => ({
	id: v._id.toString(),
	title: v.title,
	description: v.description,
	tags: v.tags,
	views: v.views,
	likes: v.likes ?? 0,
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

/* ------------------------------ VIDEO (GridFS) ------------------------------ */

// multer ține fișierul doar temporar, până ajunge în MongoDB
const upload = multer({
	storage: multer.diskStorage({
		destination: os.tmpdir(),
		filename: (_req, file, cb) =>
			cb(null, randomUUID() + path.extname(file.originalname).toLowerCase()),
	}),
	fileFilter: (_req, file, cb) =>
		file.mimetype.startsWith("video/")
			? cb(null, true)
			: cb(new Error("Doar fișiere video")),
	limits: { fileSize: 50 * 1024 * 1024 },
});

const getBucket = () =>
	new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
		bucketName: "videos",
	});

const saveVideo = (file) =>
	pipeline(
		fs.createReadStream(file.path),
		getBucket().openUploadStream(file.filename, {
			metadata: { contentType: file.mimetype || "video/mp4" },
		}),
	);

const removeTemp = (file) => file && fs.unlink(file.path, () => {});

const removeFile = async (name) => {
	try {
		const bucket = getBucket();
		for (const f of await bucket.find({ filename: name }).toArray())
			await bucket.delete(f._id);
	} catch (e) {
		console.log(e);
	}
};

// TEMPORAR: mută videourile vechi din folderul uploads/ în MongoDB.
// După ce le-ai mutat, poți șterge tot blocul.
mongoose.connection.once("open", async () => {
	try {
		if (!fs.existsSync("uploads")) return;
		for (const name of fs.readdirSync("uploads")) {
			if (await getBucket().find({ filename: name }).hasNext()) continue;
			await saveVideo({ path: path.join("uploads", name), filename: name });
			console.log("mutat:", name);
		}
	} catch (e) {
		console.log(e);
	}
});

// servește videourile din MongoDB (cu range requests, ca să meargă seek-ul)
app.get("/uploads/:name", async (req, res) => {
	try {
		const bucket = getBucket();
		const [file] = await bucket.find({ filename: req.params.name }).toArray();
		if (!file) return res.status(404).json({ message: "Video inexistent" });

		const size = file.length;
		let start = 0;
		let end = size - 1;

		const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
		if (match && (match[1] || match[2])) {
			if (match[1]) {
				start = Number(match[1]);
				if (match[2]) end = Math.min(Number(match[2]), end);
			} else {
				start = Math.max(size - Number(match[2]), 0);
			}
			if (start > end)
				return res.status(416).set("Content-Range", `bytes */${size}`).end();
			res.status(206).set("Content-Range", `bytes ${start}-${end}/${size}`);
		}

		res.set({
			"Content-Type": file.metadata?.contentType || "video/mp4",
			"Content-Length": end - start + 1,
			"Accept-Ranges": "bytes",
		});

		await pipeline(
			bucket.openDownloadStream(file._id, { start, end: end + 1 }),
			res,
		);
	} catch (e) {
		// browserul închide des conexiunea la seek; nu e o eroare reală
		if (e.code !== "ERR_STREAM_PREMATURE_CLOSE") console.log(e);
		if (!res.headersSent) res.status(500).json({ message: "Eroare de server" });
	}
});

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

// feed cu vlogurile tuturor, cele mai noi primele (public)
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
			removeTemp(req.file);
			return res.status(400).json({ message: "Titlul este obligatoriu" });
		}

		let tags = [];
		try {
			tags = cleanTags(JSON.parse(req.body.tags || "[]"));
		} catch {
			tags = [];
		}

		await saveVideo(req.file);

		const vlog = await Vlog.create({
			owner: req.userId,
			title,
			description: (req.body.description || "").trim(),
			tags,
			videoFile: req.file.filename,
		});

		removeTemp(req.file);
		res.status(201).json(toPublicVlog(vlog, req));
	} catch (e) {
		console.log(e);
		if (req.file) {
			removeTemp(req.file);
			await removeFile(req.file.filename);
		}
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
		await removeFile(vlog.videoFile);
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

// like (necesită cont). Atomic: un user nu poate da două like-uri.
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

		const existing = await Vlog.findById(req.params.id);
		if (!existing) return res.status(404).json({ message: "Vlog inexistent" });
		res.json({ likes: existing.likes, liked: true });
	} catch (e) {
		console.log(e);
		res.status(500).json({ message: "Eroare de server" });
	}
});

// scoate like-ul dat de userul curent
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

app.use((err, _req, res, _next) => {
	const msg =
		err.code === "LIMIT_FILE_SIZE" ? "Fișierul depășește 50 MB" : err.message;
	res.status(400).json({ message: msg || "Eroare" });
});

app.listen(PORT, () => console.log("Viata de caine"));
