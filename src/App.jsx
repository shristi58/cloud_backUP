import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import {
  fetchGalleryFromS3,
  provisionUserStorage,
  replicateFilesToBackupBuckets,
  uploadFilesToS3,
} from './services/awsS3Service';
import {
  createSignupPreview,
  createUserStorage,
  getCurrentUser,
  getGalleryItems,
  loginUser,
  logoutUser,
  persistGalleryItems,
  signupUser,
} from './services/mockStorage';

const featureCards = [
  {
    title: 'Personal Storage',
    description: 'Each user gets isolated cloud storage.',
  },
  {
    title: 'Gallery Preview',
    description: 'Uploaded images appear instantly in the gallery.',
  },
  {
    title: 'Regional Backup',
    description: 'Files can be replicated across backup regions.',
  },
];

const roadmap = [
  'Create an account and prepare your personal storage space.',
  'Upload photos and documents from a secure dashboard.',
  'Preview image files inside a clean gallery experience.',
  'Sync uploads to backup storage for recovery readiness.',
];

const heroMetrics = [
  { label: 'Storage model', value: 'Per-user isolated space' },
  { label: 'Media workflow', value: 'Upload, preview, organize' },
  { label: 'Recovery design', value: 'Primary plus regional backups' },
];

const heroSignals = ['AWS S3 storage', 'Gallery preview', 'Backup ready'];
const authBenefits = [
  'Fast onboarding with personal storage space',
  'Simple login flow for returning users',
  'Ready to plug into your AWS-backed upload path',
];
const commandItems = [
  { label: 'Storage mode', value: 'Shared folder' },
  { label: 'Primary bucket', value: 'Connected from .env' },
  { label: 'Backup flow', value: 'Copy to secondary bucket' },
];
const THEME_KEY = 's3-photo-vault-theme';

