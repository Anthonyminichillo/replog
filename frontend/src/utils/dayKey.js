// "YYYY-MM-DD" for a date in local time. Used to group workouts by the
// calendar day they happened on.
function dayKey(date) {
  const day = new Date(date);
  const month = String(day.getMonth() + 1).padStart(2, '0');
  const dayOfMonth = String(day.getDate()).padStart(2, '0');
  return `${day.getFullYear()}-${month}-${dayOfMonth}`;
}

export default dayKey;
