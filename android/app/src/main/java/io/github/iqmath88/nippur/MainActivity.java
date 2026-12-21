package io.github.iqmath88.nippur;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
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
        addText(body, getString(BuildConfig.DEBUG ? R.string.preview_notice : R.string.release_notice), 15, false, 8);

        Button open = addButton(body, R.string.open_app, true);
        open.setOnClickListener(view -> {
            if (BuildConfig.DEBUG) {
                new AlertDialog.Builder(this)
                    .setTitle(R.string.preview_confirm_title)
                    .setMessage(R.string.preview_confirm_message)
                    .setNegativeButton(R.string.cancel_button, null)
                    .setPositiveButton(R.string.continue_button, (dialog, which) -> openNippur())
                    .show();
            } else openNippur();
        });
        Button privacy = addButton(body, R.string.privacy, false);
        privacy.setOnClickListener(view -> openBrowser(getString(R.string.privacy_url)));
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
    private void openNippur() {
        // Explicit internal Activity; never forward incoming Intent data or extras.
        try { startActivity(new Intent(this, LauncherActivity.class)); }
        catch (ActivityNotFoundException ex) { openBrowser(getString(R.string.start_url)); }
    }
    private void openBrowser(String fixedUrl) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(fixedUrl))); }
        catch (ActivityNotFoundException ex) { Toast.makeText(this, R.string.browser_error, Toast.LENGTH_LONG).show(); }
    }
}
