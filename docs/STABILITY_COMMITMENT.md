# Stability Commitment

Pact treats the following surfaces as stable and immutable once published:

**Transcript:** pact-transcript/4.0 will not receive breaking changes. Any breaking or semantic change requires a new protocol identifier (e.g. pact-transcript/5.0).

**Judgment:** DBL judgment artifact dbl/2.0 will not receive semantic changes within the v4 line. Any semantic change requires a new artifact version (e.g. dbl/3.0).

**Prophet Snapshot:** prophet_snapshot_v1 will not be silently mutated. Any change to meaning or required fields requires a new snapshot schema version (e.g. prophet_snapshot_v2) and corresponding verifier support.

**Constitution:** Constitution hashes accepted by the verifier are explicit and fixed; new constitutions require explicit new accepted hashes and versioning.
