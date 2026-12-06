import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import userModel from "../models/User";

// Extend Request for auth middleware
interface AuthRequest extends Request {
    userId?: string;
}

interface AuthBody {
    name?: string;
    email: string;
    password: string;
}

// ==================== SIGNUP ====================
export const signup = async (
    req: Request<{}, {}, AuthBody>,
    res: Response
): Promise<Response> => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "All fields are required",
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const demoEmail = process.env.DEMO_USER_EMAIL?.trim().toLowerCase();

        if (demoEmail && normalizedEmail === demoEmail) {
            return res.status(409).json({
                success: false,
                message: "This email is reserved for demo access",
            });
        }

        const existingUser = await userModel.findOne({ email: normalizedEmail });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "User already exists",
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await userModel.create({
            name,
            email: normalizedEmail,
            password: hashedPassword,
        });

        const { JWT_SECRET, NODE_ENV } = process.env;

        if (!JWT_SECRET) {
            throw new Error("JWT_SECRET not defined");
        }

        const token = jwt.sign(
            { userId: user._id.toString() },
            JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.cookie("token", token, {
            httpOnly: true,
            secure: NODE_ENV === "production",
            sameSite: NODE_ENV === "production" ? "none" : "strict",
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        // 🔥 FIXED: return token AND full user object (with _id + cartItems)
        return res.status(201).json({
            success: true,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                cartItems: (user as any).cartItems || {},
            },
            message: "You have signed up successfully",
            token,
        });

    } catch (error: unknown) {
        if (error instanceof Error) {
            console.error(error.message);
            return res.status(500).json({
                success: false,
                message: error.message,
            });
        }
        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

// ==================== LOGIN ====================
export const login = async (
    req: Request<{}, {}, AuthBody>,
    res: Response
): Promise<Response> => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required",
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const demoEmail = process.env.DEMO_USER_EMAIL?.trim().toLowerCase();
        const demoPassword = process.env.DEMO_USER_PASSWORD;
        const isDemoLogin =
            !!demoEmail &&
            !!demoPassword &&
            normalizedEmail === demoEmail &&
            password === demoPassword;

        let user = await userModel.findOne({ email: normalizedEmail });

        if (!user && isDemoLogin && demoPassword) {
            const hashedPassword = await bcrypt.hash(demoPassword, 10);
            user = await userModel.create({
                name: process.env.DEMO_USER_NAME?.trim() || "BlinkBasket Demo",
                email: normalizedEmail,
                password: hashedPassword,
            });
        }

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid credentials",
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid credentials",
            });
        }

        const { JWT_SECRET, NODE_ENV } = process.env;

        if (!JWT_SECRET) {
            throw new Error("JWT_SECRET not defined");
        }

        const token = jwt.sign(
            { userId: user._id.toString() },
            JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.cookie("token", token, {
            httpOnly: true,
            secure: NODE_ENV === "production",
            sameSite: NODE_ENV === "production" ? "none" : "strict",
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        // 🔥 FIXED: return token AND full user object (with _id + cartItems)
        return res.status(200).json({
            success: true,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                cartItems: (user as any).cartItems || {},
            },
            message: "You have signed in",
            token,
        });

    } catch (error: unknown) {
        if (error instanceof Error) {
            console.error(error.message);
            return res.status(500).json({
                success: false,
                message: error.message,
            });
        }
        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

// ==================== CHECK AUTH ====================
export const isAuth = async (
    req: AuthRequest,
    res: Response
): Promise<Response> => {
    try {
        const userId = req.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized",
            });
        }

        const user = await userModel.findById(userId).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        return res.status(200).json({
            success: true,
            user,
        });

    } catch (error: unknown) {
        if (error instanceof Error) {
            console.error(error.message);
            return res.status(500).json({
                success: false,
                message: error.message,
            });
        }
        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

// ==================== LOGOUT ====================
export const logout = async (
    req: Request,
    res: Response
): Promise<Response> => {
    try {
        const { NODE_ENV } = process.env;

        res.clearCookie("token", {
            httpOnly: true,
            secure: NODE_ENV === "production",
            sameSite: NODE_ENV === "production" ? "none" : "strict",
        });

        return res.json({
            success: true,
            message: "Logged out",
        });

    } catch (error: unknown) {
        if (error instanceof Error) {
            console.error(error.message);
            return res.json({
                success: false,
                message: error.message,
            });
        }
        return res.json({
            success: false,
            message: "Internal server error",
        });
    }
};

// ==================== GET PROFILE ====================
export const getProfile = async (
    req: Request,
    res: Response
): Promise<Response> => {
    try {
        const authRequest = req as AuthRequest;
        const userId = authRequest.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized",
            });
        }

        const user = await userModel.findById(userId).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        return res.json({
            success: true,
            user: {
                _id: user._id,
                firstName: user.name?.split(" ")[0] || "",
                lastName: user.name?.split(" ").slice(1).join(" ") || "",
                email: user.email,
                phone: user.phone || "",
                avatar: user.avatar || "",
                joinDate: user.createdAt || new Date(),
            },
        });

    } catch (error: unknown) {
        if (error instanceof Error) {
            console.error(error.message);
            return res.status(500).json({
                success: false,
                message: error.message,
            });
        }
        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

// ==================== UPDATE PROFILE ====================
export const updateProfile = async (
    req: Request,
    res: Response
): Promise<Response> => {
    try {
        const authRequest = req as AuthRequest;
        const userId = authRequest.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized",
            });
        }

        const { firstName, lastName, email, phone } = req.body;

        const user = await userModel.findByIdAndUpdate(
            userId,
            {
                name: `${firstName} ${lastName}`.trim(),
                email,
                phone,
            },
            { new: true }
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        return res.json({
            success: true,
            user: {
                _id: user._id,
                firstName: user.name?.split(" ")[0] || "",
                lastName: user.name?.split(" ").slice(1).join(" ") || "",
                email: user.email,
                phone: user.phone || "",
                avatar: user.avatar || "",
                joinDate: user.createdAt || new Date(),
            },
            message: "Profile updated successfully",
        });

    } catch (error: unknown) {
        if (error instanceof Error) {
            console.error(error.message);
            return res.status(500).json({
                success: false,
                message: error.message,
            });
        }
        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};