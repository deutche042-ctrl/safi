package ai.safi.app;

import android.content.Context;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.net.Uri;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Decodes the first audio track of a media file to interleaved 44.1 kHz-like
 *  float PCM using the platform decoders. Returns stereo (mono is duplicated),
 *  resampled to 44.1 kHz by the caller's Resampler if the native rate differs. */
public final class AudioDecoder {

    public static final class Result {
        public final float[][] channels; // [2][samples], native rate
        public final int sampleRate;
        Result(float[][] c, int r) { channels = c; sampleRate = r; }
    }

    public static Result decode(Context ctx, Uri uri) throws Exception {
        MediaExtractor ex = new MediaExtractor();
        ex.setDataSource(ctx, uri, null);
        int track = -1;
        MediaFormat fmt = null;
        for (int i = 0; i < ex.getTrackCount(); i++) {
            MediaFormat f = ex.getTrackFormat(i);
            String mime = f.getString(MediaFormat.KEY_MIME);
            if (mime != null && mime.startsWith("audio/")) { track = i; fmt = f; break; }
        }
        if (track < 0) throw new IllegalStateException("No audio track in this file.");
        ex.selectTrack(track);
        String mime = fmt.getString(MediaFormat.KEY_MIME);
        int rate = fmt.containsKey(MediaFormat.KEY_SAMPLE_RATE) ? fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE) : 44100;
        int srcChannels = fmt.containsKey(MediaFormat.KEY_CHANNEL_COUNT) ? fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT) : 2;

        MediaCodec codec = MediaCodec.createDecoderByType(mime);
        codec.configure(fmt, null, null, 0);
        codec.start();

        Growable left = new Growable(), right = new Growable();
        MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
        boolean inputDone = false, outputDone = false;
        while (!outputDone) {
            if (!inputDone) {
                int inIdx = codec.dequeueInputBuffer(10000);
                if (inIdx >= 0) {
                    ByteBuffer buf = codec.getInputBuffer(inIdx);
                    int sz = ex.readSampleData(buf, 0);
                    if (sz < 0) {
                        codec.queueInputBuffer(inIdx, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                        inputDone = true;
                    } else {
                        codec.queueInputBuffer(inIdx, 0, sz, ex.getSampleTime(), 0);
                        ex.advance();
                    }
                }
            }
            int outIdx = codec.dequeueOutputBuffer(info, 10000);
            if (outIdx >= 0) {
                ByteBuffer out = codec.getOutputBuffer(outIdx);
                if (out != null && info.size > 0) {
                    out.order(ByteOrder.nativeOrder());
                    java.nio.ShortBuffer sb = out.asShortBuffer();
                    int frames = sb.remaining() / srcChannels;
                    for (int i = 0; i < frames; i++) {
                        float l = sb.get() / 32768f;
                        float r = srcChannels > 1 ? sb.get() / 32768f : l;
                        left.add(l); right.add(r);
                    }
                }
                codec.releaseOutputBuffer(outIdx, false);
                if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) outputDone = true;
            }
        }
        codec.stop(); codec.release(); ex.release();
        float[][] ch = { left.toArray(), right.toArray() };
        return new Result(ch, rate);
    }

    static final class Growable {
        private float[] a = new float[1 << 16];
        private int n = 0;
        void add(float v) { if (n == a.length) a = java.util.Arrays.copyOf(a, a.length * 2); a[n++] = v; }
        float[] toArray() { return java.util.Arrays.copyOf(a, n); }
    }
}
