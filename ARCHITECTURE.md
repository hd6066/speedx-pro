# SpeedX Pro – Architecture (Phase 1)

src/core/gps     GPS watcher, filter, speed calc (Phase 4)
src/core/units   Speed/distance/temp conversion (done)
src/core/trip    Trip state machine (Phase 6)
src/core/alerts  Speed alert logic (Phase 8)
src/db           Dexie schema (trips, settings) (done)
src/store        Settings + live state (Phase 2+)
src/features     home, trips, analytics, tools, settings, hud
src/ui           Gauge, cards, themes, bottom nav
android/         Capacitor Android; native plugins in Phase 12

Rules: GPS speed is labelled "gps", fallback is labelled "estimated". No fake readings.
