const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");
const multer = require("multer");
const fs = require("fs");
const path = require("path");

const app = express();

/* ============ CORS ============ */
app.use(cors({
  origin: "*",
  methods: ["GET", "POST"]
}));
app.use(express.json());

const server = http.createServer(app);

/* ============ SOCKET.IO ============ */
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

/* ============ UPLOAD FOLDER ============ */

const uploadPath = path.join(__dirname, "uploads");

if (!fs.existsSync(uploadPath)) {
  fs.mkdirSync(uploadPath);
}

app.use("/uploads", express.static(uploadPath));

/* ============ MULTER CONFIG ============ */

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage });

/* ============ UPLOAD API ============ */

app.post("/upload", upload.single("photo"), (req, res) => {
  res.json({
    image: `/uploads/${req.file.filename}`,   // localhost hata diya
  });
});

/* ============ CHAT SOCKET ============ */

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.on("join_room", ({ username, room }) => {
    socket.username = username;
    socket.room = room;

    socket.join(room);

    io.to(room).emit("user_joined", username);

    const usersInRoom = Array.from(io.sockets.adapter.rooms.get(room) || [])
      .map((id) => io.sockets.sockets.get(id)?.username);

    io.to(room).emit("users_list", usersInRoom);
  });

  socket.on("send_message", (data) => {
    socket.to(socket.room).emit("receive_message", data);
  });

  socket.on("typing", (username) => {
    socket.to(socket.room).emit("user_typing", username);
  });

  socket.on("stop_typing", () => {
    socket.to(socket.room).emit("user_stop_typing");
  });

  socket.on("disconnect", () => {
    if (socket.username && socket.room) {
      socket.to(socket.room).emit("user_left", socket.username);
    }
  });
});

/* ============ START SERVER ============ */

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log("Backend running on port", PORT);
});
