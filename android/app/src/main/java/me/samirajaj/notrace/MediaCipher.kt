package me.samirajaj.notrace

import android.media.MediaDataSource
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.io.File
import java.io.InputStream
import java.io.RandomAccessFile
import java.security.KeyStore
import java.security.MessageDigest
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

// Independent authenticated blocks allow the platform player to seek without a plaintext cache.
private const val BLOCK = 256 * 1024
private const val IV = 12
private const val TAG = 16
internal const val MIB = 1048576L
private const val ALIAS = "notrace.media.v1"

private val mediaKey: SecretKey by lazy {
    val keys = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    keys.getKey(ALIAS, null) as? SecretKey ?: KeyGenerator.getInstance("AES", "AndroidKeyStore").run {
        init(KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).build())
        generateKey()
    }
}

private fun cipher(name: String, index: Long, iv: ByteArray? = null) =
    Cipher.getInstance("AES/GCM/NoPadding").apply {
        if (iv == null) init(Cipher.ENCRYPT_MODE, mediaKey)
        else init(Cipher.DECRYPT_MODE, mediaKey, GCMParameterSpec(128, iv))
        updateAAD("$name:$index".toByteArray())
    }

internal class MediaLimitException : IllegalArgumentException()

internal data class StagedMedia(val file: File, val bytes: Long, val hash: String)

internal fun stageMedia(temp: File, input: InputStream, limit: Long, active: () -> Boolean = { true }): StagedMedia {
    temp.mkdirs()
    val file = File(temp, UUID.randomUUID().toString())
    val hash = MessageDigest.getInstance("SHA-256")
    var size = 0L
    var success = false
    try {
        file.outputStream().use { out ->
            val block = ByteArray(BLOCK)
            while (true) {
                check(active())
                var length = 0
                while (length < BLOCK) {
                    val count = input.read(block, length, BLOCK - length)
                    if (count < 0) break
                    check(count > 0)
                    length += count
                    if (size + length > limit) throw MediaLimitException()
                }
                if (length == 0) break
                if (temp.usableSpace <= 16 * MIB + length) throw MediaLimitException()
                hash.update(block, 0, length)
                val enc = cipher(file.name, size / BLOCK)
                check(enc.iv.size == IV)
                out.write(enc.iv)
                out.write(enc.doFinal(block, 0, length))
                size += length
                if (length < BLOCK) break
            }
            require(size > 0)
            out.fd.sync()
        }
        success = true
        return StagedMedia(file, size, Base64.encodeToString(hash.digest(), Base64.NO_WRAP))
    } finally {
        if (!success) file.delete()
    }
}

internal class MediaReader(private val file: File, private val length: Long, private val legacy: Boolean) :
    MediaDataSource() {
    private val source = RandomAccessFile(file, "r")
    private var cached = -1L
    private var plain = ByteArray(0)
    override fun getSize() = length

    @Synchronized override fun readAt(position: Long, buffer: ByteArray, offset: Int, size: Int): Int {
        require(position >= 0)
        if (size == 0) return 0
        if (position >= length) return -1
        val index = position / BLOCK
        if (index != cached) {
            val count = minOf(BLOCK.toLong(), length - index * BLOCK).toInt()
            if (legacy) {
                source.seek(index * BLOCK)
                plain = ByteArray(count).also { source.readFully(it) }
            } else {
                source.seek(index * (BLOCK + IV + TAG))
                val iv = ByteArray(IV).also { source.readFully(it) }
                val sealed = ByteArray(count + TAG).also { source.readFully(it) }
                plain = cipher(file.name, index, iv).doFinal(sealed)
            }
            cached = index
        }
        val start = (position % BLOCK).toInt()
        val count = minOf(size, plain.size - start)
        plain.copyInto(buffer, offset, start, start + count)
        return count
    }

    fun stream() = object : InputStream() {
        var index = 0L
        override fun read(): Int {
            val one = ByteArray(1)
            return if (read(one) < 0) -1 else one[0].toInt() and 255
        }
        override fun read(b: ByteArray, off: Int, len: Int): Int =
            readAt(index, b, off, len).also { if (it > 0) index += it }
    }

    @Synchronized override fun close() {
        plain.fill(0)
        cached = -1
        source.close()
    }
}
