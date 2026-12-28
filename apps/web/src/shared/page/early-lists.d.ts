// What `public/theme.js` leaves for the app. Only on the home page, and only if it ran.
interface Window {
  cocottaEarlyLists?: Promise<unknown>;
}
