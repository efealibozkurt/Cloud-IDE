<a name="top"></a>

<p align="center">
  <img src="docs/screenshots/banner-en.jpg" alt="Cloud IDE main window: code editor, Deneyap Mini v2 board and the Cloud AI panel" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/efealibozkurt/Cloud-IDE/releases"><img src="https://img.shields.io/badge/⬇_Download-Windows-0e7fc4?style=for-the-badge" alt="Download for Windows" /></a>
  <a href="#-features"><img src="https://img.shields.io/badge/✨-Features-7c5cd6?style=for-the-badge" alt="Features" /></a>
  <a href="README.md"><img src="https://img.shields.io/badge/🌐-Türkçe-30363d?style=for-the-badge" alt="Türkçe" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Windows-0078D6?style=flat-square&logo=windows&logoColor=white" alt="Platform" />
  <img src="https://img.shields.io/badge/Linux-experimental-FCC624?style=flat-square&logo=linux&logoColor=black" alt="Linux (experimental)" />
  <img src="https://img.shields.io/badge/version-v1.10.0%20Stratus--BETA-0e7fc4?style=flat-square" alt="Version" />
  <img src="https://img.shields.io/badge/license-GPL--3.0-3b82f6?style=flat-square" alt="License" />
  <img src="https://img.shields.io/github/stars/efealibozkurt/Cloud-IDE?style=flat-square&color=eab308" alt="Stars" />
  <img src="https://img.shields.io/github/last-commit/efealibozkurt/Cloud-IDE?style=flat-square&color=06b6d4" alt="Last commit" />
</p>

<table align="center">
  <tr>
    <td width="33%" align="center"><b>⚡ Zero setup</b><br /><sub>The compiler is bundled; no separate Arduino IDE needed</sub></td>
    <td width="33%" align="center"><b>🤖 Cloud AI</b><br /><sub>Writes, builds and fixes errors; asks for your approval by default</sub></td>
    <td width="33%" align="center"><b>🔌 Knows your board</b><br /><sub>Pin checking and a wiring diagram from your code</sub></td>
  </tr>
  <tr>
    <td width="33%" align="center"><b>🕘 Version history</b><br /><sub>Compare, name and restore earlier versions</sub></td>
    <td width="33%" align="center"><b>📟 Serial monitor</b><br /><sub>Live plot, multiple ports, crash decoder</sub></td>
    <td width="33%" align="center"><b>📡 Wireless upload</b><br /><sub>Send code to the board over OTA</sub></td>
  </tr>
</table>

<p align="center">
  <a href="#-features">Features</a> &nbsp;·&nbsp;
  <a href="#-installation">Installation</a> &nbsp;·&nbsp;
  <a href="#️-development">Development</a> &nbsp;·&nbsp;
  <a href="#-privacy-and-security">Privacy</a> &nbsp;·&nbsp;
  <a href="#️-roadmap">Roadmap</a> &nbsp;·&nbsp;
  <a href="#-contributing">Contributing</a> &nbsp;·&nbsp;
  <a href="#-license">License</a>
</p>

---

**Cloud IDE** brings the core features of the Arduino IDE (code editing, building, uploading to the board, board and library management, serial monitor) together in a modern interface, and adds the **Cloud AI** assistant, pin checking, a wiring guide, version history and ready-made project templates on top. Thanks to the built-in `arduino-cli`, it runs on any Windows computer without a separate Arduino IDE installation; Linux support is experimental. The interface is available in **English** and **Turkish**.

## 💬 From the Developer

> "With AI you can now do almost anything, but the most important and irreplaceable thing will always be human input, direction and originality."
>
> — Efe Ali Bozkurt, creator of Cloud IDE

The vision behind Cloud IDE is that even people who don't know coding or embedded systems should be able to build the physical projects they have in mind, and that the technical barriers in front of hardware and software development should come down.

## ✨ Features

### 🤖 Cloud AI assistant

<p align="center">
  <img src="docs/screenshots/cloud-ai-en.jpg" alt="Cloud AI: approving a file change, the build result card and the model menu" width="900" />
