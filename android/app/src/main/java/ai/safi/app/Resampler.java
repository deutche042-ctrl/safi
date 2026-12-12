package ai.safi.app;

/** Windowed-sinc resampler to 44.1 kHz, ported from extension/dsp.js. Reads
 *  `channels` (sampled at fromRate, first sample at fromStart) at count instants
 *  starting at toStart spaced 1/RATE apart. Out-of-range input reads as silence. */
public final class Resampler {
    private Resampler() {}
    private static final int TAPS = 16, PHASES = 512;
    private static final java.util.Map<Integer, float[]> KERNELS = new java.util.HashMap<>();

    private static synchronized float[] kernelFor(int fromRate) {
        float[] cached = KERNELS.get(fromRate);
        if (cached != null) return cached;
        double cutoff = Math.min(1.0, (double) Grid.RATE / fromRate) * 0.97;
        float[] table = new float[(PHASES + 1) * 2 * TAPS];
        for (int p = 0; p <= PHASES; p++) {
            double frac = (double) p / PHASES, sum = 0;
            int base = p * 2 * TAPS;
            for (int j = 0; j < 2 * TAPS; j++) {
                double x = j - TAPS + 1 - frac;
                double sinc = x == 0 ? 1 : Math.sin(Math.PI * cutoff * x) / (Math.PI * cutoff * x);
                double window = Math.abs(x) >= TAPS ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * x / TAPS);
                double v = cutoff * sinc * window;
                table[base + j] = (float) v;
                sum += v;
            }
            for (int j = 0; j < 2 * TAPS; j++) table[base + j] /= (float) sum;
        }
        KERNELS.put(fromRate, table);
        return table;
    }

    /** Channels at fromRate -> channels at 44.1 kHz, count samples from toStart. */
    public static float[][] resample(float[][] channels, int fromRate, double fromStart, double toStart, int count) {
        float[] table = kernelFor(fromRate);
        float[][] out = new float[channels.length][count];
        int length = channels[0].length;
        for (int n = 0; n < count; n++) {
            double position = (toStart + (double) n / Grid.RATE - fromStart) * fromRate;
            int base = (int) Math.floor(position);
            int phase = (int) Math.round((position - base) * PHASES);
            int kernel = phase * 2 * TAPS;
            int first = base - TAPS + 1;
            for (int c = 0; c < channels.length; c++) {
                float[] input = channels[c];
                double sum = 0;
                for (int j = 0; j < 2 * TAPS; j++) {
                    int at = first + j;
                    if (at >= 0 && at < length) sum += (double) input[at] * table[kernel + j];
                }
                out[c][n] = (float) sum;
            }
        }
        return out;
    }
}
