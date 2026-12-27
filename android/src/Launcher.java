package com.draborneagle.drabornkingdom;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.*;
import java.io.*;
import java.util.*;
import java.net.*;
import java.security.MessageDigest;
import org.json.JSONObject;

public final class Launcher extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String RAW = "https://raw.githubusercontent.com/DrabornEagle/DraBornKingdom/main/client/";
    private static final String PAGE = "https://" + HOST + "/index.html";
    private WebView browser;
    private File cache;
    private JSONObject embedded;
    private volatile JSONObject current;
    private final Object files = new Object();

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(5894);
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) immersive();
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        cache = new File(getFilesDir(), "packs");
        cache.mkdirs();
        try {
            embedded = new JSONObject(new String(read(getAssets().open("build.json"), 64000), "UTF-8"));
            current = embedded;
            String json = getPreferences(0).getString("pack", null);
            if (json != null) {
                JSONObject local = new JSONObject(json);
                if (local.getInt("androidCode") == 1 && local.optInt("nativeVersionCode", 1) >= embedded.getInt("nativeVersionCode") && intact(local)) current = local;
            }
        } catch (Exception ignored) { current = embedded; }
        browser = new WebView(this);
        browser.setBackgroundColor(0xff21131c);
        WebSettings settings = browser.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        browser.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && HOST.equals(uri.getHost())) return false;
                if ("https".equals(uri.getScheme()) && "github.com".equals(uri.getHost()) && request.hasGesture()) {
                    try {startActivity(new Intent(Intent.ACTION_VIEW, uri));} catch (Exception ignored) {}
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                try {
                    String path = u.getPath().substring(1);
                    if (path.isEmpty()) path = "index.html";
                    String hash = current.getJSONObject("files").getString(path);
                    InputStream data = bundled(path,hash) ? getAssets().open(path) : new FileInputStream(new File(cache, hash));
                    String ext = path.substring(path.lastIndexOf('.')+1);
                    String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                    if (ext.equals("js")) mime="application/javascript";
                    if (ext.equals("webmanifest")) mime="application/manifest+json";
                    if (mime==null) mime="application/octet-stream";
                    return new WebResourceResponse(mime, "UTF-8", data);
                } catch(Exception e) {return new WebResourceResponse("text/plain","UTF-8",404,"Missing",null,null);}
            }
        });
        setContentView(browser);
        immersive();
        browser.loadUrl(PAGE);
        new Thread(new Runnable(){public void run(){checkUpdate();}}, "GitHub").start();
    }

    private boolean bundled(String name, String hash) throws Exception {
        return hash.equals(embedded.getJSONObject("files").optString(name));
    }
    private boolean intact(JSONObject pack) throws Exception {
        JSONObject list=pack.getJSONObject("files");
        Iterator<String> keys=list.keys();
        while(keys.hasNext()){
            String path=keys.next(), hash=list.getString(path);
            if (!hash.matches("[a-f0-9]{64}") || (!bundled(path,hash) && !new File(cache,hash).isFile())) return false;
        }
        return list.has("index.html");
    }
    private byte[] read(InputStream in,int limit) throws Exception {
        try {
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            byte[] chunk=new byte[16384];
            int n;
            while((n=in.read(chunk))!=-1){
                if (out.size()+n>limit)throw new IOException("size");
                out.write(chunk,0,n);
            }
            return out.toByteArray();
        } finally {in.close();}
    }
    private byte[] get(String file, int limit) throws Exception {
        HttpURLConnection c=(HttpURLConnection)new URL(RAW+file).openConnection();
        c.setConnectTimeout(6000);
        c.setReadTimeout(10000);
        c.setInstanceFollowRedirects(false);
        try {
            if(c.getResponseCode()!=200)throw new IOException(file);
            return read(c.getInputStream(),limit);
        } finally {c.disconnect();}
    }
    private void checkUpdate() {
        try {
            JSONObject next=new JSONObject(new String(get("build.json",64000),"UTF-8"));
            if(next.getInt("androidCode")!=1||next.optInt("nativeVersionCode",1)<embedded.getInt("nativeVersionCode")||current.getString("id").equals(next.getString("id"))) return;
            JSONObject list=next.getJSONObject("files");
            if(list.length()>120)return;
            Iterator<String> keys=list.keys();
            int budget=32*1024*1024;
            while(keys.hasNext()){
                String path=keys.next(), hash=list.getString(path);
                if(!path.matches("[A-Za-z0-9_./-]+")||path.contains("..")||!hash.matches("[a-f0-9]{64}")) return;
                File dest=new File(cache,hash);
                if(bundled(path,hash)||dest.isFile())continue;
                byte[] data=get(path,Math.min(budget,8*1024*1024));
                budget-=data.length;
                StringBuilder actual=new StringBuilder();
                for(byte b:MessageDigest.getInstance("SHA-256").digest(data))actual.append(String.format(Locale.ROOT,"%02x",b&255));
                if(!hash.equals(actual.toString()))return;
                synchronized(files) {
                    File tmp=File.createTempFile("dbk",".part",cache);
                    try(FileOutputStream out=new FileOutputStream(tmp)){out.write(data);out.getFD().sync();}
                    if(!tmp.renameTo(dest))return;
                }
            }
            if(!intact(next))return;
            getPreferences(0).edit().putString("pack",next.toString()).commit();
            runOnUiThread(new Runnable(){public void run(){
                if(isFinishing()||isDestroyed())return;
                browser.evaluateJavascript("document.querySelector('#home')?.hidden===false && document.querySelector('#veil')?.hidden===true",new ValueCallback<String>(){
                    public void onReceiveValue(String idle){
                        if("true".equals(idle)){current=next;browser.reload();}
                    }});
            }});
        } catch(Exception ignored){/* Incomplete downloads never replace the last known good client. */}
    }

    @Override public void onBackPressed(){
        browser.evaluateJavascript("if(!document.getElementById('veil').hidden)document.querySelector('[data-do=close]')?.click();else if(document.getElementById('home').hidden)document.querySelector('[data-do=pause]')?.click();else 'exit'",new ValueCallback<String>(){
            public void onReceiveValue(String v){if("\"exit\"".equals(v))finish();}
        });
    }
    @Override protected void onPause(){browser.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();browser.onResume();immersive();}
    @Override protected void onDestroy(){browser.destroy();super.onDestroy();}
}
