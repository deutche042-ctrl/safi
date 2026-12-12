package ai.safi.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioPlaybackCaptureConfiguration;
import android.media.AudioRecord;
import android.media.AudioTrack;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * "Safi Live": listens to the phone's own audio output and plays back a version
 * with the music removed, while a small bubble on screen says it is working.
 *
 * How the sound is reached: Android's AudioPlaybackCapture (API 29+) copies the
 * audio that other apps play. It is the only supported way to read another
 * app's sound without root, and it has hard limits, reported honestly in the UI
 * and in android/README.md:
 *   - only apps whose usage is MEDIA / GAME / UNKNOWN are captured;
 *   - apps that opt out (most DRM players: Spotify, Netflix…) produce silence;
 *   - the model needs a window of audio, so the clean sound lags the original
 *     by a few seconds.
 *
 * Because the original app keeps playing, both streams would be heard at once.
 * To avoid that the service turns the media stream volume down for the session
 * (the capture tap is before the device volume, so the copy is unaffected) and
 * plays the cleaned audio on the accessibility stream, which is not muted.
 */
public class LiveService extends Service {

    public static final String ACTION_START = "ai.safi.app.LIVE_START";
    public static final String ACTION_STOP = "ai.safi.app.LIVE_STOP";
    public static final String EXTRA_RESULT_CODE = "resultCode";
    public static final String EXTRA_RESULT_DATA = "resultData";
    public static final String EXTRA_WINDOW_SECONDS = "windowSeconds";
    public static final String EXTRA_MUTE_ORIGINAL = "muteOriginal";

    private static final String CHANNEL = "safi_live";
    private static final int NOTIF_ID = 42;
    private static final int RATE = Grid.RATE;

    /** Live status the UI reads (levels and a short state word). */
    public static volatile String state = "idle";
    public static volatile float level = 0f;

    private volatile boolean running = false;
    private Thread worker;
    private MediaProjection projection;
    private AudioRecord record;
    private AudioTrack track;
    private Separator separator;
    private AudioManager audio;
    private int savedMusicVolume = -1;
    private boolean muteOriginal = true;

    private WindowManager windowManager;
    private View bubble;
    private TextView bubbleText;
    private final Handler ui = new Handler(Looper.getMainLooper());

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public void onCreate() {
        super.onCreate();
        audio = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        createChannel();
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopLive();
            stopSelf();
            return START_NOT_STICKY;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            state = "unsupported";
            return START_NOT_STICKY;
        }
        if (running) return START_STICKY;

        // Foreground first: Android 14 requires the mediaProjection type to be
        // active before the projection token is used.
        startForegroundWithType();

        int resultCode = intent != null ? intent.getIntExtra(EXTRA_RESULT_CODE, 0) : 0;
        Intent resultData = intent != null ? intent.getParcelableExtra(EXTRA_RESULT_DATA) : null;
        double windowSeconds = intent != null ? intent.getDoubleExtra(EXTRA_WINDOW_SECONDS, 5.0) : 5.0;
        muteOriginal = intent == null || intent.getBooleanExtra(EXTRA_MUTE_ORIGINAL, true);
        if (resultData == null) { state = "no-permission"; stopLive(); stopSelf(); return START_NOT_STICKY; }

