const express = require("express");
const http = require("http");
const cors = require("cors");
const dotenv = require("dotenv");
const { Server } = require("socket.io");
const connectDB = require("./config/db");

dotenv.config();
connectDB();

const app = express();
const server = http.createServer(app);

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());

app.get("/", (req, res) => {
  res.send("CollabDocs API is running");
});

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/documents", require("./routes/documentRoutes"));

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL,
    methods: ["GET", "POST", "PUT"],
  },
});

const onlineUsersByDocument = {};

io.on("connection", (socket) => {
  console.log("Socket connected:", socket.id);

  socket.on("join_document", ({ documentId, username }) => {
    socket.join(documentId);

    socket.data.documentId = documentId;
    socket.data.username = username;

    if (!onlineUsersByDocument[documentId]) {
      onlineUsersByDocument[documentId] = new Map();
    }

    onlineUsersByDocument[documentId].set(socket.id, username);

    io.to(documentId).emit("presence_update", {
      users: Array.from(onlineUsersByDocument[documentId].values()),
      count: onlineUsersByDocument[documentId].size,
    });

    socket.to(documentId).emit("user_joined", {
      message: `${username} joined the document`,
    });
  });

  socket.on("document_change", ({ documentId, title, content }) => {
    socket.to(documentId).emit("receive_document_change", {
      title,
      content,
    });
  });

  socket.on("typing", ({ documentId, username }) => {
    socket.to(documentId).emit("show_typing", `${username} is typing...`);
  });

  socket.on("stop_typing", ({ documentId }) => {
    socket.to(documentId).emit("show_typing", "");
  });

  socket.on("disconnect", () => {
    const { documentId, username } = socket.data || {};

    if (documentId && onlineUsersByDocument[documentId]) {
      onlineUsersByDocument[documentId].delete(socket.id);

      io.to(documentId).emit("presence_update", {
        users: Array.from(onlineUsersByDocument[documentId].values()),
        count: onlineUsersByDocument[documentId].size,
      });

      socket.to(documentId).emit("user_left", {
        message: `${username || "A user"} left the document`,
      });

      if (onlineUsersByDocument[documentId].size === 0) {
        delete onlineUsersByDocument[documentId];
      }
    }

    console.log("Socket disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});