import net from 'net';
import { env } from './env';

let memoryServer: any = null;

function isPortOpen(port: number, host: string): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(1000);

    socket.on('connect', () => {
      socket.destroy();
      resolve(true); // Port is in use (Redis is already running)
    });

    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });

    socket.on('error', () => {
      resolve(false);
    });

    socket.connect(port, host);
  });
}

export async function ensureRedisServer(): Promise<void> {
  const host = env.redisHost;
  const port = env.redisPort;

  // Only auto-start for localhost / 127.0.0.1
  if (host !== 'localhost' && host !== '127.0.0.1') {
    return;
  }

  const inUse = await isPortOpen(port, host);
  if (inUse) {
    console.log(`[Redis] Existing Redis service detected on ${host}:${port}. Using external Redis.`);
    return;
  }

  console.log(`[Redis] No external Redis detected on ${host}:${port}. Starting embedded Redis server...`);
  try {
    const { RedisMemoryServer } = require('redis-memory-server');
    memoryServer = new RedisMemoryServer({
      instance: {
        port,
      },
    });
    await memoryServer.start();
    console.log(`[Redis] Embedded Redis server started successfully on port ${port}.`);
  } catch (err: any) {
    console.warn(`[Redis] Embedded Redis start warning: ${err.message}`);
  }
}

export async function stopRedisServer(): Promise<void> {
  if (memoryServer) {
    await memoryServer.stop();
  }
}
