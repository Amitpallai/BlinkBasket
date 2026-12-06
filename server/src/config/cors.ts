import cors from "cors";

const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "https://blink-basket-six.vercel.app",
     // ← your frontend URL (exact)
    process.env.FRONTEND_URL,
].filter(Boolean) as string[];

export const corsMiddleware = cors({
    origin: (origin, callback) => {
        if (!origin) return callback(null, true);          // curl/Postman
        if (allowedOrigins.includes(origin)) return callback(null, true);
        console.error(`❌ CORS blocked: ${origin}`);
        return callback(new Error(`CORS blocked: ${origin}`));
    },
    credentials: true,                                     // 🔥 REQUIRED for cookies
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
});