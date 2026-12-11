package app.recept.journal;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputType;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Collections;

public final class MainActivity extends Activity {
    static final String OPEN_MEDICATION = "app.recept.journal.OPEN_MEDICATION";
    private static final String HOST = "recept-two.vercel.app";
    private static final String ORIGIN = "https://" + HOST;
    private static final String AUTH_HOST = "trexddzejzremxpvgaun.supabase.co";
    private static final int CHOOSE_FILE = 1;
    private static final int REQUEST_NOTIFICATIONS = 2;
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private JavaScriptReplyProxy replyAfterPermission;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.WHITE);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets padding = insets.getInsets(
                        android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout()
                                | android.view.WindowInsets.Type.ime());
                view.setPadding(padding.left, padding.top, padding.right, padding.bottom);
                return insets;
            });
        }
        getWindow().getDecorView().setSystemUiVisibility(
                android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        getWindow().setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);

        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                Uri url = request.getUrl();
                if (isSite(url) || isLoginLink(url)) return false;
                if ("https".equalsIgnoreCase(url.getScheme()) || "http".equalsIgnoreCase(url.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, url)); }
                    catch (ActivityNotFoundException ignored) { }
                }
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame() || !isSite(request.getUrl()) || isFinishing()) return;
                String retryUrl = ORIGIN + ("/medication".equals(request.getUrl().getPath()) ? "/medication" : "/");
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage("웹앱을 열지 못했어요. 인터넷 연결을 확인해 주세요.")
                        .setPositiveButton("다시 연결", (dialog, which) -> web.loadUrl(retryUrl))
                        .setNegativeButton("닫기", null).show();
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams parameters) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try { startActivityForResult(parameters.createIntent(), CHOOSE_FILE); }
                catch (ActivityNotFoundException exception) {
                    fileCallback = null;
                    callback.onReceiveValue(null);
                }
                return true;
            }
        });

        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "JournalAndroid", Collections.singleton(ORIGIN),
                    (view, message, source, mainFrame, reply) -> {
                        if (mainFrame && isSite(source)) receive(message.getData(), reply);
                    });
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
        if (state == null || web.restoreState(state) == null) open(getIntent());
    }

    private static boolean isSite(Uri url) {
        return "https".equalsIgnoreCase(url.getScheme()) && HOST.equalsIgnoreCase(url.getHost())
                && (url.getPort() == -1 || url.getPort() == 443) && url.getUserInfo() == null;
    }

    private static boolean isLoginLink(Uri url) {
        return "https".equalsIgnoreCase(url.getScheme()) && AUTH_HOST.equalsIgnoreCase(url.getHost())
                && url.getUserInfo() == null
                && (url.getPort() == -1 || url.getPort() == 443)
                && "/auth/v1/verify".equals(url.getPath())
                && (ORIGIN + "/sync").equals(url.getQueryParameter("redirect_to"));
    }

    private void open(Intent intent) {
        web.loadUrl(ORIGIN + (OPEN_MEDICATION.equals(intent.getAction()) ? "/medication" : "/"));
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (OPEN_MEDICATION.equals(intent.getAction())) open(intent);
    }

    private void receive(String data, JavaScriptReplyProxy reply) {
        if (data == null || data.length() > 20000) return;
        try {
            JSONObject message = new JSONObject(data);
            switch (message.optString("type")) {
                case "status":
                    status(reply);
                    break;
                case "schedules":
                    ReminderReceiver.replaceSchedules(this, message.has("entries")
                            ? message.optJSONArray("entries") : message.optJSONArray("times"));
                    break;
                case "enable":
                    ReminderReceiver.createChannel(this);
                    if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                            != PackageManager.PERMISSION_GRANTED) {
                        replyAfterPermission = reply;
                        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQUEST_NOTIFICATIONS);
                    } else {
                        ReminderReceiver.setEnabled(this, ReminderReceiver.canNotify(this));
                        status(reply);
                    }
                    break;
                case "disable":
                    ReminderReceiver.setEnabled(this, false);
                    status(reply);
                    break;
                case "settings":
                    startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                            .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                    break;
                case "loginLink":
                    pasteLoginLink();
                    break;
            }
        } catch (JSONException ignored) { }
    }

    private void status(JavaScriptReplyProxy reply) {
        if (reply == null || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        boolean allowed = ReminderReceiver.canNotify(this);
        reply.postMessage("{\"type\":\"status\",\"enabled\":" + (allowed && ReminderReceiver.isEnabled(this))
                + ",\"allowed\":" + allowed + ",\"recurring\":true}");
    }

    private void pasteLoginLink() {
        EditText field = new EditText(this);
        field.setSingleLine(true);
        field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        field.setHint("이메일에서 복사한 링크");
        AlertDialog dialog = new AlertDialog.Builder(this).setTitle("로그인 링크 열기")
                .setView(field).setNegativeButton("취소", null).setPositiveButton("열기", null).create();
        dialog.setOnShowListener(event -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(button -> {
            Uri url = Uri.parse(field.getText().toString().trim());
            if (!isLoginLink(url)) {
                field.setError("이 앱에서 요청한 로그인 이메일의 원본 링크를 붙여넣어 주세요.");
                return;
            }
            dialog.dismiss();
            web.loadUrl(url.toString());
        }));
        dialog.show();
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] grants) {
        super.onRequestPermissionsResult(request, permissions, grants);
        if (request == REQUEST_NOTIFICATIONS) {
            ReminderReceiver.setEnabled(this, ReminderReceiver.canNotify(this));
            status(replyAfterPermission);
            replyAfterPermission = null;
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == CHOOSE_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            fileCallback = null;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        web.saveState(state);
        super.onSaveInstanceState(state);
    }

    private void goBack() {
        if (web.canGoBack()) web.goBack();
        else finish();
    }

    @Override
    @SuppressLint("GestureBackNavigation") // Android 13 and newer use the registered OnBackInvokedCallback.
    public void onBackPressed() {
        goBack();
    }

    @Override
    protected void onDestroy() {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        ((FrameLayout) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }
}