function App() {
  const [currentUser, setCurrentUser] = useState(() => getCurrentUser());
  const [galleryItems, setGalleryItems] = useState(() => getGalleryItems());
  const [galleryStatus, setGalleryStatus] = useState('');
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'dark');

  useEffect(() => {
    persistGalleryItems(galleryItems);
  }, [galleryItems]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    let isActive = true;

    async function loadGallery() {
      try {
        const result = await fetchGalleryFromS3(currentUser);
        if (isActive) {
          setGalleryItems(result.items);
          setGalleryStatus(result.message);
        }
      } catch (error) {
        if (isActive) {
          setGalleryStatus(error.message);
        }
      }
    }

    loadGallery();

    return () => {
      isActive = false;
    };
  }, [currentUser, setGalleryItems]);

  const authContext = useMemo(
    () => ({
      currentUser,
      setCurrentUser,
      galleryItems,
      setGalleryItems,
      galleryStatus,
      setGalleryStatus,
    }),
    [currentUser, galleryItems, galleryStatus]
  );

  return (
    <Routes>
      <Route
        path="/"
        element={<LandingPage currentUser={currentUser} theme={theme} setTheme={setTheme} />}
      />
      <Route
        path="/auth"
        element={
          <AuthPage
            currentUser={currentUser}
            setCurrentUser={setCurrentUser}
            theme={theme}
            setTheme={setTheme}
          />
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute currentUser={currentUser}>
            <Dashboard {...authContext} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/gallery"
        element={
          <ProtectedRoute currentUser={currentUser}>
            <GalleryPage {...authContext} />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function ProtectedRoute({ currentUser, children }) {
  if (!currentUser) {
    return <Navigate to="/auth" replace />;
  }

  return children;
}

function ThemeToggle({ theme, setTheme }) {
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
    >
      <span className="theme-icon">{theme === 'dark' ? '☀' : '☾'}</span>
    </button>
  );
}

function LandingPage({ currentUser, theme, setTheme }) {
  return (
    <div className="page-shell">
      <header className="hero">
        <nav className="topbar">
          <div className="brand-block">
            <span className="brand-kicker">AWS + React Prototype</span>
            <span className="brand-title">S3 Photo Vault</span>
          </div>
          <div className="topbar-links">
            <a href="#features">Features</a>
            <a href="#workflow">Workflow</a>
            <Link to={currentUser ? '/dashboard' : '/auth'}>
              {currentUser ? 'Open Dashboard' : 'Sign Up / Log In'}
            </Link>
            <ThemeToggle theme={theme} setTheme={setTheme} />
          </div>
        </nav>

        <div className="hero-grid">
          <div className="hero-copy">
            <div className="hero-pill-row">
              {heroSignals.map((signal) => (
                <span className="hero-pill" key={signal}>
                  {signal}
                </span>
              ))}
            </div>
            <p className="eyebrow">Cloud gallery for uploads, previews, and backups</p>
            <h1>
              Secure uploads,
              <span> polished galleries.</span>
            </h1>
            <p className="hero-text">
              This frontend is prepared for account onboarding, isolated user
              storage, image uploads, photo previews, and future multi-region
              disaster recovery using Amazon S3 replication.
            </p>
            <div className="hero-actions">
              <Link className="primary-button" to={currentUser ? '/dashboard' : '/auth'}>
                {currentUser ? 'Go to Uploads' : 'Start Your Storage Space'}
              </Link>
              <a className="secondary-button" href="#workflow">
                See Project Flow
              </a>
            </div>
            <div className="hero-metrics">
              {heroMetrics.map((metric) => (
                <div className="metric-card" key={metric.label}>
                  <span>{metric.label}</span>
                  <strong>{metric.value}</strong>
                </div>
              ))}
            </div>
          </div>

          <aside className="hero-showcase">
            <div className="showcase-card showcase-primary">
              <span className="showcase-label">Live flow</span>
              <strong>Upload to S3</strong>
              <p>Files move from dashboard to storage, then into a visual gallery view.</p>
            </div>
            <div className="showcase-card">
              <span className="showcase-label">Recovery layer</span>
              <strong>Backup replication</strong>
              <p>Primary uploads can be copied to a backup bucket for safer recovery.</p>
            </div>
            <div className="showcase-rail">
              <div>
                <span>Users</span>
                <strong>Personal folders</strong>
              </div>
              <div>
                <span>Frontend</span>
                <strong>React experience</strong>
              </div>
            </div>
          </aside>
        </div>
      </header>

      <main className="content-stack">
        <section id="features" className="card-section">
          <div className="section-heading">
            <p className="eyebrow">Core capabilities</p>
            <h2>What the platform does</h2>
          </div>
          <div className="feature-grid">
            {featureCards.map((feature) => (
              <article className="feature-card" key={feature.title}>
                <div className="feature-index">{feature.title.slice(0, 2).toUpperCase()}</div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="workflow" className="split-section">
          <div>
            <p className="eyebrow">Delivery flow</p>
            <h2>Simple user flow</h2>
            <p className="section-copy">
              A short path from signup to upload, gallery preview, and backup.
            </p>
          </div>
          <div className="timeline">
            {roadmap.map((item, index) => (
              <div className="timeline-item" key={item}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <p>{item}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

function AuthPage({ currentUser, setCurrentUser, theme, setTheme }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState('signup');
  const [formState, setFormState] = useState({
    fullName: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  if (currentUser) {
    return <Navigate to="/dashboard" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setStatus('');

    try {
      let user;

      if (mode === 'signup') {
        const signupPreview = createSignupPreview(formState);
        await provisionUserStorage(signupPreview);
        user = signupUser(formState);
        const storageSummary = createUserStorage(user);
        setStatus(
          `Storage prepared for ${storageSummary.owner}. Primary location: ${storageSummary.primaryBucket}.`
        );
      } else {
        user = loginUser(formState.email, formState.password);
        setStatus(`Welcome back, ${user.fullName}.`);
      }

      setCurrentUser(user);
      navigate('/dashboard');
    } catch (submissionError) {
      setError(submissionError.message);
    }
  }

  return (
    <div className="auth-layout">
      <section className="auth-info">
        <div className="auth-topbar">
          <span className="panel-label">Theme</span>
          <ThemeToggle theme={theme} setTheme={setTheme} />
        </div>
        <p className="eyebrow">Account access</p>
        <h1>Sign up to create dedicated cloud storage for each user.</h1>
        <p>
          In the final AWS version, signup can trigger bucket provisioning or
          folder creation plus backup configuration across regions.
        </p>
        <div className="auth-highlight">
          <strong>Provisioning plan</strong>
          <span>
            We can support either one bucket per user or one bucket with isolated
            user folders, depending on your AWS architecture choice.
          </span>
        </div>
        <div className="benefit-list">
          {authBenefits.map((benefit) => (
            <div className="benefit-item" key={benefit}>
              <span className="benefit-dot" />
              <p>{benefit}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="auth-card">
        <div className="auth-card-header">
          <span className="panel-label">Workspace access</span>
          <h2>{mode === 'signup' ? 'Create your storage account' : 'Access your media workspace'}</h2>
        </div>
        <div className="auth-toggle">
          <button
            type="button"
            className={mode === 'signup' ? 'active' : ''}
            onClick={() => setMode('signup')}
          >
            Sign Up
          </button>
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            onClick={() => setMode('login')}
          >
            Log In
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <label>
              Full Name
              <input
                type="text"
                value={formState.fullName}
                onChange={(event) =>
                  setFormState((current) => ({
                    ...current,
                    fullName: event.target.value,
                  }))
                }
                placeholder="Kumari Shristi"
                required
              />
            </label>
          )}

          <label>
            Email
            <input
              type="email"
              value={formState.email}
              onChange={(event) =>
                setFormState((current) => ({
                  ...current,
                  email: event.target.value,
                }))
              }
              placeholder="name@example.com"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={formState.password}
              onChange={(event) =>
                setFormState((current) => ({
                  ...current,
                  password: event.target.value,
                }))
              }
              placeholder="********"
              required
            />
          </label>

          {status ? <p className="status-banner">{status}</p> : null}
          {error ? <p className="error-banner">{error}</p> : null}

          <button className="primary-button submit-button" type="submit">
            {mode === 'signup' ? 'Create Account' : 'Access Dashboard'}
          </button>
        </form>
      </section>
    </div>
  );
}

function Dashboard({
  currentUser,
  setCurrentUser,
  galleryItems,
  setGalleryItems,
  galleryStatus,
  setGalleryStatus,
}) {
  const navigate = useNavigate();
  const [uploadMessage, setUploadMessage] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  function handleLogout() {
    logoutUser();
    setCurrentUser(null);
    navigate('/auth');
  }

  async function handleUpload(event) {
    const files = Array.from(event.target.files || []);
    if (!files.length) {
      return;
    }

    setIsUploading(true);
    setUploadMessage('');

    try {
      const uploadResult = await uploadFilesToS3(files, currentUser);
      await replicateFilesToBackupBuckets(uploadResult.uploadedKeys, currentUser);
      const galleryResult = await fetchGalleryFromS3(currentUser);
      setGalleryItems(galleryResult.items);
      setGalleryStatus(galleryResult.message);
      setUploadMessage(
        `${files.length} file(s) uploaded to ${currentUser.storage.primaryBucket}.`
      );
      event.target.value = '';
    } catch (error) {
      setUploadMessage(error.message);
    } finally {
      setIsUploading(false);
    }
  }

  const userItems = galleryItems.filter(
    (item) => item.ownerEmail === currentUser.email
  );

  return (
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar">
        <div className="profile-card">
          <p className="eyebrow">User storage</p>
          <h2>{currentUser.fullName}</h2>
          <p>{currentUser.email}</p>
          <div className="profile-badge">Cloud workspace active</div>
        </div>

        <div className="storage-card">
          <p className="panel-label">Provisioned space</p>
          <strong>{currentUser.storage.primaryBucket}</strong>
          <span>Backup: {currentUser.storage.backupBuckets.join(', ')}</span>
        </div>

        <div className="command-card">
          <p className="panel-label">System details</p>
          {commandItems.map((item) => (
            <div className="command-row" key={item.label}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>

        <div className="sidebar-links">
          <Link className="secondary-button" to="/gallery">
            Open Gallery
          </Link>
          <button className="ghost-button" type="button" onClick={handleLogout}>
            Log Out
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <section className="upload-card">
          <p className="eyebrow">Upload files</p>
          <h1>Upload files to your storage.</h1>
          <p>
            Send media and documents into your personal S3 workspace and keep
            image assets ready for gallery preview.
          </p>
          <div className="upload-meta-row">
            <div className="upload-note">
              <strong>Target path</strong>
              <span>{currentUser.storage.folderPrefix}</span>
            </div>
            <div className="upload-note">
              <strong>Backend</strong>
              <span>AWS S3 live connection</span>
            </div>
          </div>

          <label className="upload-dropzone">
            <input
              type="file"
              accept="image/*,.pdf,.doc,.docx"
              multiple
              onChange={handleUpload}
              disabled={isUploading}
            />
            <span>{isUploading ? 'Uploading files...' : 'Choose files to upload'}</span>
            <small>Supports images and documents. Image files will show in the gallery preview.</small>
          </label>

          {uploadMessage ? <p className="status-banner">{uploadMessage}</p> : null}
          {galleryStatus ? <p className="status-banner">{galleryStatus}</p> : null}
        </section>

        <section className="summary-grid">
          <article className="summary-card">
            <span>Total uploads</span>
            <strong>{userItems.length}</strong>
          </article>
          <article className="summary-card">
            <span>Images ready for preview</span>
            <strong>{userItems.filter((item) => item.type.startsWith('image/')).length}</strong>
          </article>
          <article className="summary-card">
            <span>Backup regions configured</span>
            <strong>{currentUser.storage.backupBuckets.length}</strong>
          </article>
        </section>
      </main>
    </div>
  );
}

function GalleryPage({ currentUser, galleryItems, galleryStatus }) {
  const userImages = galleryItems.filter(
    (item) => item.ownerEmail === currentUser.email && item.type.startsWith('image/')
  );

  return (
    <div className="gallery-layout">
      <div className="gallery-header">
        <div>
          <p className="eyebrow">Photo gallery</p>
          <h1>Your uploaded images</h1>
          <p className="section-copy">
            A clean preview surface for image assets stored in the user-specific cloud space.
          </p>
        </div>
        <div className="gallery-actions">
          <div className="gallery-chip">{userImages.length} image{userImages.length === 1 ? '' : 's'}</div>
          <Link className="secondary-button" to="/dashboard">
            Back to Uploads
          </Link>
        </div>
      </div>

      {galleryStatus ? <p className="status-banner">{galleryStatus}</p> : null}

      {userImages.length ? (
        <div className="gallery-grid">
          {userImages.map((item) => (
            <article className="gallery-card" key={item.id}>
              <img src={item.previewUrl} alt={item.name} />
              <div className="gallery-meta">
                <strong>{item.name}</strong>
                <span>{formatBytes(item.size)}</span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <h2>No images uploaded yet.</h2>
          <p>Upload image files from the dashboard and they will appear here for preview.</p>
        </div>
      )}
    </div>
  );
}

function formatBytes(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default App;