</p>

**How does it work?**

<table>
  <tr>
    <td width="20%" align="center" valign="top"><b>1. Describe it</b><br /><sub>Say what you want in plain words</sub></td>
    <td width="20%" align="center" valign="top"><b>2. Cloud AI writes</b><br /><sub>Using your board’s real pin names</sub></td>
    <td width="20%" align="center" valign="top"><b>3. You approve</b><br /><sub>Review the diff, accept or reject</sub></td>
    <td width="20%" align="center" valign="top"><b>4. It builds</b><br /><sub>And tries to fix any errors</sub></td>
    <td width="20%" align="center" valign="top"><b>5. Upload and verify</b><br /><sub>If you ask, by reading serial output</sub></td>
  </tr>
</table>

- An **agent** that can read your project, write and edit files, build, and try to fix errors
- **Board identity:** the agent reads the selected board's real pin names, built-in LED/button and sensors, core API and bundled libraries from the installed board package instead of guessing pin names (for example, on Deneyap it tells an addressable RGB LED from separate LEDR/LEDG/LEDB)
- **Upload and verify:** when you ask, the agent uploads the code to the board, reads the board's serial output to check that it runs, and explains and fixes a crash (Guru Meditation, WDT) or an upload problem (ESP32 boot mode, busy port). Uploading always happens only at your request and with your approval
- **You control changes:** Approval (shows the diff before writing files), Semi-automatic, Fully automatic. The changes from each reply can be undone with one click
- Providers: DeepSeek, OpenAI, Anthropic (Claude), Google Gemini, Kimi, NVIDIA NIM, EVREN (SSB) and local **Ollama / LM Studio** (works offline)

<details>
<summary><b>Show all Cloud AI features</b> (+10)</summary>

- **Semantic check:** adds a board-specific hint to build errors, and catches code that builds but will not work on the board (a NeoPixel on the wrong pin, chip temperature read instead of room temperature) so the agent fixes it; for library errors it lists the installed version's real methods and signatures
- **Model menu:** providers and their models are listed with logos; the input box shows the logo of the selected model and the thinking level (Fast, Balanced, Deep)
- **Result card:** under each reply, the changed files and the build/upload result, with one-click **Fix the error** or **Undo**
- **Can change board settings** (e.g. PSRAM); you can attach an image to a message; on a provider rate limit it waits and continues instead of failing
- **Custom providers** for services that are not in the list: any OpenAI-compatible server (templates for OpenRouter, Groq, Mistral, Together)
- **Live code writing:** the AI's change streams into the editor line by line (skip with **Esc**); when it finishes, **Accept** or **Undo** from the bar at the top right (the old code comes back both in the editor and on disk)
- **Fix with AI**, **Explain** and **Write a prompt** for selected code; one-click "what does this mean?" for build errors
- Automatic summarization of long chats, AI-generated chat titles, context meter
- Local **knowledge base (RAG)**: combines semantic and keyword search over board information, library APIs and your own custom notes
- **Training data export:** save your Cloud AI chats as multi-turn JSONL to train (fine-tune) your own model (OpenAI or Gemma 4 format). Answers that did not compile, were undone, were not liked or did not fit the board are not taught; personal information is removed

</details>

### 🔌 Pin checking and board information
- Catches pin mistakes for the selected board before the code runs: non-existent pins, pins without PWM/interrupt support, ESP32 flash and input-only pins, ADC2 while Wi-Fi is on, Servo conflicts
- **Pin map** of the selected board (PWM, analog, interrupt, I2C, SPI…), with the pins used in your code highlighted
- **Board check (no AI):** on every build, adds a hint under a build error based on the installed board package and libraries (e.g. "this board has no `D_RGB`, use `RGB_BUILTIN`"), and shows code that builds but will not work on the board in the Problems panel and with a yellow underline in the editor
- Ready for Arduino Uno/Nano/Mega, ESP32 and ESP8266; board picker with photos, including Deneyap boards

### 🔗 Wiring guide

