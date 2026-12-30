# CourseCraft

CourseCraft is a role-based college learning workspace for course management, study materials, and controlled document sharing.

## Requirements

- Node.js 20.19 or newer
- MongoDB running locally or a MongoDB connection string

## Setup

1. Copy `backend/.env.example` to `backend/.env`.
2. Set `MONGO_URI` and replace `JWT_SECRET` with a long random secret.
3. In a terminal, install and start the API:

   ```powershell
   cd backend
   npm install
   npm run dev
   ```

4. In another terminal, install and start the frontend:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

5. Open <http://localhost:5173>.

## Academic year and semester setup

Students choose their department and current academic year (1st–4th) during registration and can update them in Profile. Browse Courses defaults to that year, with filters for other years and departments; joining is available across years. My Courses groups enrollments by year and semester.

Courses require a department, academic year, and semester. Each year maps to two semesters: Year 1 = Semesters 1–2, Year 2 = 3–4, Year 3 = 5–6, and Year 4 = 7–8. Before starting the updated API on an existing database, run the migration once from `backend`:

```powershell
npm run migrate-academic-structure
```

The migration normalizes existing `Semester N` values and infers department from the course instructor where possible. Any records with unrecognized semester values or missing departments are listed for manual correction; the migration does not replace those values with guesses.

## Create the first administrator

Admin accounts cannot be created through public signup. From the `backend` directory, set one-time environment values and run the bootstrap command:

```powershell
$env:ADMIN_NAME = 'CourseCraft Admin'
$env:ADMIN_EMAIL = 'admin@college.edu'
$env:ADMIN_PASSWORD = 'use-a-unique-password-with-at-least-8-characters'
npm run create-admin
Remove-Item Env:ADMIN_NAME, Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD
```

You can instead put `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `backend/.env`; the password must be at least 8 characters. Keep `.env` private and do not commit it. The bootstrap command only creates an administrator when no admin account exists. Afterward, sign in with that account and manage student and instructor accounts from the admin dashboard.

## Instructor demo data

To seed or refresh the demo instructor workspace in the configured MongoDB database:

```powershell
cd backend
npm run seed-instructor
```

This creates or updates the configured instructor demo account, five CSE courses, eleven course documents, six demo students with academic years, course enrollments, and activity records. Instructor-owned courses outside this five-course seed set are archived rather than deleted.

To add unit labels to existing instructor materials without changing their files or sharing permissions, run:

```powershell
npm run populate-document-units
```

## Roles and workflows

- **Admin:** platform overview, account activation, course catalog, document monitoring, sharing controls, and activity logs.
- **Instructor:** create and archive owned courses, view enrolled students, upload course materials, and manage sharing for documents they uploaded.
- **Student:** browse and enroll in courses, search permitted materials, download files, and review download activity.

Student and instructor accounts can register through the app. Students provide a department and academic year; instructors provide a department, which pre-fills their course setup. The selected role determines the dashboard and its light color theme. Admin accounts are provisioned separately.

Documents are stored privately in `backend/uploads`; previews and downloads go through authenticated APIs that check the user's role, course enrollment, and document visibility. Supported upload types are PDF, PPT, PPTX, DOC, and DOCX, up to 20 MB. Sharing options are Private, Course only, Selected students, and Public (signed-in users). Upload, view, download, and sharing changes are recorded in activity history.

Existing accounts with the previous `user` role are migrated to Student the first time they sign in or use an authenticated API.

## API overview

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/dashboard`, `GET /api/activity`
- `GET/POST /api/users`, `PATCH /api/users/:id`, `PATCH /api/users/me/profile`
- `GET/POST /api/courses`, `PATCH/DELETE /api/courses/:id`, `POST /api/courses/:id/enroll`
- `GET/POST /api/documents`, `PATCH/DELETE /api/documents/:id`, `GET /api/documents/:id/view`, `GET /api/documents/:id/download`
- `GET /api/health`

## Checks

From `backend`, run `npm test`. From `frontend`, run `npm run build`.
