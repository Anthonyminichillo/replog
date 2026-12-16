import { useState, useEffect, useRef } from 'react';
import WorkoutCard from './WorkoutCard.jsx';
import WorkoutForm from './WorkoutForm.jsx';
import WorkoutCalendar from './WorkoutCalendar.jsx';
import dayKey from '../utils/dayKey.js';
import useFocusAfterRender from '../hooks/useFocusAfterRender.js';
import './WorkoutHistory.css';

const DAY_MS = 1000 * 60 * 60 * 24;

function getStats(workouts) {
  const now = Date.now();
  const daysAgo = (workout) => (now - new Date(workout.date)) / DAY_MS;

  return {
    lastWeek: workouts.filter((workout) => daysAgo(workout) <= 7).length,
    lastMonth: workouts.filter((workout) => daysAgo(workout) <= 30).length,
    daysSinceLast:
      workouts.length > 0
        ? Math.max(0, Math.floor(daysAgo(workouts[0])))
        : null,
  };
}

function startOfMonth(date) {
  const day = new Date(date);
  return new Date(day.getFullYear(), day.getMonth(), 1);
}

function formatDay(key) {
  return new Date(`${key}T12:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function groupByDay(workouts) {
  const byDay = new Map();
  for (const workout of workouts) {
    const key = dayKey(workout.date);
    byDay.set(key, [...(byDay.get(key) ?? []), workout]);
  }
  return byDay;
}

function WorkoutHistory() {
  const [workouts, setWorkouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDay, setSelectedDay] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const focusAfterRender = useFocusAfterRender(!loading);
  // After an edit is saved, the calendar follows that workout (its date may
  // have changed) once the list has reloaded
  const followWorkoutRef = useRef(null);

  useEffect(() => {
    fetch('/api/workouts')
      .then((res) => {
        if (!res.ok) {
          throw new Error('Failed to load workouts');
        }
        return res.json();
      })
      .then((data) => {
        setWorkouts(data);
        setLoading(false);

        const followId = followWorkoutRef.current;
        if (followId) {
          followWorkoutRef.current = null;
          const saved = data.find((workout) => workout._id === followId);
          if (saved) {
            setViewMonth(startOfMonth(saved.date));
            setSelectedDay(dayKey(saved.date));
            focusAfterRender(
              `[data-workout-id="${followId}"] [data-action="edit"]`
            );
          }
        } else if (reloadKey === 0 && data.length > 0) {
          // Open on the most recent workout if it was this month
          const latest = dayKey(data[0].date);
          if (latest.startsWith(dayKey(new Date()).slice(0, 7))) {
            setSelectedDay(latest);
          }
        }
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [reloadKey, focusAfterRender]);

  function handleChangeMonth(change) {
    setViewMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + change, 1)
    );
    setSelectedDay(null);
    setEditingId(null);
  }

  function handleSelectDay(key) {
    setSelectedDay(key);
    setEditingId(null);
    focusAfterRender('.workout-day h3');
  }

  function handleEdit(workoutId) {
    focusAfterRender('.workout-history .workout-form h2');
    setEditingId(workoutId);
  }

  function handleEditSaved() {
    followWorkoutRef.current = editingId;
    setEditingId(null);
    setReloadKey((current) => current + 1);
  }

  function handleEditCancel() {
    focusAfterRender(`[data-workout-id="${editingId}"] [data-action="edit"]`);
    setEditingId(null);
  }

  async function handleDelete(workoutId) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this workout?'
    );

    if (!confirmed) {
      return;
    }

    try {
      const response = await fetch(`/api/workouts/${workoutId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Unable to delete workout');
      }

      focusAfterRender('.workout-day h3');
      setWorkouts((current) =>
        current.filter((workout) => workout._id !== workoutId)
      );
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) {
    return <p>Loading workouts...</p>;
  }

  if (error) {
    return <p>{error}</p>;
  }

  const stats = getStats(workouts);
  const workoutsByDay = groupByDay(workouts);
  const thisMonth = startOfMonth(new Date());
  const firstMonth =
    workouts.length > 0
      ? startOfMonth(workouts[workouts.length - 1].date)
      : thisMonth;
  const dayWorkouts = selectedDay ? (workoutsByDay.get(selectedDay) ?? []) : [];

  return (
    <section className="workout-history">
      <h2 tabIndex={-1}>Workout History</h2>
      <p className="workout-instructions">
        Your logged workouts on a calendar. Highlighted days are days you
        trained: select one to see what you did, then edit or delete it if
        something is wrong. Use Previous and Next to look at other months, and
        the numbers below to check how consistent you have been.
      </p>

      <dl className="workout-stats">
        <div>
          <dt>Last 7 days</dt>
          <dd>{stats.lastWeek} workouts</dd>
        </div>
        <div>
          <dt>Last 30 days</dt>
          <dd>{stats.lastMonth} workouts</dd>
        </div>
        <div>
          <dt>Since last workout</dt>
          <dd>
            {stats.daysSinceLast === null
              ? 'No workouts yet'
              : `${stats.daysSinceLast} days`}
          </dd>
        </div>
      </dl>

      {workouts.length === 0 ? (
        <p>No workouts logged yet.</p>
      ) : (
        <>
          <WorkoutCalendar
            month={viewMonth}
            workoutsByDay={workoutsByDay}
            selectedDay={selectedDay}
            onSelectDay={handleSelectDay}
            onChangeMonth={handleChangeMonth}
            canGoBack={viewMonth > firstMonth}
            canGoForward={viewMonth < thisMonth}
          />

          <section className="workout-day">
            {selectedDay ? (
              <>
                <h3 tabIndex={-1}>{formatDay(selectedDay)}</h3>
                {dayWorkouts.length === 0 ? (
                  <p className="workout-day-hint">
                    No workouts left on this day.
                  </p>
                ) : (
                  <div className="workout-list">
                    {dayWorkouts.map((workout) =>
                      editingId === workout._id ? (
                        <WorkoutForm
                          key={workout._id}
                          initialWorkout={workout}
                          onSaved={handleEditSaved}
                          onCancel={handleEditCancel}
                        />
                      ) : (
                        <WorkoutCard
                          key={workout._id}
                          workout={workout}
                          onEdit={handleEdit}
                          onDelete={handleDelete}
                        />
                      )
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="workout-day-hint">
                Select a highlighted day in the calendar to see that workout.
              </p>
            )}
          </section>
        </>
      )}
    </section>
  );
}

WorkoutHistory.propTypes = {};

export default WorkoutHistory;
