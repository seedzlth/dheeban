// Standalone (non-Claude) page: provide the same window.claude.use('room') the game expects,
// backed by Socket.io. The `io` global comes from /socket.io/socket.io.js served by the relay.
import { connectRoom } from './socket-room.js';

// Straight to WebSocket (saves several round trips on a slow phone network); if a network
// blocks WebSockets, socket.io falls back to long-polling.
const roomPromise = typeof window.io === 'function'
  ? connectRoom(window.io, { transports: ['websocket', 'polling'], tryAllTransports: true })
  : Promise.resolve(null);
window.claude = { use: (name) => (name === 'room' ? roomPromise : Promise.resolve(null)) };
