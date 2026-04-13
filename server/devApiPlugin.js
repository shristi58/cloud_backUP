import { fetchGallery, provisionUserStorage, uploadFile } from './storageService.js';

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';

    req.on('data', (chunk) => {
      raw += chunk;
    });

    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload.'));
      }
    });

    req.on('error', reject);
  });
}

function readBinaryBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];

    req.on('data', (chunk) => {
      chunks.push(chunk);
    });

    req.on('end', () => {
      resolve(Buffer.concat(chunks));
    });

    req.on('error', reject);
  });
}

function getUserFromHeaders(req) {
  const storage = {
    primaryBucket: req.headers['x-user-primary-bucket'],
    backupBuckets: JSON.parse(req.headers['x-user-backup-buckets'] || '[]'),
    folderPrefix: req.headers['x-user-folder-prefix'],
    storageMode: req.headers['x-user-storage-mode'],
  };

  return {
    email: req.headers['x-user-email'],
    storage,
  };
}

async function handleProvision(req, res) {
  const body = await readJsonBody(req);
  const result = await provisionUserStorage(body.user);
  sendJson(res, 200, result);
}

async function handleGallery(req, res) {
  const body = await readJsonBody(req);
  const result = await fetchGallery(body.user);
  sendJson(res, 200, result);
}

async function handleUpload(req, res) {
  const body = await readBinaryBody(req);
  const user = getUserFromHeaders(req);
  const result = await uploadFile({
    user,
    fileName: decodeURIComponent(req.headers['x-file-name'] || 'upload.bin'),
    contentType: req.headers['content-type'],
    body,
  });

  sendJson(res, 200, result);
}

export function storageApiPlugin() {
  return {
    name: 'storage-api-plugin',
    configureServer(server) {
      server.middlewares.use('/api/storage/provision', async (req, res, next) => {
        if (req.method !== 'POST') {
          return next();
        }

        try {
          await handleProvision(req, res);
        } catch (error) {
          sendJson(res, 500, { message: error.message || 'Provisioning failed.' });
        }
      });

      server.middlewares.use('/api/storage/gallery', async (req, res, next) => {
        if (req.method !== 'POST') {
          return next();
        }

        try {
          await handleGallery(req, res);
        } catch (error) {
          sendJson(res, 500, { message: error.message || 'Loading gallery failed.' });
        }
      });

      server.middlewares.use('/api/storage/upload', async (req, res, next) => {
        if (req.method !== 'POST') {
          return next();
        }

        try {
          await handleUpload(req, res);
        } catch (error) {
          sendJson(res, 500, { message: error.message || 'Upload failed.' });
        }
      });
    },
  };
}
