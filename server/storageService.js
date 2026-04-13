import {
  CopyObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

function getEnv(name) {
  return process.env[name];
}

function getConfig() {
  const region = getEnv('AWS_REGION') || getEnv('VITE_AWS_REGION');
  const accessKeyId = getEnv('AWS_ACCESS_KEY_ID') || getEnv('VITE_AWS_ACCESS_KEY_ID');
  const secretAccessKey =
    getEnv('AWS_SECRET_ACCESS_KEY') || getEnv('VITE_AWS_SECRET_ACCESS_KEY');
  const storageMode = getEnv('VITE_S3_STORAGE_MODE') || 'shared-folder';
  const primaryBucket = getEnv('VITE_S3_PRIMARY_BUCKET');
  const backupBuckets = [getEnv('VITE_S3_BACKUP_BUCKET_1')].filter(Boolean);

  if (!region || !accessKeyId || !secretAccessKey || !primaryBucket) {
    throw new Error('Server AWS configuration is incomplete.');
  }

  return {
    region,
    accessKeyId,
    secretAccessKey,
    storageMode,
    primaryBucket,
    backupBuckets,
  };
}

function createClient(config) {
  return new S3Client({
    region: config.region,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

function getUserBucket(config, user) {
  return config.storageMode === 'bucket-per-user' ? user.storage.primaryBucket : config.primaryBucket;
}

function isImageKey(key = '') {
  return /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(key);
}

function normalizeFileName(fileName = 'upload.bin') {
  return fileName.replace(/[^\w.\-() ]/g, '_');
}

function getObjectKey(user, fileName) {
  return `${user.storage.folderPrefix}${Date.now()}-${normalizeFileName(fileName)}`;
}

function ensureUser(user) {
  if (!user?.email || !user?.storage?.folderPrefix || !user?.storage?.primaryBucket) {
    throw new Error('User storage details are missing.');
  }
}

export async function provisionUserStorage(user) {
  const config = getConfig();
  ensureUser(user);

  if (config.storageMode === 'bucket-per-user') {
    throw new Error('bucket-per-user mode requires dedicated backend provisioning logic.');
  }

  return {
    message: `S3 shared-folder storage is ready for ${user.email}.`,
  };
}

export async function fetchGallery(user) {
  const config = getConfig();
  ensureUser(user);
  const client = createClient(config);
  const bucket = getUserBucket(config, user);

  const listResponse = await client.send(
    new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: user.storage.folderPrefix,
    })
  );

  const items = await Promise.all(
    (listResponse.Contents || [])
      .filter((item) => item.Key && isImageKey(item.Key))
      .map(async (item) => ({
        id: item.Key,
        key: item.Key,
        name: item.Key.split('/').pop(),
        size: item.Size || 0,
        type: 'image/*',
        uploadedAt: item.LastModified?.toISOString() || '',
        ownerEmail: user.email,
        previewUrl: await getSignedUrl(
          client,
          new GetObjectCommand({
            Bucket: bucket,
            Key: item.Key,
          }),
          { expiresIn: 3600 }
        ),
      }))
  );

  return {
    message: `Loaded ${items.length} gallery item(s) from S3.`,
    items,
  };
}

export async function uploadFile({ user, fileName, contentType, body }) {
  const config = getConfig();
  ensureUser(user);

  if (!body?.byteLength) {
    throw new Error('Upload body is empty.');
  }

  const client = createClient(config);
  const bucket = getUserBucket(config, user);
  const key = getObjectKey(user, fileName);

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType || 'application/octet-stream',
    })
  );

  for (const backupBucket of config.backupBuckets) {
    await client.send(
      new CopyObjectCommand({
        Bucket: backupBucket,
        Key: key,
        CopySource: `${bucket}/${key}`,
      })
    );
  }

  return {
    message: `Uploaded ${fileName} to ${bucket}.`,
    key,
  };
}
