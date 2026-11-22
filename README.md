# Bedtime Stories for You — first visual prototype

## What this is
A first front-end prototype of the private bedtime-story site:
- Home screen with the agreed title, subtitle and entrance button
- Story library cards and an audio player
- A separate birthday-message entry
- A temporary local admin panel for adding stories, covers and audio

## Preview locally
Open `index.html` in a browser. To see the prototype admin panel, open:
`index.html?admin=1`

## Add your home photo
Put a copy of your chosen couple photo in the `assets` folder and name it `hero.jpg`.
The home cover can be replaced later by replacing this file.

## Important limitations
This is NOT yet the live website:
- Admin mode is only a prototype, not secure authentication.
- Story information and uploaded files are stored in the current browser only.
- Local browser storage has size limits; do not use it as the permanent audio library.
- The live version will connect to Supabase for private admin login, story metadata and cloud file storage, then deploy on GitHub Pages.
- Do not write this prototype URL to the NFC card. Wait until the permanent site is deployed and tested on your iPhone.

## Next build stage
Connect Supabase, create private admin authentication and cloud buckets/tables, then replace the local prototype storage with secure cloud operations.
