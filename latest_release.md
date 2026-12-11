## What's Changed

### 🔧 Improvements
- **Manual swap prompt names both tools**: when a bit is swapped by hand, the prompt now tells ncSender which tool comes out as well as which goes in, so it can show both.
- **Bit → probe is a real swap prompt**: "Remove T… and install the probe", where it used to say only to install the probe.
- In a swap done by hand the tool number stays on the old tool until you press Continue, so an Abort at the prompt leaves the right tool shown.
- Changes that go through RapidChange Solo, and a probe with its own Probe Load or Unload routine, are unchanged.

The single prompt needs the ncSender release after Pro v2.0.372 / Community v2.0.262. On an older ncSender the prompts are the same as before.

### 🐛 Bug Fixes
- Cancelling a tool change from the spindle speed warning on an old ncSender paused with no prompt. It now says why the tool was not changed.
