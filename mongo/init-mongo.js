// Runs once, when the database volume is empty (docker-entrypoint-initdb.d).
// Creates the least-privilege user the backend connects with: readWrite on the app database only.
const appDb = process.env.MONGO_APP_DB;
const appUser = process.env.MONGO_APP_USER;
const appPassword = process.env.MONGO_APP_PASSWORD;

if (!appDb || !appUser || !appPassword) {
  throw new Error('MONGO_APP_DB, MONGO_APP_USER and MONGO_APP_PASSWORD must be set');
}

db.getSiblingDB(appDb).createUser({
  user: appUser,
  pwd: appPassword,
  roles: [{ role: 'readWrite', db: appDb }],
});
