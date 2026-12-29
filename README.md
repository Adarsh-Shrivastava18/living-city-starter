# The Living City Dashboard

A dashboard for the simulated city, built with plain HTML, CSS and JavaScript.

## Setup

1. Start the API server (Node.js 18+):
   ```bash
   cd server
   npm install
   npm start
   ```
2. Open `client/index.html` in a browser.

## Features

- Four district cards, refreshed every 2 seconds
- Green, yellow and red levels
- Dark card when a district has no power
- City averages and happiness score
- Three actions per district, with a highlight on success
- Event alerts showing how long each event has been active
- Event log, newest first, coloured by type
- Loading state, disabled buttons and server messages
- "Connection lost" banner with automatic retry
- Responsive layout

## Screenshot

![Dashboard](screenshot.png)
