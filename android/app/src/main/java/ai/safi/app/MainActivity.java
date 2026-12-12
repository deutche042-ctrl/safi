package ai.safi.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/** One screen: explain, let the user pick a video/audio file, hand it to the
 *  separation service (so it keeps running with the screen off), then offer to
 *  play the result. Laid out in code to keep the app to the engine that matters. */
public class MainActivity extends Activity {
    private static final int PICK = 1;
    private static final int REQ_PROJECTION = 2;
    private static final int REQ_RECORD = 3;
    private static final int REQ_OVERLAY = 4;
    private LinearLayout root;
    private ProgressBar bar;
    private TextView status;
    private Button pick, again, liveBtn;
    private TextView liveStatus;
    private boolean liveOn = false;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        int paper = Color.rgb(0xf3, 0xec, 0xdd), pine = Color.rgb(0x12, 0x33, 0x2c);
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(paper);
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(24), dp(32), dp(24), dp(32));
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        scroll.addView(root);

        TextView title = text("Safi", 34, pine); title.setGravity(Gravity.CENTER);
        TextView tag = text(getString(R.string.tagline), 17, pine); tag.setGravity(Gravity.CENTER);
        TextView intro = text(getString(R.string.intro), 15, Color.rgb(0x3b, 0x4a, 0x45));
        intro.setPadding(0, dp(16), 0, dp(24));

        // --- Live: listen to the phone's own sound (any app) ---
        TextView liveTitle = text(getString(R.string.live_title), 20, pine);
        liveTitle.setPadding(0, dp(8), 0, dp(4));
        TextView liveIntro = text(getString(R.string.live_intro), 14, Color.rgb(0x3b, 0x4a, 0x45));
        liveIntro.setPadding(0, 0, 0, dp(12));
        liveBtn = new Button(this);
        liveBtn.setText(getString(R.string.live_start));
        liveBtn.setOnClickListener(v -> toggleLive());
        liveStatus = text("", 14, Color.rgb(0x2f, 0x8f, 0x74));
        liveStatus.setPadding(0, dp(8), 0, dp(24));

        // --- A file ---
        TextView fileTitle = text(getString(R.string.file_title), 20, pine);
        fileTitle.setPadding(0, dp(8), 0, dp(8));

        pick = new Button(this);
        pick.setText(getString(R.string.pick));
        pick.setOnClickListener(v -> choose());

        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(1000); bar.setVisibility(View.GONE);
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(8));
        blp.topMargin = dp(20);
        bar.setLayoutParams(blp);

        status = text("", 15, Color.rgb(0x3b, 0x4a, 0x45));
        status.setPadding(0, dp(16), 0, 0);

        again = new Button(this);
        again.setText(getString(R.string.again));
        again.setVisibility(View.GONE);
        again.setOnClickListener(v -> choose());

        TextView note = text(getString(R.string.privacy_note), 12, Color.rgb(0x6a, 0x7a, 0x74));
        note.setPadding(0, dp(28), 0, 0);

        root.addView(title); root.addView(tag); root.addView(intro);
        root.addView(liveTitle); root.addView(liveIntro); root.addView(liveBtn); root.addView(liveStatus);
        root.addView(fileTitle); root.addView(pick);
        root.addView(bar); root.addView(status); root.addView(again); root.addView(note);
        setContentView(scroll);

        SeparationService.setListener(new SeparationService.Listener() {
            @Override public void onProgress(double f) {
                runOnUiThread(() -> { bar.setVisibility(View.VISIBLE); bar.setProgress((int) (f * 1000)); status.setText(getString(R.string.working)); });
            }
            @Override public void onDone(Uri out) {
                runOnUiThread(() -> {
                    bar.setVisibility(View.GONE);
                    status.setText(getString(R.string.done_title));
                    again.setVisibility(View.VISIBLE);
                    pick.setVisibility(View.GONE);
                    startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(out, "audio/wav").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
                });
            }
            @Override public void onError(String message) {
                runOnUiThread(() -> { bar.setVisibility(View.GONE); status.setText(message); again.setVisibility(View.VISIBLE); pick.setVisibility(View.GONE); });
            }
        });

        // "Open with" / Share a file straight into Safi.
        handleIntent(getIntent());
    }

    // ---- live mode ----

    private void toggleLive() {
        if (liveOn) {
            LiveService.stop(this);
            liveOn = false;
            liveBtn.setText(getString(R.string.live_start));
            liveStatus.setText(getString(R.string.live_stopped));
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            liveStatus.setText(getString(R.string.live_unsupported));
            return;
        }
        if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, REQ_RECORD);
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !Settings.canDrawOverlays(this)) {
            liveStatus.setText(getString(R.string.live_needs_overlay));
            startActivityForResult(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())), REQ_OVERLAY);
            return;
        }
        askProjection();
    }

    private void askProjection() {
        MediaProjectionManager mgr = (MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
        liveStatus.setText(getString(R.string.live_running));
        startActivityForResult(mgr.createScreenCaptureIntent(), REQ_PROJECTION);
    }

    @Override public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        super.onRequestPermissionsResult(req, perms, res);
        if (req == REQ_RECORD) {
            if (res.length > 0 && res[0] == android.content.pm.PackageManager.PERMISSION_GRANTED) toggleLive();
            else liveStatus.setText(getString(R.string.live_needs_audio));
        }
    }

    @Override protected void onNewIntent(Intent intent) { super.onNewIntent(intent); handleIntent(intent); }

    private void handleIntent(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data == null && Intent.ACTION_SEND.equals(intent.getAction())) data = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        if (data != null) start(data);
    }

    private void choose() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"audio/*", "video/*"});
        startActivityForResult(i, PICK);
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_OVERLAY) {
            if (Settings.canDrawOverlays(this)) toggleLive();
            return;
        }
        if (req == REQ_PROJECTION) {
            if (res == RESULT_OK && data != null) {
                LiveService.start(this, res, data, 5.0, true);
                liveOn = true;
                liveBtn.setText(getString(R.string.live_stop));
                liveStatus.setText(getString(R.string.live_running));
            } else {
                liveStatus.setText(getString(R.string.live_stopped));
            }
            return;
        }
        if (req == PICK && res == RESULT_OK && data != null && data.getData() != null) {
            getContentResolver().takePersistableUriPermission(data.getData(), Intent.FLAG_GRANT_READ_URI_PERMISSION);
            start(data.getData());
        }
    }

    private void start(Uri uri) {
        pick.setVisibility(View.GONE); again.setVisibility(View.GONE);
        bar.setVisibility(View.VISIBLE); bar.setProgress(0); status.setText(getString(R.string.working));
        Intent svc = new Intent(this, SeparationService.class).setData(uri);
        if (Build.VERSION.SDK_INT >= 26) startForegroundService(svc); else startService(svc);
    }

    private TextView text(String s, int sp, int color) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(sp); t.setTextColor(color);
        return t;
    }
    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
}
