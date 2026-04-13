function formatApiError(error, fallbackMessage) {
  return error?.message || fallbackMessage;
}

async function parseJsonResponse(response, fallbackMessage) {
  let payload = {};

  try {
    payload = await response.json();
  } catch {
    payload = {};
  }

  if (!response.ok) {
    throw new Error(payload.message || fallbackMessage);
  }

  return payload;
}

function buildUserHeaders(user) {
  return {
    'x-user-email': user.email,
    'x-user-primary-bucket': user.storage.primaryBucket,
    'x-user-backup-buckets': JSON.stringify(user.storage.backupBuckets || []),
    'x-user-folder-prefix': user.storage.folderPrefix,
    'x-user-storage-mode': user.storage.storageMode,
  };
}

export async function provisionUserStorage(user) {
  try {
    const response = await fetch('/api/storage/provision', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ user }),
    });

    return await parseJsonResponse(response, 'Provisioning storage failed.');
  } catch (error) {
    throw new Error(formatApiError(error, 'Provisioning storage failed.'));
  }
}

export async function uploadFilesToS3(files, user) {
  let uploads;

  try {
    uploads = await Promise.all(
      files.map(async (file) => {
        const response = await fetch('/api/storage/upload', {
          method: 'POST',
          headers: {
            ...buildUserHeaders(user),
            'Content-Type': file.type || 'application/octet-stream',
            'x-file-name': encodeURIComponent(file.name),
          },
          body: file,
        });

        return parseJsonResponse(response, `Upload failed for ${file.name}.`);
      })
    );
  } catch (error) {
    throw new Error(formatApiError(error, 'Upload to S3 failed.'));
  }

  return {
    message: `Uploaded ${uploads.length} file(s).`,
    uploadedKeys: uploads.map((item) => item.key),
  };
}

export async function replicateFilesToBackupBuckets(keys) {
  return {
    message: keys.length ? 'Replication handled by the backend upload service.' : 'No files to replicate.',
  };
}

export async function fetchGalleryFromS3(user) {
  try {
    const response = await fetch('/api/storage/gallery', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ user }),
    });

    return await parseJsonResponse(response, 'Loading gallery from S3 failed.');
  } catch (error) {
    throw new Error(formatApiError(error, 'Loading gallery from S3 failed.'));
  }
}
