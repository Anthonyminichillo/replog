import PropTypes from 'prop-types';
import './Home.css';

// Landing page after login: says what RepLog is for and links to each part
// of the app, in the order of a typical training session.
const SECTIONS = [
  {
    id: 'log',
    title: 'Log a Workout',
    description:
      "Record today's exercises with the sets, reps and weight you did. Load a saved routine to fill it in from your last session.",
    action: 'Start Logging',
  },
  {
    id: 'history',
    title: 'Workout History',
    description:
      "See every workout you've logged, newest first, and how many sessions you've done this week and month. Edit or delete any mistakes.",
    action: 'View History',
  },
  {
    id: 'progress',
    title: 'Progress',
    description:
      'Choose an exercise to see your personal record, a chart of your top weight over time and the weight to aim for this week.',
    action: 'See Progress',
  },
  {
    id: 'exercises',
    title: 'Exercise Library',
    description:
      'Search and filter exercises by muscle group, equipment and difficulty, read how to do them, or add your own.',
    action: 'Browse Exercises',
  },
];

function Home({ onNavigate }) {
  return (
    <section className="home">
      <h2>Welcome to RepLog</h2>
      <p className="home-intro">
        RepLog is your workout logbook. Record every set you lift, reuse the
        workouts you do often as routines, and check whether your lifts are
        going up week to week. Pick where you want to start:
      </p>

      <ul className="home-sections">
        {SECTIONS.map((section, index) => (
          <li
            key={section.id}
            className={
              index === 0 ? 'home-card home-card-primary' : 'home-card'
            }
          >
            {index === 0 && <p className="home-card-label">Start here</p>}
            <h3>{section.title}</h3>
            <p>{section.description}</p>
            <button type="button" onClick={() => onNavigate(section.id)}>
              {section.action}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

Home.propTypes = {
  onNavigate: PropTypes.func.isRequired,
};

export default Home;
