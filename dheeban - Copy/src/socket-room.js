// A browser-side implementation of the Artifact "room" API on top of Socket.io,
// so the same game code (net.js) runs on a normal website. Pass the socket.io `io` function.
export function connectRoom(io, { url, timeoutMs = 8000, onReconnect, ...ioOpts } = {}) {
  return new Promise((resolve) => {
    const socket = url ? io(url, ioOpts) : io(ioOpts);
    const rooms = new Map(); // name -> { members: Map(peer -> {presence, updatedAt}), handlers: Set }
    let me = null;
    let everConnected = false;
    let settled = false;
    let online = null;
    const onlineHandlers = new Set();
    socket.on('online', (n) => {
      if (!Number.isFinite(n)) return;
      online = n;
      for (const h of [...onlineHandlers]) h(n);
    });
    const done = (v) => { if (!settled) { settled = true; resolve(v); } };
    const timer = setTimeout(() => { done(null); socket.close(); }, timeoutMs);

    const get = (name) => { if (!rooms.has(name)) rooms.set(name, { members: new Map(), handlers: new Set() }); return rooms.get(name); };
    const snap = (name) => [...get(name).members.entries()].map(([peer, m]) => ({
      peer, by: null, isMe: peer === me, sameTab: peer === me, kind: 'viewer', guest: false,
      presence: Object.freeze({ ...m.presence }), updatedAt: m.updatedAt,
    }));
    const notify = (name, change) => {
      const r = rooms.get(name);
      if (!r) return;
      queueMicrotask(() => {
        const peers = snap(name);
        const pick = (ids) => peers.filter((p) => ids.includes(p.peer));
        for (const h of [...r.handlers]) {
          h({
            peers, joined: pick(change.joined || []), updated: pick(change.updated || []),
            left: (change.left || []).map((id) => ({ peer: id, presence: {}, isMe: false })),
          });
        }
      });
    };

    socket.on('pres', ({ name, peer, presence }) => {
      const r = rooms.get(name);
      if (!r) return;
      const had = r.members.has(peer);
      r.members.set(peer, { presence: presence || {}, updatedAt: Date.now() });
      notify(name, had ? { updated: [peer] } : { joined: [peer] });
    });
    socket.on('left', ({ name, peer }) => {
      const r = rooms.get(name);
      if (r && r.members.delete(peer)) notify(name, { left: [peer] });
    });

    const roomApi = (name) => ({
      name,
      async presence(patch) {
        const r = rooms.get(name);
        const m = r && r.members.get(me);
        if (!m || !patch || typeof patch !== 'object' || Array.isArray(patch)) return;
        for (const [k, v] of Object.entries(patch)) {
          if (v === null) delete m.presence[k]; else m.presence[k] = JSON.parse(JSON.stringify(v));
        }
        m.updatedAt = Date.now();
        socket.emit('presence', { name, patch });
        notify(name, { updated: [me] });
      },
      peers: () => snap(name),
      onPeers(handler) {
        get(name).handlers.add(handler);
        queueMicrotask(() => handler({ peers: snap(name), joined: snap(name), left: [], updated: [] }));
        return () => get(name).handlers.delete(handler);
      },
      connected: () => socket.connected,
      onConnection(h) { queueMicrotask(() => h(socket.connected)); return () => {}; },
      async leave() {
        const r = rooms.get(name);
        if (!r || !r.members.has(me)) return;
        r.members.delete(me);
        socket.emit('leave', name);
        notify(name, { left: [me] });
        rooms.delete(name);
      },
      async emit() {},
      on: () => () => {},
    });

    const join = (name) => new Promise((ok, fail) => {
      socket.emit('join', name, (res) => {
        if (!res || res.error) { fail(new Error(res ? res.error : 'no-reply')); return; }
        me = res.me;
        const r = get(name);
        r.members = new Map(Object.entries(res.peers).map(([peer, presence]) => [peer, { presence, updatedAt: Date.now() }]));
        ok(roomApi(name));
      });
    });

    socket.on('connect', async () => {
      if (everConnected) {
        // The server forgets us on reconnect (new id). Starting over is safer than a half-broken game.
        if (onReconnect) onReconnect(); else if (typeof location !== 'undefined') location.reload();
        return;
      }
      everConnected = true;
      clearTimeout(timer);
      try {
        const lobby = await join('');
        const onOnline = (h) => { onlineHandlers.add(h); if (online != null) queueMicrotask(() => h(online)); return () => onlineHandlers.delete(h); };
        done({ ...lobby, join, onOnline, close: () => socket.close() });
      } catch { done(null); socket.close(); }
    });
    socket.on('connect_error', () => { /* the timeout reports failure; socket.io keeps retrying */ });
  });
}
