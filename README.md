# Pensamiento Fimeño – Interactive Educational Board Game

> **🔒 Security & privacy review (November 2026):** this repository was reviewed for security and data protection (GDPR). No personal data or credentials were found; documentation was added.

**Live demo:** https://pensamiento-fimenio.netlify.app/

A browser-based multiplayer board game created for the course *Pensamiento Creativo* (Creative Thinking) at FIME – Universidad Autónoma de Nuevo León (UANL). Players roll the dice, move their tokens across an illustrated map and answer questions; the first player to reach square 46 wins.

Built as a single, dependency-free page with **HTML5, CSS3 and vanilla JavaScript (ES6+)**.

## Features
- **Local multiplayer** – setup dialog for player names, turn handling and a leaderboard
- **Question system** – multiple-choice and open-answer questions with instant feedback
- **Canvas rendering** – the board map (waves, mountains, trees, clouds, ships, compass) is drawn with the Canvas 2D API and redrawn on resize
- **Animations** – dice roll, token movement, pulse/shake effects and a victory celebration (`canvas-confetti`)
- **Sound effects** generated at runtime with the **Web Audio API** (no audio files)
- **Persistent game state** via `localStorage`, so a reload does not lose the match
- **Responsive layout** for desktop and mobile

## Run locally
No build step is required – open `index.html` in a browser, or serve the folder:

```bash
npx serve .
```

## Tech stack
| Area | Technology |
| --- | --- |
| Markup & styling | HTML5, CSS3 (custom properties, keyframe animations, media queries) |
| Logic | Vanilla JavaScript (ES6+) |
| Graphics | Canvas 2D API |
| Audio | Web Audio API |
| Effects | [canvas-confetti](https://github.com/catdad/canvas-confetti) (CDN) |
| Fonts | Google Fonts (MedievalSharp, Cinzel) |

## Author
Alain Josué Tolentino Ibarra – [Portfolio](https://alain-tolentino-portfolio.vercel.app/en/) · [GitHub](https://github.com/ajlittlebro)
