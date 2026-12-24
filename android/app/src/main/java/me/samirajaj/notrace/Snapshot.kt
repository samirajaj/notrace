package me.samirajaj.notrace

internal data class Message(
    val sender: String?,
    val body: String?,
    val sent: Long,
    val portrait: Thumbnail? = null,
    val identity: String? = null,
    val mime: String? = null,
    val contextOnly: Boolean = false,
)

internal data class Snapshot(
    val packageName: String,
    val systemKey: String,
    val notificationId: Int,
    val posted: Long,
    val tag: String? = null,
    val title: String? = null,
    val body: String? = null,
    val expanded: String? = null,
    val subtext: String? = null,
    val summary: String? = null,
    val conversation: String? = null,
    val shortcut: String? = null,
    val category: String? = null,
    val channel: String? = null,
    val groupKey: String? = null,
    val flags: Int = 0,
    val messages: List<Message> = emptyList(),
    val picture: ByteArray? = null,
    val large: Thumbnail? = null,
    val small: Thumbnail? = null,
    val group: Boolean = false,
    val person: String? = null,
    val metadata: String? = null,
)

internal data class Filter(
    val query: String = "",
    val source: String = "",
    val favorites: Boolean = false,
    val start: Long = 0,
    val end: Long = 0,
    val before: Long = 0,
    val beforeId: Long = 0,
    val beforeOrdinal: Long = -1,
    val thread: String = "",
    val sender: String = "",
    val content: String = "",
    val sort: String = "",
    val score: Long = 0,
    val folder: Long = 0,
)

internal fun CharSequence?.bounded(limit: Int = 4096): String? {
    if (this == null || isEmpty()) return null
    var end = minOf(length, limit)
    if (end > 0 && this[end - 1].isHighSurrogate()) end--
    return subSequence(0, end).toString().replace('\u0000', ' ').takeIf { it.isNotBlank() }
}

internal fun eligible(granted: Boolean, selected: Boolean, sameUser: Boolean, self: Boolean, summary: Boolean) =
    granted && selected && sameUser && !self && !summary
