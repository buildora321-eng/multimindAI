
import express from "express";
import dotenv from "dotenv";
import "dotenv/config";

import { registerHealth, serviceUrl } from "../../shared/serviceRuntime.js";
import router from "./routes/agent.route.js";
import connectDb from "./config/db.js";
import { serveGeneratedFile } from "./utils/fileStore.js";

dotenv.config();

const port = process.env.PORT || 8003;

const app = express();
serviceUrl("CHAT_SERVICE");
registerHealth(app);


// Middleware
app.use("/chat", express.json({ limit: "6mb" }));

// Generated PDFs and slide decks (stored in MongoDB, see utils/fileStore.js)
app.get("/generated/:name", (req, res, next) => serveGeneratedFile(req, res).catch(next));

// Routes
app.use("/", router);

app.get("/", (req, res) => {
    res.json({ message: "hey buddy i'm agent" });
});

app.listen(port, () => {
    console.log(`agent started at ${port}`);
    if (process.env.MONGODB_URI) connectDb();
    else console.warn("MONGODB_URI is not set: generated files are kept on local disk only.");
});
