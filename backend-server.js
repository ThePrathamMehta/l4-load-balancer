const net = require("net");

const PORT = parseInt(process.argv[2]) || 4001;
const SERVER_ID = process.argv[3] || `server-${PORT}`;

const server = net.createServer((socket) => {
  console.log(`[${SERVER_ID}] New client connected`);

  socket.on("data", (data) => {
    const msg = data.toString().trim();
    console.log(`[${SERVER_ID}] Received: ${msg}`);

    const response = `[${SERVER_ID}] Echo: ${msg}\r\n`;
    socket.write(response);
  });

  socket.on("close", () => {
    console.log(`[${SERVER_ID}] Client disconnected`);
  });

  socket.on("error", (err) => {
    console.error(`[${SERVER_ID}] Error:`, err.message);
  });
});

server.listen(PORT, () => {
  console.log(`[${SERVER_ID}] TCP Server listening on port ${PORT}`);
});