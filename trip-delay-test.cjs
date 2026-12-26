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
}).listen(0,'127.0.0.1',function(){const p=this.address().port; if(process.argv[4])interrupt(p,process.argv[4]);else console.log(p)});

// In fault tests put a message-aware proxy in front of the delayed stream.
// Close the real browser socket only after seeing the server's result.
function interrupt(target, mode) {
  const http = require('node:http');
  const {WebSocket, WebSocketServer} = require('ws');
  const server = http.createServer((req,res)=>{
    const call=http.request({host:'127.0.0.1',port:target,path:req.url,headers:req.headers},reply=>{
      res.writeHead(reply.statusCode,reply.headers);
      reply.pipe(res);
    });
    call.on('error',()=>res.destroy());
    req.pipe(call);
  });
  const wss = new WebSocketServer({server, path:'/ws',perMessageDeflate:false});
  let loseGuardianAck=mode==='assist';
  const defeat=mode==='defeat'||mode==='balance';
  let cut=false, loseAck=mode==='reward'||mode==='assist'||defeat;
  wss.on('connection',client=>{
    const real=new WebSocket('ws://127.0.0.1:'+target+'/ws');
    let hits=0, withheld=false;
    client.on('message',msg=>{
      if(loseGuardianAck && JSON.parse(msg).type==='guardian_ack'){
        loseGuardianAck=false;
        return;
      }
      if(loseAck && JSON.parse(msg).type==='battle_ack'){
        loseAck=false;
        return;
      }
      const pass=()=>real.send(msg.toString());
      if(real.readyState===WebSocket.CONNECTING)real.once('open',pass);
      else if(real.readyState===WebSocket.OPEN)pass();
    });
    real.on('message',msg=>{
      const m=JSON.parse(msg);
      if(!cut && m.type==='adv_event' && m.kind==='hit' && ++hits===2 && mode==='hit')withheld=true;
      if(!cut && mode==='assist' && m.type==='adv_progress' && m.stats.defeated===1)withheld=true;
      if(!cut && mode==='defeat' && m.type==='adv_progress' && m.activity==='defeat')withheld=true;
      if(!cut && (defeat?m.type==='notice' && m.defeat:m.type==='adv_reward' && hits===2)){
        cut=true;
        console.log('cut',mode,defeat?m.defeat.loss:m.coins,defeat?m.defeat.balance:m.xp);
        client.terminate();
        real.terminate();
        return;
      }
      if(!withheld && client.readyState===WebSocket.OPEN)client.send(msg.toString());
    });
    real.on('error',()=>client.terminate());
    client.on('error',()=>real.terminate());
    real.on('close',()=>client.terminate());
    client.on('close',()=>real.terminate());
  });
  server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
}
