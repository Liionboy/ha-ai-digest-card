# 🧠 AI Digest Card

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/v/release/Liionboy/ha-ai-digest-card)](https://github.com/Liionboy/ha-ai-digest-card/releases)

**Actionable home insights at a glance.** Shows 5-8 prioritized insights from across your entire smart home — security, cameras, utilities, climate, solar, weather, updates, and system health.

## ✨ Features

- Auto-discovers entities and generates insights
- Prioritizes: critical → warning → info
- 10 source categories: security, cameras, utilities, climate, heat pump, solar, weather, vacuum, updates, system
- Configurable max insights, refresh interval, sources
- Click-through to more-info dialog
- Visual config editor
- HACS ready

## 📦 Installation

### HACS (recommended)
1. HACS → Frontend → Custom Repositories
2. Add: `Liionboy/ha-ai-digest-card` (category: Lovelace)
3. Install → Add resource: `/hacsfiles/ha-ai-digest-card/ha-ai-digest-card.js`

### Manual
1. Download `ha-ai-digest-card.js` from [Releases](https://github.com/Liionboy/ha-ai-digest-card/releases)
2. Copy to `/config/www/`
3. Add resource: `/local/ha-ai-digest-card.js`

## ⚙️ Configuration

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
```

## 📄 License
MIT
