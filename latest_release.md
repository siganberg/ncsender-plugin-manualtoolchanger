## What's Changed

### Bug Fixes
- **Tool setter alarm with soft limits on**: a long Seek Distance could stop the tool length measurement with ALARM:2 before it started. The seek is now shortened to stay inside the Z travel.
