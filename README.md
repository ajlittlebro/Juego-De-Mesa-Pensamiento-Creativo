# Pensamiento Fimeño – Interactive Educational Board Game

> **🔒 Security & privacy review (November 2026):** this repository was reviewed for security and data protection (GDPR). No personal data or credentials were found; documentation was added.

**Live demo:** https://pensamiento-fimenio.netlify.app/

A browser-based board game created as a team project for the course *Pensamiento Creativo* (Creative Thinking) at FIME – Universidad Autónoma de Nuevo León (UANL). Players roll the die, cross an illustrated map of the campus and answer questions. Whoever reaches square 46 first wins.

It is a static page without a build step and without any dependencies: **HTML, CSS and JavaScript modules**.

## Features
- **Alone against the bear** – one click starts a game against the computer; two to four people can also play on one device
- **Rules** – a right answer is worth one point and one extra square; the last squares must not be overshot
- **46 questions in five categories**, in German, English and Spanish; none is repeated until its category has been used up
- **Map drawn as SVG** – on phones the view follows the token, and the whole map is one tap away
- **Playable with the keyboard alone**, with announcements for screen readers and without animation where reduced motion is set
- **Sound effects and music** generated with the Web Audio API, switched off until the player turns them on
- **Saved game** in `localStorage`: a reload continues at the same question
- **No requests to third parties**: fonts and drawings are part of this repository

## Run locally
The page uses JavaScript modules, so it needs a web server:

```bash
npx serve .
```

## Structure
| File | Content |
| --- | --- |
| `js/rules.js` | Rules, turns, ranking and saved games, independent of the page |
| `js/questions.js` | The 46 questions in three languages |
| `js/texts.js` | All other texts in three languages |
| `js/map.js` | Path, squares, campus and animals as SVG |
| `js/sound.js` | Sound effects and music |
| `js/main.js` | Display, input and the bear's turns |

Fonts: [Alegreya](https://github.com/huertatipografica/Alegreya) and [Alegreya Sans](https://github.com/huertatipografica/Alegreya-Sans), SIL Open Font License 1.1.

## Author
Alain Josué Tolentino Ibarra – [Portfolio](https://alain-tolentino-portfolio.vercel.app/en/) · [GitHub](https://github.com/ajlittlebro)
