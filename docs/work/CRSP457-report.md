# CRSP457 report (in progress)

- Profile layers did not exist: Profile had no layers, runners.Service.PoolSettings was never wired, so no job image got a layer.
- Added Profile.Layers (migration 00054), rust-cross adds llvm, layer pins in the profile ref (key, R5.23), PoolSettings wired from the repository's profile.
- API image-profiles list and per-repository get/put; CLI `crsp repo image-profile`.
