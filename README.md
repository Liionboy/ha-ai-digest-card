# 🧠 AI Digest Card

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/v/release/Liionboy/ha-ai-digest-card)](https://github.com/Liionboy/ha-ai-digest-card/releases)
[![License](https://img.shields.io/github/license/Liionboy/ha-ai-digest-card)](LICENSE)

**Actionable home insights at a glance.** Auto-discovers entities and generates prioritized insights from security, cameras, utilities, climate, heat pump, solar, weather, vacuum, updates, and system health.

## ✨ Features

- Auto-discovers entities and generates insights
- Prioritizes: critical → warning → info
- 10 source categories
- Configurable max insights, refresh interval, sources
- Click-through to more-info dialog
- Visual config editor
- HACS ready

## 📦 Installation

### Option 1: HACS (recommended)

1. Open **HACS** → **Frontend** → ⋮ → **Custom Repositories**
2. Add repository: `Liionboy/ha-ai-digest-card`
3. Category: **Lovelace** → Click **Add**
4. Find **AI Digest Card** in HACS → Click **Install**
5. Go to **Settings** → **Dashboards** → **Resources** → **Add**:
   ```
   /hacsfiles/ha-ai-digest-card/ha-ai-digest-card.js
   type: JavaScript Module
   ```
6. **Restart Home Assistant** (or clear browser cache with Ctrl+Shift+R)
7. Edit your dashboard → Add card → Search for `ha-ai-digest-card`

### Option 2: Manual Install

1. Download `ha-ai-digest-card.js` from [Releases](https://github.com/Liionboy/ha-ai-digest-card/releases/latest)
2. Copy the file to your Home Assistant `/config/www/` directory
3. Go to **Settings** → **Dashboards** → **Resources** → **Add**:
   ```
   /local/ha-ai-digest-card.js
   type: JavaScript Module
   ```
4. **Restart Home Assistant** (or clear browser cache)
5. Edit your dashboard → Add card → Search for `ha-ai-digest-card`

### Option 3: Manual via YAML

Add to your `configuration.yaml`:
```yaml
lovelace:
  resources:
    - url: /local/ha-ai-digest-card.js
      type: module
```

## ⚙️ Configuration

### Minimal (auto-discovers entities)

```yaml
type: custom:ha-ai-digest-card
```

### Full Configuration

```yaml
type: custom:ha-ai-digest-card
title: AI Home Digest
max_insights: 8
refresh_minutes: 5
show_header: true
show_quick_stats: true
sources:
  - id: security
    enabled: true
  - id: cameras
    enabled: true
  - id: utilities
    enabled: true
  - id: climate
    enabled: true
  - id: heat_pump
    enabled: true
  - id: solar
    enabled: true
  - id: weather
    enabled: true
  - id: vacuum
    enabled: true
  - id: updates
    enabled: true
  - id: system
    enabled: true
exclude_entities:
  - sensor.example
```

## 📄 License

MIT
