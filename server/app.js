const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const sanitizeInput = require("./middleware/sanitize");
const errorHandler = require("./middleware/errorHandler");
const connectDB = require("./config/db");

const app = express();
// Vercel is the first proxy. Required so express-rate-limit can read the real client IP.
app.set("trust proxy", 1);

// The API is called from a different origin (the client Vercel project).
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

// CORS
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "http://127.0.0.1:3000",
  ...(process.env.CLIENT_URL
    ? process.env.CLIENT_URL.split(",").map((s) => s.trim().replace(/\/+$/, ""))
    : []),
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (curl, mobile apps, server-to-server)
      if (!origin) return callback(null, true);

      const cleanOrigin = origin.replace(/\/+$/, "");

      // Check explicitly allowed origins
      if (allowedOrigins.includes(cleanOrigin)) {
        return callback(null, true);
      }

      // Allow any Vercel deployment preview / production domain (*.vercel.app)
      try {
        const url = new URL(origin);
        if (url.hostname.endsWith(".vercel.app")) {
          return callback(null, true);
        }
      } catch {}

      // Allow all origins in non-production
      if (process.env.NODE_ENV !== "production") {
        return callback(null, true);
      }

      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

// Body parser
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(sanitizeInput);

// Serve uploaded files statically
const path = require("path");
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Logger (dev only)
if (process.env.NODE_ENV !== "production") app.use(morgan("dev"));

// Health stays available even when the database is down.
app.get("/api/health", async (req, res) => {
  try {
    await connectDB();
    res.json({
      success: true,
      message: "Excellup API running",
      database: "connected",
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      message: "Excellup API running but database is unavailable",
      database: err.message,
    });
  }
});

// Vercel invokes this app per request and does not wait for server.js.
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    err.statusCode = 503;
    next(err);
  }
});

// Rate limiter for auth routes
const authLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute window
  max: process.env.NODE_ENV === "production" ? 100 : 1000, // High limit for smooth testing
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Do not count successful logins
  message: {
    success: false,
    message: "Too many requests, please try again in a minute.",
  },
});

// General API rate limiter
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: process.env.NODE_ENV === "production" ? 300 : 2000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many API requests, please slow down.",
  },
});

// Routes
app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter, require("./routes/authRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/students", require("./routes/studentRoutes"));
app.use("/api/teachers", require("./routes/teacherRoutes"));
app.use("/api/courses", require("./routes/courseRoutes"));
app.use("/api/subjects", require("./routes/subjectRoutes"));
app.use("/api/batches", require("./routes/batchRoutes"));
app.use("/api/attendance", require("./routes/attendanceRoutes"));
app.use("/api/materials", require("./routes/materialRoutes"));
app.use("/api/tests", require("./routes/testRoutes"));
app.use("/api/questions", require("./routes/questionRoutes"));
app.use("/api/test-attempts", require("./routes/testAttemptRoutes"));
app.use("/api/announcements", require("./routes/announcementRoutes"));
app.use("/api/doubts", require("./routes/doubtRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/audit-logs", require("./routes/auditLogRoutes"));
app.use("/api/dashboard", require("./routes/dashboardRoutes"));
app.use("/api/reports", require("./routes/reportRoutes"));
app.use("/api/lms", require("./routes/lmsRoutes"));
app.use("/api/finance", require("./routes/financeRoutes"));

// 404
app.use((req, res) =>
  res.status(404).json({ success: false, message: "Route not found" }),
);

// Error handler (must be last)
app.use(errorHandler);

module.exports = app;
