import express from "express"
import mongoose from "mongoose"
import cors from "cors"
import "dotenv/config"
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto"
import { promisify } from "node:util"

const app = express();
const PORT = 3000;
const derivePasswordHash = promisify(scrypt);
const passwordOptions = { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const siteUrl = new URL(process.env.FRONTEND_URL || "http://localhost:5173").origin;
const sessionAge = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = { httpOnly: true, sameSite: "lax", secure: siteUrl.startsWith("https:"), path: "/" };

app.use(cors({ origin: siteUrl, credentials: true }))
app.use((req, res, next) => {
    if (req.method === "POST" && req.headers.origin && req.headers.origin !== siteUrl) {
        return res.status(403).json({ message: "Request origin is not allowed." });
    }
    next();
})
app.use(express.json())

mongoose.connect(process.env.MONGO_URI).then(() => {
    console.log("Connectat la baza de date frate");
}).catch((error) => {
    console.error("n a mers frate:", error.name);
})

const userSchema = new mongoose.Schema({
    name: String,
    phone: String,
    email: String,
    passwordHash: String,
    sessionHash: { type: String, index: true },
    sessionExpires: Date,
    resetHash: { type: String, index: true },
    resetExpires: Date,
})
userSchema.index({ email: 1 }, {
    unique: true,
    partialFilterExpression: { email: { $type: "string" } },
});

const userModel = mongoose.model('users', userSchema);

function hashToken(token) {
    return createHash("sha256").update(token).digest("hex");
}

async function hashPassword(password) {
    const salt = randomBytes(16).toString("hex");
    const hash = await derivePasswordHash(password, salt, 64, passwordOptions);
    return `scrypt:${salt}:${hash.toString("hex")}`;
}

function sessionCookie(req) {
    return /(?:^|;\s*)vlog_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || "")?.[1];
}

async function startSession(user, res) {
    const token = randomBytes(32).toString("hex");
    const result = await userModel.updateOne({ _id: user._id, passwordHash: user.passwordHash }, {
        sessionHash: hashToken(token),
        sessionExpires: new Date(Date.now() + sessionAge),
    });
    if (!result.matchedCount) return false;
    res.cookie("vlog_session", token, { ...cookieOptions, maxAge: sessionAge });
    return true;
}

function validPassword(password, confirmation) {
    return typeof password === "string" && password.length >= 8 &&
        password.length <= 128 && password === confirmation;
}

function readEmail(value) {
    return typeof value === "string" ? value.trim().toLowerCase() : "";
}

app.post("/user-post", async (req, res) => {
    const body = req.body ?? {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const email = readEmail(body.email);
    const { password, confirmPassword } = body;

    if (!name || name.length > 100 || !phone || phone.length > 32 ||
        email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ message: "Enter a valid name, telephone number, and email." });
    }

    if (!validPassword(password, confirmPassword)) {
        return res.status(400).json({ message: "Passwords must match and contain 8 to 128 characters." });
    }

    try {
        await userModel.init();
        const user = await userModel.create({ name, phone, email, passwordHash: await hashPassword(password) });
        await startSession(user, res);
        return res.status(201).json({ message: "Your account has been created." });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: "An account with that email already exists." });
        }
        return res.status(500).json({ message: "Unable to create your account. Please try again." });
    }
})

app.post("/login", async (req, res) => {
    const email = readEmail(req.body?.email);
    const password = req.body?.password;
    if (!email || typeof password !== "string" || password.length > 128) {
        return res.status(400).json({ message: "Enter your email and password." });
    }

    const user = await userModel.findOne({ email });
    if (!user?.passwordHash) {
        return res.status(404).json({ message: "No account found for this email." });
    }

    const [, salt, storedHash] = user.passwordHash.split(":");
    const expected = Buffer.from(storedHash, "hex");
    const hash = await derivePasswordHash(password, salt, 64, passwordOptions);
    if (expected.length !== hash.length || !timingSafeEqual(expected, hash) || !(await startSession(user, res))) {
        return res.status(401).json({ message: "Invalid email or password." });
    }
    return res.json({ message: "You are logged in." });
});

app.get("/me", async (req, res) => {
    res.set("Cache-Control", "no-store");
    const token = sessionCookie(req);
    const user = token && await userModel.findOne({
        sessionHash: hashToken(token),
        sessionExpires: { $gt: new Date() },
    }).select("name phone email");
    if (!user) return res.status(401).json({ message: "Log in to continue." });
    return res.json(user);
});

app.post("/logout", async (req, res) => {
    const token = sessionCookie(req);
    if (token) {
        await userModel.updateOne({ sessionHash: hashToken(token) }, {
            $unset: { sessionHash: 1, sessionExpires: 1 },
        });
    }
    res.clearCookie("vlog_session", cookieOptions);
    return res.json({ message: "You are logged out." });
});

app.post("/forgot-password", async (req, res) => {
    const user = await userModel.findOne({ email: readEmail(req.body?.email) });
    if (!user?.passwordHash) {
        return res.status(404).json({ message: "No account found for this email." });
    }
    const resendKey = process.env.RESEND_API || process.env.RESEND_API_KEY;
    if (!resendKey || !process.env.RESET_FROM_EMAIL) {
        return res.status(503).json({ message: "Password reset email is not available yet." });
    }

    const token = randomBytes(32).toString("hex");
    const resetHash = hashToken(token);
    const resetAge = 30 * 60 * 1000;
    const result = await userModel.updateOne({
        _id: user._id,
        $or: [{ resetExpires: { $exists: false } }, { resetExpires: { $lte: new Date(Date.now() + resetAge - 60_000) } }],
    }, { resetHash, resetExpires: new Date(Date.now() + resetAge) });
    if (!result.matchedCount) {
        return res.json({ message: "Check your inbox for the password reset link." });
    }

    try {
        const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({
                from: process.env.RESET_FROM_EMAIL,
                to: [user.email],
                subject: "Reset password",
                text: `Reset ur Vlog IT password.\n\n${siteUrl}/reset-password#${token}\n\nThis link expires in 30 minutes.`,
            }),
            signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) throw new Error("Email delivery failed");
    } catch {
        await userModel.updateOne({ _id: user._id, resetHash }, { $unset: { resetHash: 1, resetExpires: 1 } });
        return res.status(502).json({ message: "Could not send the reset email. Please try again." });
    }
    return res.json({ message: "Check your inbox for the password reset link." });
});

app.post("/reset-password", async (req, res) => {
    const { token, password, confirmPassword } = req.body ?? {};
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
        return res.status(400).json({ message: "This reset link is invalid or expired." });
    }
    if (!validPassword(password, confirmPassword)) {
        return res.status(400).json({ message: "Passwords must match and contain 8 to 128 characters." });
    }
    const resetHash = hashToken(token);
    if (!(await userModel.exists({ resetHash, resetExpires: { $gt: new Date() } }))) {
        return res.status(400).json({ message: "This reset link is invalid or expired." });
    }
    const passwordHash = await hashPassword(password);
    const result = await userModel.updateOne({ resetHash, resetExpires: { $gt: new Date() } }, {
        passwordHash,
        $unset: { resetHash: 1, resetExpires: 1, sessionHash: 1, sessionExpires: 1 },
    });
    if (!result.matchedCount) return res.status(400).json({ message: "This reset link is invalid or expired." });
    return res.json({ message: "Your password was reset." });
});

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status === 400 ? 400 : 500;
    return res.status(status).json({ message: status === 400 ? "Invalid request." : "Something went wrong. Please try again." });
});

app.listen(PORT, () => {
    console.log(`Listening on port ${PORT}`);
})
