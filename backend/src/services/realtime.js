const { Server } = require('socket.io');
const env = require('../config/env');
const { verifyAccessToken, resolveUser } = require('../middleware/auth');

let io = null;

// Clients never relay messages themselves: the API saves a message and then pushes it to the
// sender's and receiver's private rooms. A socket can only join its own room.
function initRealtime(server) {
  io = new Server(server, { cors: { origin: env.corsOrigins, credentials: true } });

  io.use(async (socket, next) => {
    try {
      const claims = await verifyAccessToken(socket.handshake.auth?.token || '');
      const user = await resolveUser(claims);
      if (user.status !== 'approved') return next(new Error('Account not approved'));
      socket.data.userId = user.id;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => socket.join(`user:${socket.data.userId}`));
  return io;
}

function emitToUser(userId, event, payload) {
  io?.to(`user:${userId}`).emit(event, payload);
}

const getIo = () => io;

module.exports = { initRealtime, emitToUser, getIo };
