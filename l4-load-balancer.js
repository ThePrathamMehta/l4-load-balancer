const net = require("net");

const BACKENDS = [
  { host: "127.0.0.1", port: 4001 },
  { host: "127.0.0.1", port: 4002 },
  { host: "127.0.0.1", port: 4003 },
];

const LB_PORT = 3002;

let current = 0;

function getNextBackend() {
  const backend = BACKENDS[current];
  current = (current + 1) % BACKENDS.length;
  return backend;
}

const lbServer = net.createServer((clientSocket) => {
  const backend = getNextBackend();
  console.log(`[LB] Incoming connection -> forwarding to ${backend.host}:${backend.port}`);

  const backendSocket = new net.Socket();

  backendSocket.connect(backend.port, backend.host, () => {
    console.log(`[LB] Connected to backend ${backend.port}`);
    clientSocket.write(`Connected to backend ${backend.port}\r\n`);
  });

  clientSocket.on("data", (data) => {
    console.log(`[LB] Client -> Backend ${backend.port}: ${data.length} bytes`);
    backendSocket.write(data);
  });

  backendSocket.on("data", (data) => {
    console.log(`[LB] Backend ${backend.port} -> Client: ${data.length} bytes`);
    clientSocket.write(data);
  });

  clientSocket.on("close", () => {
    console.log(`[LB] Client disconnected`);
    backendSocket.end();
  });

  backendSocket.on("close", () => {
    console.log(`[LB] Backend ${backend.port} disconnected`);
    clientSocket.end();
  });

  clientSocket.on("error", (err) => {
    console.error(`[LB] Client error:`, err.message);
    backendSocket.destroy();
  });

  backendSocket.on("error", (err) => {
    console.error(`[LB] Backend ${backend.port} error:`, err.message);
    clientSocket.destroy();
  });
});

lbServer.listen(LB_PORT, () => {
  console.log(`[L4 Load Balancer] Listening on port ${LB_PORT}`);
  console.log(`[L4 Load Balancer] Backends: ${BACKENDS.map(b => `${b.host}:${b.port}`).join(", ")}`);
  console.log(`[L4 Load Balancer] Algorithm: Round Robin`);
});