<p align="center">
  <img src="docs/screenshots/baglanti-en.jpg" alt="Wiring guide: a wiring diagram extracted from the code" width="900" />
</p>

- A **wiring diagram** extracted automatically from your code for the selected board: VCC, GND and signal connections of sensors, displays, motors and modules, with wire colors
- Required resistors, pull-ups, 5V→3.3V voltage dividers and external power warnings
- A **"Connected" checklist** for every wire with a progress indicator; can be opened in a large window
- Optionally, **Cloud AI** reads the code, enriches the guide using the board's rules and saves it to the project as `BAGLANTI.json`

### ✍️ Editor
- Monaco-based editor with offline **code completion** that knows your installed libraries, signature help and hover descriptions
- Dark, light and high-contrast themes, adjustable font size, multiple tabs and a multi-project workspace

### ⚙️ Build and upload
- Zero-setup, built-in `arduino-cli` core
- **Flash/RAM** usage after building; error lines and one-click **installation of missing libraries**
- **Board settings** (processor, partition scheme, upload speed…) and **automatic detection** of boards plugged in over USB
- Your board is listed apart from other COM ports; the port of a newly plugged board is selected automatically
- Port coordination that keeps building and uploading safe

### 📟 Serial monitor
- Opens to the **right** of the editor, at the **bottom** or **full screen**
- The baud rate **follows** the `Serial.begin()` value in your code
- **Multiple ports**: watch several boards at the same time in tabs
- Line **filtering**, and the up arrow brings back previous commands
- **Live plot** (`value`, `1,2,3` or `label:value` formats), timestamps, bootloader output hiding
- **Automatic reconnection:** when the board is unplugged and plugged back in, or loses its port while restarting (ESP32-S2/S3), the port reopens at the same speed as soon as it comes back

### 🛠️ Tools

<p align="center">
  <img src="docs/screenshots/araclar-en.jpg" alt="Command palette (Ctrl+K) and tools" width="900" />
</p>

- **Command palette** (**Ctrl+K**), sensor/module wizard and Flash/RAM **memory map**
- **Test my board:** uploads a known-good program and shows the LED, I2C and Wi-Fi scan results, so you can tell a code problem from a hardware problem
- **Crash decoder:** when an ESP board crashes, addresses are shown as file and line; the agent reads the same information
- Format code (**Ctrl+T**), search in project (**Ctrl+Shift+F**), go to definition (**F12**)
- Upload the `data` folder to the board (**LittleFS**, ESP32/Deneyap), install a library from **ZIP**, export the compiled **.bin**
- **OTA** wireless upload

### 🕘 Version history
- Per-project snapshots, side-by-side comparison with the current code, and restore
- **Name** a version and start an **experiment** without touching your main code
- Build information (board, library versions, memory usage) is stored with each version
- Automatic snapshots; export/import a project together with its history as a `.zip`

### 🧩 Templates and notes
- **Ready-made project templates** from a blinking LED to DHT, HC-SR04, servo, NeoPixel, OLED and a Wi-Fi web page; fill in the pins and get the wiring diagram and libraries ready
- Per-project **notes** (checkbox to-dos, "fill from code"), versioned together with the code

### 🧪 Board simulation (Arduino Uno)

