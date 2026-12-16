// The "what weight should I use this week" rules. Used by the Progress
// page (GET /api/workouts/suggestion/:exerciseId) and when loading a saved
// routine (GET /api/routines/:id/prefill), so both always agree.

const TARGET_REPS = 8;
const MIN_REPS = 5;
const WEIGHT_INCREMENT = 5;
const DELOAD_DAYS = 14;
const DAY_MS = 86400000;

function roundToFive(weight) {
  return Math.round(weight / WEIGHT_INCREMENT) * WEIGHT_INCREMENT;
}

// The user's most recent workout that includes this exercise, or null
export function findLastWorkoutWith(db, userId, exerciseId) {
  return db
    .collection('workouts')
    .findOne(
      { userId, 'exercises.exerciseId': exerciseId },
      { sort: { date: -1 } }
    );
}

// Works out next session's weight from the last workout that included the
// exercise. Returns the sets done last time along with the suggestion.
export function suggestWeight(lastWorkout, exerciseId) {
  const matches = lastWorkout.exercises.filter((exercise) =>
    exercise.exerciseId.equals(exerciseId)
  );
  const sets = matches.flatMap((exercise) => exercise.sets);
  const lastWeight = Math.max(...sets.map((set) => set.weight));
  const topSets = sets.filter((set) => set.weight === lastWeight);
  const daysSince = Math.floor(
    (Date.now() - lastWorkout.date.getTime()) / DAY_MS
  );

  let suggestedWeight = lastWeight;
  let reason;
  if (lastWeight === 0) {
    reason = 'Bodyweight exercise: aim for one more rep per set';
  } else if (daysSince > DELOAD_DAYS) {
    suggestedWeight = roundToFive(lastWeight * 0.9);
    reason = `It has been ${daysSince} days since you did this, so ease back in at about 90%`;
  } else if (topSets.every((set) => set.reps >= TARGET_REPS)) {
    suggestedWeight = lastWeight + WEIGHT_INCREMENT;
    reason = `You hit ${TARGET_REPS}+ reps on every set at ${lastWeight}, so go up ${WEIGHT_INCREMENT}`;
  } else if (topSets.some((set) => set.reps < MIN_REPS)) {
    suggestedWeight = roundToFive(lastWeight * 0.9);
    reason = `A set at ${lastWeight} fell below ${MIN_REPS} reps, so deload about 10%`;
  } else {
    reason = `Stay at ${lastWeight} until you hit ${TARGET_REPS} reps on every set`;
  }

  return {
    exerciseName: matches[0].exerciseName,
    lastWorkoutDate: lastWorkout.date,
    daysSince,
    lastSets: sets,
    lastWeight,
    suggestedWeight,
    reason,
  };
}

// Today's sets for one exercise: last time's sets and reps, with the top
// weight swapped for the suggested weight (lighter warm-up sets are kept as
// they were). Bodyweight exercises get one more rep per set instead.
export function suggestSets(suggestion) {
  const { lastSets, lastWeight, suggestedWeight } = suggestion;
  return lastSets.map((set) => {
    if (lastWeight === 0) {
      return { reps: set.reps + 1, weight: 0 };
    }
    return {
      reps: set.reps,
      weight: set.weight === lastWeight ? suggestedWeight : set.weight,
    };
  });
}
