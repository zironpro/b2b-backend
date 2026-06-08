import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@apollo/server/express4";
import path from "path";
import fs from "fs";
import adminRouter from "./admin/adminRoutes";
import { typeDefs, resolvers } from "./graphql/schema";
import { getContextUser } from "./middleware/auth";

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 4000;
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/healthcare";

const app = express();

// Standard Middlewares
app.use(
  cors({
    origin: [
      "http://localhost:3000", // patient frontend
      "http://localhost:3001", // admin frontend
      "http://localhost:3002", // fallback port
    ],
    credentials: true,
  })
);
app.use(express.json());

// Serve static uploaded files for backward compatibility with existing images on disk
const uploadDir = path.resolve(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use("/uploads", express.static(uploadDir));

// Basic Root Health Check
app.get("/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date() });
});

// Mount Admin REST Routes
app.use("/admin", adminRouter);

// Database Connection & Server Startup Helper
async function startServer() {
  try {
    // Connect to MongoDB
    await mongoose.connect(MONGODB_URI);
    console.log("Successfully connected to MongoDB");

    // Initialize Apollo Server
    const server = new ApolloServer<{ user: any }>({
      typeDefs,
      resolvers,
    });

    await server.start();

    // Set up Apollo middleware on Express app at /graphql
    app.use(
      "/graphql",
      expressMiddleware(server, {
        context: async ({ req }) => {
          const authHeader = req.headers.authorization;
          const user = getContextUser(authHeader);
          return { user };
        },
      })
    );

    // Listen on PORT
    app.listen(PORT, () => {
      console.log(`Server is running at http://localhost:${PORT}`);
      console.log(`GraphQL endpoint: http://localhost:${PORT}/graphql`);
      console.log(`Admin REST endpoint: http://localhost:${PORT}/admin`);
    });
  } catch (error) {
    console.error("Failed to start the server:", error);
    process.exit(1);
  }
}

startServer();
