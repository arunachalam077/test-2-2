const http = require('http');
const { Server } = require('socket.io');

const BASE_PORT = process.env.SOCKET_PORT ? Number(process.env.SOCKET_PORT) : 4000;

const httpServer = http.createServer();
const io = new Server(httpServer, {
  cors: {
    origin: true, // Allow all origins for external access
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);
  
  socket.on('join', ({ roomId, username }) => {
    if (!roomId) return;
    console.log(`Client ${socket.id} joining room: ${roomId} as ${username || 'Anonymous'}`);
    socket.join(roomId);
    socket.data.username = username || 'Anonymous';
    socket.to(roomId).emit('system', `${socket.data.username} joined`);
  });

  socket.on('message', ({ roomId, text }) => {
    if (!roomId || !text) return;
    const payload = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      roomId,
      username: socket.data.username || 'Anonymous',
      text,
      timestamp: Date.now(),
    };
    io.to(roomId).emit('message', payload);
  });

  socket.on('leave', ({ roomId }) => {
    if (!roomId) return;
    socket.leave(roomId);
    socket.to(roomId).emit('system', `${socket.data.username || 'Anonymous'} left`);
  });

  socket.on('disconnecting', () => {
    const username = socket.data.username || 'Anonymous';
    for (const roomId of socket.rooms) {
      if (roomId !== socket.id) {
        socket.to(roomId).emit('system', `${username} disconnected`);
      }
    }
  });
});

function listenWithFallback(port, attemptsLeft) {
  httpServer
    .listen(port, '0.0.0.0', () => {
      // eslint-disable-next-line no-console
      console.log(`Socket.IO server running on http://0.0.0.0:${port}`);
      console.log(`External access: http://YOUR_IP:${port}`);
    })
    .on('error', (err) => {
      if (err && err.code === 'EADDRINUSE' && attemptsLeft > 0) {
        const nextPort = port + 1;
        // eslint-disable-next-line no-console
        console.warn(`Port ${port} in use, trying ${nextPort}...`);
        setTimeout(() => listenWithFallback(nextPort, attemptsLeft - 1), 250);
      } else {
        // eslint-disable-next-line no-console
        console.error('Failed to start Socket.IO server:', err);
        process.exit(1);
      }
    });
}

listenWithFallback(BASE_PORT, 10);


