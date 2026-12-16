# RepLog: Track Every Workout

## Authors

Anthony Minichillo and Alex Dat Huynh

## Class Link

[CS5610 Web Development](https://northeastern.instructure.com/courses/261032)

## Vercel Link

[Vercel](https://replog-beryl.vercel.app)

## Render Link

[Render Backend Health](https://replog-backend.onrender.com/api/health)

## Extra Info

[Video Demos]([https://youtu.be/OzKWIMkMNP0](https://youtube.com/playlist?list=PLFdkT5S28RtA&si=_gGiHchfhCcUeIuM))
[Design Doc](https://docs.google.com/document/d/16YXKKYO_eTcrD2gtzVDNmX95JFbV6zTlm_BhFsxhyF4/edit?tab=t.0)
[Slides](https://docs.google.com/presentation/d/1UdwiPyoHTnvDUtOcsuXkoglwqembm3qEX9Jl_ZE2d2s/edit?slide=id.h16bcb46f19f1a3ce_6_0#slide=id.h16bcb46f19f1a3ce_6_0)

## Project Objective

RepLog is a workout logging web app. Users browse and filter an exercise
library, log workouts (sets, reps, weight, duration), and track personal
records and progress over time.

## Screenshot

![Login page](docs/loginpage.png)
![Home Page](docs/Homepage.png)
![Add Exercise page](docs/addexercise.png)
![Excercise List page](docs/viewexercise.png)
![Progress Page](docs/progress.png)
![Log Workout Page](docs/logworkout.png)
![RepLog workout history page](docs/workouthistory.png)

## Instructions to Build

1. Clone the repo.
2. Backend: `cd backend && npm install`
3. Copy `backend/.env.example` to `backend/.env` and fill in your values
   (`MONGO_URI`, `DB_NAME`, `SESSION_SECRET`, `PORT`).
4. Seed the database: `npm run seed`
5. Seed the demo users and workouts: `npm run seed:workouts`
6. Start the backend: `npm start`
7. Frontend: `cd frontend && npm install && npm run dev`

## Accessibility Audit

RepLog switches views without changing the URL, so a normal Lighthouse run
only sees the login page. `npm run audit:a11y` logs in with Puppeteer, visits
every view and runs a Lighthouse accessibility snapshot on each one.

1. Start the backend (`npm start`) and frontend (`npm run dev`) as above.
2. In another terminal: `cd frontend && npm run audit:a11y`
3. Results print in the terminal and the full report is saved to
   `frontend/lighthouse-reports/a11y-report.html`.

Set `AUDIT_URL` to test another address (for example the deployed site) and
`AUDIT_EMAIL` / `AUDIT_PASSWORD` to log in as a different user.

## How to Use

1. Register an account or log in with the test login below.
2. **Exercises:** search and filter the exercise library and view
   instructions for any exercise.
3. **Log Workout:** add exercises, enter the reps and weight for each set and
   press Save Workout.
4. **Workout History:** review past workouts, and edit or delete any of them.
5. **Progress:** choose an exercise to see your personal record, a chart of
   your progress and a suggested weight for this week.

## Test Login

- Email: `priya@replog.test`
- Password: `password123`

(Also available with the same password: `marcus@replog.test`,
`jordan@replog.test`)

## License

[MIT](LICENSE)
