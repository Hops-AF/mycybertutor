# MyCyberTutor

MyCyberTutor is a field guide for people learning cybersecurity. Each lesson moves from a short explanation into a hands-on exercise and a recap. The practice labs use fictional networks and accounts. Progress is saved in the learner’s browser. [Visit MyCyberTutor](https://mycybertutor.com/).

## License

MyCyberTutor’s original software is available under the [MIT License](LICENSE). The lesson content, Leo and Sam, videos, and MyCyberTutor branding are separately reserved. See [Content and brand rights](CONTENT-RIGHTS.md) for examples and permission requests. Third-party components retain their [own licenses](#credits).

## Run locally

Use Node.js 22 or newer, npm, and Python 3.10 or newer. From the repository root, run:

```sh
npm ci
npm run build
npm start
```

Open [the local site](http://127.0.0.1:8798/). This preview runs the site’s request handler, grades quizzes, and serves included images, fonts, and videos from your checkout. It runs without accounts, API keys, or a cloud storage bucket. Analytics is disabled in the public configuration.

Try [Packet Journey](http://127.0.0.1:8798/games/packet-journey/) to follow a request and diagnose five network problems, try [Permission Denied](http://127.0.0.1:8798/games/permission-denied/) to repair Linux file permissions, or [browse the lessons](http://127.0.0.1:8798/lessons/).

## Work on the site

- `dist/lessons/`, `dist/games/`, and `dist/practice/` contain the readable pages. `dist/assets/` contains their styles, illustrations, and simulator logic.
- Use `npm run build` after editing. It starts from the committed pages and creates the runnable Worker in `dist/server/`. Restart the preview to pick up a new build.
- The root-level Python modules contain curriculum and page generators. `worker.mjs` handles routing, headers, and quiz submissions.
- Run these checks after building:

```sh
npm test
python3 tests/check_pages.py
python3 tests/check_public_urls.py
```

## Credits

Created by [Nicholas Hiser](https://hiser.digital/). Lesson references are collected on the [sources page](https://mycybertutor.com/sources/).

[Three.js](hero/vendor/three.LICENSE) is distributed under the MIT License. The bundled fonts include their SIL Open Font Licenses for [Inter](hero/vendor/fonts/Inter.LICENSE), [IBM Plex Sans](dist/assets/field-fonts/OFL-IBM-Plex-Sans.txt), [IBM Plex Mono](dist/assets/field-fonts/OFL-IBM-Plex-Mono.txt), and [Newsreader](dist/assets/field-fonts/OFL-Newsreader.txt).