- **Board** tab in the right panel: shows the selected board with its pins; add LED, button, relay, buzzer, potentiometer, LDR, SG90 servo, RGB LED, HC-SR04 and 16×2 LCD (up to 12 components)
- **Start** compiles the code with `arduino-cli` and runs real AVR simulation of the ATmega328P using `avr8js` (16 MHz)
- **STM32F407 (ST-Link):** an STM32F405/407 target behind an ST-Link V2 is **detected automatically whether it is plugged in before launch or hot-plugged later**; the `Generic STM32F4 series` (`BLACK_F407VG`) board, the `stlink` port and the STM32F407 simulation board are selected automatically (a saved target of an open sketch is preserved). A manual **Use as STM32F407** fallback is available. Compiles with STM32duino and uploads via `st-flash`; 82-GPIO visual board; 4 fixed LEDs (PD12–PD15) and B1/B2 buttons (PA0/NRST); timed `delay` patterns (police flasher) play in simulation; the ST-Link Reset button resets the live board and the simulation together; **Demos → Demo_Flasor** in the Examples menu; pin capabilities (ADC/DAC/PWM/I2C/SPI/UART), IN/OUT + digital/analog/PWM mode and component–pin constraints; **STM32F407 (ST-Link)** card in the first-run setup wizard; a one-click **Install STM32 core** strip when the core is missing; an automatic **1 MB Flash backup** before every upload and confirmed **restore** from the top bar. **Other families:** STM32F103 (BluePill) and STM32F401/F411 (BlackPill) are detected, selected and uploaded via ST-Link automatically (visual simulation is F407-only for now). **SWD debugging:** the 🐞 button on the top bar opens an `st-util` session with register/memory read, halt/continue/step and 6 hardware breakpoints. **DFU:** `dfu:<path>` virtual port with `dfu-util` upload. **USB CDC:** STM32 Virtual COM Port (`0483:5740`) support.
- **USB device detection:** Programmers/debuggers that do not create a serial port (ST-Link V2/V3, J-Link, CMSIS-DAP, USBasp) are identified via USB VID/PID (Linux); the target MCU and Cortex core are read via `st-info` (`stlink` package required). The scan runs lightly every 3 seconds and pauses while the window is hidden; `st-info` runs only for a new device.
- **Arduino Mega 2560:** CH340 clone boards can be identified from the bootloader signature with **Identify board** in the top bar; 70-pin visual board, board features and LED/button/relay/buzzer visual test; buttons can behave as **momentary** (active while held) or **latching** (toggle on each press); compile/upload/Serial Monitor work with Mega 2560
- Holding a button changes the input pin; LED/relay/buzzer/servo/LCD outputs come alive according to the code; `analogRead`, `Servo`, `LiquidCrystal`, `tone`, `pulseIn` and PWM work
- **Serial Monitor (simulation)** in the panel: shows `Serial.print/println` output, reads the baud rate from the sketch and sends text to the Arduino (`Serial.available`/`Serial.read`)
- **Library + simulator model together:** when installing a library with a matching model it asks “Also download the simulator model?”; choosing **Install both** installs both. The **Add Model** (Simulator Model Center) in the right panel downloads 18 models in one click: analog/digital sensors, real I2C **BME280 / BMP280 / MPU6050 / HMC5883L / QMC5883L** and UART **GPS (NEO-6M)**
- Pins of multi-pin components can be changed in the panel; potentiometers/LDRs connect only to A0–A5; using D0/D1 shows a USB serial port warning
- Pins used by the code are marked with an amber ring; button wiring can be switched between GND (INPUT_PULLUP) and VCC
- Connections are kept **per board type** in local storage (separate keys for Arduino Uno, ESP32 and Deneyap; shared by all sketches on the same board); supported boards: Arduino Uno (real AVR simulation), ESP32 DevKit and Deneyap Mini v2 (visual pin test; firmware is not executed, simple `digitalRead/digitalWrite` rules are applied)
- Arduino Mega 2560 — automatic detection (bootloader signature), board features and visual test guide (Turkish): [`docs/mega-2560.md`](docs/mega-2560.md)
- USB device detection (ST-Link V2 and programmers, Turkish): [`docs/usb-tanima.md`](docs/usb-tanima.md)
- STM32F407 — programming via ST-Link, STM32duino compile/upload and visual simulation (Turkish): [`docs/stm32-f407.md`](docs/stm32-f407.md)
- Detailed notes, design decisions and limits: [`docs/kart-simulasyonu.md`](docs/kart-simulasyonu.md) · Arduino issues and serial port research: [`docs/arduino-arastirma.md`](docs/arduino-arastirma.md) · simulator models: [`docs/simulasyon-modelleri.md`](docs/simulasyon-modelleri.md)

