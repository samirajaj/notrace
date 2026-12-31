package me.samirajaj.notrace

import android.app.Dialog
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaPlayer
import android.util.Base64
import android.view.Gravity
import android.view.SurfaceHolder
import android.view.SurfaceView
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.MediaController
import java.io.ByteArrayOutputStream

internal fun MediaReader.preview(large: Boolean): String {
    val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeStream(stream(),null,opts)
    val max = if (large) 1600 else 144
    if (opts.outWidth !in 1..65535 || opts.outHeight !in 1..65535) return ""
    while (maxOf(opts.outWidth,opts.outHeight) / opts.inSampleSize.coerceAtLeast(1) > max) {
        opts.inSampleSize = opts.inSampleSize.coerceAtLeast(1) * 2
    }
    opts.inJustDecodeBounds = false
    val bitmap = BitmapFactory.decodeStream(stream(),null,opts) ?: return ""
    return try {
        val out = ByteArrayOutputStream()
        if (!bitmap.compress(Bitmap.CompressFormat.JPEG,if (large) 90 else 78,out)) return ""
        "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP)
    } finally { bitmap.recycle() }
}

internal fun MainActivity.present(reader: MediaReader, done: (Boolean) -> Unit) {
    if (!screenLock.accessible || isFinishing || isDestroyed || !hasWindowFocus()) {
        reader.close()
        return done(false)
    }
    player?.dismiss()
    val dialog = Dialog(this,android.R.style.Theme_Material_NoActionBar_Fullscreen)
    val frame = FrameLayout(this)
    val surface = SurfaceView(this)
    val controls = MediaController(this)
    val media = MediaPlayer()
    var prepared = false
    var error = false
    var closed = false
    var starting = false
    fun finish() {
        if (closed) return
        closed = true
        player = null
        controls.hide()
        media.release()
        reader.close()
        done(!error)
    }
    fun fail() {
        error = true
        dialog.dismiss()
        finish()
    }
    fun resize() {
        if (closed || !prepared || media.videoWidth <= 0 || media.videoHeight <= 0) return
        val ratio = minOf(frame.width.toDouble()/media.videoWidth,frame.height.toDouble()/media.videoHeight)
        surface.layoutParams = FrameLayout.LayoutParams((ratio * media.videoWidth).toInt(),
            (ratio * media.videoHeight).toInt(),Gravity.CENTER)
    }
    try {
        dialog.setOnDismissListener { finish() }
        dialog.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        dialog.setContentView(frame)
        frame.addView(surface)
        controls.setMediaPlayer(object : MediaController.MediaPlayerControl {
            override fun start() = media.start()
            override fun pause() = media.pause()
            override fun getDuration() = if (prepared) media.duration else 0
            override fun getCurrentPosition() = if (prepared) media.currentPosition else 0
            override fun seekTo(pos: Int) = media.seekTo(pos)
            override fun isPlaying() = prepared && media.isPlaying
            override fun getBufferPercentage() = 100
            override fun canPause() = true
            override fun canSeekBackward() = true
            override fun canSeekForward() = true
            override fun getAudioSessionId() = media.audioSessionId
        })
        controls.setAnchorView(frame)
        frame.setOnClickListener { if (prepared) controls.show(0) }
        frame.addOnLayoutChangeListener { _: View, _, _, _, _, _, _, _, _ -> resize() }
        media.setOnErrorListener { _, _, _ -> fail(); true }
        media.setOnPreparedListener {
            if (!closed) {
                prepared = true
                resize()
                media.start()
                controls.show(0)
            }
        }
        media.setOnCompletionListener { if (!closed) controls.show(0) }
        media.setDataSource(reader)
        surface.holder.addCallback(object : SurfaceHolder.Callback {
            override fun surfaceCreated(holder: SurfaceHolder) {
                if (closed) return
                media.setDisplay(holder)
                if (!starting) {
                    starting = true
                    media.prepareAsync()
                }
            }
            override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) = Unit
            override fun surfaceDestroyed(holder: SurfaceHolder) {
                if (!closed) media.setDisplay(null)
            }
        })
        player = dialog
        dialog.show()
    } catch (_: Exception) { fail() }
}
