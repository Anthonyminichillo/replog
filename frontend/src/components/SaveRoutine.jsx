import { useState } from 'react';
import PropTypes from 'prop-types';
import './SaveRoutine.css';

// Saves the exercises and sets currently in the Log Workout form as a named
// routine, so they can be loaded again next time.
function SaveRoutine({ exercises, onSaved }) {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (exercises.length === 0) {
      setError('Add at least one exercise to the workout before saving it.');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch('/api/routines', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          exercises: exercises.map((exercise) => ({
            exerciseId: exercise.exerciseId,
            sets: exercise.sets,
          })),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          response.status === 400
            ? `${data.error}. Fill in reps for every set before saving.`
            : data.error || 'Unable to save routine'
        );
      }

      setMessage(
        `Saved "${data.name}". Load it from Saved Routines next time you log.`
      );
      setName('');
      onSaved?.(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="save-routine" onSubmit={handleSubmit}>
      <h3>Save as Routine</h3>
      <p className="save-routine-hint">
        Doing this workout again? Give it a name to save its exercises and sets
        as a routine.
      </p>

      <div className="save-routine-row">
        <label>
          Routine name
          <input
            value={name}
            maxLength={60}
            placeholder="e.g. Push Day"
            onChange={(event) => setName(event.target.value)}
            required
          />
        </label>
        <button type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save Routine'}
        </button>
      </div>

      <div role="status">
        {message && <p className="form-success">{message}</p>}
      </div>
      <div role="alert">{error && <p className="form-error">{error}</p>}</div>
    </form>
  );
}

SaveRoutine.propTypes = {
  exercises: PropTypes.arrayOf(
    PropTypes.shape({
      exerciseId: PropTypes.string.isRequired,
      sets: PropTypes.arrayOf(
        PropTypes.shape({
          reps: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
          weight: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
        })
      ).isRequired,
    })
  ).isRequired,
  onSaved: PropTypes.func,
};

export default SaveRoutine;