### 🌍 Language support
- **English** and **Turkish** interface; the language is asked on first launch and can be changed later in **Settings › General**
- With English selected, some built-in AI prompts (e.g. "Explain") and the AI-generated wiring guide are also produced in English

### 📦 Management and usability
- Board and library manager; **library update** notifications
- **First-run setup wizard:** walks you through choosing a board and an AI provider
- In-app **help and guide** (F1), getting-started tour, **update checks** via GitHub
- **Report a problem:** prepares a report from system, board, build output and logs with one click; automatically hides personal information (paths, user name, keys, e-mail, IP, Wi-Fi details). You see the full report before sharing, then copy it, save it to a file or open it as a GitHub issue
- **Custom skills**: define your own C++ snippets and architecture rules as `.md` files

## 🧰 Tech Stack

<p align="center">
  <img src="https://img.shields.io/badge/Electron-2B2E3A?style=for-the-badge&logo=electron&logoColor=white" alt="Electron" />
  <img src="https://img.shields.io/badge/React_18-149ECA?style=for-the-badge&logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
</p>

| Layer | Technologies |
|---|---|
| Desktop framework | Electron |
| Interface | React 18 · TypeScript · Tailwind CSS · Vite |
| Code editor | Monaco Editor |
| AI / RAG | Provider APIs · `@huggingface/transformers` (local embedding model) |
| Hardware communication | `serialport` |
| Persistent storage | `electron-store` |
| Updates | `electron-updater` (GitHub Releases) |
| Packaging | electron-builder (Windows: NSIS Setup · Linux: AppImage + .deb, experimental) |
| Built-in compiler | `arduino-cli` v1.5.1 |

## 🚀 Installation

