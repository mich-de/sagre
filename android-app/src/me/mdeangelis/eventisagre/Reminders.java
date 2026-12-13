
package me.mdeangelis.eventisagre;
import android.app.*;
import android.content.*;
import android.os.Build;
import org.json.*;
import java.util.*;
public class Reminders {
 static final String PREF="reminders", KEY="items", CH="eventi";
 static SharedPreferences p(Context c){return c.getSharedPreferences(PREF,Context.MODE_PRIVATE);}
 static JSONArray load(Context c){try{return new JSONArray(p(c).getString(KEY,"[]"));}catch(Exception e){return new JSONArray();}}
 static void save(Context c,JSONArray a){p(c).edit().putString(KEY,a.toString()).apply();}
 public static boolean has(Context c,String id){JSONArray a=load(c);for(int i=0;i<a.length();i++)if(id.equals(a.optJSONObject(i).optString("id")))return true;return false;}
 public static void schedule(Context c,String id,String title,String loc,long start,String url){
  cancel(c,id,false); JSONArray a=load(c);
  try{JSONObject o=new JSONObject();o.put("id",id);o.put("title",title);o.put("loc",loc);o.put("start",start);o.put("url",url);a.put(o);}catch(Exception ignored){}
  save(c,a); scheduleOne(c,id,title,loc,start,url);
 }
 public static void cancel(Context c,String id){cancel(c,id,true);}
 static void cancel(Context c,String id,boolean persist){
  AlarmManager am=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
  for(int k=0;k<3;k++){PendingIntent pi=pending(c,id,k,"","","",0,PendingIntent.FLAG_NO_CREATE);if(pi!=null){am.cancel(pi);pi.cancel();}}
  if(persist){JSONArray a=load(c),n=new JSONArray();for(int i=0;i<a.length();i++){JSONObject o=a.optJSONObject(i);if(!id.equals(o.optString("id")))n.put(o);}save(c,n);}
 }
 static PendingIntent pending(Context c,String id,int kind,String title,String loc,String url,long start,int extra){
  Intent i=new Intent(c,AlarmReceiver.class);i.putExtra("id",id);i.putExtra("kind",kind);i.putExtra("title",title);i.putExtra("loc",loc);i.putExtra("url",url);i.putExtra("start",start);
  int flags=PendingIntent.FLAG_UPDATE_CURRENT|extra; if(Build.VERSION.SDK_INT>=23)flags|=PendingIntent.FLAG_IMMUTABLE;
  return PendingIntent.getBroadcast(c,(id+kind).hashCode(),i,flags);
 }
 static void scheduleOne(Context c,String id,String title,String loc,long start,String url){
  Calendar day=Calendar.getInstance();day.setTimeInMillis(start);day.set(Calendar.HOUR_OF_DAY,9);day.set(Calendar.MINUTE,0);day.set(Calendar.SECOND,0);
  long[] when={day.getTimeInMillis(),start-30*60000L,start-15*60000L}; long now=System.currentTimeMillis();
  AlarmManager am=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE);
  for(int k=0;k<3;k++){if(when[k]<=now)continue;PendingIntent pi=pending(c,id,k,title,loc,url,start,0);
   try{if(Build.VERSION.SDK_INT>=31&&am.canScheduleExactAlarms())am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,when[k],pi);
   else if(Build.VERSION.SDK_INT>=23)am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,when[k],pi);
   else am.set(AlarmManager.RTC_WAKEUP,when[k],pi);}catch(Exception e){am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,when[k],pi);}}
 }
 public static void rescheduleAll(Context c){JSONArray a=load(c);long now=System.currentTimeMillis();JSONArray n=new JSONArray();
  for(int i=0;i<a.length();i++){JSONObject o=a.optJSONObject(i);if(o.optLong("start")>now-3600000){n.put(o);scheduleOne(c,o.optString("id"),o.optString("title"),o.optString("loc"),o.optLong("start"),o.optString("url"));}}save(c,n);}
 public static void notify(Context c,String title,String text,String url,int nid){
  NotificationManager nm=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
  if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel(CH,"Eventi e sagre",NotificationManager.IMPORTANCE_HIGH));
  Intent i=new Intent(c,MainActivity.class);i.putExtra("url",url);i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP);
  int flags=PendingIntent.FLAG_UPDATE_CURRENT;if(Build.VERSION.SDK_INT>=23)flags|=PendingIntent.FLAG_IMMUTABLE;
  PendingIntent pi=PendingIntent.getActivity(c,nid,i,flags);
  Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,CH):new Notification.Builder(c);
  b.setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(pi).setAutoCancel(true);
  nm.notify(nid,b.build());
 }
}
