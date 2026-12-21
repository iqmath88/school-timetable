package io.github.iqmath88.nippur;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.ComponentName;
import android.os.Handler;
import android.os.Looper;
import androidx.browser.customtabs.CustomTabsCallback;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

/** Native entry screen. No database, WebView, credentials, arbitrary intent URLs or analytics. */
public final class MainActivity extends Activity {
    private TextView launchStatus;
    private static final String CHROME = "com.android.chrome";
    private final Handler handler = new Handler(Looper.getMainLooper());
    private CustomTabsServiceConnection chromeConnection;
    private boolean chromeBound;
    private boolean launchPending;
    private final Runnable launchTimeout = () -> { if (launchPending) failChrome(R.string.chrome_timeout); };
    private int dp(float value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(getColor(R.color.nippur_paper));
        scroll.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        if (Build.VERSION.SDK_INT >= 30) {
            scroll.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets bars = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return insets;
            });
        }
        LinearLayout body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setGravity(Gravity.CENTER);
        body.setPadding(dp(24), dp(32), dp(24), dp(32));
        scroll.addView(body, new ScrollView.LayoutParams(-1, -2));

        ImageView mark = new ImageView(this);
        mark.setImageResource(R.drawable.ic_nippur_mark);
        GradientDrawable badge = new GradientDrawable();
        badge.setColor(getColor(R.color.nippur_blue));
        badge.setCornerRadius(dp(24));
        mark.setBackground(badge);
        mark.setContentDescription(null);
        body.addView(mark, new LinearLayout.LayoutParams(dp(104), dp(104)));

        addText(body, getString(R.string.brand_title), 34, true, 20);
        addText(body, getString(R.string.brand_subtitle), 17, false, 4);
        if (BuildConfig.DEBUG) addText(body, getString(R.string.preview_title), 16, true, 20);
        addText(body, getString(BuildConfig.TWA_DIRECT ? R.string.twa_notice : (BuildConfig.DEBUG ? R.string.preview_notice : R.string.release_notice)), 15, false, 8);

        Button open = addButton(body, R.string.open_app, true);
        open.setOnClickListener(view -> confirmPreview(this::openNippur));
        if (BuildConfig.DEBUG) {
            Button choose = addButton(body, R.string.choose_browser, false);
            choose.setText(BuildConfig.TWA_DIRECT ? R.string.open_browser_diagnostic : R.string.choose_browser);
            choose.setOnClickListener(view -> confirmPreview(() -> openBrowser(getString(R.string.start_url), true)));
        }
        launchStatus = new TextView(this);
        launchStatus.setTextColor(getColor(R.color.nippur_ink));
        launchStatus.setTextSize(14);
        launchStatus.setGravity(Gravity.CENTER);
        launchStatus.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        launchStatus.setVisibility(View.GONE);
        body.addView(launchStatus, new LinearLayout.LayoutParams(-1, -2));
        Button privacy = addButton(body, R.string.privacy, false);
        privacy.setOnClickListener(view -> openBrowser(getString(R.string.privacy_url), false));
        addText(body, getString(R.string.version_label, BuildConfig.VERSION_NAME), 12, false, 18);
        setContentView(scroll);
    }

    private void addText(LinearLayout parent, String text, float sp, boolean bold, int top) {
        TextView label = new TextView(this);
        label.setText(text);
        label.setTextSize(sp);
        label.setTextColor(getColor(R.color.nippur_ink));
        label.setGravity(Gravity.CENTER);
        if (bold) label.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.topMargin = dp(top);
        parent.addView(label, params);
    }

    private Button addButton(LinearLayout parent, int label, boolean primary) {
        Button button = new Button(this);
        button.setText(label);
        button.setAllCaps(false);
        button.setTextSize(16);
        button.setMinHeight(dp(52));
        button.setBackgroundTintList(ColorStateList.valueOf(getColor(primary ? R.color.nippur_blue : R.color.nippur_paper)));
        button.setTextColor(primary ? 0xFFFFFFFF : getColor(R.color.nippur_blue));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.topMargin = dp(primary ? 24 : 8);
        parent.addView(button, params);
        return button;
    }
    private void confirmPreview(Runnable action) {
        if (!BuildConfig.DEBUG) { action.run(); return; }
        new AlertDialog.Builder(this)
            .setTitle(R.string.preview_confirm_title)
            .setMessage(R.string.preview_confirm_message)
            .setNegativeButton(R.string.cancel_button, null)
            .setPositiveButton(R.string.continue_button, (dialog, which) -> action.run())
            .show();
    }

    private void report(int message) {
        if (launchStatus != null) {
            launchStatus.setText(message);
            launchStatus.setVisibility(View.VISIBLE);
        }
    }

    private void openNippur() {
        // A preview cannot verify Digital Asset Links. Use Android's normal HTTPS intent
        // rather than starting the TWA launcher, which can finish without showing a page.
        if (BuildConfig.TWA_DIRECT) { openChromeTwa(); return; }
        if (!BuildConfig.DEBUG) { openTwa(); return; }
        openBrowser(getString(R.string.start_url), false);
    }

    // Explicit Chrome session: no default-provider selection, no silent intermediary,
    // no externally supplied URI. Chrome itself decides whether DAL permits full-screen.
    private void openChromeTwa() {
        if (launchPending) return;
        disconnectChrome();
        launchPending = true;
        report(R.string.chrome_connecting);
        chromeConnection = new CustomTabsServiceConnection() {
            @Override public void onCustomTabsServiceConnected(ComponentName name, CustomTabsClient client) {
                if (chromeConnection != this || !launchPending || isFinishing() || isDestroyed()) return;
                handler.removeCallbacks(launchTimeout);
                try {
                    client.warmup(0);
                    CustomTabsSession session = client.newSession(new CustomTabsCallback());
                    if (session == null) { failChrome(R.string.chrome_session_error); return; }
                    launchPending = false;
                    new TrustedWebActivityIntentBuilder(Uri.parse(getString(R.string.start_url)))
                        .build(session).launchTrustedWebActivity(MainActivity.this);
                    report(R.string.chrome_launched);
                } catch (RuntimeException ex) {
                    failChrome(R.string.chrome_session_error);
                }
            }
            @Override public void onServiceDisconnected(ComponentName name) {
                if (chromeConnection != this) return;
                if (launchPending) failChrome(R.string.chrome_session_error);
            }
        };
        try {
            chromeBound = CustomTabsClient.bindCustomTabsService(this, CHROME, chromeConnection);
            if (!chromeBound) { failChrome(R.string.chrome_unavailable); return; }
            handler.postDelayed(launchTimeout, 8000);
        } catch (RuntimeException ex) {
            failChrome(R.string.chrome_unavailable);
        }
    }

    private void failChrome(int message) {
        launchPending = false;
        disconnectChrome();
        report(message);
    }

    private void disconnectChrome() {
        handler.removeCallbacks(launchTimeout);
        CustomTabsServiceConnection old = chromeConnection;
        chromeConnection = null;
        if (chromeBound && old != null) {
            chromeBound = false;
            unbindService(old);
        }
    }

    @Override protected void onStop() {
        super.onStop();
        // Do not launch over another app if the user leaves before Chrome connects.
        if (launchPending) failChrome(R.string.chrome_cancelled);
    }

    @Override protected void onDestroy() {
        launchPending = false;
        disconnectChrome();
        super.onDestroy();
    }

    private void openTwa() {
        // Explicit internal launch; never forward an external Intent, arbitrary URL or credentials.
        try { startActivity(new Intent(this, LauncherActivity.class)); }
        catch (ActivityNotFoundException | SecurityException ex) { report(R.string.twa_error); }
    }

    private void openBrowser(String fixedUrl, boolean choose) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(fixedUrl));
        intent.addCategory(Intent.CATEGORY_BROWSABLE);
        try {
            startActivity(choose ? Intent.createChooser(intent, getString(R.string.choose_browser)) : intent);
            if (fixedUrl.equals(getString(R.string.start_url))) report(R.string.launch_requested);
        } catch (ActivityNotFoundException | SecurityException ex) {
            report(R.string.browser_error);
            Toast.makeText(this, R.string.browser_error, Toast.LENGTH_LONG).show();
        }
    }
}
