package ai.safi.app;

import android.content.Context;
import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtSession;
import java.io.InputStream;
import java.nio.FloatBuffer;
import java.util.Collections;
import java.util.Map;

/** The Spleeter network on ONNX Runtime for Android, plus the same fixed-grid
 *  windowing the extension and tests/reference.py use: windows of WINDOW_SAMPLES
 *  start every STRIDE_SAMPLES, separate independently, and crossfade over
 *  OVERLAP_SAMPLES. Returns the vocals channel-pair for a span of 44.1 kHz audio. */
public final class Separator implements AutoCloseable {

    private final OrtEnvironment env;
    private final OrtSession session;
    private final String inputName;
    private final String outputName;

    public Separator(Context context) throws Exception {
        env = OrtEnvironment.getEnvironment();
        byte[] model = readAsset(context, "spleeter-2stems.onnx");
        OrtSession.SessionOptions opts = new OrtSession.SessionOptions();
        opts.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT);
        opts.setIntraOpNumThreads(Math.max(1, Runtime.getRuntime().availableProcessors() - 1));
        // Free the one symbolic dimension (num_splits) so a single split is used.
        opts.setSymbolicDimensionValue("num_splits", 1L);
        session = env.createSession(model, opts);
        inputName = session.getInputNames().iterator().next();
        outputName = session.getOutputNames().iterator().next();
    }

    private static byte[] readAsset(Context ctx, String name) throws Exception {
        try (InputStream in = ctx.getAssets().open(name)) {
            return in.readAllBytes();
        }
    }

    /** Compute the vocal mask for one magnitude window. magnitude: [2*FRAMES*BINS]. */
    private float[] runMask(float[] magnitude) throws Exception {
        long[] shape = {2, 1, Grid.FRAMES, Grid.BINS};
        try (OnnxTensor t = OnnxTensor.createTensor(env, FloatBuffer.wrap(magnitude), shape);
             OrtSession.Result res = session.run(Collections.singletonMap(inputName, t))) {
            Object value = res.get(0).getValue();
            // Model output "mask": (2, 1, FRAMES, BINS) float32.
            if (value instanceof float[][][][]) {
                float[][][][] m = (float[][][][]) value;
                float[] flat = new float[2 * Grid.FRAMES * Grid.BINS];
                int i = 0;
                for (int a = 0; a < 2; a++)
                    for (int f = 0; f < Grid.FRAMES; f++)
                        for (int b = 0; b < Grid.BINS; b++) flat[i++] = m[a][0][f][b];
                return flat;
            } else if (value instanceof java.nio.FloatBuffer) {
                java.nio.FloatBuffer fb = ((java.nio.FloatBuffer) value).duplicate();
                float[] flat = new float[fb.remaining()];
                fb.get(flat);
                return flat;
            } else {
                throw new IllegalStateException("unexpected model output: " + value.getClass());
            }
        }
    }

    /** Supplies the model's vocal mask for one magnitude window (2*FRAMES*BINS). */
    public interface MaskFn { float[] mask(float[] magnitude) throws Exception; }

    /** Separate the vocals from a span of 44.1 kHz stereo float audio.
     *  left/right are the same length; the result is aligned to the grid of
     *  windows starting at media sample 0 (callers feed whole-file audio). */
    public Dsp.Stem vocals(float[] left, float[] right, Progress progress) throws Exception {
        return windowing(left, right, this::runMask, progress);
    }

    /** The fixed-grid windowing and crossfade, independent of the model so it can
     *  be checked on the JVM against tests/reference.py. */
    public static Dsp.Stem windowing(float[] left, float[] right, MaskFn masks, Progress progress) throws Exception {
        int n = left.length;
        float[] outL = new float[n], outR = new float[n];
        float[] fadeIn = new float[Grid.OVERLAP_SAMPLES];
        for (int i = 0; i < Grid.OVERLAP_SAMPLES; i++) fadeIn[i] = (float) ((i + 0.5) / Grid.OVERLAP_SAMPLES);
        float[] blockL = new float[Grid.WINDOW_SAMPLES], blockR = new float[Grid.WINDOW_SAMPLES];
        int windows = (int) Math.ceil((double) Math.max(1, n) / Grid.STRIDE_SAMPLES);
        for (int k = 0, start = 0; start < n; k++, start += Grid.STRIDE_SAMPLES) {
            java.util.Arrays.fill(blockL, 0); java.util.Arrays.fill(blockR, 0);
            int len = Math.min(Grid.WINDOW_SAMPLES, n - start);
            System.arraycopy(left, start, blockL, 0, len);
            System.arraycopy(right, start, blockR, 0, len);
            Dsp.Analysis an = Dsp.analyze(blockL, blockR);
            float[] mask = masks.mask(an.magnitude);
            Dsp.Stem y = Dsp.synthesize(an.spec, mask);
            for (int i = 0; i < Grid.OVERLAP_SAMPLES && i < y.left.length; i++) {
                float outW = 1f - fadeIn[i];
                y.left[y.left.length - Grid.OVERLAP_SAMPLES + i] *= outW;
                y.right[y.right.length - Grid.OVERLAP_SAMPLES + i] *= outW;
                if (k > 0) { y.left[i] *= fadeIn[i]; y.right[i] *= fadeIn[i]; }
            }
            // Overlap-add: consecutive windows crossfade in their shared OVERLAP_SAMPLES
            // (window k's faded-out tail plus window k+1's faded-in head), so their
            // contributions must sum there, not overwrite. Matches reference.vocals().
            int writable = Math.min(Grid.WINDOW_SAMPLES, n - start);
            for (int i = 0; i < writable; i++) { outL[start + i] += y.left[i]; outR[start + i] += y.right[i]; }
            if (progress != null) progress.onProgress((double) (start + writable) / n, k + 1, windows);
        }
        return new Dsp.Stem(outL, outR);
    }

    public interface Progress { void onProgress(double fraction, int window, int totalWindows); }

    @Override public void close() throws Exception {
        session.close();
    }
}
