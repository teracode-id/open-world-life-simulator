# Little City Life

A small, procedural 3D open-world life simulator built with HTML, CSS, JavaScript, and Three.js. Explore the city on foot or by car, visit the market, take a break at home, and keep an eye on your needs while the day turns to night.

## Features

- Third-person walking, running, and mouse-controlled camera
- Procedural city with roads, sidewalks, buildings, a park, trees, and street lamps
- Enterable house with furniture interactions and an energy-restoring bed
- Drivable cars with acceleration, reverse, steering, and collision checks
- Corner shop with purchasable food and drinks
- Money, health, hunger, energy, and inventory systems
- Wandering pedestrians who greet the player nearby
- Dynamic day/night lighting and a location minimap
- Main menu, pause menu, adjustable sensitivity and render quality
- Save/load progress using browser `localStorage`

## Requirements

- A modern browser with WebGL support
- Python 3 or Node.js to run a local static web server
- Internet connection to load Three.js from jsDelivr and the optional fonts from Google Fonts

## Run locally

Browsers generally block JavaScript modules when opening `index.html` directly from disk. Serve the project from its root directory instead.

### Python

```bash
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

### Node.js

```bash
npx serve .
```

Open the local URL printed by the server.

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` | Move; when driving, accelerate/reverse and steer |
| Mouse | Look around (click the game view to capture the pointer) |
| `Shift` | Run |
| `E` | Interact, enter/exit cars and house, or use furniture |
| `1` | Use an inventory item |
| `Esc` | Pause/resume; close the shop |

Walk close to the Corner Market or your house and press `E` to interact. At the market, buy items with the on-screen buttons. Press `1` to consume the first available item. Cars are entered and exited with `E`. Inside the house, the bed restores energy and advances the time.

Use the pause menu's **Save game** button to save. **Load saved game** on the main menu restores the last saved player position and stats in the same browser.

## Project layout

```text
.
├── index.html       # Game UI and Three.js import map
├── styles.css       # Responsive UI styles
├── js/
│   ├── game.js      # Controls, gameplay systems, menus, save/load, rendering loop
│   └── world.js     # Procedural city, characters, vehicles, and interior
└── README.md
```

No third-party models, textures, or audio files are required. The world geometry is generated in JavaScript at startup.
