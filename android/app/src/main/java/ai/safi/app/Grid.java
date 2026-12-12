package ai.safi.app;

/** The numbers the model and its signal processing are built around.
 *  Mirrors extension/grid.js and tests/reference.py exactly. */
public final class Grid {
    private Grid() {}
    public static final int RATE = 44100;
    public static final int N_FFT = 4096;
    public static final int HOP = 1024;
    public static final int FRAMES = 512;
    public static final int BINS = 1024;
    public static final double INPUT_RMS = Math.pow(10, -24.0 / 20.0);
    public static final double MAX_INPUT_GAIN = Math.pow(10, 30.0 / 20.0);
    public static final int WINDOW_SAMPLES = FRAMES * HOP; // 524288
    public static final int OVERLAP_SAMPLES = 2 * HOP;    // 2048
    public static final int STRIDE_SAMPLES = WINDOW_SAMPLES - OVERLAP_SAMPLES;
    public static final double CHUNK_SECONDS = (double) STRIDE_SAMPLES / RATE;
    public static final double WINDOW_SECONDS = (double) WINDOW_SAMPLES / RATE;
    public static int chunkIndex(double time) { return Math.max(0, (int) Math.floor(time / CHUNK_SECONDS)); }
    public static double chunkStart(int k) { return (double) (k * STRIDE_SAMPLES) / RATE; }
}
