import { useState } from 'react';
import PropTypes from 'prop-types';
import useFocusAfterRender from '../hooks/useFocusAfterRender.js';
import './RoutinePicker.css';

// Lets the user pick one of their saved routines and load it into the Log
// Workout form, pre-filled from their last workout (see /prefill route).
// The selected routine can also be renamed or deleted here.
function RoutinePicker({
  routines,
  hasExercises,
  onLoad,
  onRenamed,
  onDeleted,
}) {
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState('');
  const focusAfterRender = useFocusAfterRender();

  // If the chosen routine was deleted elsewhere, fall back to "choose"
  const selected = routines.find((routine) => routine._id === selectedId);
  const currentId = selected ? selectedId : '';

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (
      hasExercises &&
      !window.confirm(
        `Replace the exercises in this workout with "${selected.name}"?`
      )
    ) {
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`/api/routines/${currentId}/prefill`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Unable to load routine');
      }

      onLoad(data);
      setMessage(
        `Loaded "${data.name}". Reps and weights come from your last workout, so change anything that's different today.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function startRename() {
    setError('');
    setMessage('');
    setNewName(selected.name);
    setRenaming(true);
    focusAfterRender('.routine-picker input[name="routine-name"]');
  }

  function cancelRename() {
    setRenaming(false);
    focusAfterRender('.routine-picker [data-action="rename"]');
  }

  async function handleRename(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    try {
      const response = await fetch(`/api/routines/${currentId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: newName }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Unable to rename routine');
      }

      onRenamed(data);
      setRenaming(false);
      setMessage(`Renamed to "${data.name}".`);
      focusAfterRender('.routine-picker [data-action="rename"]');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete() {
    setError('');
    setMessage('');

    if (
      !window.confirm(
        `Delete the routine "${selected.name}"? Workouts you already logged are not affected.`
      )
    ) {
      return;
    }

    try {
      const response = await fetch(`/api/routines/${currentId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Unable to delete routine');
      }

      onDeleted(currentId);
      setSelectedId('');
      setMessage(`Deleted "${selected.name}".`);
      focusAfterRender('#routine-picker-title');
    } catch (err) {
      setError(err.message);
    }
  }

  if (routines.length === 0) {
    return (
      <section
        className="routine-picker"
        aria-labelledby="routine-picker-title"
      >
        <h3 id="routine-picker-title" tabIndex={-1}>
          Saved Routines
        </h3>
        <p className="routine-picker-empty">
          No saved routines yet. Build a workout below, then use Save as Routine
          at the bottom of the page to reuse it next time.
        </p>
        <div role="status">
          {message && <p className="form-success">{message}</p>}
        </div>
      </section>
    );
  }

  return (
    <section className="routine-picker" aria-labelledby="routine-picker-title">
      <h3 id="routine-picker-title" tabIndex={-1}>
        Saved Routines
      </h3>

      {renaming ? (
        <form className="routine-picker-row" onSubmit={handleRename}>
          <label>
            New name for &quot;{selected.name}&quot;
            <input
              name="routine-name"
              value={newName}
              maxLength={60}
              onChange={(event) => setNewName(event.target.value)}
              required
            />
          </label>
          <button type="submit">Save Name</button>
          <button
            type="button"
            className="secondary-button"
            onClick={cancelRename}
          >
            Cancel
          </button>
        </form>
      ) : (
        <form className="routine-picker-row" onSubmit={handleSubmit}>
          <label>
            Routine
            <select
              value={currentId}
              onChange={(event) => setSelectedId(event.target.value)}
              required
            >
              <option value="">Choose a routine</option>
              {routines.map((routine) => (
                <option key={routine._id} value={routine._id}>
                  {routine.name} ({routine.exercises.length}{' '}
                  {routine.exercises.length === 1 ? 'exercise' : 'exercises'})
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={loading}>
            {loading ? 'Loading...' : 'Load Routine'}
          </button>
          {selected && (
            <>
              <button
                type="button"
                className="secondary-button"
                data-action="rename"
                onClick={startRename}
              >
                Rename
              </button>
              <button
                type="button"
                className="remove-button"
                onClick={handleDelete}
              >
                Delete
              </button>
            </>
          )}
        </form>
      )}

      <div role="status">
        {message && <p className="form-success">{message}</p>}
      </div>
      <div role="alert">{error && <p className="form-error">{error}</p>}</div>
    </section>
  );
}

RoutinePicker.propTypes = {
  routines: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      exercises: PropTypes.arrayOf(PropTypes.object).isRequired,
    })
  ).isRequired,
  hasExercises: PropTypes.bool.isRequired,
  onLoad: PropTypes.func.isRequired,
  onRenamed: PropTypes.func.isRequired,
  onDeleted: PropTypes.func.isRequired,
};

export default RoutinePicker;
