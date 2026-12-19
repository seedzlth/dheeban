// Standalone (non-Claude) page: provide the same window.claude.use('room') the game expects,
// backed by Socket.io. The `io` global comes from /socket.io/socket.io.js served by the relay.
import { connectRoom } from './socket-room.js';

const roomPromise = typeof window.io === 'function' ? connectRoom(window.io) : Promise.resolve(null);
window.claude = { use: (name) => (name === 'room' ? roomPromise : Promise.resolve(null)) };
