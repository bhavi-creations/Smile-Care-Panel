// Startup file for hosting: cPanel "Setup Node.js App" (Passenger) or `pm2 start app.cjs`.
import('./server.js').then(app => app.start()).catch(error => {
  console.error('Smile Care could not start:', error.message);
  process.exit(1);
});
