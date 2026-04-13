const USERS_KEY = 's3-photo-vault-users';
const CURRENT_USER_KEY = 's3-photo-vault-current-user';
const GALLERY_KEY = 's3-photo-vault-gallery';
const STORAGE_MODE = import.meta.env.VITE_S3_STORAGE_MODE || 'shared-folder';
const PRIMARY_BUCKET = import.meta.env.VITE_S3_PRIMARY_BUCKET || '';
const BACKUP_BUCKETS = [import.meta.env.VITE_S3_BACKUP_BUCKET_1].filter(Boolean);

function readJson(key, fallbackValue) {
  try {
    const rawValue = localStorage.getItem(key);
    return rawValue ? JSON.parse(rawValue) : fallbackValue;
  } catch {
    return fallbackValue;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function slugifyEmail(email) {
  return email.toLowerCase().replace(/[^a-z0-9]/g, '-');
}

export function signupUser({ fullName, email, password }) {
  const users = readJson(USERS_KEY, []);

  if (users.some((user) => user.email.toLowerCase() === email.toLowerCase())) {
    throw new Error('An account with this email already exists.');
  }

  const storage = buildStoragePlan(email);
  const newUser = {
    id: `user-${Date.now()}`,
    fullName,
    email,
    password,
    storage,
  };

  writeJson(USERS_KEY, [...users, newUser]);
  writeJson(CURRENT_USER_KEY, newUser);
  return newUser;
}

export function createSignupPreview({ fullName, email, password }) {
  return {
    id: `user-preview-${Date.now()}`,
    fullName,
    email,
    password,
    storage: buildStoragePlan(email),
  };
}

export function loginUser(email, password) {
  const users = readJson(USERS_KEY, []);
  const user = users.find(
    (entry) => entry.email.toLowerCase() === email.toLowerCase() && entry.password === password
  );

  if (!user) {
    throw new Error('Invalid email or password.');
  }

  writeJson(CURRENT_USER_KEY, user);
  return user;
}

export function logoutUser() {
  localStorage.removeItem(CURRENT_USER_KEY);
}

export function getCurrentUser() {
  return readJson(CURRENT_USER_KEY, null);
}

export function getGalleryItems() {
  return readJson(GALLERY_KEY, []);
}

export function persistGalleryItems(items) {
  writeJson(GALLERY_KEY, items);
}

export function createUserStorage(user) {
  return user.storage;
}

function buildStoragePlan(email) {
  const slug = slugifyEmail(email);
  const useSharedFolder = STORAGE_MODE === 'shared-folder';

  return {
    owner: email,
    primaryBucket: useSharedFolder ? PRIMARY_BUCKET : `photo-vault-${slug}`,
    backupBuckets: BACKUP_BUCKETS,
    folderPrefix: `users/${slug}/`,
    storageMode: STORAGE_MODE,
  };
}
