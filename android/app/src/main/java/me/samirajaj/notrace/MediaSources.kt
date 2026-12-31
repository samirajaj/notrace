package me.samirajaj.notrace

import android.Manifest.permission
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.DocumentsContract
import android.provider.DocumentsContract.Document
import android.provider.MediaStore
import android.provider.OpenableColumns

internal fun localMediaFolder(uri: Uri, pkg: String): Boolean {
    if (uri.scheme != "content" || uri.authority != "com.android.externalstorage.documents" ||
        !DocumentsContract.isTreeUri(uri)) return false
    val id = DocumentsContract.getTreeDocumentId(uri)
    val root = "primary:Android/media/$pkg"
    return (id == root || id.startsWith("$root/")) &&
        id.split('/').none { it.isBlank() || it.startsWith('.') || '\\' in it }
}

internal fun Context.mediaAccess(): List<String> {
    fun allowed(key: String) = checkSelfPermission(key) == PackageManager.PERMISSION_GRANTED
    if (Build.VERSION.SDK_INT < 29) return emptyList()
    if (Build.VERSION.SDK_INT < 33) return if (allowed(permission.READ_EXTERNAL_STORAGE))
        listOf("photo","audio","video") else emptyList()
    return buildList {
        if (allowed(permission.READ_MEDIA_IMAGES)) add("photo")
        if (allowed(permission.READ_MEDIA_VIDEO)) add("video")
        if (allowed(permission.READ_MEDIA_AUDIO)) add("audio")
        if (Build.VERSION.SDK_INT >= 34 && allowed(permission.READ_MEDIA_VISUAL_USER_SELECTED)) add("partial")
    }
}

internal fun safeName(value: String?): String =
    value.orEmpty().take(160).filterNot { it.isISOControl() || it in "/\\:*?\"<>|" ||
        Character.getType(it) == Character.FORMAT.toInt() }.trim(' ','.').ifBlank { "file" }

internal data class MediaCandidate(val uri: Uri, val input: MediaInput, val date: Long,
    val size: Long, val tree: String? = null, val collection: String? = null)

internal class MediaSources(private val context: Context) {
    private val resolver = context.contentResolver

    fun manual(uri: Uri, source: String): MediaInput {
        require(uri.scheme == "content" && uri.userInfo == null)
        val name = resolver.query(uri,arrayOf(OpenableColumns.DISPLAY_NAME),null,null,null)?.use {
            if (it.moveToFirst()) it.getString(0) else null
        }
        return MediaInput(source,safeName(name),resolver.getType(uri)?.take(100)?.lowercase() ?: "application/octet-stream")
    }

    // Only the direct, visible children of a local folder explicitly granted for this package.
    fun folder(row: Row, visit: (MediaCandidate) -> Boolean) {
        val pkg = row["pkg"] as String
        val tree = Uri.parse(row["tree"] as String)
        require(localMediaFolder(tree,pkg))
        val root = DocumentsContract.getTreeDocumentId(tree)
        val children = DocumentsContract.buildChildDocumentsUriUsingTree(tree,root)
        val fields = arrayOf(Document.COLUMN_DOCUMENT_ID,Document.COLUMN_DISPLAY_NAME,Document.COLUMN_MIME_TYPE,
            Document.COLUMN_LAST_MODIFIED,Document.COLUMN_SIZE)
        checkNotNull(resolver.query(children,fields,null,null,null)).use { cursor ->
            while (cursor.moveToNext()) {
                val id = cursor.getString(0) ?: continue
                val name = cursor.getString(1) ?: continue
                val mime = cursor.getString(2) ?: continue
                val date = cursor.getLong(3)
                val size = cursor.getLong(4)
                if (mime == Document.MIME_TYPE_DIR || date <= row.long("since") || name.startsWith('.') ||
                    id != "$root/$name" || '/' in name || size <= 0) continue
                val uri = DocumentsContract.buildDocumentUriUsingTree(tree,id)
                val input = MediaInput("folder",safeName(name),mime,pkg,stamp=digest("$id:$date:$size"))
                if (!visit(MediaCandidate(uri,input,date,size,tree.toString()))) break
            }
        }
    }

