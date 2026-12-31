# Architecture

```mermaid
flowchart TD
    OS[Android notification manager] --> Listener[Kotlin listener]
    Listener --> Queue[Serial archive executor]
    UI[TypeScript feature screens] --> Spec[Codegen TurboModule]
    Spec --> Queue
    Queue --> DB[(Private SQLite)]
    DB <--> Worker[Optional Kotlin sync worker]
    Worker <-->|HTTPS| API[Docker archive service]
    API <--> Server[(Server SQLite volume)]
    Browser[Owner dashboard] <-->|HTTPS via Caddy| API
    Queue --> Images[Private previews and media]
    Spec --> Files[Bounded import, preview and export queues]
    Jobs[Android media jobs] --> Files
    Files --> Queue
    Files --> Images
    Spec --> PM[PackageManager and system settings]
```

The service and activity share one application process. The process owns one lazy SQLiteOpenHelper. A serial worker orders package switches, capture, retention and mutations. The UI requests bounded projections through a typed native contract. Only detail needs complete text and messages. The native module returns generic failure codes without payloads. The foreground session only propagates changed listener and archive status. The main screen retains inbox, media and saved filters across tab switches. Each active list owns its page requests and selection. A shared provider holds appearance and language. Android back closes detail before returning to the archive.

See [ADR 1](adr/001-platform.md), [ADR 2](adr/002-storage.md) and [ADR 3](adr/003-cloud.md). The application ID is `me.samirajaj.notrace`. The network worker submits small reads and acknowledgments to the archive executor. Only the network worker waits for HTTP. The dashboard uses same-origin modules with no external assets. A single Node process owns its sessions and server database.
