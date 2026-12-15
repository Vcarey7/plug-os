---
name: focus-mode
description: Quiet the computer so the user can concentrate. Use when asked for focus mode, do not disturb, or quiet time.
---

1. Mute the sound (set_volume with mute true).
2. Switch to the Work workspace.
3. If the user gave a length of time, save an automation that runs once after that many minutes with a notify step "Focus time is over" and a set_volume step with mute false. Otherwise ask how long.
4. Confirm in one sentence.
