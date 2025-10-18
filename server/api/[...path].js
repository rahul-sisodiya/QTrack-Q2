import app from "../app.js";

// Catch-all Vercel Node function to handle any path under /api/*
export default (req, res) => {
  return app(req, res);
};