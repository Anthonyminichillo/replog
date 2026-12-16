import { ObjectId } from 'mongodb';

// Validation and lookups shared by workouts and routines, which both store a
// list of exercises with their sets.

export function parseSets(sets) {
  if (!Array.isArray(sets) || sets.length === 0) return null;
  const parsed = [];
  for (const set of sets) {
    const reps = Number(set.reps);
    const weight = Number(set.weight ?? 0);
    if (!Number.isInteger(reps) || reps < 1) return null;
    if (!Number.isFinite(weight) || weight < 0) return null;
    parsed.push({ reps, weight });
  }
  return parsed;
}

// Returns { exercises } or { error } for a list like
// [{ exerciseId, sets: [{ reps, weight }] }]
export function parseExercises(list) {
  if (!Array.isArray(list) || list.length === 0) {
    return { error: 'At least one exercise is required' };
  }

  const exercises = [];
  for (const exercise of list) {
    if (!ObjectId.isValid(exercise.exerciseId)) {
      return { error: 'Invalid exercise id' };
    }
    const sets = parseSets(exercise.sets);
    if (!sets) {
      return {
        error:
          'Each exercise needs at least one set with valid reps and weight',
      };
    }
    exercises.push({ exerciseId: new ObjectId(exercise.exerciseId), sets });
  }
  return { exercises };
}

// Copies each exercise's current name onto it. Returns false if any exercise
// no longer exists.
export async function addExerciseNames(db, exercises) {
  const ids = exercises.map((exercise) => exercise.exerciseId);
  const found = await db
    .collection('exercises')
    .find({ _id: { $in: ids } }, { projection: { name: 1 } })
    .toArray();
  const names = new Map(
    found.map((exercise) => [exercise._id.toString(), exercise.name])
  );
  for (const exercise of exercises) {
    const name = names.get(exercise.exerciseId.toString());
    if (!name) return false;
    exercise.exerciseName = name;
  }
  return true;
}
