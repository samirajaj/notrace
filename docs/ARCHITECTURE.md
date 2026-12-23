# Architecture

```mermaid
flowchart TD
    OS[Android notification manager] --> Listener[Kotlin listener]
    Listener --> Queue[Serial archive executor]
    UI[TypeScript feature screens] --> Spec[Codegen TurboModule]
    Spec --> Queue
    Queue --> DB[(Private SQLite)]
    Queue --> Images[Private inline pictures]
    Spec --> PM[PackageManager and system settings]
```

The service and activity share one application process. The process owns one lazy SQLiteOpenHelper. A serial worker orders package switches, capture, retention and mutations. The UI requests bounded projections through a typed native contract. Only detail needs complete text and messages. The native module returns generic failure codes without payloads. Screen-local state handles queries and selection. A shared provider holds appearance and language. Android back closes detail before returning to the archive.

See [ADR 1](adr/001-platform.md) and [ADR 2](adr/002-storage.md). The application ID is `me.samirajaj.notrace`. The Android-only source tree omits iOS, server infrastructure and a redundant JavaScript database layer.
