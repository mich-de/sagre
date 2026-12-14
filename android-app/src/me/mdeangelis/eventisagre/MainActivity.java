package me.mdeangelis.eventisagre;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.webkit.*;
import org.json.*;
import java.io.*;
import java.net.*;
public class MainActivity extends Activity {
 private WebView web;
 private static final String HOME="https://yammit.app/";
 private static final String RELEASES="https://api.github.com/repos/mich-de/sagre/releases/latest";
 public class Bridge {
  @JavascriptInterface public boolean scheduleReminder(String id,String title,String loc,double start,String url){
   runOnUiThread(new Runnable(){public void run(){requestNotif();}}); Reminders.schedule(MainActivity.this,id,title,loc,(long)start,url); return true;
  }
  @JavascriptInterface public boolean cancelReminder(String id){Reminders.cancel(MainActivity.this,id);return true;}
  @JavascriptInterface public boolean hasReminder(String id){return Reminders.has(MainActivity.this,id);}
  @JavascriptInterface public String version(){return "1.0";}
 }
 void requestNotif(){ if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=PackageManager.PERMISSION_GRANTED) requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},7); }
 @Override protected void onCreate(Bundle b){
  super.onCreate(b); web=new WebView(this);
  WebSettings s=web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true);
  s.setLoadWithOverviewMode(true); s.setUseWideViewPort(true); s.setSupportZoom(false);
  web.addJavascriptInterface(new Bridge(),"AndroidApp");
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
    Uri u=r.getUrl(); String h=u.getHost()==null?"":u.getHost();
    if(h.equals("yammit.app")||h.endsWith(".yammit.app")||h.endsWith("vercel.app")||h.endsWith("github.io"))return false;
    try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){} return true;
   }});
  setContentView(web);
  String url=getIntent().getStringExtra("url");
  if(url!=null&&!url.isEmpty())web.loadUrl(url); else if(b==null)web.loadUrl(HOME); else web.restoreState(b);
  Reminders.rescheduleAll(this); checkUpdate();
 }
 @Override protected void onNewIntent(Intent i){super.onNewIntent(i);String u=i.getStringExtra("url");if(u!=null)web.loadUrl(u);}
 void checkUpdate(){
  new Thread(new Runnable(){public void run(){try{
   HttpURLConnection c=(HttpURLConnection)new URL(RELEASES).openConnection();
   c.setRequestProperty("Accept","application/vnd.github+json"); c.setRequestProperty("User-Agent","EventiSagre-Android");
   BufferedReader r=new BufferedReader(new InputStreamReader(c.getInputStream())); StringBuilder sb=new StringBuilder(); String line;
   while((line=r.readLine())!=null)sb.append(line);
   JSONObject o=new JSONObject(sb.toString()); String tag=o.optString("tag_name","").replace("v","");
   String apk=""; JSONArray assets=o.optJSONArray("assets");
   if(assets!=null)for(int i=0;i<assets.length();i++){JSONObject a=assets.optJSONObject(i);if(a.optString("name").endsWith(".apk"))apk=a.optString("browser_download_url");}
   if(apk.isEmpty())apk=o.optString("html_url");
   if(compare(tag,"1.0")>0){String fApk=apk;
    runOnUiThread(new Runnable(){public void run(){new AlertDialog.Builder(MainActivity.this).setTitle("Nuova versione "+tag)
     .setMessage("È disponibile un aggiornamento dell'app Eventi & Sagre. Scaricarlo ora?")
     .setPositiveButton("Scarica", new DialogInterface.OnClickListener(){public void onClick(DialogInterface d,int w){startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(fApk)));}})
     .setNegativeButton("Più tardi",null).show();}});
   }
  }catch(Exception ignored){}}}).start();
 }
 static int compare(String a,String b){String[] x=a.split("\\."),y=b.split("\\.");
  for(int i=0;i<Math.max(x.length,y.length);i++){int xv=i<x.length?parse(x[i]):0,yv=i<y.length?parse(y[i]):0;if(xv!=yv)return xv-yv;}return 0;}
 static int parse(String s){try{return Integer.parseInt(s.replaceAll("[^0-9].*",""));}catch(Exception e){return 0;}}
 @Override protected void onSaveInstanceState(Bundle b){super.onSaveInstanceState(b);web.saveState(b);}
 @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
}
