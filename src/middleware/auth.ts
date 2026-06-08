import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "supersecretjwtkey123!";

export interface AuthUser {
  id: string;
  role: "patient" | "admin";
}

// Extend Request interface to include user
export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

// Express Middleware for REST routes
export const authenticateJWT = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers.authorization;

  if (authHeader) {
    const token = authHeader.split(" ")[1]; // Bearer <token>

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
      if (err) {
        return res.status(403).json({ message: "Invalid or expired token" });
      }
      
      const payload = decoded as { id: string; role: "patient" | "admin" };
      req.user = {
        id: payload.id,
        role: payload.role,
      };
      next();
    });
  } else {
    res.status(401).json({ message: "Authorization header required" });
  }
};

// Express Guard Middleware for Admin-only routes
export const requireAdmin = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user || req.user.role !== "admin") {
    res.status(403).json({ message: "Access forbidden: Admins only" });
    return;
  }
  next();
};

// Helper for GraphQL Context verification
export const getContextUser = (token?: string): AuthUser | null => {
  if (!token) return null;
  
  try {
    const cleanToken = token.startsWith("Bearer ") ? token.split(" ")[1] : token;
    const decoded = jwt.verify(cleanToken, JWT_SECRET) as { id: string; role: "patient" | "admin" };
    return {
      id: decoded.id,
      role: decoded.role,
    };
  } catch (err) {
    return null;
  }
};
