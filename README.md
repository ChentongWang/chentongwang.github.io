# Chentong Wang · Personal Homepage

Personal academic homepage for Chentong Wang, built for GitHub Pages with HTML, CSS and JavaScript.

## Edit the site / 修改网站

- `index.html` contains the biography, papers, projects and education. Edit the Chinese text directly and the matching `data-en` attribute for English.
- `assets/css/custom.css` controls the layout and light/dark colors.
- `assets/img/` contains the avatar, paper figures and university seals.
- `assets/js/preferences.js` and `assets/js/theme.js` handle theme and language preferences.

Open `index.html` in a browser to preview locally. No build step is required.

在 GitHub 中打开相应文件，点击铅笔图标修改，提交后 GitHub Pages 会自动更新。

## Publishing

GitHub Pages uses the `main` branch and repository root. The site address is https://chentongwang.github.io/ once deployment completes.

## Credits

Based on [Luka Homepage Template](https://github.com/wzsyyh/luka-homepage-template) by Yuheng Yang. The upstream license is preserved in `LICENSE.md`.

## Visitor globe / 当前访客地球

The globe below Research Focus supports dragging, wheel/pinch zoom, keyboard controls and recentering.
It shows only the current browser’s approximate IP location. Locations are held in memory and are not saved
or sent to the website repository. VPNs/proxies can change the location shown.
FreeIPAPI is queried on initialization. If it fails, ipwho.is is tried as a fallback. These services receive
the visitor’s request IP. There is no visitor statistics database or Stats4U tracking script.

- Edit `assets/js/visitor-globe.js` to change interactions and bilingual globe labels.
- Edit `.visitor-globe` in `assets/css/custom.css` to adjust size and appearance.
- `assets/js/globe-land.js` contains local Natural Earth land geometry.
- Dependency and data licenses are documented in `assets/vendor/README.txt`.

小地球仅显示当前访客自己的 IP 大致位置。定位失败时仍可旋转和缩放，点击定位按钮重试。
