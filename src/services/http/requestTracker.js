let pendingRequests = 0;
const listeners = new Set();

function emitChange() {
  listeners.forEach((listener) => listener());
}

export function subscribeToPendingRequests(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getPendingRequestCount() {
  return pendingRequests;
}

export async function trackedRequest(request) {
  pendingRequests += 1;
  emitChange();

  try {
    return await request();
  } finally {
    pendingRequests = Math.max(0, pendingRequests - 1);
    emitChange();
  }
}
