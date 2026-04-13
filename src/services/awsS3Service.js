import {
  CopyObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const region = import.meta.env.VITE_AWS_REGION;
const accessKeyId = import.meta.env.VITE_AWS_ACCESS_KEY_ID;
const secretAccessKey = import.meta.env.VITE_AWS_SECRET_ACCESS_KEY;
const storageMode = import.meta.env.VITE_S3_STORAGE_MODE || 'shared-folder';
const primaryBucket = import.meta.env.VITE_S3_PRIMARY_BUCKET;
const backupBuckets = [import.meta.env.VITE_S3_BACKUP_BUCKET_1].filter(Boolean);

const s3Client = new S3Client({
  region,
  credentials: {
    accessKeyId,
    secretAccessKey,
  },
});

function assertAwsConfig() {
  if (!region || !accessKeyId || !secretAccessKey || !primaryBucket) {
    throw new Error('AWS S3 configuration is incomplete in the .env file.');
  }
}

function formatS3Error(error, fallbackMessage) {
  if (error?.name === 'TypeError') {
    return `${fallbackMessage} Check S3 CORS settings and bucket permissions.`;
  }

  return error?.message || fallbackMessage;
}

function getUserBucket(user) {
  return storageMode === 'bucket-per-user' ? user.storage.primaryBucket : primaryBucket;
}

function getObjectKey(user, fileName) {
  return `${user.storage.folderPrefix}${Date.now()}-${fileName}`;
}

function isImageKey(key = '') {
  return /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(key);
}

function buildContentType(file) {
  return file.type || 'application/octet-stream';
}

async function toUploadBody(file) {
  const buffer = await file.arrayBuffer();
  return new Uint8Array(buffer);
}

export async function provisionUserStorage(user) {
  assertAwsConfig();

  if (storageMode === 'bucket-per-user') {
    throw new Error(
      'bucket-per-user mode should be handled by a backend service, not directly from the browser.'
    );
  }

  return {
    message: `S3 shared-folder storage is ready for ${user.email}.`,
  };
}

export async function uploadFilesToS3(files, user) {
  assertAwsConfig();
  const bucket = getUserBucket(user);

  let uploads;

  try {
    uploads = await Promise.all(
      files.map(async (file) => {
        const key = getObjectKey(user, file.name);
        const body = await toUploadBody(file);

        await s3Client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: body,
            ContentType: buildContentType(file),
          })
        );

        return {
          key,
          name: file.name,
        };
      })
    );
  } catch (error) {
    throw new Error(formatS3Error(error, 'Upload to S3 failed.'));
  }

  return {
    message: `Uploaded ${uploads.length} file(s) to ${bucket}.`,
    uploadedKeys: uploads.map((item) => item.key),
  };
}

export async function replicateFilesToBackupBuckets(keys, user) {
  assertAwsConfig();
  const sourceBucket = getUserBucket(user);

  if (!backupBuckets.length || !keys.length) {
    return {
      message: 'No backup buckets configured.',
    };
  }

  for (const backupBucket of backupBuckets) {
    for (const key of keys) {
      try {
        await s3Client.send(
          new CopyObjectCommand({
            Bucket: backupBucket,
            Key: key,
            CopySource: `${sourceBucket}/${key}`,
          })
        );
      } catch (error) {
        throw new Error(formatS3Error(error, 'Backup copy to S3 failed.'));
      }
    }
  }

  return {
    message: `Replicated ${keys.length} file(s) to backup storage.`,
  };
}

export async function fetchGalleryFromS3(user) {
  assertAwsConfig();
  const bucket = getUserBucket(user);
  let listResponse;

  try {
    listResponse = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: user.storage.folderPrefix,
      })
    );
  } catch (error) {
    throw new Error(formatS3Error(error, 'Loading gallery from S3 failed.'));
  }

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
          s3Client,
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
