import { useEffect, useRef, useState } from 'react';
import Home from './components/Home.jsx';
import ExerciseList from './components/ExerciseList.jsx';
import AddExercise from './components/AddExercise.jsx';
import Login from './components/Login.jsx';
import Register from './components/Register.jsx';
import NavBar from './components/NavBar.jsx';
import WorkoutHistory from './components/WorkoutHistory.jsx';
import WorkoutForm from './components/WorkoutForm.jsx';
import ProgressTracker from './components/ProgressTracker.jsx';
import './App.css';

function App() {
  const [refresh, setRefresh] = useState(0);
  const [user, setUser] = useState(null);
  const [authPage, setAuthPage] = useState('login');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState('home');
  const mainRef = useRef(null);
  const focusPendingRef = useRef(false);

  // After switching views, move keyboard/screen-reader focus to the new
  // view's heading (or the main area while it is still loading) so users
  // know the content changed instead of staying on the nav button.
  useEffect(() => {
    if (!focusPendingRef.current || !mainRef.current) {
      return;
    }
    focusPendingRef.current = false;

    const heading = mainRef.current.querySelector('h2');
    const target = heading ?? mainRef.current;
    if (heading) {
      heading.setAttribute('tabindex', '-1');
    }
    target.focus();
  }, [page, user, authPage]);

  function navigateTo(nextPage) {
    focusPendingRef.current = true;
    setPage(nextPage);
  }

  function showAuthPage(nextAuthPage) {
    focusPendingRef.current = true;
    setAuthPage(nextAuthPage);
  }

  function handleLogin(loggedInUser) {
    focusPendingRef.current = true;
    setUser(loggedInUser);
  }

  useEffect(() => {
    async function checkLogin() {
      try {
        const response = await fetch('/api/auth/me');

        if (response.ok) {
          const data = await response.json();
          setUser(data.user);
        }
      } catch (error) {
        console.error('Unable to check login status:', error);
      } finally {
        setLoading(false);
      }
    }

    checkLogin();
  }, []);

  function handleExerciseAdded() {
    setRefresh((current) => current + 1);
  }

  async function handleRegister(email, password) {
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        handleLogin(data.user);
      } else {
        showAuthPage('login');
      }
    } catch (error) {
      console.error('Unable to log in after registration:', error);
      showAuthPage('login');
    }
  }

  async function handleLogout() {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
      });

      focusPendingRef.current = true;
      setUser(null);
      setAuthPage('login');
      setPage('home');
    } catch (error) {
      console.error('Unable to log out:', error);
    }
  }

  if (loading) {
    return <p>Loading...</p>;
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="site-header">
        <div className="brand">
          <p className="brand-label">TRAINING LOG / EST. 2026</p>
          <h1>
            REPLOG<span>.</span>
          </h1>
          <p className="brand-tagline">TRACK EVERY REP. BUILD EVERY DAY.</p>
        </div>

        {user ? (
          <div className="user-panel">
            <div>
              <p className="user-label">SIGNED IN AS</p>
              <p className="user-email">{user.email}</p>
            </div>
            <button className="logout-button" onClick={handleLogout}>
              Log Out
            </button>
          </div>
        ) : (
          <p className="header-status">PERSONNEL ACCESS / LOGIN REQUIRED</p>
        )}
      </header>

      {user && <NavBar currentPage={page} onNavigate={navigateTo} />}

      <main id="main-content" ref={mainRef} tabIndex={-1}>
        {user ? (
          <>
            {page === 'home' && <Home onNavigate={navigateTo} />}
            {page === 'exercises' && (
              <>
                <AddExercise onExerciseAdded={handleExerciseAdded} />
                <ExerciseList key={refresh} />
              </>
            )}
            {page === 'progress' && <ProgressTracker />}
            {page === 'log' && (
              <WorkoutForm onSaved={() => navigateTo('history')} />
            )}
            {page === 'history' && <WorkoutHistory />}
          </>
        ) : (
          <div className="auth-layout">
            {authPage === 'login' ? (
              <Login
                onLogin={handleLogin}
                onShowRegister={() => showAuthPage('register')}
              />
            ) : (
              <Register
                onRegister={handleRegister}
                onShowLogin={() => showAuthPage('login')}
              />
            )}
          </div>
        )}
      </main>

      <footer className="site-footer">
        <span>REPLOG / TRAINING SYSTEM</span>
        <span>CONSISTENCY OVER EVERYTHING.</span>
      </footer>
    </div>
  );
}

App.propTypes = {};

export default App;
