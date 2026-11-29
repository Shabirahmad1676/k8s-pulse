const http = require('http');
const net = require('net');
const os = require('os');

const port = process.env.PORT || 3000;
const appEnv = process.env.APP_ENV || 'unconfigured';
const banner = process.env.APP_BANNER || 'Default Message';
const redisHost = process.env.REDIS_HOST || 'redis-service';

let isHealthy = true;

function incrementVisits() {
  return new Promise((resolve) => {
    const client = net.createConnection({ host: redisHost, port: 6379 }, () => {
      client.write('*2\r\n$4\r\nINCR\r\n$6\r\nvisits\r\n');
    });
    client.on('data', (data) => {
      client.end();
      resolve(data.toString().trim().replace(':', ''));
    });
    client.on('error', () => resolve('redis-unreachable'));
  });
}

const server = http.createServer(async (req, res) => {
  if (req.url === '/healthz' || req.url === '/readyz') {
    res.writeHead(isHealthy ? 200 : 500, { 'Content-Type': 'text/plain' });
    return res.end(isHealthy ? 'OK\n' : 'UNHEALTHY\n');
  }

  const totalVisits = await incrementVisits();

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    app: 'k8s-pulse',
    environment: appEnv,
    banner: banner,
    total_persistent_visits: totalVisits,
    handled_by_pod: os.hostname()
  }, null, 2) + '\n');
});

server.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
