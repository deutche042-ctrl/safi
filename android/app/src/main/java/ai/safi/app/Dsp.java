package ai.safi.app;

/** Spleeter's signal processing around the network, matching the reference
 *  Python pipeline and extension/dsp.js (n_fft 4096, hop 1024, periodic Hann,
 *  reflect padding): the magnitude spectrogram the model reads, and the masked
 *  inverse STFT that produces the vocals. Java port for Android / JVM. */
public final class Dsp {
    private Dsp() {}
    private static final int HALF = Grid.N_FFT / 2;
    private static final double[] HANN = new double[Grid.N_FFT];
    static { for (int i = 0; i < Grid.N_FFT; i++) HANN[i] = 0.5 - 0.5 * Math.cos(2.0 * Math.PI * i / Grid.N_FFT); }

    /** In-place iterative radix-2 complex FFT; inverse is unscaled. Mirrors dsp.js. */
    static final class FFT {
        final int n; final double[] cos, sin; final int[] rev;
        FFT(int n) {
            this.n = n;
            cos = new double[n / 2]; sin = new double[n / 2];
            for (int k = 0; k < n / 2; k++) { cos[k] = Math.cos(2.0 * Math.PI * k / n); sin[k] = Math.sin(2.0 * Math.PI * k / n); }
            rev = new int[n];
            int bits = Integer.numberOfTrailingZeros(n);
            for (int i = 0; i < n; i++) { int r = 0; for (int b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; }
        }
        void run(double[] re, double[] im, boolean inverse) {
            for (int i = 0; i < n; i++) { int j = rev[i]; if (j > i) { double t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
            double sign = inverse ? -1.0 : 1.0;
            for (int size = 2; size <= n; size <<= 1) {
                int half = size >> 1, step = n / size;
                for (int start = 0; start < n; start += size) {
                    for (int j = 0, k = 0; j < half; j++, k += step) {
                        int a = start + j, b = a + half;
                        double c = cos[k], s = sign * sin[k];
                        double tr = re[b] * c + im[b] * s;
                        double ti = im[b] * c - re[b] * s;
                        re[b] = re[a] - tr; im[b] = im[a] - ti;
                        re[a] += tr; im[a] += ti;
                    }
                }
            }
        }
    }
    static final FFT FFT4096 = new FFT(Grid.N_FFT);
    static int reflect(int i, int n) { return i < 0 ? -i : (i >= n ? 2 * (n - 1) - i : i); }

    public static double inputGain(float[] left, float[] right) {
        double sum = 0;
        for (int i = 0; i < left.length; i++) sum += (double) left[i] * left[i] + (double) right[i] * right[i];
        double rms = Math.sqrt(sum / (2.0 * left.length)) + 1e-9;
        return Math.min(Grid.MAX_INPUT_GAIN, Math.max(1.0 / Grid.MAX_INPUT_GAIN, Grid.INPUT_RMS / rms));
    }

    public static final class Analysis {
        public final double[] spec;      // [4 * frames * BINS]: [ch][re/im][frame][bin]
        public final float[] magnitude;  // [2 * FRAMES * BINS]
        Analysis(double[] spec, float[] magnitude) { this.spec = spec; this.magnitude = magnitude; }
    }

    public static Analysis analyze(float[] left, float[] right) {
        double gain = inputGain(left, right);
        int frames = Grid.FRAMES + 1, BINS = Grid.BINS;
        double[] spec = new double[4 * frames * BINS];
        float[] magnitude = new float[2 * Grid.FRAMES * BINS];
        double[] re = new double[Grid.N_FFT], im = new double[Grid.N_FFT];
        int plane = frames * BINS;
        for (int f = 0; f < frames; f++) {
            int origin = f * Grid.HOP - HALF;
            for (int i = 0; i < Grid.N_FFT; i++) {
                int at = reflect(origin + i, Grid.WINDOW_SAMPLES);
                re[i] = left[at] * HANN[i];
                im[i] = right[at] * HANN[i];
            }
            FFT4096.run(re, im, false);
            for (int k = 0; k < BINS; k++) {
                int m = (Grid.N_FFT - k) % Grid.N_FFT;
                double lr = 0.5 * (re[k] + re[m]);
                double li = 0.5 * (im[k] - im[m]);
                double rr = 0.5 * (im[k] + im[m]);
                double ri = -0.5 * (re[k] - re[m]);
                int at = f * BINS + k;
                spec[at] = lr;
                spec[plane + at] = li;
                spec[2 * plane + at] = rr;
                spec[3 * plane + at] = ri;
                if (f < Grid.FRAMES) {
                    magnitude[at] = (float) (Math.hypot(lr, li) * gain);
                    magnitude[Grid.FRAMES * BINS + at] = (float) (Math.hypot(rr, ri) * gain);
                }
            }
        }
        return new Analysis(spec, magnitude);
    }

    public static final class Stem { public final float[] left, right; Stem(float[] l, float[] r){left=l;right=r;} }

    public static Stem synthesize(double[] spec, float[] mask) {
        int frames = Grid.FRAMES + 1, BINS = Grid.BINS, plane = frames * BINS;
        double[] outL = new double[Grid.WINDOW_SAMPLES], outR = new double[Grid.WINDOW_SAMPLES];
        double[] weight = new double[Grid.WINDOW_SAMPLES];
        double[] re = new double[Grid.N_FFT], im = new double[Grid.N_FFT];
        for (int f = 0; f < frames; f++) {
            java.util.Arrays.fill(re, 0); java.util.Arrays.fill(im, 0);
            int mf = Math.min(f, Grid.FRAMES - 1);
            for (int k = 0; k < BINS; k++) {
                int at = f * BINS + k;
                float ml = mask[mf * BINS + k];
                float mr = mask[Grid.FRAMES * BINS + mf * BINS + k];
                double lr = spec[at] * ml, li = spec[plane + at] * ml;
                double rr = spec[2 * plane + at] * mr, ri = spec[3 * plane + at] * mr;
                re[k] = lr - ri; im[k] = li + rr;
                if (k > 0) { re[Grid.N_FFT - k] = lr + ri; im[Grid.N_FFT - k] = rr - li; }
            }
            FFT4096.run(re, im, true);
            int origin = f * Grid.HOP - HALF;
            for (int i = 0; i < Grid.N_FFT; i++) {
                int at = origin + i;
                if (at < 0 || at >= Grid.WINDOW_SAMPLES) continue;
                double w = HANN[i];
                outL[at] += (re[i] / Grid.N_FFT) * w;
                outR[at] += (im[i] / Grid.N_FFT) * w;
                weight[at] += w * w;
            }
        }
        float[] left = new float[Grid.WINDOW_SAMPLES], right = new float[Grid.WINDOW_SAMPLES];
        for (int i = 0; i < Grid.WINDOW_SAMPLES; i++) {
            double w = weight[i] > 1e-11 ? weight[i] : 1;
            left[i] = (float) (outL[i] / w);
            right[i] = (float) (outR[i] / w);
        }
        return new Stem(left, right);
    }
}
