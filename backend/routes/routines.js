import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { addExerciseNames, parseExercises } from '../utils/exerciseSets.js';
import {
  findLastWorkoutWith,
  suggestSets,
  suggestWeight,
} from '../utils/weightSuggestion.js';

// Saved routines: a named list of exercises and sets that a user can load
// into the Log Workout form instead of adding each exercise by hand.
// Every route is behind requireAuth (see app.js) and only touches the
// signed-in user's own routines.

const router = Router();
const MAX_NAME_LENGTH = 60;

function parseName(name) {
  if (typeof name !== 'string' || name.trim() === '') {
    return { error: 'A routine name is required' };
  }
  const trimmed = name.trim();
  if (trimmed.length > MAX_NAME_LENGTH) {
    return {
      error: `Routine names can be at most ${MAX_NAME_LENGTH} characters`,
    };
  }
  return { name: trimmed };
}

// Case-insensitive check so "Push Day" and "push day" can't both exist
async function nameTaken(db, userId, name, exceptId = null) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const query = {
    userId,
    name: { $regex: `^${escaped}$`, $options: 'i' },
  };
  if (exceptId) {
    query._id = { $ne: exceptId };
  }
  return Boolean(await db.collection('routines').findOne(query));
}

// READ (all of the user's routines, A-Z)
router.get('/', async (req, res) => {
  try {
    const routines = await req.app.locals.db
      .collection('routines')
      .find({ userId: req.user._id })
      .sort({ name: 1 })
      .toArray();
    res.json(routines);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// READ (one routine)
router.get('/:id', async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid routine id' });
    }
    const routine = await req.app.locals.db
      .collection('routines')
      .findOne({ _id: new ObjectId(req.params.id), userId: req.user._id });
    if (!routine) {
      return res.status(404).json({ error: 'Routine not found' });
    }
    res.json(routine);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// READ (a routine filled in for today, ready for the Log Workout form)
// For each exercise: if the user has logged it before, use the sets and reps
// from their last workout with the suggested weight for this week. If not,
// use the sets saved in the routine.
router.get('/:id/prefill', async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid routine id' });
    }
    const db = req.app.locals.db;
    const routine = await db
      .collection('routines')
      .findOne({ _id: new ObjectId(req.params.id), userId: req.user._id });
    if (!routine) {
      return res.status(404).json({ error: 'Routine not found' });
    }

    const exercises = await Promise.all(
      routine.exercises.map(async (exercise) => {
        const lastWorkout = await findLastWorkoutWith(
          db,
          req.user._id,
          exercise.exerciseId
        );
        if (!lastWorkout) {
          return {
            exerciseId: exercise.exerciseId,
            exerciseName: exercise.exerciseName,
            sets: exercise.sets,
            source: 'routine',
            reason:
              'First time logging this: using the sets saved in the routine',
          };
        }

        const suggestion = suggestWeight(lastWorkout, exercise.exerciseId);
        return {
          exerciseId: exercise.exerciseId,
          exerciseName: exercise.exerciseName,
          sets: suggestSets(suggestion),
          source: 'lastWorkout',
          lastWorkoutDate: suggestion.lastWorkoutDate,
          reason: suggestion.reason,
        };
      })
    );

    res.json({ routineId: routine._id, name: routine.name, exercises });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// CREATE (routine)
router.post('/', async (req, res) => {
  try {
    const { name, error: nameError } = parseName(req.body.name);
    if (nameError) {
      return res.status(400).json({ error: nameError });
    }
    const { exercises, error } = parseExercises(req.body.exercises);
    if (error) {
      return res.status(400).json({ error });
    }

    const db = req.app.locals.db;
    if (await nameTaken(db, req.user._id, name)) {
      return res
        .status(409)
        .json({ error: `You already have a routine called "${name}"` });
    }
    if (!(await addExerciseNames(db, exercises))) {
      return res.status(404).json({ error: 'Exercise not found' });
    }

    const routine = {
      userId: req.user._id,
      name,
      exercises,
      createdAt: new Date(),
      lastModified: new Date(),
    };
    const result = await db.collection('routines').insertOne(routine);
    res.status(201).json({ _id: result.insertedId, ...routine });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// UPDATE (rename a routine, and/or replace its exercises)
router.put('/:id', async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid routine id' });
    }
    const id = new ObjectId(req.params.id);
    const db = req.app.locals.db;
    const update = { lastModified: new Date() };

    const { name, error: nameError } = parseName(req.body.name);
    if (nameError) {
      return res.status(400).json({ error: nameError });
    }
    if (await nameTaken(db, req.user._id, name, id)) {
      return res
        .status(409)
        .json({ error: `You already have a routine called "${name}"` });
    }
    update.name = name;

    if (req.body.exercises !== undefined) {
      const { exercises, error } = parseExercises(req.body.exercises);
      if (error) {
        return res.status(400).json({ error });
      }
      if (!(await addExerciseNames(db, exercises))) {
        return res.status(404).json({ error: 'Exercise not found' });
      }
      update.exercises = exercises;
    }

    const result = await db
      .collection('routines')
      .findOneAndUpdate(
        { _id: id, userId: req.user._id },
        { $set: update },
        { returnDocument: 'after' }
      );
    if (!result) {
      return res.status(404).json({ error: 'Routine not found' });
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE (routine)
router.delete('/:id', async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid routine id' });
    }
    const result = await req.app.locals.db
      .collection('routines')
      .deleteOne({ _id: new ObjectId(req.params.id), userId: req.user._id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Routine not found' });
    }
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
