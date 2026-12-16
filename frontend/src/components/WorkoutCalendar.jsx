import PropTypes from 'prop-types';
import dayKey from '../utils/dayKey.js';
import './WorkoutCalendar.css';

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const MAX_NAMES = 2;

function formatMonth(date) {
  return date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

// Every week of the month as 7 cells; null fills the days outside the month
function buildWeeks(month) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells = Array(new Date(year, monthIndex, 1).getDay()).fill(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(year, monthIndex, day));
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

// Exercise names done that day, without repeats
function exerciseNames(workouts) {
  return [
    ...new Set(
      workouts.flatMap((workout) =>
        workout.exercises.map((exercise) => exercise.exerciseName)
      )
    ),
  ];
}

function WorkoutCalendar({
  month,
  workoutsByDay,
  selectedDay,
  onSelectDay,
  onChangeMonth,
  canGoBack,
  canGoForward,
}) {
  const weeks = buildWeeks(month);
  const todayKey = dayKey(new Date());
  const previousMonth = new Date(month.getFullYear(), month.getMonth() - 1, 1);
  const nextMonth = new Date(month.getFullYear(), month.getMonth() + 1, 1);

  const workoutCount = weeks
    .flat()
    .filter(Boolean)
    .reduce(
      (total, date) => total + (workoutsByDay.get(dayKey(date))?.length ?? 0),
      0
    );

  return (
    <section className="workout-calendar" aria-labelledby="calendar-month">
      <div className="calendar-header">
        <button
          type="button"
          onClick={() => onChangeMonth(-1)}
          disabled={!canGoBack}
        >
          <span aria-hidden="true">&larr;</span> Previous
          <span className="visually-hidden">
            {' '}
            month, {formatMonth(previousMonth)}
          </span>
        </button>

        <div className="calendar-title">
          <h3 id="calendar-month" aria-live="polite">
            {formatMonth(month)}
          </h3>
          <p>
            {workoutCount} {workoutCount === 1 ? 'workout' : 'workouts'} this
            month
          </p>
        </div>

        <button
          type="button"
          onClick={() => onChangeMonth(1)}
          disabled={!canGoForward}
        >
          Next
          <span className="visually-hidden">
            {' '}
            month, {formatMonth(nextMonth)}
          </span>{' '}
          <span aria-hidden="true">&rarr;</span>
        </button>
      </div>

      <table className="calendar-grid" aria-labelledby="calendar-month">
        <thead>
          <tr>
            {WEEKDAYS.map((weekday) => (
              <th key={weekday} scope="col" abbr={weekday}>
                {weekday.slice(0, 3)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={dayKey(week.find(Boolean))}>
              {week.map((date, index) => {
                if (!date) {
                  return (
                    <td key={`empty-${index}`} className="calendar-empty" />
                  );
                }

                const key = dayKey(date);
                const dayWorkouts = workoutsByDay.get(key) ?? [];
                const isToday = key === todayKey;
                const dayLabel = (
                  <span className="calendar-date">
                    <span className="visually-hidden">
                      {WEEKDAYS[date.getDay()]},{' '}
                      {date.toLocaleDateString(undefined, {
                        month: 'long',
                      })}{' '}
                    </span>
                    {date.getDate()}
                    {isToday && (
                      <>
                        <span className="visually-hidden">, </span>
                        <span className="calendar-today">Today</span>
                      </>
                    )}
                  </span>
                );

                if (dayWorkouts.length === 0) {
                  return (
                    <td key={key} aria-current={isToday ? 'date' : undefined}>
                      {dayLabel}
                    </td>
                  );
                }

                const names = exerciseNames(dayWorkouts);
                return (
                  <td key={key} aria-current={isToday ? 'date' : undefined}>
                    <button
                      type="button"
                      className="calendar-day"
                      data-day={key}
                      aria-pressed={key === selectedDay}
                      onClick={() => onSelectDay(key)}
                    >
                      {dayLabel}
                      <span className="visually-hidden">: </span>
                      <span className="calendar-count">
                        {dayWorkouts.length}{' '}
                        {dayWorkouts.length === 1 ? 'workout' : 'workouts'}
                      </span>
                      <span className="visually-hidden">, </span>
                      <span className="calendar-names">
                        {names.slice(0, MAX_NAMES).join(', ')}
                        {names.length > MAX_NAMES &&
                          ` +${names.length - MAX_NAMES} more`}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

WorkoutCalendar.propTypes = {
  month: PropTypes.instanceOf(Date).isRequired,
  workoutsByDay: PropTypes.instanceOf(Map).isRequired,
  selectedDay: PropTypes.string,
  onSelectDay: PropTypes.func.isRequired,
  onChangeMonth: PropTypes.func.isRequired,
  canGoBack: PropTypes.bool.isRequired,
  canGoForward: PropTypes.bool.isRequired,
};

export default WorkoutCalendar;
