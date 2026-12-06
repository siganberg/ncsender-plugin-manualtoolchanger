## What's Changed

### Bug Fixes
- **Limit switch alarm at the tool change position**: the spindle went up to machine Z0 to wait for the tool change. On machines where Z0 is on the limit switch (classic Grbl, for example) that stopped with ALARM 1, or ALARM 2 with soft limits on. It now waits at the Z safe height set in ncSender.
