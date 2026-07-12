# DARKMODE BUBBLES

Version 0.1.0

A mobile-first sensory play web app featuring floating, touch-responsive bubble shapes.

## Run locally

Open `index.html` directly in a browser, or serve the folder through a small local web server:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Included

- Cinematic DARKMODE intro
- Animated gradient BUBBLES title and divider
- Multitouch-friendly bubble popping
- Procedural bubble-pop audio using Web Audio
- Circle, oval, star, square, rectangle, and triangle modes
- Mass-pop transition when changing shapes
- Device-orientation parallax where supported
- Automatic motion fallback on unsupported devices
- Responsive phone and tablet layout

## iPhone and iPad motion access

Apple devices require motion permission to be requested during a user interaction. The app requests it on the first screen touch or shape-button press. If permission is declined, the app continues with automatic drifting motion.

## Hosting note

Device motion and some mobile browser features work most reliably over HTTPS. Upload these files to an HTTPS-enabled host for testing on phones and tablets.
