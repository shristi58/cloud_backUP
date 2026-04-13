import { uploadFile } from '../../server/storageService.js';

async function readRequestBody(req) {
  const chunks = [];

  for await (const chunk of req) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

function readUser(req) {
  return {
    email: req.headers['x-user-email'],
    storage: {
      primaryBucket: req.headers['x-user-primary-bucket'],
      backupBuckets: JSON.parse(req.headers['x-user-backup-buckets'] || '[]'),
      folderPrefix: req.headers['x-user-folder-prefix'],
      storageMode: req.headers['x-user-storage-mode'],
    },
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ message: 'Method not allowed.' });
    return;
  }

  try {
    const result = await uploadFile({
      user: readUser(req),
      fileName: decodeURIComponent(req.headers['x-file-name'] || 'upload.bin'),
      contentType: req.headers['content-type'],
      body: await readRequestBody(req),
    });

    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Upload failed.' });
  }
}