        try {
            MediaProjectionManager mgr = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
            projection = mgr.getMediaProjection(resultCode, resultData);
            if (projection == null) throw new IllegalStateException("projection denied");
            // If the user revokes capture from Quick Settings, stop cleanly.
            projection.registerCallback(new MediaProjection.Callback() {
                @Override public void onStop() {
                    running = false;
                    state = "stopped";
                }
            }, ui);

            separator = new Separator(this);
            startWorker(windowSeconds);
            showBubble();
            state = "running";
        } catch (Throwable t) {
            state = "error:" + t.getMessage();
            stopLive();
            stopSelf();
        }
        return START_STICKY;
    }

    private void startForegroundWithType() {
        Notification n = new Notification.Builder(this, CHANNEL)
                .setContentTitle(getString(R.string.notif_live_title))
                .setContentText(getString(R.string.notif_live_text))
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setOngoing(true)
                .build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIF_ID, n, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
        } else {
            startForeground(NOTIF_ID, n);
        }
    }

    private void startWorker(double windowSeconds) {
        final int window = Math.max(RATE, Math.min(Grid.WINDOW_SAMPLES, (int) (windowSeconds * RATE)));
        running = true;
        worker = new Thread(() -> loop(window), "safi-live");
        worker.start();
    }

    /** Capture device audio, separate it, and play the cleaned copy. */
    private void loop(int window) {
        try {
            AudioPlaybackCaptureConfiguration config =
                    new AudioPlaybackCaptureConfiguration.Builder(projection)
                            .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                            .addMatchingUsage(AudioAttributes.USAGE_GAME)
                            .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                            .excludeUid(android.os.Process.myUid())
                            .build();

            int minBuf = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_STEREO, AudioFormat.ENCODING_PCM_FLOAT);
            record = new AudioRecord.Builder()
                    .setAudioFormat(new AudioFormat.Builder()
                            .setEncoding(AudioFormat.ENCODING_PCM_FLOAT)
                            .setSampleRate(RATE)
                            .setChannelMask(AudioFormat.CHANNEL_IN_STEREO)
                            .build())
                    .setBufferSizeInBytes(Math.max(minBuf, window * 8))
                    .setAudioPlaybackCaptureConfig(config)
                    .build();

            track = new AudioTrack.Builder()
                    .setAudioAttributes(new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_ASSISTANCE_ACCESSIBILITY)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                            .build())
                    .setAudioFormat(new AudioFormat.Builder()
                            .setEncoding(AudioFormat.ENCODING_PCM_FLOAT)
                            .setSampleRate(RATE)
                            .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO)
                            .build())
                    .setBufferSizeInBytes(Math.max(window * 8, 1 << 18))
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .build();

            record.startRecording();
            track.play();
            if (muteOriginal) muteMedia(true);
            state = "running";

            float[] interleaved = new float[4096];
            float[] left = new float[window];
            float[] right = new float[window];
            int filled = 0;
            float[] prev = null; // last block's tail for a click-free join

            while (running) {
                int n = record.read(interleaved, 0, interleaved.length, AudioRecord.READ_BLOCKING);
                if (n <= 0) continue;
                for (int i = 0; i + 1 < n; i += 2) {
                    left[filled] = interleaved[i];
                    right[filled] = interleaved[i + 1];
                    if (++filled == window) {
                        float[] out = separateBlock(left, right);
                        prev = playBlock(out, prev);
                        level = rms(out);
                        filled = 0; // keep the rest of this read instead of dropping it
                    }
                }
            }
        } catch (Throwable t) {
            state = "error:" + t.getMessage();
        } finally {
            teardown();
        }
    }

    /** Pad the captured window to the model's fixed length, separate, take the real part. */
    private float[] separateBlock(float[] left, float[] right) {
        try {
            float[] l = new float[Grid.WINDOW_SAMPLES];
            float[] r = new float[Grid.WINDOW_SAMPLES];
            System.arraycopy(left, 0, l, 0, left.length);
            System.arraycopy(right, 0, r, 0, right.length);
            Dsp.Stem stem = separator.vocals(l, r, null);
            float[] out = new float[left.length * 2];
            for (int i = 0; i < left.length; i++) {
                out[i * 2] = stem.left[i];
                out[i * 2 + 1] = stem.right[i];
            }
            return out;
        } catch (Throwable t) {
            // Fail closed: keep the block silent rather than leak music.
            return new float[left.length * 2];
        }
    }

    /** Write a block, crossfading its start with the previous block's tail. */
    private float[] playBlock(float[] interleaved, float[] prevTail) {
        final int fade = 2048; // stereo frames summed by hand
        if (prevTail != null) {
            int frames = Math.min(fade, interleaved.length / 2);
            for (int i = 0; i < frames; i++) {
                float g = (float) i / frames;
                interleaved[i * 2] = interleaved[i * 2] * g + prevTail[i * 2] * (1 - g);
                interleaved[i * 2 + 1] = interleaved[i * 2 + 1] * g + prevTail[i * 2 + 1] * (1 - g);
            }
        }
        track.write(interleaved, 0, interleaved.length, AudioTrack.WRITE_BLOCKING);
        int tailFrames = Math.min(fade, interleaved.length / 2);
        float[] tail = new float[tailFrames * 2];
        System.arraycopy(interleaved, interleaved.length - tail.length, tail, 0, tail.length);
        return tail;
    }

    private static float rms(float[] data) {
        double sum = 0;
        for (float v : data) sum += v * v;
        return (float) Math.sqrt(sum / Math.max(1, data.length));
    }

    private void muteMedia(boolean mute) {
        try {
            if (mute) {
                if (savedMusicVolume < 0) savedMusicVolume = audio.getStreamVolume(AudioManager.STREAM_MUSIC);
                audio.setStreamVolume(AudioManager.STREAM_MUSIC, 0, 0);
            } else if (savedMusicVolume >= 0) {
                audio.setStreamVolume(AudioManager.STREAM_MUSIC, savedMusicVolume, 0);
                savedMusicVolume = -1;
            }
        } catch (Throwable ignored) { }
    }

    private void teardown() {
        running = false;
        try { if (record != null) { record.stop(); record.release(); } } catch (Throwable ignored) { }
        try { if (track != null) { track.pause(); track.flush(); track.release(); } } catch (Throwable ignored) { }
        record = null; track = null;
        muteMedia(false);
        try { if (separator != null) separator.close(); } catch (Throwable ignored) { }
        separator = null;
        try { if (projection != null) projection.stop(); } catch (Throwable ignored) { }
        projection = null;
    }

    private void stopLive() {
        running = false;
        state = "idle";
        level = 0f;
        if (worker != null) { try { worker.join(1500); } catch (InterruptedException ignored) { } worker = null; }
        teardown();
        hideBubble();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) stopForeground(STOP_FOREGROUND_REMOVE);
        else stopForeground(true);
    }

    @Override public void onDestroy() {
        stopLive();
        super.onDestroy();
    }

    // ---- the on-screen bubble ----

    private void showBubble() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        if (!android.provider.Settings.canDrawOverlays(this)) return;
        ui.post(() -> {
            try {
                windowManager = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
                LinearLayout box = new LinearLayout(this);
                box.setOrientation(LinearLayout.HORIZONTAL);
                box.setGravity(Gravity.CENTER_VERTICAL);
                box.setPadding(dp(14), dp(9), dp(16), dp(9));
                android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable();
                bg.setColor(Color.parseColor("#12332c"));
                bg.setCornerRadius(dp(26));
                box.setBackground(bg);
                box.setElevation(dp(6));

                bubbleText = new TextView(this);
                bubbleText.setText(getString(R.string.bubble_live));
                bubbleText.setTextColor(Color.parseColor("#f3ecdd"));
                bubbleText.setTextSize(13);
                box.addView(bubbleText);

                WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                        WindowManager.LayoutParams.WRAP_CONTENT,
                        WindowManager.LayoutParams.WRAP_CONTENT,
                        Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                                : WindowManager.LayoutParams.TYPE_PHONE,
                        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                                | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
                        PixelFormat.TRANSLUCENT);
                lp.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
                lp.y = dp(48);
                windowManager.addView(box, lp);
                bubble = box;
            } catch (Throwable ignored) { }
        });
    }

    private void hideBubble() {
        ui.post(() -> {
            try { if (bubble != null && windowManager != null) windowManager.removeView(bubble); } catch (Throwable ignored) { }
            bubble = null;
        });
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private void createChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CHANNEL, getString(R.string.notif_channel_live), NotificationManager.IMPORTANCE_LOW);
        nm.createNotificationChannel(ch);
    }

    /** Start the live service from an activity that already holds the consent. */
    public static void start(Context ctx, int resultCode, Intent data, double windowSeconds, boolean muteOriginal) {
        Intent i = new Intent(ctx, LiveService.class)
                .setAction(ACTION_START)
                .putExtra(EXTRA_RESULT_CODE, resultCode)
                .putExtra(EXTRA_RESULT_DATA, data)
                .putExtra(EXTRA_WINDOW_SECONDS, windowSeconds)
                .putExtra(EXTRA_MUTE_ORIGINAL, muteOriginal);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) ctx.startForegroundService(i);
        else ctx.startService(i);
    }

    public static void stop(Context ctx) {
        ctx.startService(new Intent(ctx, LiveService.class).setAction(ACTION_STOP));
    }
}
