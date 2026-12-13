
package me.mdeangelis.eventisagre;
import android.content.*;
import java.text.SimpleDateFormat;import java.util.*;
public class AlarmReceiver extends BroadcastReceiver{
 public void onReceive(Context c,Intent i){
  int k=i.getIntExtra("kind",0);String title=i.getStringExtra("title"),loc=i.getStringExtra("loc");
  String when=k==0?"Oggi":(k==1?"Tra 30 minuti":"Tra 15 minuti");
  String time=new SimpleDateFormat("HH:mm",Locale.ITALIAN).format(new Date(i.getLongExtra("start",0)));
  Reminders.notify(c,when+": "+title,"Ore "+time+(loc==null||loc.isEmpty()?"":" · "+loc),i.getStringExtra("url"),(i.getStringExtra("id")+k).hashCode());
 }
}
