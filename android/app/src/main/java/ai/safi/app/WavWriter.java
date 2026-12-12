package ai.safi.app;

import android.content.Context;
import android.net.Uri;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Writes 16-bit PCM WAV of separated vocals to a content Uri. */
public final class WavWriter {
    private WavWriter() {}
    public static void write(Context ctx, Uri uri, float[] left, float[] right, int rate) throws Exception {
        int frames = left.length;
        int dataBytes = frames * 2 * 2;
        try (OutputStream os = ctx.getContentResolver().openOutputStream(uri, "w")) {
            if (os == null) throw new IllegalStateException("Cannot open output.");
            ByteBuffer h = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN);
            h.put("RIFF".getBytes()); h.putInt(36 + dataBytes); h.put("WAVE".getBytes());
            h.put("fmt ".getBytes()); h.putInt(16); h.putShort((short) 1); h.putShort((short) 2);
            h.putInt(rate); h.putInt(rate * 2 * 2); h.putShort((short) 4); h.putShort((short) 16);
            h.put("data".getBytes()); h.putInt(dataBytes);
            os.write(h.array());
            ByteBuffer pcm = ByteBuffer.allocate(64 * 1024).order(ByteOrder.LITTLE_ENDIAN);
            int i = 0;
            while (i < frames) {
                pcm.clear();
                while (i < frames && pcm.remaining() >= 4) {
                    pcm.putShort((short) Math.max(-32768, Math.min(32767, Math.round(left[i] * 32767))));
                    pcm.putShort((short) Math.max(-32768, Math.min(32767, Math.round(right[i] * 32767))));
                    i++;
                }
                os.write(pcm.array(), 0, pcm.position());
            }
        }
    }
}