1. Download the latest `Setup.exe` installer from the [Releases](https://github.com/efealibozkurt/Cloud-IDE/releases) page.
2. Follow the setup wizard.
3. No separate Arduino IDE installation is needed; the compiler is bundled.
4. For Cloud AI, enter a provider and API key under **Settings › AI**, or use a local model (Ollama / LM Studio).

> [!NOTE]
> The beta is not code-signed yet; Windows SmartScreen may show a warning on first install (**More info › Run anyway**).

> [!TIP]
> On first launch you choose a language and a short tour starts; press **F1** for help whenever you get stuck.

**Linux (experimental):** if the Releases page has an `.AppImage` or `.deb` file, use it; otherwise run from source (see [Linux](#-linux)). Your user must be in the `dialout` group to upload to a board.

## 🛠️ Development

```bash
git clone https://github.com/efealibozkurt/Cloud-IDE.git
cd Cloud-IDE
npm install

npm run dev          # run in development mode
npm run typecheck    # type checking
npm run lint         # ESLint
npm test             # unit tests (Vitest)
npm run eval:ajan    # measures the agent with a real model on 8 board tasks (needs an API key; paid)
npm run build:setup  # Windows installer (NSIS): release/Cloud-IDE-Setup-<version>.exe
npm run build:linux  # Linux: AppImage + .deb (on Linux only)
```

For automatic updates, `Cloud-IDE-Setup-<version>.exe`, its `.blockmap` and `latest.yml` must be uploaded together to a GitHub release.

The bundled `arduino-cli.exe` is not in the repository; place it in the `resources/arduino-cli/` folder.

### 🐧 Linux

Linux packages (AppImage and .deb) cannot be built on Windows; the **Actions › Linux derlemesi** workflow on GitHub
builds them on Ubuntu (triggered manually or by a `v*` tag). To build on a Linux machine yourself:

```bash
npm ci
npm run arduino-cli:indir -- linux x64   # downloads the official arduino-cli and verifies its SHA-256
npm run build:linux                       # release/Cloud-IDE-<version>-x86_64.AppImage and cloud-ide_<version>_amd64.deb
```

- **Serial port permission:** to upload and use the Serial Monitor, your user must be in the `dialout` group
  (`uucp` on Arch-based distributions): `sudo usermod -aG dialout $USER`, then log out and back in.
- **Blank window:** on some drivers and virtual machines, GPU acceleration leads to a blank window. Start the app
  with the `--disable-gpu` argument or the `CLOUD_IDE_GPU_KAPALI=1` environment variable.
- **arduino-cli:** bundled in the packages; in development mode (`npm run dev`) it must be installed on the system
  (`~/.local/bin`, `~/bin`, `/usr/local/bin`, `/usr/bin` and `/snap/bin` are searched) or downloaded with the script above.
- For automatic updates, upload `latest-linux.yml` to the release together with the AppImage.

## 🗂️ Project Structure

<details>
<summary>Show folder map</summary>

```
Cloud-IDE/
├─ .github/workflows/    # Linux build workflow (GitHub Actions)
├─ resources/            # icons, bundled arduino-cli and its license files
├─ scripts/              # icon/logo generation, arduino-cli download script
├─ src/
│  ├─ main/              # Electron main process
│  │  ├─ ipc/            # IPC handlers (validated)
│  │  └─ services/       # arduino-cli, agent, RAG, history, updates…
│  ├─ preload/           # secure bridge (contextBridge)
│  ├─ renderer/src/      # React interface
│  │  ├─ components/     # editor, ai, layout, boards, libraries, history, notes, settings…
│  │  ├─ i18n/           # Turkish/English language support (en.ts dictionary)
│  │  ├─ state/          # app, agent and help contexts
│  │  ├─ hooks/ utils/
│  └─ shared/            # shared types and pure logic (pin check, wiring guide, templates, FQBN…)
└─ electron-builder.yml
```
</details>

## 🔒 Privacy and Security
- **Wi-Fi passwords and API keys** reach cloud AI as placeholders and are removed from exported `.zip` projects (history included); one command moves them into `gizli.h`
- API keys are stored only on your computer, encrypted at the operating-system level, and are never sent back to the interface.
- Cloud AI only accesses the projects in your workspace; writing and deleting files is submitted for your approval by default.
- Update checks only look at the release information on GitHub; no usage data is sent, and updates are not downloaded without your approval.
- With local models, nothing leaves your computer.
- Every operation between the interface and the main process is validated: file paths and extensions, arduino-cli parameters and serial port values are checked; external links open only as `https`/`http`/`mailto`; the app window cannot be redirected to another page.
- Problem reports are never sent automatically; personal information is removed and your code is not included by default.
- The Cloud AI steps recorded for training data stay only in the chat file on your computer and are never sent anywhere. File paths, user name, API keys, Wi-Fi passwords and e-mail addresses are removed from the exported file.

## 🗺️ Roadmap

**Current status: v1.10.0 "Stratus" (Beta)**
This version includes the editor, build/upload, the Cloud AI agent with live code writing, pin checking, the wiring guide, version history, templates, notes, an English/Turkish interface and one-click problem reporting. Linux support is experimental.

**Next**
- Pin maps and rules for more boards

**Long-term vision**
- From circuit diagram generation to pin connections
- From simulation to physical hardware testing
- A **fully AI-assisted** autonomous development mode from start to finish

Version numbers follow `major.feature.patch`: the last number goes up for small fixes, the middle one for substantial new features, the first one for huge updates. Every major version carries the name of a cloud (1.x Stratus → 2.x Cumulus → 3.x Altostratus → 4.x Nimbostratus → 5.x Cumulonimbus); as the project grows, the cloud rises.

## 🤝 Contributing
Contributions are welcome! You can open an [issue](https://github.com/efealibozkurt/Cloud-IDE/issues) or send a pull request directly. Since this is a beta, every bit of feedback is very valuable.

## 🖼️ Image Credits
The board photos in the board picker come from Wikimedia Commons (Creative Commons) and the official Deneyap board documentation. The author and license of each image are listed in [`CREDITS.md`](src/renderer/src/assets/boards/CREDITS.md).

## 🧩 Third-Party Software

Cloud IDE is built on the following open-source software. Each is under its own license; copyrights belong to their owners.

**Program distributed with the app**

| Software | Version | Copyright | License | Source code |
|---|---|---|---|---|
| [Arduino CLI](https://github.com/arduino/arduino-cli) | 1.5.1 | Arduino SA | GPL-3.0 | [v1.5.1 tag](https://github.com/arduino/arduino-cli/tree/v1.5.1) |

Arduino CLI is included unmodified as a separate program, and Cloud IDE runs it as a separate process. Its license text and notice are in the installation folder under `resources/arduino-cli/` (`LICENSE.txt`, `NOTICE.txt`). The source code of this version is available at the link above.

**Main libraries**

| Software | License |
|---|---|
| [Electron](https://www.electronjs.org/) (includes Chromium and Node.js) | MIT; Chromium component licenses are in `LICENSES.chromium.html` in the package |
| [React](https://react.dev/) | MIT |
| [Monaco Editor](https://github.com/microsoft/monaco-editor) | MIT |
| [Transformers.js](https://github.com/huggingface/transformers.js) | Apache-2.0 |
| [avr8js](https://github.com/wokwi/avr8js) (Arduino Uno simulation) | MIT |
| [wokwi-elements](https://github.com/wokwi/wokwi-elements) (board and part drawings) | MIT |
| [Lit](https://github.com/lit/lit) (runtime of the drawing components) | BSD-3-Clause |
| [ONNX Runtime](https://github.com/microsoft/onnxruntime) | MIT |
| [Node SerialPort](https://serialport.io/) | MIT |
| [electron-store](https://github.com/sindresorhus/electron-store), [electron-updater](https://github.com/electron-userland/electron-builder) | MIT |
| [Tailwind CSS](https://tailwindcss.com/) | MIT |
| [LobeHub Icons](https://github.com/lobehub/lobe-icons) (model and provider logos) | MIT |
| [Simple Icons](https://simpleicons.org/) (some brand logos) | CC0-1.0 |

The full list of dependencies and their licenses is in `package.json` and the packages under `node_modules`.

**AI model**

The local knowledge base search uses the [multilingual-e5-small](https://huggingface.co/intfloat/multilingual-e5-small) embedding model (Microsoft, MIT license; [Xenova](https://huggingface.co/Xenova/multilingual-e5-small) ONNX conversion), downloaded on first use. The model is not distributed in the app package.

**Trademark notice**

"Arduino" and the Arduino logo are registered trademarks of Arduino SA. The "Deneyap" name and logo belong to their respective owners. Cloud IDE is an independent project; it is not affiliated with or endorsed by Arduino SA or Deneyap. These names are used only to describe compatible hardware.

The names and logos of AI providers and models (including the EVREN mark, from evren.ssyz.org.tr) are trademarks of their respective owners and are used only to identify the selected service.

## 📄 License

Copyright © 2026 Efe Ali Bozkurt &lt;iletisim@efealibozkurt.com.tr&gt;

This project is licensed under the **GNU General Public License v3.0 (GPL-3.0)**. See the [LICENSE](LICENSE) file for the full terms and your legal rights.

### Additional terms (GPL-3.0, section 7)

These terms apply to the code and artwork written by Efe Ali Bozkurt; code by other contributors remains under GPL-3.0 with their own copyright.

- The copyright notice and author attribution under **Settings › About** must be preserved in modified versions (7b).
- Modified versions must be distributed under a different name and clearly marked as unofficial (7c).
- The author's name may not be used for publicity without written permission (7d).
- No trademark rights are granted for the "Cloud IDE" name or logo (7e).

## 👤 Developer

**Efe Ali Bozkurt** — Creator of Cloud IDE

<p align="left">
  <a href="https://github.com/efealibozkurt"><img src="https://img.shields.io/badge/GitHub-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub" /></a>
  <a href="mailto:iletisim@efealibozkurt.com.tr"><img src="https://img.shields.io/badge/E--mail-iletisim%40efealibozkurt.com.tr-EA4335?style=flat-square&logo=mail.ru&logoColor=white" alt="E-mail" /></a>
</p>

---

<p align="center">If you like it, don't forget to ⭐ the repo<br /><a href="#top">⬆ Back to top</a></p>
