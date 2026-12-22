// Browsers slow timers in background tabs down to once a minute, but not timers in a worker.
setInterval(() => postMessage(0), 250);
