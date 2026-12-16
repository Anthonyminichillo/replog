import PropTypes from 'prop-types';
import './NavBar.css';

// In the order of a typical session: log it, review it, track it
const PAGES = [
  { id: 'home', label: 'Home' },
  { id: 'log', label: 'Log Workout' },
  { id: 'history', label: 'Workout History' },
  { id: 'progress', label: 'Progress' },
  { id: 'exercises', label: 'Exercises' },
];

function NavBar({ currentPage, onNavigate }) {
  return (
    <nav className="nav-bar" aria-label="Main navigation">
      {PAGES.map((page) => (
        <button
          key={page.id}
          type="button"
          className={
            currentPage === page.id ? 'nav-button active' : 'nav-button'
          }
          aria-current={currentPage === page.id ? 'page' : undefined}
          onClick={() => onNavigate(page.id)}
        >
          {page.label}
        </button>
      ))}
    </nav>
  );
}

NavBar.propTypes = {
  currentPage: PropTypes.string.isRequired,
  onNavigate: PropTypes.func.isRequired,
};

export default NavBar;
