require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const users = require('./users');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = 3000;

const ALL_USERS = Object.keys(users);

app.use(express.json());
app.use(express.static('public'));

app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  const user = users[username];

  if (!user) {
    return res.status(401).json({ error: 'User not found' });
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);

  if (!passwordMatches) {
    return res.status(401).json({ error: 'Wrong password' });
  }

  const token = jwt.sign({ username }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, username });
});

function getRoomId(userA, userB) {
  return [userA, userB].sort().join('-');
}

// Check every socket connection has a valid login token
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error('No token provided'));
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.username = decoded.username;
    next();
  } catch (err) {
    next(new Error('Invalid token'));
  }
});

io.on('connection', (socket) => {
  const username = socket.username;
  console.log(username + ' connected');

  // Automatically join their private rooms + the group room
  ALL_USERS.forEach(otherUser => {
    if (otherUser !== username) {
      socket.join(getRoomId(username, otherUser));
    }
  });
  socket.join('family-group');

  socket.on('send-message', ({ room, text }) => {
    // Security check: only allow sending to rooms this person belongs to
    const isPrivateRoomValid = room.split('-').includes(username);
    const isGroupRoom = room === 'family-group';
    if (!isPrivateRoomValid && !isGroupRoom) return;

    io.to(room).emit('receive-message', {
      room,
      from: username,
      text,
      time: new Date().toLocaleTimeString()
    });
  });

  socket.on('disconnect', () => {
    console.log(username + ' disconnected');
  });
});

server.listen(PORT, () => {
  console.log(`Server is running! Open your browser and go to http://localhost:${PORT}`);
});