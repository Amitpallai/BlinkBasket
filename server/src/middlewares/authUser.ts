import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

interface AuthRequest extends Request {
    userId?: string;
}

export const authUser = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void | Response> => {
    try {
        // 🔥 Read from BOTH header AND cookie
        const authHeader = req.headers.authorization;
        const headerToken = authHeader?.startsWith("Bearer ")
            ? authHeader.slice(7)
            : authHeader;

        const cookieToken = (req as any).cookies?.token;

        const token = headerToken || cookieToken;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "authentication token required",
            });
        }

        const secret = process.env.JWT_SECRET;
        if (!secret) {
            console.error("JWT_SECRET not defined");
            return res.status(500).json({
                success: false,
                message: "Server configuration error",
            });
        }

        const decoded = jwt.verify(token, secret) as { userId: string };
        req.userId = decoded.userId;
        next();
    } catch (error: unknown) {
        if (error instanceof Error) {
            console.error("authUser error:", error.message);
        }
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token",
        });
    }
};