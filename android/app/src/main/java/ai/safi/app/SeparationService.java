package ai.safi.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.provider.MediaStore;
import java.io.File;

/** Runs the separation off the UI thread as a foreground service, so it finishes
 *  even if the app is backgrounded or the screen is locked. Decodes the file,
 *  resamples to 44.1 kHz, separates, writes a WAV to Music/Safi, and reports back. */
public class SeparationService extends Service {

    public interface Listener {
        void onProgress(double fraction);
        void onDone(Uri out);
        void onError(String message);
    }
    private static volatile Listener listener;
    public static void setListener(Listener l) { listener = l; }
    private static void emitProgress(double f) { Listener l = listener; if (l != null) l.onProgress(f); }
    private static void emitDone(Uri u) { Listener l = listener; if (l != null) l.onDone(u); }
    private static void emitError(String m) { Listener l = listener; if (l != null) l.onError(m); }

    private static final String CHANNEL = "safi_separation";
    private static final int NOTIF_ID = 41;

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        startForeground();
        Uri src = intent != null ? intent.getData() : null;
        if (src == null) { emitError(getString(R.string.err_generic)); stopSelf(); return START_NOT_STICKY; }
        new Thread(() -> {
            try {
                AudioDecoder.Result dec = AudioDecoder.decode(this, src);
                float[] left = dec.channels[0], right = dec.channels[1];
                if (dec.sampleRate != Grid.RATE) {
                    int count = (int) Math.floor((double) left.length * Grid.RATE / dec.sampleRate);
                    float[][] rs = Resampler.resample(dec.channels, dec.sampleRate, 0, 0, count);
                    left = rs[0]; right = rs[1];
                }
                float[] fLeft = left, fRight = right;
                Dsp.Stem out;
                try (Separator sep = new Separator(this)) {
                    out = sep.vocals(fLeft, fRight, (f, w, t) -> emitProgress(f));
                }
                Uri dst = writeWav(out.left, out.right);
                emitDone(dst);
            } catch (Throwable t) {
                emitError(getString(R.string.err_generic) + "\n" + t.getMessage());
            } finally {
                stopSelf();
            }
        }, "safi-separate").start();
        return START_NOT_STICKY;
    }

    private Uri writeWav(float[] left, float[] right) throws Exception {
        String name = "safi-" + System.currentTimeMillis() + ".wav";
        ContentValues cv = new ContentValues();
        cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        cv.put(MediaStore.MediaColumns.MIME_TYPE, "audio/wav");
        if (Build.VERSION.SDK_INT >= 29) cv.put(MediaStore.MediaColumns.RELATIVE_PATH, "Music/Safi");
        Uri uri = getContentResolver().insert(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, cv);
        if (uri == null) throw new IllegalStateException("Could not create output file.");
        WavWriter.write(this, uri, left, right, Grid.RATE);
        return uri;
    }

    private void startForeground() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, getString(R.string.notif_channel), NotificationManager.IMPORTANCE_LOW);
            nm.createNotificationChannel(ch);
        }
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        b.setContentTitle(getString(R.string.notif_title))
         .setSmallIcon(R.drawable.ic_safi)
         .setOngoing(true)
         .setContentText(getString(R.string.hot_phone));
        Notification n = b.build();
        if (Build.VERSION.SDK_INT >= 29)
            startForeground(NOTIF_ID, n, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        else
            startForeground(NOTIF_ID, n);
    }

    @Override public IBinder onBind(Intent i) { return null; }
}
