// Loopback-only test transport. Delay HTTP and WebSocket traffic without
// touching the client, payloads or ordering of the TCP streams.
'use strict';
const net = require('node:net');
const port = Number(process.argv[2]);
const delay = Number(process.argv[3]);

function forward(src, dst) {
  const queue = [];
  let seq = 0;
  function drain() {
    while (queue.length) {
      const { due, data } = queue[0];
      const wait = due - performance.now();
      if (wait > 0) return setTimeout(drain, Math.ceil(wait));
      queue.shift();
      if (!dst.destroyed) {
        if (data) dst.write(data);
        else dst.end();
      }
    }
  }
  function schedule(data) {
    // Separate delays for each burst, preserving order even under jitter.
    const due = performance.now() + delay + [0, 40, 15, 65][seq++ % 4];
    queue.push({due, data});
    if (queue.length === 1) drain();
  }
  src.on('data', schedule);
  src.on('end', () => schedule(null));
  src.on('error', () => dst.destroy());
}
net.createServer({allowHalfOpen:true}, client => {
  const upstream = net.connect({host:'127.0.0.1', port, allowHalfOpen:true});
  forward(client, upstream);
  forward(upstream, client);
}).listen(0,'127.0.0.1',function(){console.log(this.address().port)});
