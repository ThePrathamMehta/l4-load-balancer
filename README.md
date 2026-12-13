# L4 TCP Load Balancer

A minimal **Layer 4 (Transport Layer)** Load Balancer implemented in Node.js using pure TCP socket forwarding. No HTTP parsing — just raw byte streaming.

## What is Layer 4 Load Balancing?

| Layer | Operates On | Can Route By | Latency |
|-------|-------------|--------------|---------|
| **L4 (This)** | IP + Port (TCP/UDP) | Connection count, IP hash | ~1-5 μs |
| **L7 (ALB/Nginx)** | Full HTTP (method, path, headers, body) | Path, host, headers, cookies | ~1-5 ms |

L4 load balancers forward **TCP connections** without inspecting the application payload. They're faster but can't do path-based routing, SSL termination, or header manipulation.

## Architecture

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Client    │────▶│  L4 Load Balancer │────▶│  Backend Pool   │
│  (any TCP)  │     │   Port: 3002      │     │  :4001 :4002 :4003│
└─────────────┘     └──────────────────┘     └─────────────────┘
                           │
                    Round-Robin Algorithm
                    (per connection)
```

## Features

- ✅ Pure TCP forwarding — works with any protocol (HTTP, gRPC, Redis, custom)
- ✅ Round-robin load distribution
- ✅ Bidirectional streaming via `socket.pipe()`
- ✅ Graceful connection handling (error/close propagation)
- ✅ Zero dependencies — only Node.js built-in `net` module
- ✅ ~60 lines of core logic

## Project Structure

```
.
├── l4-load-balancer.js    # Main load balancer (entry point)
├── backend-server.js      # Reusable TCP echo backend
├── test-client.js         # Test client to verify distribution
├── package.json           # NPM scripts
└── README.md              # This file
```

## Quick Start

### Prerequisites
- Node.js 18+

### 1. Start Backend Servers (3 terminals)
```bash
npm run backend1   # Port 4001
npm run backend2   # Port 4002
npm run backend3   # Port 4003
```

### 2. Start Load Balancer (new terminal)
```bash
npm run lb         # Listens on port 3002
```

### 3. Run Test Client (new terminal)
```bash
npm run test-lb    # Sends 10 requests, shows distribution
```

## Expected Output

```
# Terminal: Load Balancer
[L4 Load Balancer] Listening on port 3002
[L4 Load Balancer] Backends: 127.0.0.1:4001, 127.0.0.1:4002, 127.0.0.1:4003
[L4 Load Balancer] Algorithm: Round Robin
[LB] Incoming connection -> forwarding to 127.0.0.1:4002
[LB] Connected to backend 4002
[LB] Client -> Backend 4002: 12 bytes
[LB] Backend 4002 -> Client: 28 bytes
[LB] Client disconnected
...

# Terminal: Test Client
[Test Client] Sending 10 requests to L4 Load Balancer at 127.0.0.1:3002

Client: Sent "Request-1" -> Got: "[server-2] Echo: Request-1"
Client: Sent "Request-2" -> Got: "[server-3] Echo: Request-2"
Client: Sent "Request-3" -> Got: "[server-1] Echo: Request-3"
Client: Sent "Request-4" -> Got: "[server-2] Echo: Request-4"
... (evenly distributed across all 3 backends)
```

## Manual Testing with Netcat/Telnet

```bash
# Send raw TCP request
echo "hello world" | nc localhost 3002

# Or with telnet
telnet localhost 3002
# Type: hello world
# Press Enter
```

Each request hits a different backend in round-robin order.

## Core Implementation

### Load Balancer (`l4-load-balancer.js`)

```javascript
const net = require("net");

const BACKENDS = [
  { host: "127.0.0.1", port: 4001 },
  { host: "127.0.0.1", port: 4002 },
  { host: "127.0.0.1", port: 4003 },
];

let current = 0;

const lbServer = net.createServer((clientSocket) => {
  const backend = BACKENDS[current];
  current = (current + 1) % BACKENDS.length;

  const backendSocket = new net.Socket();
  backendSocket.connect(backend.port, backend.host, () => {
    // Bidirectional pipe - the heart of L4 LB
    clientSocket.pipe(backendSocket);
    backendSocket.pipe(clientSocket);
  });
  
  // Error/close handling...
});

lbServer.listen(3002);
```

### Key Points

| Concept | Explanation |
|---------|-------------|
| `net.createServer` | Creates raw TCP server (no HTTP parser) |
| `socket.pipe()` | Streams data bidirectionally without buffering |
| Round-robin | `current = (current + 1) % BACKENDS.length` |
| No HTTP parsing | Works with ANY TCP protocol |

## Extending the Load Balancer

### Add Health Checks
```javascript
async function checkHealth(backend) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(1000);
    socket.connect(backend.port, backend.host, () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('error', () => resolve(false));
    socket.on('timeout', () => resolve(false));
  });
}
```

### Other Algorithms
```javascript
// Least Connections
const backend = BACKENDS.reduce((min, b) => b.active < min.active ? b : min);

// Weighted Round Robin
// IP Hash (sticky sessions)
const backend = BACKENDS[hash(clientIP) % BACKENDS.length];
```

### TLS/SSL Passthrough
```javascript
// L4 can pass TLS through without terminating
// Just forward encrypted bytes - backend handles TLS
```

## When to Use L4 vs L7

| Use Case | Choose |
|----------|--------|
| Database (PostgreSQL, MySQL) | **L4** |
| Redis / Memcached | **L4** |
| gRPC / Thrift | **L4** |
| Game servers (UDP/TCP) | **L4** |
| REST APIs, GraphQL | **L7** |
| Path-based routing (`/api/*`) | **L7** |
| SSL termination | **L7** |
| Rate limiting by API key | **L7** |

## Cloud Equivalents

| Provider | L4 | L7 |
|----------|-----|-----|
| AWS | Network Load Balancer (NLB) | Application Load Balancer (ALB) |
| GCP | Network Load Balancer | Global HTTP(S) Load Balancer |
| Azure | Load Balancer | Application Gateway |
| Cloudflare | Spectrum (TCP/UDP) | HTTP Load Balancer |

## License

MIT — Feel free to use for learning or production.

## Learning Resources

- [Node.js net module docs](https://nodejs.org/api/net.html)
- [Stream piping in Node.js](https://nodejs.org/api/stream.html#stream_pipe)
- [AWS NLB vs ALB](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html)
- [The NGINX Handbook - L4 vs L7](https://www.nginx.com/resources/glossary/layer-4-load-balancing/)