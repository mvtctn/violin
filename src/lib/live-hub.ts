import "server-only";

export type RoomPoller<TSnapshot> = {
  intervalMs: number;
  fetchSnapshot: () => Promise<TSnapshot>;
};

type RoomEntry<TSnapshot> = {
  subscribers: Set<(snap: TSnapshot) => void>;
  snapshot: TSnapshot | null;
  timer: ReturnType<typeof setInterval> | null;
  bumpTimer: ReturnType<typeof setTimeout> | null;
  polling: boolean;
  poller: RoomPoller<TSnapshot>;
};

const g = globalThis as unknown as {
  __violinLiveRooms?: Map<string, RoomEntry<unknown>>;
};

function rooms(): Map<string, RoomEntry<unknown>> {
  if (!g.__violinLiveRooms) g.__violinLiveRooms = new Map();
  return g.__violinLiveRooms;
}

async function runPoll<TSnapshot>(roomKey: string, entry: RoomEntry<TSnapshot>) {
  if (entry.polling || entry.subscribers.size === 0) return;
  entry.polling = true;
  try {
    const snap = await entry.poller.fetchSnapshot();
    entry.snapshot = snap;
    for (const cb of entry.subscribers) {
      try {
        cb(snap);
      } catch {
        /* ignore subscriber callback error */
      }
    }
  } catch {
    /* ignore transient poll error */
  } finally {
    entry.polling = false;
  }
}

/**
 * Subscribes a client to a shared room poller.
 * 100 clients in the same room share 1 Postgres poll instead of 100x queries/sec.
 */
export function subscribeRoom<TSnapshot>(
  roomKey: string,
  poller: RoomPoller<TSnapshot>,
  onSnapshot: (snap: TSnapshot) => void,
): () => void {
  const map = rooms();
  let entry = map.get(roomKey) as RoomEntry<TSnapshot> | undefined;

  if (!entry) {
    entry = {
      subscribers: new Set(),
      snapshot: null,
      timer: null,
      bumpTimer: null,
      polling: false,
      poller,
    };
    map.set(roomKey, entry as RoomEntry<unknown>);
  } else {
    entry.poller = poller;
  }

  entry.subscribers.add(onSnapshot);

  // Immediately deliver cached snapshot if available, else trigger a poll
  if (entry.snapshot !== null) {
    try {
      onSnapshot(entry.snapshot);
    } catch {
      /* ignore */
    }
  } else {
    void runPoll(roomKey, entry);
  }

  if (!entry.timer) {
    entry.timer = setInterval(() => {
      void runPoll(roomKey, entry!);
    }, entry.poller.intervalMs);
  }

  return () => {
    const cur = map.get(roomKey) as RoomEntry<TSnapshot> | undefined;
    if (!cur) return;
    cur.subscribers.delete(onSnapshot);
    if (cur.subscribers.size === 0) {
      if (cur.timer) clearInterval(cur.timer);
      if (cur.bumpTimer) clearTimeout(cur.bumpTimer);
      cur.timer = null;
      cur.bumpTimer = null;
      map.delete(roomKey);
    }
  };
}

/**
 * Coalesced near-instant refresh when a participant sends a signal or mutates room state.
 */
export function bumpRoom(roomKey: string) {
  const entry = rooms().get(roomKey);
  if (!entry || entry.subscribers.size === 0 || entry.bumpTimer) return;
  entry.bumpTimer = setTimeout(() => {
    entry.bumpTimer = null;
    void runPoll(roomKey, entry);
  }, 35);
}
