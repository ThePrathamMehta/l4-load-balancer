const net = require("net");

const LB_HOST = "127.0.0.1";
const LB_PORT = 3002;
const NUM_REQUESTS = 10;

function sendRequest(id) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    const msg = `Request-${id}`;

    socket.connect(LB_PORT, LB_HOST, () => {
      socket.write(msg);
    });

    socket.on("data", (data) => {
      const response = data.toString().trim();
      console.log(`Client: Sent "${msg}" -> Got: "${response}"`);
      socket.destroy();
      resolve();
    });

    socket.on("error", (err) => {
      console.error(`Client error:`, err.message);
      resolve();
    });
  });
}

async function run() {
  console.log(`[Test Client] Sending ${NUM_REQUESTS} requests to L4 Load Balancer at ${LB_HOST}:${LB_PORT}\n`);

  for (let i = 1; i <= NUM_REQUESTS; i++) {
    await sendRequest(i);
    await new Promise(r => setTimeout(r, 100));
  }

  console.log("\n[Test Client] Done");
  process.exit(0);
}

run();