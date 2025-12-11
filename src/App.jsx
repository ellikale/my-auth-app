import { useEffect, useState } from 'react'
import './App.css'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth'
import { doc, getDoc, getDocFromCache, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db, firebaseMissingEnv } from './firebase'

function App() {
  const missingEnv = firebaseMissingEnv || []
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [authMode, setAuthMode] = useState('signin')
  const [form, setForm] = useState({ email: '', password: '' })
  const [nameInput, setNameInput] = useState('')
  const [authLoading, setAuthLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (missingEnv.length) {
      setAuthLoading(false)
      return
    }

    const unsubscribe = onAuthStateChanged(auth, async (current) => {
      setUser(current)
      setError('')

      if (current) {
        setProfileLoading(true)
        try {
          const docRef = doc(db, 'users', current.uid)
          let snap = null

          try {
            snap = await getDoc(docRef)
          } catch (err) {
            if (err.code === 'unavailable') {
              try {
                snap = await getDocFromCache(docRef)
                setError('Firestore looks offline. Showing the last saved name.')
              } catch {
                setError('Firestore looks offline. Name will sync once you reconnect.')
              }
            } else {
              throw err
            }
          }

          if (snap?.exists()) {
            const data = snap.data()
            setProfile(data)
            setNameInput(data.name || '')
          } else {
            setProfile(null)
            setNameInput('')
          }
        } catch (err) {
          setError(err.message)
        } finally {
          setProfileLoading(false)
        }
      } else {
        setProfile(null)
        setNameInput('')
      }

      setAuthLoading(false)
    })

    return () => unsubscribe()
  }, [missingEnv])

  const handleEmailAuth = async (event) => {
    event.preventDefault()
    setError('')

    if (!form.email || !form.password) {
      setError('Please enter an email and password.')
      return
    }

    try {
      if (authMode === 'signup') {
        await createUserWithEmailAndPassword(auth, form.email, form.password)
      } else {
        await signInWithEmailAndPassword(auth, form.email, form.password)
      }
    } catch (err) {
      setError(err.message)
    }
  }

  const handleAnon = async () => {
    setError('')
    try {
      await signInAnonymously(auth)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleSaveName = async (event) => {
    event.preventDefault()
    setError('')

    if (!nameInput.trim() || !user) {
      setError('Please enter your name.')
      return
    }

    setProfileLoading(true)
    try {
      const docRef = doc(db, 'users', user.uid)
      const trimmed = nameInput.trim()
      await setDoc(
        docRef,
        {
          name: trimmed,
          provider: user.isAnonymous ? 'anonymous' : 'password',
          updatedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
        },
        { merge: true },
      )
      setProfile({ name: trimmed })
    } catch (err) {
      if (err.code === 'unavailable') {
        setProfile({ name: trimmed })
        setError('Saved locally. Will sync once you are back online.')
      } else {
        setError(err.message)
      }
    } finally {
      setProfileLoading(false)
    }
  }

  const handleSignOut = async () => {
    await signOut(auth)
    setProfile(null)
    setNameInput('')
  }

  if (missingEnv.length) {
    return (
      <div className="page">
        <div className="glass-card">
          <header className="header">
            <div>
              <p className="eyebrow">Firebase demo</p>
              <h1 className="title">Missing Firebase env vars</h1>
            </div>
          </header>
          <p className="muted">Add these variables to a <code>.env.local</code> file, then restart the dev server:</p>
          <ul className="env-list">
            {missingEnv.map((key) => (
              <li key={key}>
                <code>VITE_FIREBASE_{key.toUpperCase()}</code>
              </li>
            ))}
          </ul>
          <p className="muted">Need a template?</p>
          <code className="muted">
            VITE_FIREBASE_API_KEY=...
            <br />
            VITE_FIREBASE_AUTH_DOMAIN=...
            <br />
            VITE_FIREBASE_PROJECT_ID=...
            <br />
            VITE_FIREBASE_APP_ID=...
            <br />
            VITE_FIREBASE_STORAGE_BUCKET=...
            <br />
            VITE_FIREBASE_MESSAGING_SENDER_ID=...
          </code>
        </div>
      </div>
    )
  }

  if (authLoading) {
    return (
      <div className="page">
        <div className="glass-card">Loading...</div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="glass-card">
        <header className="header">
          <div>
            <p className="eyebrow">Firebase demo</p>
            <h1 className="title">Hello, colorful world</h1>
          </div>
          {user && (
            <button className="ghost-button" onClick={handleSignOut}>
              Sign out
            </button>
          )}
        </header>

        {!user && (
          <div className="grid two">
            <form className="panel" onSubmit={handleEmailAuth}>
              <div className="panel-header">
                <p className="eyebrow">Email + password</p>
                <div className="pill">{authMode === 'signup' ? 'Create account' : 'Sign in'}</div>
              </div>

              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@example.com"
                  required
                />
              </label>

              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="********"
                  required
                />
              </label>

              <button className="primary" type="submit">
                {authMode === 'signup' ? 'Create account' : 'Sign in'}
              </button>

              <button
                type="button"
                className="switcher"
                onClick={() => setAuthMode(authMode === 'signup' ? 'signin' : 'signup')}
              >
                {authMode === 'signup'
                  ? 'Already have an account? Sign in'
                  : 'New here? Create an account'}
              </button>
            </form>

            <div className="panel">
              <div className="panel-header">
                <p className="eyebrow">Quick start</p>
                <div className="pill soft">Anonymous</div>
              </div>
              <p>Skip email, hop right in. You can still add your name.</p>
              <button className="secondary" type="button" onClick={handleAnon}>
                Continue as guest
              </button>
            </div>
          </div>
        )}

        {user && !profile?.name && (
          <form className="panel" onSubmit={handleSaveName}>
            <div className="panel-header">
              <p className="eyebrow">Almost there</p>
              <div className="pill">Name</div>
            </div>
            <p className="muted">Tell us what to call you.</p>

            <label className="field">
              <span>Your name</span>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Rainbow Rider"
                required
              />
            </label>

            <button className="primary" type="submit" disabled={profileLoading}>
              {profileLoading ? 'Saving...' : 'Save & continue'}
            </button>
          </form>
        )}

        {user && profile?.name && (
          <div className="panel">
            <div className="panel-header">
              <p className="eyebrow">You're in</p>
              <div className="pill success">Profile</div>
            </div>
            <p className="muted">Your name in living color:</p>
            <p className="rainbow">{profile.name}</p>
          </div>
        )}

        {error && <div className="error">{error}</div>}
        {profileLoading && user && <div className="subtle">Syncing with Firestore...</div>}
      </div>
    </div>
  )
}

export default App
