# URX Glow Studio

A local lighting studio for the URX Core75. It uses the keyboard's QMK VIA HID interface and does not flash firmware.

## Web version

[Open the URX Glow Studio web driver](https://ShadowHunterX222.github.io/URX-Glow-Studio/) in Chrome or Edge. The web app runs over HTTPS so supported Chromium browsers can request WebHID access. The browser page must remain open to stream custom effects. Browsers may throttle background tabs, and closing the tab ends its lighting stream. A service worker caches the app shell for offline loading; it does not keep keyboard effects running after the page closes.

Connect by USB for all custom Studio effects. Music Sync supports reduced-rate 2.4 GHz streaming.

## Windows app

Once the installer build completes, download **URX-Glow-Studio-Setup-1.0.11.exe** from the [v1.0.11 release](https://github.com/ShadowHunterX222/URX-Glow-Studio/releases/tag/v1.0.11). To start the build, open the [Windows installer workflow](https://github.com/ShadowHunterX222/URX-Glow-Studio/actions/workflows/release-windows.yml), choose **Run workflow**, enter `v1.0.11`, and run it. The installer attaches to that release automatically. It uses the same interface and WebHID protocol. Minimizing or closing the app window hides it in the Windows notification area, so its lighting stream continues. Right-click the tray icon and select **Quit and stop lighting** to stop the process and its stream.

Version 1.0.11 connects through a more tolerant path: the desktop app pre-grants the Core75 and finds its VIA interface directly (no picker needed), ignores stray HID reports instead of aborting, retries the VIA handshake, accepts any VIA protocol 9 or newer, and reports exactly why a connection failed. It also allows only one copy of the app at a time and drops the connection cleanly when the cable is unplugged. The installer is attached to the GitHub Release rather than stored in the repository's file list. The installer is built by the `Build Windows installer` GitHub Actions workflow. To build a release, run that workflow with a version such as `v1.0.0`, or push a matching version tag.

## Local development

1. Connect the keyboard by USB, or connect the URX 2.4 GHz dongle with the keyboard paired and switched to 2.4G.
2. Double-click `START-URX-GLOW.bat` (Python 3 must be installed), or run `npm install` and `npm start` for the desktop wrapper.
3. In Chrome or Edge, click **Connect USB** for the cable, or **Connect 2.4G** for the paired receiver. Select the matching URX device in the browser prompt. The USB keyboard reports `VID 36B0 / PID 3130`; the 2.4 GHz receiver reports `VID 36B0 / PID 3002`.

The launcher serves the page from `127.0.0.1` because WebHID and microphone capture need a secure browser context. Keep the command window open while using Studio.

## Lighting features

- 52 firmware lighting modes, including the six Core75 PaletteFX effects.
- 68 software-rendered patterns inspired by the supplied screenshots: motion, nature, reactive, geometric, party, and music effects.
- 18 curated colour palettes, a custom colour picker, adjustable cyan tint compensation, speed and brightness controls.
- An 82-key per-key colour editor and local profiles with import/export.
- A dedicated Music Sync page with microphone-based Equalizer mode.
- A Screen Sync page that samples a selected display locally and maps its colours across the keys, with ambient wash and smoothing controls.

Software-rendered patterns stream per-key values through the Core75 VIA custom channel over USB. Keep Studio open and connected while one is running. Screen Sync samples the selected display locally and sends a softened colour map over USB; it requires explicit capture permission in the web version, and the Windows app can keep sampling while hidden in the tray. Audio and screen frames are not recorded or uploaded. Music Sync's Equalizer also works over 2.4 GHz in a reduced-rate mode: it sends the selected colors once, then updates only per-key brightness from audio levels. Other custom effects remain preview-only over 2.4 GHz. The curated palettes apply to Studio patterns; they are not aliases for the keyboard's separate built-in PaletteFX presets. **Cyan tint compensation** is calibrated to the user's Core75 white reference: at 100%, Studio maps requested white to `#FF4747` before transmission. The same green/blue channel scaling now applies to vivid colours as well, so all palettes use the same calibration. This correction applies across Studio palettes, custom effects, and saved per-key colors; lower the slider to blend toward uncorrected output. It does not alter the keyboard's built-in firmware effects. The per-frame values are volatile; use **Save colours to keyboard** only when you want a static scene stored in keyboard memory. Firmware lighting settings use the VIA save command.

## Wireless notes

The app accepts the Core75's wired PID `3130` and the 2.4 GHz receiver PID `3002`. URX documents VIA and URX HUB over 2.4 GHz as experimental. Built-in firmware effects and basic settings can be changed over 2.4 GHz; Music Sync Equalizer uses a lower-bandwidth custom mode, while other continuous custom effects and Screen Sync require USB. Wireless writes are unacknowledged and the music animation may update more slowly than USB. 2.4 GHz is not Bluetooth. The keyboard must be paired to the receiver.

## Protocol basis

The app targets the Core75 QMK definitions (`VID 36B0`, wired `PID 3130`, receiver `PID 3002`, 82 RGB-matrix LEDs), QMK VIA Raw HID (`FF60:0061`), and the custom VIA values for per-LED HSV and brightness. The AULA F75 Max reference software has a separate protocol and is not used as the hardware target.

Sources reviewed: [URX Core75 QMK keyboard definition](https://github.com/ShadowHunterX222/qmk_firmware/tree/core75/keyboards/urx/core75), [wired VIA lighting menu](https://github.com/ShadowHunterX222/qmk_firmware/blob/core75/keyboards/urx/core75/URX_Core75_VIA.json), [2.4 GHz VIA lighting menu](https://github.com/ShadowHunterX222/qmk_firmware/blob/core75/keyboards/urx/core75/URX_Core75_VIA_24G.json), and [official URX software guide](https://wiki.urx.co.in/core75/software_firmware/).