    fun indexed(pkg: String, kind: String, since: Long, visit: (MediaCandidate) -> Boolean) =
        indexed(mapOf(pkg to since), kind, LibraryWindow(), { emptySet() }, { true }, visit)

    private data class Entry(val id: Long, val pkg: String, val stamp: String)

    // One ownership pass per library, independent of the number of enabled apps.
    // Request names only after matching the owner, opt-in time and unseen stamp.
    fun indexed(
        owners: Map<String, Long>,
        kind: String,
        window: LibraryWindow,
        seen: (List<String>) -> Set<String>,
        active: () -> Boolean,
        visit: (MediaCandidate) -> Boolean,
    ): Boolean {
        if (Build.VERSION.SDK_INT < 29 || owners.isEmpty()) return true
        fun collection(volume: String) = when (kind) {
            "video" -> MediaStore.Video.Media.getContentUri(volume)
            "audio" -> MediaStore.Audio.Media.getContentUri(volume)
            else -> MediaStore.Images.Media.getContentUri(volume)
        }
        val library = collection(window.volume)
        // Keep v10 identity across the move from the merged view to individual volumes.
        val external = collection("external")
        val fields = arrayOf("_id","owner_package_name","date_added","_size")
        val metadata = arrayOf("_display_name","mime_type","date_added","_size","relative_path","owner_package_name")
        val args = mutableListOf((owners.values.min() / 1000).toString())
        val where = buildString {
            append("date_added>? AND is_pending=0 AND _size>0")
            if (Build.VERSION.SDK_INT >= 30) append(" AND is_trashed=0")
            if (window.after > 0) {
                append(" AND generation_modified>?")
                args.add(window.after.toString())
            }
        }
        val selection = args.toTypedArray()
        fun stamp(id: Long, date: Long, size: Long) =
            digest(ContentUris.withAppendedId(external,id).toString() + ":$date:$size")

        fun process(batch: List<Entry>): Boolean {
            if (batch.isEmpty()) return true
            val known = seen(batch.map { it.stamp })
            for (file in batch) {
                if (!active()) return false
                if (file.stamp in known) continue
                val uri = ContentUris.withAppendedId(library,file.id)
                val candidate = resolver.query(uri,metadata,where,selection,null)?.use { row ->
                    if (!row.moveToFirst() || row.getString(5) != file.pkg) return@use null
                    val name = row.getString(0) ?: return@use null
                    val mime = row.getString(1) ?: return@use null
                    val path = row.getString(4) ?: return@use null
                    if (name.startsWith('.') || path.split('/').any { it.startsWith('.') }) return@use null
                    val date = row.getLong(2) * 1000
                    val size = row.getLong(3)
                    if (file.stamp != stamp(file.id,date,size)) return@use null
                    val input = MediaInput("indexed",safeName(name),mime,file.pkg,stamp=file.stamp)
                    MediaCandidate(uri,input,date,size,collection=kind)
                } ?: continue
                if (!visit(candidate)) return false
            }
            return true
        }

        val batch = ArrayList<Entry>(96)
        checkNotNull(resolver.query(library,fields,where,selection,"date_added DESC, _id DESC")).use { cursor ->
            while (cursor.moveToNext()) {
                if (!active()) return false
                val pkg = cursor.getString(1) ?: continue
                val since = owners[pkg] ?: continue
                val date = cursor.getLong(2) * 1000
                if (date <= since) continue
                val id = cursor.getLong(0)
                batch.add(Entry(id,pkg,stamp(id,date,cursor.getLong(3))))
                if (batch.size == 96) {
                    if (!process(batch)) return false
                    batch.clear()
                }
            }
        }
        return process(batch)
    }
}
